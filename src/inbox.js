// Public /inbox files enquiries into LEADS only; authenticated Studio POSTs file client forms.
//
// The brief page sends { form, code, project, markdown }.
// With a project (address /studio/<client>/<project>/brief) the answers start or join a project folder:
//   <CLIENTS_ROOT>/<CLIENT>/PRO-<CLIENT>-<PROJECT>_<MON><YY>_<NN>/brief.md  + deliverables/ + working/
//   (NN counts that client's projects started that month; a project with the same name gets later briefs added)
// With profile: true (address /studio/<client>/profile) the answers become <CLIENT>/profile.md; an earlier
// profile is renamed profile-<date>.md, so nothing is lost.
// Public submissions always land in <CLIENTS_ROOT>/LEADS/_inbox/. Private submissions require the
// existing client or owner session and matching client/project/profile path.
//
// Needs its own Dropbox app with write access, as three secrets on this worker:
//   INBOX_APP_KEY, INBOX_APP_SECRET, INBOX_REFRESH_TOKEN   (hugo-site-kit docs/client-projects.md)
// and, optionally, the variable CLIENTS_ROOT (default "/Clients").

const MAX_BYTES = 200 * 1024;

// An email to Enrico when something lands. Sent with Cloudflare Email Sending (the EMAIL binding in wrangler.jsonc),
// free to a verified destination address: ALERT_TO, set in the Cloudflare dashboard (Workers > cardopoli > Settings >
// Variables and secrets), kept out of this public repo. ALERT_FROM is on cardopoli.com, which must be added under
// Email > Email Sending. Reply-To is the person who wrote, so replying to the alert answers them.
// Falls back to Brevo if BREVO_API_KEY is ever set. Does nothing without either. The answers are saved in Dropbox anyway.
export async function alert(env, saved, text, form) {
  let shared=false;
  try{shared=await env.WEBSITE_MAIL?.available()===true;}catch{/* existing provider stays available */}
  if (!shared && (!env.ALERT_TO || (!env.EMAIL && !env.BREVO_API_KEY))) return;
  const field = k => ((text.match(new RegExp('^' + k + ': "(.*)"$', 'm')) || [])[1] || '').replace(/\\"/g, '"');
  const who = field('name') || 'Someone';
  const what = field('business');
  const email = field('email');
  const needs = (text.match(/^needs: (\[.*\])$/m) || [])[1];
  let parsedNeeds=[];try{const value=JSON.parse(needs||'[]');if(Array.isArray(value))parsedNeeds=value;}catch{}
  const kind = { start: 'New lead', profile: 'Profile', brief: 'Project brief', proposals: 'Proposal answer' }[form] || 'Form: ' + form;
  const lines = [
    `${kind} from ${who}${what ? ' (' + what + ')' : ''}.`,
    form === 'proposals' ? 'Chose: ' + (field('choice_title') || 'none yet') : '',
    parsedNeeds.length ? 'Needs: ' + parsedNeeds.join(', ') : '',
    email ? 'Email: ' + email + ' (reply to this email to answer them)' : '',
    '',
    'Saved in Dropbox: ' + saved,
    'Open: https://www.dropbox.com/home' + encodeURI(saved.split('/').slice(0, -1).join('/')),
    'Clients page: https://cardopoli.com/studio/links',
  ].filter((l, i) => l || i === 4);
  const from = env.ALERT_FROM || 'info@cardopoli.com';
  const subject = `${kind}: ${who}${what ? ' - ' + what : ''}`.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,300);
  const replyTo = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) ? email : undefined;
  try {
    if(shared){
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(saved+'\n'+text));
      const key='lead-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      const result=await env.WEBSITE_MAIL.sendLead({subject,text:lines.join('\n').slice(0,12000),replyTo,idempotencyKey:key});
      if(result?.accepted!==true)throw Error('Mail not accepted');
      console.log('lead alert accepted via website-services');
      return;
    }
    if (env.EMAIL) {
      await env.EMAIL.send({ from: { email: from, name: 'cardopoli.com' }, to: [env.ALERT_TO], replyTo, subject, text: lines.join('\n') });
      return;
    }
    const sent=await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',redirect:'manual',signal:AbortSignal.timeout(10000),
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'cardopoli.com', email: from },
        to: [{ email: env.ALERT_TO }],
        replyTo: replyTo ? { email: replyTo } : undefined,
        subject,
        textContent: lines.join('\n'),
      }),
    });
    if(!sent.ok)throw Error('Mail not accepted');
  } catch { console.log('alert delivery not confirmed'); }
}
import { settings, projects, listAll, clientCode, makeProject, MONTHS } from './projects.js';
import { enquirySecurity, verifyEnquiry } from './inbox-security.js';

let token = null, tokenUntil = 0;

export async function accessToken(env) {
  if (token && Date.now() < tokenUntil) return token;
  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.INBOX_REFRESH_TOKEN,
      client_id: env.INBOX_APP_KEY, client_secret: env.INBOX_APP_SECRET }),
  });
  if (!res.ok) throw new Error('Dropbox sign-in failed (' + res.status + ')');
  const j = await res.json();
  token = j.access_token;
  tokenUntil = Date.now() + Math.max(60, (j.expires_in || 14400) - 300) * 1000;
  return token;
}

function answer(status, body, origin) {
  return new Response(JSON.stringify(body), { status, headers: {
    'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': origin } });
}

export async function inbox(request, env, scope = null) {
  const origin = new URL(request.url).origin;
  if (!scope && request.method === 'GET' && new URL(request.url).searchParams.get('security') === '1') {
    const state = enquirySecurity(env);
    return state ? answer(200, state, origin) : answer(503, {reason:'security-unavailable'}, origin);
  }
  if (request.method !== 'POST') return answer(405, { error: 'POST only' }, origin);
  // only the site's own pages may send
  const from = request.headers.get('origin');
  if (from !== origin) return answer(403, { error: 'not allowed' }, origin);
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return answer(413, { error: 'too long' }, origin);

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return answer(415, { error: 'JSON required' }, origin);
  let job;
  try {
    const reader = request.body?.getReader(), decoder = new TextDecoder();
    if (!reader) return answer(400, { error: 'bad request' }, origin);
    let data = '', size = 0;
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); return answer(413, { error: 'too long' }, origin); }
      data += decoder.decode(value, {stream:true});
    }
    job = JSON.parse(data + decoder.decode());
    if (!job || typeof job !== 'object' || Array.isArray(job)) throw Error('bad request');
  } catch { return answer(400, { error: 'bad request' }, origin); }
  const code = String(job.code || '').trim();
  const project = String(job.project || '').trim().toLowerCase();
  if (project && !/^[a-z0-9-]{1,40}$/.test(project)) return answer(400, { error: 'bad project' }, origin);
  const form = String(job.form || 'brief').trim().toLowerCase();
  const text = String(job.markdown || '');
  if ((code && !/^[A-Za-z0-9-]{1,40}$/.test(code)) || !/^[a-z0-9-]{1,40}$/.test(form)) return answer(400, { error: 'bad code' }, origin);
  if (!text || text.length > MAX_BYTES) return answer(400, { error: 'empty or too long' }, origin);

  // Only a server-authorised client path can address a client folder. Public codes are campaign labels.
  if (scope) {
    if (code.toLowerCase() !== scope.client || project !== scope.project || (job.profile === true) !== scope.profile || (scope.profile && form !== 'profile')) return answer(403, { error: 'client submission does not match this page' }, origin);
  } else if (project || job.profile === true || form === 'profile') {
    return answer(403, { error: 'Open your private Studio form and sign in to submit.' }, origin);
  }
  if (!scope) {
    const failure = await verifyEnquiry(request, env, job.turnstileToken);
    if (failure) return answer(failure.status, {reason:failure.reason}, origin);
  }
  if (!env.INBOX_REFRESH_TOKEN) return answer(503, { error: 'inbox not connected yet' }, origin);

  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  const folder = `${root}/${code}`;
  const t = await accessToken(env);
  const api = (endpoint, body) => fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', redirect: 'manual', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  // Only an authenticated client scope can resolve an existing private folder. Public forms never look one up.
  let m = scope?.folder || null;
  if (scope && !m) {
    // a hyphen in the link also matches a space in the folder name: rosamond-martin finds "ROSAMOND MARTIN"
    const tries = [folder];
    if (code.includes('-')) tries.push(`${root}/${code.replace(/-/g, ' ')}`);
    for (const p of tries) {
      const meta = await api('files/get_metadata', { path: p });
      if (meta.ok) { const j = await meta.json(); if (j['.tag'] === 'folder') { m = j; break; } }
    }
  }
  if (!m && scope) return answer(404, { error: 'client not found' }, origin);
  if (!m) {
    const leads = `${root}/LEADS`;
    await api('files/create_folder_v2', { path: leads, autorename: false });   // already there: harmless 409
    const stampL = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    // named after the person: "2026-12-03 20-46 Ana Smith (Minor Figures) - hello.md"
    const fm = k => ((text.match(new RegExp('^' + k + ': "(.*)"$', 'm')) || [])[1] || '');
    const tidy = v => v.replace(/[\\/:*?"<>|#%{}~&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const who = tidy(fm('name')), biz = tidy(fm('business'));
    const label = [who || (code ? code.toLowerCase() : 'someone'), biz && biz !== who ? `(${biz})` : ''].filter(Boolean).join(' ');
    const pathL = `${leads}/_inbox/${stampL.slice(0, 10)} ${stampL.slice(11)} ${label} - ${form}.md`;
    const upL = await fetch('https://content.dropboxapi.com/2/files/upload', {
      method: 'POST', redirect: 'manual',
      headers: { authorization: 'Bearer ' + t, 'content-type': 'application/octet-stream',
        'dropbox-api-arg': JSON.stringify({ path: pathL, mode: 'add', autorename: true, mute: false })
          .replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) },
      body: new TextEncoder().encode(text),
    });
    if (!upL.ok) return answer(502, { error: 'could not save' }, origin);
    await alert(env, pathL, text, form);
    return answer(200, { ok: true, saved: 'LEADS/_inbox/' + pathL.split('/').pop() }, origin);
  }

  const now = new Date();
  const stamp = now.toISOString().replace(/[:T]/g, '-').slice(0, 16);   // 2026-12-03-19-30
  let path = `${m.path_display}/_inbox/${form}-${stamp}.md`;

  if (job.profile === true) {
    // the client's profile: profile.md at the top of their folder; an earlier one is kept with its date
    const cur = `${m.path_display}/profile.md`;
    const had = await api('files/get_metadata', { path: cur });
    if (had.ok) {
      const old = await had.json();
      const day = String(old.server_modified || now.toISOString()).slice(0, 10);
      await api('files/move_v2', { from_path: cur, to_path: `${m.path_display}/profile-${day}.md`, autorename: true });
    }
    path = cur;
  } else if (project) {
    // the brief joins the project whose web address is <project>; if there's none yet, a project is made with that
    // name (normally Enrico makes it first on /studio/links). Numbering rules: src/projects.js
    const { kinds } = await settings(env, origin);
    const mine = projects(await listAll(env, m.path_display) || [], kinds);
    let p = mine.find(x => x.slug === project);
    let fresh = false;
    if (!p) {
      const { code: CODE } = await clientCode(env, m);
      const made = await makeProject(env, m, CODE, kinds, { name: project, mon: MONTHS[now.getUTCMonth()], yy: String(now.getUTCFullYear()).slice(2) });
      if (!made.ok) return answer(502, { error: 'could not make the project folder' }, origin);
      p = { path: made.path }; fresh = true;
    }
    const had = !fresh && (await api('files/get_metadata', { path: `${p.path}/${form}.md` })).ok;
    path = `${p.path}/${had ? `${form}-${stamp}` : form}.md`;
  }

  const up = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST', redirect: 'manual',
    headers: { authorization: 'Bearer ' + t, 'content-type': 'application/octet-stream',
      'dropbox-api-arg': JSON.stringify({ path, mode: 'add', autorename: true, mute: false })
        .replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) },
    body: new TextEncoder().encode(text),
  });
  if (!up.ok) return answer(502, { error: 'could not save' }, origin);
  await alert(env, path, text, form);
  return answer(200, { ok: true, saved: path.split('/').slice(-2).join('/') }, origin);
}
