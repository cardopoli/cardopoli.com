// Cloudflare Worker in front of the static site.
// Only two paths reach this code (see run_worker_first in wrangler.jsonc); everything else is served as files.
//
//   /dropbox?u=<Dropbox share link>  - fetches a PUBLIC Dropbox share link and hands it to the reader
//                                      (Dropbox doesn't let other sites load its files directly).
//                                      Only dropbox.com links are accepted, so nobody can use this to fetch
//                                      anything else.
//   /files/<name>                    - serves a file from Cloudflare's own storage (R2), connected as FILES.
//   /dropbox-api (POST)              - for galleries and playlists made from a shared Dropbox FOLDER: lists the
//                                      folder and gets short-lived links to its files. Needs a Dropbox app and
//                                      three secrets (DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN) -
//                                      see docs/dropbox.md. Only those two Dropbox requests are allowed through.
//   /pdf/<entry>.pdf                 - every entry's PDF, at a clean address. The real source (upload,
//                                      Dropbox link, /files/ or another link) is looked up in /_pdf-map.json,
//                                      which visitors can't open, so the Dropbox address never reaches the browser.
//   /inbox (POST)                    - files a sent form into the client's Dropbox folder (src/inbox.js).
//   /studio/<client>/profile, /studio/<client>/<project>/brief - the client's profile and project briefs.
//   /studio/<client>, /studio/<client>/<project> - their projects and deliverables, live from Dropbox (src/studio.js).
//   All of /studio/<client>/... asks for the client's passcode first (src/gate.js).

import { inbox } from './inbox.js';
import { formContext } from './client-forms.js';
import { answerProposals } from './proposals.js';
import { studio } from './studio.js';
import { sheet } from './sheet.js';
import { cancelledFor, settings } from './projects.js';
import { notes, notePage } from './notes.js';
import { taskPage } from './tasker.js';
import { dleBridge } from './dle-bridge.mjs';
import { withBar } from './owner.js';
import { gate, clientCanAccess } from './gate.js';
import { isOwner } from './owner.js';
import { CLIENT_ORIGIN, clientSigninMode, clientSlugValid, reservedClient } from './client-mode.js';
import { accessEndpoint, clientEmailAccess, emailSignInPage, privateResponse } from './client-access.js';
import { dropboxPicker } from './dropbox-picker.js';
import { createPublicDropbox } from './public-dropbox.mjs';

const DROPBOX_HOSTS = new Set(['www.dropbox.com', 'dropbox.com', 'dl.dropbox.com', 'dl.dropboxusercontent.com']);
const PASS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];

function headersFrom(upstream, name) {
  const h = new Headers();
  for (const k of PASS) { const v = upstream.headers.get(k); if (v) h.set(k, v); }
  if (/\.pdf$/i.test(name)) h.set('content-type', 'application/pdf');
  h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=3600');
  h.set('content-disposition', `inline; filename="${name.replace(/"/g, '')}"`);
  h.set('x-content-type-options', 'nosniff');
  return h;
}

async function dropbox(request, url, raw, filename) {
  let link;
  try { link = new URL(raw ?? url.searchParams.get('u') ?? ''); } catch { return new Response('Not a link', { status: 400 }); }
  if (link.protocol !== 'https:' || !DROPBOX_HOSTS.has(link.hostname)) return new Response('Only Dropbox links', { status: 400 });
  link.searchParams.set('dl', '1');            // the file itself, not Dropbox's preview page
  link.searchParams.delete('raw');
  const name = filename || decodeURIComponent(link.pathname.split('/').pop() || 'file.pdf');
  const range = request.headers.get('range');
  const upstream = await fetch(link.toString(), {
    headers: range ? { range } : {},
    redirect: 'follow',
    cf: { cacheEverything: true, cacheTtl: 3600 },
  });
  if (!upstream.ok && upstream.status !== 206) return new Response('Dropbox said ' + upstream.status + '. Is the link shared as "anyone with the link"?', { status: 502 });
  const type = upstream.headers.get('content-type') || '';
  if (type.includes('text/html')) return new Response('Dropbox returned a web page, not the file. Check the link is a file share link.', { status: 502 });
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: headersFrom(upstream, name) });
}

async function r2(request, env, url, keyOverride) {
  if (!env.FILES) return new Response('File storage is not connected yet', { status: 404 });
  const key = keyOverride || decodeURIComponent(url.pathname.replace(/^\/files\//, ''));
  const range = request.headers.get('range');
  const obj = await env.FILES.get(key, range ? { range: request.headers } : {});
  if (!obj) return new Response('Not found', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('etag', obj.httpEtag);
  h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=3600');
  if (/\.pdf$/i.test(key)) h.set('content-type', 'application/pdf');
  let status = 200;
  if (range && obj.range) {
    const { offset = 0, length = obj.size - offset } = obj.range;
    h.set('content-range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    h.set('content-length', String(length));
    status = 206;
  } else h.set('content-length', String(obj.size));
  return new Response(request.method === 'HEAD' ? null : obj.body, { status, headers: h });
}

// /pdf/<entry>.pdf - find the entry's real source and serve it from here
async function pdf(request, env, url) {
  const entry = decodeURIComponent(url.pathname.replace(/^\/pdf\//, '').replace(/\.pdf$/i, ''));
  if (entry === 'branded-trash') return brandedTrashPdf(request, env, url);
  const mapRes = await env.ASSETS.fetch(new Request(new URL('/_pdf-map.json', url)));
  const map = mapRes.ok ? await mapRes.json() : {};
  const src = map[entry.toLowerCase()] || map[entry];
  if (!src) return new Response('Not found', { status: 404 });
  const filename = entry + '.pdf';
  if (/^https:\/\/(www\.|dl\.)?dropbox(usercontent)?\.com\//i.test(src)) return dropbox(request, url, src, filename);
  if (src.startsWith('/files/')) return r2(request, env, url, decodeURIComponent(src.slice(7)));
  if (src.startsWith('/')) {   // uploaded with the site
    const res = await env.ASSETS.fetch(new Request(new URL(src, url), { headers: request.headers }));
    const h = new Headers(res.headers); h.set('content-disposition', `inline; filename="${filename}"`);
    return new Response(res.body, { status: res.status, headers: h });
  }
  // any other public link
  const range = request.headers.get('range');
  const upstream = await fetch(src, { headers: range ? { range } : {}, redirect: 'follow', cf: { cacheEverything: true, cacheTtl: 3600 } });
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: headersFrom(upstream, filename) });
}

// Resolve only the book selected for publication. Keep the Dropbox link server-side.
let bookLink, bookLinkUntil = 0;
async function brandedTrashPdf(request, env, url) {
  if (env.BRANDED_TRASH_PDF_URL) return dropbox(request, url, env.BRANDED_TRASH_PDF_URL, 'branded-trash.pdf');
  if (!env.DROPBOX_REFRESH_TOKEN) return new Response('Book temporarily unavailable', { status: 503 });
  if (!bookLink || Date.now() >= bookLinkUntil) {
    const token = await dropboxAccessToken(env);
    const linkResponse = await fetch('https://api.dropboxapi.com/2/files/get_temporary_link', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ path: 'id:t1vJOvKebqIAAAAAAAZoAg' }),
    });
    if (!linkResponse.ok) return new Response('Book temporarily unavailable', { status: 502 });
    bookLink = (await linkResponse.json()).link;
    bookLinkUntil = Date.now() + 60 * 60 * 1000;
  }
  const range = request.headers.get('range');
  const upstream = await fetch(bookLink, { method: request.method, headers: range ? { range } : {} });
  if (!upstream.ok && upstream.status !== 416) return new Response('Book temporarily unavailable', { status: 502 });
  const headers = headersFrom(upstream, 'branded-trash.pdf');
  if (!upstream.headers.has('accept-ranges') && upstream.status !== 206) headers.delete('accept-ranges');
  return new Response(upstream.body, { status: upstream.status, headers });
}

// /dropbox-api - a small, locked-down door to the Dropbox API for folder galleries and playlists
let dropboxToken = null, dropboxTokenUntil = 0;
async function dropboxAccessToken(env) {
  if (dropboxToken && Date.now() < dropboxTokenUntil) return dropboxToken;
  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.DROPBOX_REFRESH_TOKEN,
      client_id: env.DROPBOX_APP_KEY, client_secret: env.DROPBOX_APP_SECRET }),
  });
  if (!res.ok) throw new Error('Dropbox sign-in failed (' + res.status + '). Check the three DROPBOX_ secrets.');
  const j = await res.json();
  dropboxToken = j.access_token;
  dropboxTokenUntil = Date.now() + Math.max(60, (j.expires_in || 14400) - 300) * 1000;   // renew 5 minutes early
  return dropboxToken;
}
const dropboxApi = createPublicDropbox({accessToken:dropboxAccessToken});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/admin/dropbox-picker-api') return await dropboxPicker(request, env, url);
      if (url.pathname === '/inbox') return await inbox(request, env);
      // Canonical Studio routing: no case/encoded-client aliases can bypass the gate.
      const studioPath = /^\/studio(?:\/|$)/i.test(url.pathname);
      const studioClient = /^\/studio\/([^/]+)(?:\/|$)/.exec(url.pathname)?.[1];
      if (studioPath && (!url.pathname.startsWith('/studio/') && url.pathname !== '/studio' ||
          studioClient && !clientSlugValid(studioClient) && !reservedClient(studioClient))) {
        return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
      }
      const privateClient=studioClient&&clientSlugValid(studioClient)?studioClient:null;
      const mode=privateClient?clientSigninMode(env,privateClient):'passcode';
      const emailRoute=privateClient&&mode!=='passcode';
      if (studioClient==='leads') return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
      if (privateClient && url.pathname===`/studio/${privateClient}/_access`) return await accessEndpoint(request,env,privateClient);
      if (privateClient && /^\/studio\/[^/]+\/_access(?:\/|$)/.test(url.pathname)) return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
      // A cancelled project is closed to the client (page, files, brief, answers): checked only after sign-in.
      const projectPath = /^\/studio\/([a-z0-9-]{1,40})\/([a-z0-9-]{1,40})(?:\/|$)/.exec(url.pathname);
      const closedProject = async () => !!projectPath && projectPath[2] !== 'profile' && projectPath[2] !== '_access' && !reservedClient(projectPath[1]) &&
        !await isOwner(request, env) && await cancelledFor(env, projectPath[1], projectPath[2], (await settings(env, url.origin)).kinds);
      const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
      // Same-path JSON submission receives the existing owner or client session.
      const submission = url.pathname.match(/^\/studio\/([a-z0-9-]{1,40})\/(profile|([a-z0-9-]{1,40})\/(brief|proposals))\/?$/);
      const readForm = submission && submission[4] !== 'proposals' && request.method === 'GET' && url.searchParams.get('saved') === '1';
      if (submission && (readForm || request.method === 'POST' && /^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || ''))) {
        const client = submission[1], profile = submission[2] === 'profile';
        const owner=!reservedClient(client)&&await isOwner(request,env);
        const access=!owner&&emailRoute&&mode==='email'?await clientEmailAccess(request,env,client):null;
        const allowed=!reservedClient(client)&&(owner||(emailRoute?!!access:await clientCanAccess(request,env,client)));
        if (!allowed || emailRoute && !owner && url.origin!==CLIENT_ORIGIN)
          return Response.json({error:'Sign in to your private Studio page first.'},{status:403,headers:{'cache-control':'no-store'}});
        if (!owner && await closedProject()) return notFound();
        const scope = {client, profile, project:submission[3] || '', ...(access?{folder:access.folder}:{})};
        if (submission[4] === 'proposals') return privateResponse(await answerProposals(request, env, scope, {owner:!!owner, email:access?.session.email || ''}));
        if (readForm) {
          if (url.origin !== CLIENT_ORIGIN) return privateResponse(Response.json({error:'Private page not available.'},{status:403}));
          return await formContext(env,url.origin,scope,owner);
        }
        return await inbox(request, env, scope);
      }
      if(studioClient&&reservedClient(studioClient)&&!new RegExp('^/studio/'+studioClient+'/?$').test(url.pathname))return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
      // every client page asks for that client's passcode first (src/gate.js); Enrico never gets asked
      // /studio/sheet - Enrico's portfolio contact sheet (owner only, src/sheet.js); before the client gate
      if (url.pathname === '/studio/dle-tasker' || url.pathname === '/studio/dle-notes') return await dleBridge(request, env, url, {taskPage, notes});
      if (/^\/studio\/tasks\/?$/.test(url.pathname)) return await withBar(await taskPage(request, env, url), request, env);
      if (/^\/studio\/notes\/?$/.test(url.pathname)) return await notes(request, env, url);
      if (/^\/studio\/note\/?$/.test(url.pathname)) return await notePage(request, env, url);   // note window for the other sites   // page notes (src/notes.js), owner only
      if (/^\/studio\/sheet\/?$/.test(url.pathname)) return await withBar(await sheet(request, env, url), request, env);
      let access=null;
      if (emailRoute && !await isOwner(request,env)) {
        if (mode!=='email') return new Response('Client sign-in unavailable.',{status:503,headers:{'cache-control':'no-store'}});
        if (url.origin!==CLIENT_ORIGIN) return new Response('Private page not available.',{status:403,headers:{'cache-control':'no-store'}});
        access=await clientEmailAccess(request,env,privateClient);
        if (!access) {
          if ((request.method==='GET'||request.method==='HEAD')&&!/^\/studio\/[^/]+\/[^/]+\/(?:f|zip)(?:\/|$)/.test(url.pathname)) return await emailSignInPage(env,privateClient,url.pathname);
          return new Response('Private page not available.',{status:403,headers:{'cache-control':'no-store'}});
        }
        if (request.method!=='GET'&&request.method!=='HEAD')return new Response('Read only',{status:405,headers:{'cache-control':'no-store'}});
      } else if (!emailRoute && url.pathname.startsWith('/studio/')) { const g = await gate(request, env, url); if (g) return g; }
      if (await closedProject()) return notFound();
      // /studio/<client>/<project>/brief - the brief page; it reads client and project from the address
      if (/^\/studio\/[^/]+\/(profile|[^/]+\/brief)\/?$/i.test(url.pathname)) {
        const response=await withBar(await env.ASSETS.fetch(new Request(new URL('/brief/', url), request)), request, env);
        return emailRoute?privateResponse(response):response;
      }
      // /studio/<client> and /studio/<client>/<project>: the client's projects and deliverables (src/studio.js)
      if (/^\/studio\/[^/]+(\/|$)/i.test(url.pathname)) {
        const response=await withBar(await studio(request,env,url,access),request,env);
        return emailRoute?privateResponse(response):response;
      }
      // www.cardopoli.com -> cardopoli.com, same page
      if (url.hostname === 'www.cardopoli.com') { url.hostname = 'cardopoli.com'; return Response.redirect(url.toString(), 301); }
      // the back-end pages also get Enrico's bar (Post manager, Tools, website admin), only in his own browser
      if (/^\/(manage|tools|admin)(\/|$)/.test(url.pathname)) return await withBar(await env.ASSETS.fetch(request), request, env);
      if (url.pathname === '/dropbox-api') {
        if (request.method !== 'POST') return new Response('POST only', { status: 405 });
        return await dropboxApi(request, env);
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Read only', { status: 405 });
      if (url.pathname === '/dropbox') return await dropbox(request, url);
      if (url.pathname.startsWith('/files/')) return await r2(request, env, url);
      if (url.pathname.startsWith('/pdf/')) return await pdf(request, env, url);
      if (url.pathname === '/_pdf-map.json') return new Response('Not found', { status: 404 });
    } catch (e) {
      if(/^\/studio(?:\/|$)/i.test(url.pathname))return new Response('Private page temporarily unavailable.',{status:502,headers:{'cache-control':'no-store'}});
      return new Response('Could not fetch the file: ' + e.message, { status: 502 });
    }
    return env.ASSETS.fetch(request);
  },
};
