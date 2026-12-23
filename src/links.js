// /studio/links - Enrico's private link page. Locked with the Cloudflare secret STUDIO_KEY (typed once per browser,
// remembered a year). After the domain move, Cloudflare Access can guard /studio/links instead.
// What it does: every client folder in CLIENTS_ROOT with Open / Copy link / Copy message for each of their pages;
// new clients (folder + code.txt, a lead file moved in); new projects with the number built for you (src/projects.js);
// a how-to. Kinds of work and message wording: /admin/ > Settings > Client links (static/client-settings.json).

import { page, esc } from './studio.js';
import { hash, isOwner, ownerCookie } from './owner.js';
import { passcode } from './gate.js';
import { clientSigninMode } from './client-mode.js';
import { settings, projects, listAll, api, writeText, readText, clientCode, makeProject, clientSlug, MONTHS } from './projects.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const okSlug = s => /^[a-z0-9-]{1,40}$/.test(s);
const dbxLink = path => 'https://www.dropbox.com/home' + path.split('/').map(encodeURIComponent).join('/');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// access.json (src/client-access.js reads it on every request): who can sign in. Never delete: removing sets revokedAt;
// every change first keeps the previous file in _access-history/.
async function readAccess(env, folder, entries) {
  if (entries && !entries.some(e => e['.tag'] === 'file' && e.name === 'access.json')) return { doc: null, emails: [] };
  const text = await readText(env, folder + '/access.json');
  if (text === null) return { doc: null, emails: [] };
  try { const doc = JSON.parse(text); const list = Array.isArray(doc && doc.assignedEmails) ? doc.assignedEmails : [];
    return { doc, text, emails: list.filter(e => e && e.revokedAt === null).map(e => String(e.email)) }; }
  catch (e) { return { doc: null, text, emails: [], broken: true }; }
}
async function changeAccess(env, folder, add, remove) {
  const cur = await readAccess(env, folder, null);
  if (cur.broken) return { error: 'access.json in Dropbox is not readable: fix or rename it first' };
  const doc = cur.doc && cur.doc.version === 1 && Array.isArray(cur.doc.assignedEmails) ? cur.doc : { version: 1, assignedEmails: [] };
  const now = new Date().toISOString();
  const norm = v => String(v || '').trim().toLowerCase();
  if (add) {
    const email = norm(add);
    if (!EMAIL.test(email) || email.length > 254) return { error: 'That does not look like an email address' };
    if (doc.assignedEmails.some(e => norm(e.email) === email && e.revokedAt === null)) return { error: email + ' can already sign in' };
    doc.assignedEmails.push({ email, assignedAt: now, revokedAt: null });
  }
  if (remove) {
    const email = norm(remove), e = doc.assignedEmails.find(x => norm(x.email) === email && x.revokedAt === null);
    if (!e) return { error: email + ' is not on the list' };
    e.revokedAt = now;
  }
  if (cur.text) await writeText(env, folder + '/_access-history/access-' + now.replace(/[:.]/g, '-') + '.json', cur.text, false);
  const r = await writeText(env, folder + '/access.json', JSON.stringify(doc, null, 2) + '\n', true);
  if (!r.ok) return { error: 'Dropbox said no' };
  return { ok: true, emails: doc.assignedEmails.filter(e => e.revokedAt === null).map(e => e.email) };
}

export async function links(request, env, url) {
  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  if (!env.STUDIO_KEY) return page('Clients', '<p class="st-empty" style="padding:20vh 0">Add a secret called STUDIO_KEY to the cardopoli worker in Cloudflare (your passcode for this page), then reload.</p>');
  const want = await hash(env.STUDIO_KEY);
  const ok = await isOwner(request, env);
  const doing = url.searchParams.get('do');

  // ---- passcode
  if (request.method === 'POST' && doing === 'login') {
    const key = (await request.formData()).get('key') || '';
    if (await hash(key) !== want) return Response.redirect(url.origin + '/studio/links?wrong', 303);
    return new Response(null, { status: 303, headers: { location: '/studio/links',
      'set-cookie': ownerCookie(want) } });
  }
  if (!ok) return page('Sign in', `<form method="post" action="/studio/links?do=login" class="lk-login">
    <h1>Clients</h1><p class="st-meta">${url.searchParams.has('wrong') ? 'Wrong passcode, try again.' : 'Sign in with your passcode.'}</p>
    <input type="password" name="key" autofocus autocomplete="current-password" aria-label="Passcode"><button class="btn primary">Sign in</button></form>`, STYLE);

  const set = await settings(env, url.origin);
  const folders = (await listAll(env, root) || []).filter(e => e['.tag'] === 'folder');
  const clients = folders.filter(e => !/^[_.]/.test(e.name) && e.name.toUpperCase() !== 'LEADS').sort((a, b) => a.name.localeCompare(b.name));
  const bySlug = s => clients.find(c => clientSlug(c.name) === s);
  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};

  // ---- one client: code and projects (loaded when the client is opened)
  if (doing === 'client') {
    const c = bySlug((url.searchParams.get('c') || '').toLowerCase());
    if (!c) return json({ error: 'No such client' }, 404);
    const { code, set: codeSet } = await clientCode(env, c);
    const entries = await listAll(env, c.path_display);
    if (!entries) return json({ error: 'Could not read client folder' }, 502);
    const list = projects(entries, set.kinds).reverse();
    const profile = documents(entries, 'profile');
    const rows = await Promise.all(list.map(async p => {
      const delivered = await listAll(env, p.path + '/deliverables');
      return { folder: p.folder, slug: p.slug, title: p.title, when: p.when, mon: p.mon, yy: p.yy, nn: p.nn, dropbox: dbxLink(p.path),
        briefs: documents(await listAll(env, p.path), 'brief'), delivered: delivered ? delivered.length : null };
    }));
    const signinMode=clientSigninMode(env,clientSlug(c.name));
    // Addresses that can sign in (owner page only). Missing or unreadable access.json means none.
    const { emails } = await readAccess(env, c.path_display, entries);
    return json({ code, codeSet, signinMode, emails, passcode: signinMode==='passcode'?await passcode(env,clientSlug(c.name)):'', dropbox: dbxLink(c.path_display), profile, projects: rows });
  }

  // Owner-only preview: resolve the document from actual Dropbox entries.
  if (doing === 'document' && request.method === 'GET') {
    const c = bySlug(url.searchParams.get('c') || '');
    if (!c) return json({error:'No such client'}, 404);
    const project = url.searchParams.get('p');
    const entries = await listAll(env, c.path_display);
    if (!entries) return json({error:'Could not read client folder'}, 502);
    const p = project ? projects(entries, set.kinds).find(x => x.slug === project) : null;
    if (project && !p) return json({error:'No such project'}, 404);
    const folder = p ? p.path : c.path_display;
    const docs = documents(p ? await listAll(env, folder) : entries, p ? 'brief' : 'profile');
    if (docs === null) return json({error:'Could not read document list'}, 502);
    const name = url.searchParams.get('name');
    if (!docs.some(d => d.name === name)) return json({error:'Document not found'}, 404);
    const text = await readText(env, folder + '/' + name);
    if (text === null) return json({error:'Could not read document'}, 502);
    return json({text});
  }

  // ---- who can sign in: add or remove one address
  if (request.method === 'POST' && doing === 'access') {
    const c = bySlug(String(body.client || ''));
    if (!c) return json({ error: 'No such client' }, 404);
    const r = await changeAccess(env, c.path_display, body.add, body.remove);
    return r.ok ? json(r) : json(r, 400);
  }

  // ---- read one enquiry (only files in LEADS/_inbox)
  if (doing === 'lead' && request.method === 'GET') {
    const path = String(url.searchParams.get('path') || '');
    if (!path.startsWith(`${root}/LEADS/_inbox/`) || path.includes('/../') || !path.endsWith('.md') || path.slice(`${root}/LEADS/_inbox/`.length).includes('/'))
      return json({ error: 'Not an enquiry' }, 400);
    const text = await readText(env, path);
    return text === null ? json({ error: 'Could not read the enquiry' }, 502) : json({ text });
  }

  // ---- set a client's code
  if (request.method === 'POST' && doing === 'code') {
    const c = bySlug(String(body.client || ''));
    const code = String(body.code || '').trim().toUpperCase();
    if (!c) return json({ error: 'No such client' }, 404);
    if (!/^[A-Z0-9]{2,8}$/.test(code)) return json({ error: 'Code: 2 to 8 letters or numbers' }, 400);
    const clash = await taken(env, clients.filter(x => x !== c), code);
    if (clash) return json({ error: `${code} is already ${clash}'s code` }, 409);
    const r = await writeText(env, `${c.path_display}/code.txt`, code + '\n', true);
    return r.ok ? json({ ok: true, code }) : json({ error: 'Dropbox said no' }, 502);
  }

  // ---- make a project
  if (request.method === 'POST' && doing === 'project') {
    const c = bySlug(String(body.client || ''));
    if (!c) return json({ error: 'No such client' }, 404);
    const { code, set: codeSet } = await clientCode(env, c);
    if (!codeSet) return json({ error: 'Give this client a code first' }, 400);
    const made = await makeProject(env, c, code, set.kinds, body);
    return made.ok ? json(made) : json(made, 400);
  }

  // ---- make a client (folder, code.txt, lead files moved in)
  if (request.method === 'POST' && doing === 'new') {
    const name = String(body.name || '').trim().replace(/\s+/g, ' ').toUpperCase();
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 -]{0,39}$/.test(name)) return json({ error: 'Name: letters, numbers, spaces and hyphens only' }, 400);
    if (!/^[A-Z0-9]{2,8}$/.test(code)) return json({ error: 'Code: 2 to 8 letters or numbers' }, 400);
    if (clients.some(c => c.name.toUpperCase() === name)) return json({ error: `${name} is already there` }, 409);
    const clash = await taken(env, clients, code);
    if (clash) return json({ error: `${code} is already ${clash}'s code` }, 409);
    const path = `${root}/${name}`;
    const r = await api(env, 'files/create_folder_v2', { path, autorename: false });
    if (!r.ok) return json({ error: 'Dropbox would not make the folder' }, 502);
    await writeText(env, `${path}/code.txt`, code + '\n', true);
    const email = String(body.email || '').trim();
    const access = email ? await changeAccess(env, path, email, null) : null;
    const moved = [];
    for (const lead of [].concat(body.leads || []).slice(0, 10)) {
      if (!String(lead).startsWith(`${root}/LEADS/_inbox/`) || lead.includes('/../')) continue;
      const m = await api(env, 'files/move_v2', { from_path: lead, to_path: `${path}/lead ${lead.split('/').pop()}`, autorename: true });
      if (m.ok) moved.push(lead.split('/').pop());
    }
    return json({ ok: true, name, slug: clientSlug(name), moved, accessError: access && access.error || '' });
  }

  // ---- the page: everything is drawn in the browser from LK (below); client details load on demand
  const leads = ((await listAll(env, `${root}/LEADS/_inbox`)) || []).filter(e => e['.tag'] === 'file' && e.name.endsWith('.md'))
    .sort((a, b) => b.name.localeCompare(a.name)).slice(0, 15)
    .map(l => { const m = l.name.match(/^(\d{4}-\d{2}-\d{2}) [\d-]+ (.+?)(?: \((.+)\))? - (\w+)\.md$/) || [];
      return { path: l.path_display, day: m[1] || '', who: m[2] || l.name.replace(/\.md$/, ''), biz: m[3] || '', form: m[4] || '' }; });
  const data = {
    origin: url.origin, msg: set.messages, kinds: set.kinds, months: MONTHS, now: { m: new Date().getUTCMonth(), yy: new Date().getUTCFullYear() % 100 },
    dropbox: dbxLink(root), leadsFolder: dbxLink(`${root}/LEADS/_inbox`), leads,
    clients: await Promise.all(clients.map(async c => {
      const entries = await listAll(env, c.path_display) || [];
      const { emails } = await readAccess(env, c.path_display, entries);
      const list = projects(entries, set.kinds);
      // each project's step for the All projects list: 0 brief, 1 in progress, 2 finished files
      const steps = await Promise.all(list.map(async p => {
        const [inside, done] = await Promise.all([listAll(env, p.path), listAll(env, p.path + '/deliverables')]);
        const brief = !!inside && inside.some(e => e['.tag'] === 'file' && /^brief(-.+)?\.md$/.test(e.name));
        return !brief ? 0 : done && done.length ? 2 : 1;
      }));
      return { name: c.name, slug: clientSlug(c.name), ok: okSlug(clientSlug(c.name)), signin: emails.length,
        about: entries.some(e => e['.tag'] === 'file' && e.name === 'profile.md'), projects: list.length,
        list: list.map((p, i) => ({ slug: p.slug, title: p.title, when: p.when, order: p.order, step: steps[i] })) };
    })),
  };
  return page('Clients', `<div id="app"></div>${GUIDE}
    <script>window.LK=${JSON.stringify(data).replace(/</g, '\\u003c')};</script><script>${SCRIPT}</script><script src="/js/client-board.js?v=20261223-board" defer></script>`, STYLE);
}

// Current file and dated submissions; null means Dropbox could not be read.
function documents(entries, type) {
  if (!entries) return null;
  return entries.filter(e => e['.tag'] === 'file' && (e.name === type + '.md' || (e.name.startsWith(type + '-') && e.name.endsWith('.md'))))
    .map(e => ({name:e.name, modified:e.server_modified || ''}))
    .sort((a,b) => (type === 'profile' ? Number(b.name === 'profile.md') - Number(a.name === 'profile.md') : 0) || b.modified.localeCompare(a.modified) || b.name.localeCompare(a.name));
}

// another client already using this code? (reads each code.txt; only when saving a code)
async function taken(env, others, code) {
  const found = await Promise.all(others.map(async c => ((await clientCode(env, c)).code === code ? c.name : null)));
  return found.find(Boolean) || null;
}

const GUIDE = `<dialog id="help"><div class="hd"><h2>Help</h2><button class="btn" data-close>Close</button></div>
<h3>New client</h3><ol>
<li>An enquiry arrives under <b>Enquiries</b> (in Dropbox: 04_CLIENTS › LEADS › _inbox). <b>Read</b> opens it here.</li>
<li><b>Make client</b>: full name, their email address (how they sign in) and a short code for project numbers and invoices.</li>
<li>On their page, <b>About them</b> › <b>Copy link</b>, and send it. Their answers arrive as profile.md; <b>View answers</b> lays them out.</li></ol>
<h3>Each job</h3><ol>
<li><b>+ New project</b>: kind of work, the month, a name if you have one.</li>
<li>The project shows its steps (Brief › In progress › Finished files) and one <b>Next</b> button: copy the brief link, or fill the brief in yourself on a call.</li>
<li>Put the finished files in <b>Finished files in Dropbox</b>. Subfolders (Photos, Video…) become sections on their page.</li>
<li><b>Copy files link</b> and send it. Adding or removing files later updates their page by itself.</li></ol>
<h3>Good to know</h3><ul>
<li><b>Sign-in</b> › <b>Change</b> adds or removes an email address. Removing stops access at once; every change is kept in Dropbox.</li>
<li><b>Client view</b> shows their page as they see it. The dashed line marked "Only you see this" is yours alone.</li>
<li>Message wording and kinds of work: <b>Admin</b> (/admin/) › Settings › Client links.</li>
<li>Don't rename a project folder after sending its links: the address comes from the folder name.</li></ul>
</dialog>`;

const STYLE = `<style>
:root{--ink:#111;--dim:#6b6b6b;--line:#e6e6e6;--soft:#f6f6f4;--ok:#1f7a3a;--bad:#b3261e}
#app{width:100%;max-width:860px;margin:0 auto 96px;box-sizing:border-box}
.lk-login{max-width:320px;margin:20vh auto}.lk-login h1{font:500 22px/1.3 var(--cp-font);margin:0}
.btn,a.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 16px;border-radius:8px;border:1px solid #cfcfcf;background:var(--owner-control,#fff);color:var(--ink);font:500 14px/1 var(--cp-font);cursor:pointer;text-decoration:none!important;white-space:nowrap;transition:background .15s,border-color .15s}
.btn:hover{border-color:var(--ink);filter:brightness(.95)}.btn:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.btn.primary{background:var(--ink);border-color:var(--ink);color:#fff}.btn.primary:hover{background:#333}
.btn.small{min-height:32px;padding:0 12px;font-size:13px}.btn:disabled{opacity:.35;cursor:not-allowed}
.btn.done{background:var(--ok)!important;border-color:var(--ok)!important;color:#fff!important}
.lk-login button{margin-top:10px}
input.f,select.f,.lk-login input{font:inherit;font-size:15px;min-height:40px;padding:0 12px;border:1px solid #cfcfcf;border-radius:8px;background:var(--owner-control,#fff);color:var(--ink);box-sizing:border-box}
.lk-login input{width:100%}input.f:focus,select.f:focus{outline:2px solid var(--ink);outline-offset:0;border-color:var(--ink)}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 24px}
.top h1{font:500 26px/1.2 var(--cp-font);margin:0}.top .acts{display:flex;flex-wrap:wrap;gap:8px}
.crumb{margin:4px 0 18px}
.sub{color:var(--dim);margin:4px 0 0;font-size:14px}
.badge{display:inline-block;font:500 12px/1 var(--cp-font);letter-spacing:.04em;padding:5px 8px;border-radius:6px;background:var(--soft);border:1px solid var(--line);color:var(--ink);vertical-align:middle}
.badge.warn{background:#fff6e5;border-color:#f0d9a8}
h2.sec{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:36px 0 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}
h2.sec .btn{letter-spacing:0;text-transform:none}
.card{border:1px solid var(--line);border-radius:12px;background:var(--owner-control,#fff);padding:16px 18px;margin:0 0 12px}
.card h3{font:500 17px/1.3 var(--cp-font);margin:0}.card .meta{font-size:13px;color:var(--dim);margin:4px 0 0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}
.line{display:flex;flex-wrap:wrap;align-items:center;gap:8px 8px;padding:12px 0;border-top:1px solid var(--line)}.card>.line:first-child{border-top:0;padding-top:0}.card .meta+.line{margin-top:12px}
.line .what{flex:1 1 180px;min-width:0}.line .what b{display:block;font-weight:500}.line .what small{display:block;color:var(--dim);font-size:12px;margin-top:2px}
.list{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--owner-control,#fff)}
.list a.row,.list .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none}
.list .row:first-child{border-top:0}.list a.row:hover{background:var(--soft)}.list a.row .go{color:var(--dim);font-size:18px}
.list .row .who b{font-weight:500}.list .row .who small{display:block;color:var(--dim);font-size:12px;margin-top:2px}
.search{width:100%;margin:0 0 12px}
.empty{color:var(--dim);padding:16px 0}
.panel{border:1px solid var(--ink);border-radius:12px;padding:18px;margin:0 0 16px;background:var(--owner-control,#fff)}
.panel h3{font:500 17px/1.3 var(--cp-font);margin:0 0 14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.grid label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--dim)}.grid .wide{grid-column:1/-1}
.preview{margin:16px 0 4px;padding:12px 14px;background:var(--soft);border-radius:8px;font:500 15px/1.3 var(--cp-font);word-break:break-all}.preview small{display:block;font:400 12px/1.4 var(--cp-font);color:var(--dim);margin-bottom:4px}
.pacts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px}.note{font-size:13px;color:var(--dim)}.note.bad{color:var(--bad)}
dialog#help{max-width:640px;width:calc(100% - 32px);border:0;border-radius:14px;padding:22px 26px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
dialog#help::backdrop{background:rgba(0,0,0,.35)}dialog .hd{display:flex;justify-content:space-between;align-items:center}dialog h2{font:500 22px/1.2 var(--cp-font);margin:0}
dialog h3{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:22px 0 8px}dialog li{margin:0 0 6px;line-height:1.45}dialog ol,dialog ul{padding-left:20px;margin:0}
.how{display:grid;grid-template-columns:1fr 1fr;gap:28px;border:1px solid var(--line);border-radius:12px;background:var(--soft);padding:18px 20px;margin:0 0 24px}
.how h2{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:0 0 12px}
.how ol{list-style:none;padding:0;margin:0}.how li{display:flex;gap:10px;align-items:flex-start;margin:0 0 10px;line-height:1.45;font-size:14px}
.how .keep{font-size:13px;color:var(--dim);margin:12px 0 0;line-height:1.45}
.n{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:50%;background:var(--ink);color:#fff;font:500 11px/1 var(--cp-font);margin-right:8px;vertical-align:1px}
.how .n{margin:1px 0 0}.n.inv{background:var(--owner-control,#fff);color:var(--ink)}
@media(max-width:640px){.how{grid-template-columns:1fr;gap:16px}.grid{grid-template-columns:1fr}.line .what{flex-basis:100%}.line .btn{flex:1;padding:0 8px}.top h1{font-size:22px}}
.doc-panel{border-top:1px solid var(--line);padding:14px 0}.doc-top{display:flex;justify-content:space-between;align-items:center;gap:12px}.doc-top small{display:block;color:var(--dim);font-size:12px;margin-top:4px}.doc-content{padding:14px 0}.doc-content label{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px}.doc-text{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.6;background:var(--owner-panel,#fff);color:var(--owner-ink,#111);border:1px solid var(--owner-line,#e6e6e6);padding:16px;border-radius:8px;max-height:60vh;overflow:auto}.doc-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:0 0 12px}.doc-views{display:inline-flex;gap:0}.doc-views .btn{border-radius:0}.doc-views .btn:first-child{border-radius:8px 0 0 8px}.doc-views .btn:last-child{border-radius:0 8px 8px 0;margin-left:-1px}.doc-views .btn.on{background:var(--owner-ink,#111);color:var(--owner-panel,#fff);border-color:var(--owner-ink,#111)}.doc-board{color:var(--owner-ink,#111)}.cb-board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row dense;gap:12px}.cb-head,.cb-card.wide{grid-column:1/-1}.cb-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 14px;padding:2px 0 4px}.cb-head b{font:500 22px/1.2 var(--cp-font)}.cb-head span,.cb-head small{color:var(--dim);font-size:13px}.cb-card{background:var(--owner-panel,#fff);border:1px solid var(--owner-line,#e6e6e6);border-radius:8px;padding:14px 16px;min-width:0}.cb-card h4{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:0 0 12px}.cb-q{margin:0 0 14px}.cb-q:last-child{margin:0}.cb-label{display:block;font-size:12px;color:var(--dim);margin:0 0 4px}.cb-long,.cb-short{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}.cb-long{max-width:72ch}.cb-link{color:inherit;overflow-wrap:anywhere}.cb-chips{display:flex;flex-wrap:wrap;gap:6px}.cb-chip{border:1px solid var(--owner-line,#ddd);border-radius:999px;padding:5px 11px;font-size:13px}.cb-swatches{display:flex;flex-wrap:wrap;gap:10px}.cb-swatch{display:flex;flex-direction:column;gap:4px;font-size:11px;color:var(--dim)}.cb-colour{display:block;width:64px;height:64px;border-radius:6px;border:1px solid var(--owner-line,#ddd)}.cb-swatches.avoid .cb-colour{width:36px;height:36px;opacity:.85;background-image:linear-gradient(to top right,transparent calc(50% - 1px),var(--owner-panel,#fff) 50%,transparent calc(50% + 1px))!important}.cb-rate{display:grid;gap:12px}.cb-rate h5{font:500 11px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}.cb-rate-group.no{opacity:.55}.cb-specimen{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;padding:6px 0;border-top:1px solid var(--owner-line,#eee)}.cb-sample{font-size:24px;line-height:1.2}.cb-rate-group.no .cb-sample{text-decoration:line-through;text-decoration-thickness:1px}.cb-specimen small{color:var(--dim);font-size:12px}.cb-specimen img{width:120px;height:90px;object-fit:cover;border-radius:4px}.cb-links{display:grid;gap:8px}.cb-ref{border:1px solid var(--owner-line,#eee);border-radius:6px;padding:10px 12px}.cb-ref small{display:block;color:var(--dim);margin-top:4px;font-size:12px}.cb-empty{color:var(--dim)}@media (max-width:700px){.cb-board{grid-template-columns:1fr}}.share-doc{margin:0 0 10px}.share-doc summary{cursor:pointer;color:var(--dim);font-size:13px;padding:6px 0}.share-doc .line{border:0}

/* Client management: information, actions, then communication. */
.line-card{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:14px 18px}.line-card .what{flex:1 1 220px;min-width:0}.line-card .what b{display:block;font-weight:500}.line-card .what small{display:block;color:var(--dim);font-size:13px;margin-top:3px}.line-card .full{flex:1 1 100%}.line-card .full:empty{display:none}
.row-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.row-acts>a:not(.btn),.more a,.foot a{color:var(--dim);font-size:13px;text-decoration:underline;text-underline-offset:3px}
.warn{color:#a35f00;font-weight:500}.sec-row{display:flex;justify-content:space-between;align-items:center;margin:28px 0 12px}.sec-row .sec{margin:0}
.project{padding:16px 18px}.proj-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.proj-head h3{margin:0}
.steps{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:14px 0}.steps li{font-size:13px;padding:5px 11px;border-radius:999px;border:1px solid var(--line);color:var(--dim)}.steps li.done{color:var(--ok);border-color:currentColor}.steps li.now{color:var(--owner-panel,#fff);background:var(--ink);border-color:var(--ink)}
.next{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:12px 0;border-top:1px solid var(--line)}.next-label{font:500 11px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}.next .note a{color:inherit}
.more{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin:4px 0 0;padding-top:10px;border-top:1px solid var(--line)}
.linkish{background:none;border:0;padding:0;font:inherit;font-size:13px;color:var(--dim);text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:24px}.linkish:hover,.more a:hover,.foot a:hover{color:var(--ink)}
.foot{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin:28px 0}.foot .btn{margin-left:auto}
.lead .row{border-top:1px solid var(--line)}.lead:first-child .row{border-top:0}.lead-board{padding:0 18px 16px}
.step-word{font-size:13px;color:var(--dim)}.project.flash{outline:2px solid var(--ink);outline-offset:2px}
.acc{display:grid;gap:8px;margin-top:6px}.acc-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.acc-row input{flex:1 1 220px}
@media(max-width:640px){.foot .btn{margin-left:0}.next .btn{flex:1 1 100%}}
.card.doc-panel{border:1px solid var(--owner-line,var(--line));padding:16px 18px}.card.line-card.doc-panel{padding:14px 18px}
.crumb{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;font-size:14px;margin:0 0 14px}.crumb [aria-current],.crumb>span[aria-hidden]{color:var(--dim)}
.jump{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px;position:sticky;top:0;z-index:2;background:var(--owner-bg,#fff);padding:8px 0;border-bottom:1px solid var(--line)}.jump a{font-size:13px;padding:6px 10px;min-height:20px;border:1px solid var(--line);border-radius:999px;color:var(--ink);text-decoration:none}.jump a:hover{border-color:var(--ink)}
.status{padding:6px 18px}.st-row{display:grid;grid-template-columns:14px minmax(110px,180px) 1fr;gap:10px;align-items:baseline;padding:10px 0;border-top:1px solid var(--line);color:var(--ink);text-decoration:none}.st-row:first-child{border-top:0}.st-row:hover b{text-decoration:underline}.st-row span:last-child{color:var(--dim);font-size:14px}.st-dot{width:9px;height:9px;border-radius:50%;background:var(--ok)}.st-row.todo .st-dot{background:#c77c02}.st-row.todo span:last-child{color:var(--ink)}
.share-how{margin:0 0 8px}.project-card.flash{outline:2px solid var(--ink);outline-offset:2px}
@media(max-width:640px){.st-row{grid-template-columns:14px 1fr}.st-row span:last-child{grid-column:2}}
.client-section{padding:16px 18px}
.client-section>.doc-panel:first-child,.client-section>.manage-row:first-child{border-top:0;padding-top:0}
.client-section .doc-top{align-items:flex-start}.doc-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.doc-status{font-weight:500;margin-top:8px!important;color:var(--ink)!important}
.project-ref{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:12px 0 16px}
.project-number{overflow-wrap:anywhere;font:12px/1.5 var(--cp-mono,monospace)}
.project-ref .btn{margin-left:auto}
.share-section{border-top:1px solid var(--line);margin:0;padding:10px 0}
.share-section summary{cursor:pointer;color:var(--ink);font-size:14px;font-weight:500;padding:5px 0}
.share-inner{padding:8px 0 0}
.share-item{padding:12px;background:var(--soft);border-radius:8px;margin:8px 0}
.share-item .note,.passcode-row .note{margin:4px 0 8px}
.share-url{font:12px/1.5 var(--cp-mono,monospace);overflow-wrap:anywhere;color:var(--dim)}
.share-item .pacts{margin-top:10px}
.share-item .btn{white-space:normal;text-align:left;min-height:36px;padding:7px 12px}
.passcode-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding:8px 0}
.client-footer{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin:24px 0;color:var(--dim)}
.client-footer a,.crumb a{color:inherit;text-decoration:underline;text-underline-offset:3px}
@media(max-width:640px){.project-ref .btn{margin-left:0}.client-section .doc-top{flex-wrap:wrap}.client-section .doc-top .btn{flex:none}.manage-row .btn{flex:initial}.client-section .share-item .btn{width:100%}}

.project-section-head,.project-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.project-section-head{margin:24px 0 12px}.project-section-head .sec{margin:0}.project-card-head{align-items:flex-start;margin-bottom:10px}.project-card-head h3{margin-top:0}.project-card-head .sub{margin-bottom:0}.project-card-head>.btn{flex:none}.project-ref{overflow-wrap:anywhere}
@media(max-width:640px){.project-card-head,.project-section-head{align-items:flex-start}.project-card-head>.btn{margin-left:auto}.project-section-head>.btn{margin-left:auto}}
</style>`;

const SCRIPT = `(()=>{const L=LK,$=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],app=$('#app');
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fill=(t,o)=>t.replace(/\\{(\\w+)\\}/g,(m,k)=>o[k]??m);
const nice=n=>n.toLowerCase().replace(/(^|[\\s-])\\S/g,c=>c.toUpperCase());
const first=n=>nice(n.split(' ')[0]);
const day=iso=>{const d=new Date(iso);return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};
const post=(d,b)=>fetch('/studio/links?do='+d,{method:'POST',redirect:'manual',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
const slug=s=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
document.addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(b){navigator.clipboard.writeText(b.dataset.copy).then(()=>{const t=b.textContent;b.textContent='Copied ✓';b.classList.add('done');setTimeout(()=>{b.textContent=t;b.classList.remove('done')},1500)})}
  if(e.target.closest('[data-help]'))$('#help').showModal();if(e.target.closest('[data-close]'))$('#help').close()});
// A client's answers (questionnaire or a brief), read only: the toggle shows a board, Text shows the file.
function answers(docs,c,project){
  const options=(docs||[]).map(d=>'<option value="'+h(d.name)+'">'+h(d.name+(d.modified?' · '+d.modified.slice(0,10):''))+'</option>').join('');
  if(!options)return '';
  return '<div class="doc-content" hidden><div class="doc-bar"><label>Version <select class="f doc-select">'+options+'</select></label><span class="doc-views" role="group" aria-label="Show as"><button class="btn small on" data-doc-view="board" aria-pressed="true">Board</button><button class="btn small" data-doc-view="text" aria-pressed="false">Text</button></span></div><div class="doc-board" data-form="'+(project?'brief':'profile')+'"></div><pre class="doc-text" hidden data-client="'+h(c.slug)+'" data-project="'+h(project||'')+'"></pre></div>';
}
const viewBtn='<button class="btn small" data-doc-toggle aria-expanded="false">View answers</button>';
async function loadDocument(panel){
  const out=$('.doc-text',panel), select=$('.doc-select',panel);out.textContent='Loading…';
  try{const q=new URLSearchParams({do:'document',c:out.dataset.client,p:out.dataset.project,name:select.value});const board=$('.doc-board',panel);board.textContent='Loading…';const r=await fetch('/studio/links?'+q,{redirect:'manual'});const data=await r.json();out.textContent=data.error||data.text||'Empty document.';
    if(data.text&&window.ClientBoard)ClientBoard.render(board,data.text,board.dataset.form);else board.textContent=data.error||'Empty document.';}catch(e){out.textContent='Could not load the document. Try again.';$('.doc-board',panel).textContent=out.textContent;}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-doc-toggle]');if(!b)return;const panel=b.closest('.doc-panel'),content=$('.doc-content',panel);content.hidden=!content.hidden;b.setAttribute('aria-expanded',String(!content.hidden));b.textContent=content.hidden?(b.dataset.label||'View answers'):'Hide answers';if(!content.hidden)loadDocument(panel)});
document.addEventListener('change',e=>{if(e.target.matches('.doc-select'))loadDocument(e.target.closest('.doc-panel'))});
// Board (read-only visual) or the plain text of the same file.
document.addEventListener('click',e=>{const b=e.target.closest('[data-doc-view]');if(!b)return;const panel=b.closest('.doc-panel'),text=b.dataset.docView==='text';
  $('.doc-board',panel).hidden=text;$('.doc-text',panel).hidden=!text;$$('[data-doc-view]',panel).forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))})});
// ---------- How it works: the same steps as the pages
const HOW='<div class="how"><div><h2>Once per client</h2><ol>'
 +'<li><span class="n">1</span><span>An enquiry arrives under <b>Enquiries</b>. <b>Read</b> it here.</span></li>'
 +'<li><span class="n">2</span><span><b>Make client</b> with their email address: that is how they sign in.</span></li>'
 +'<li><span class="n">3</span><span><b>About them</b> › <b>Copy link</b> and send it. They fill it in once.</span></li></ol></div>'
 +'<div><h2>Every job</h2><ol start="4">'
 +'<li><span class="n">4</span><span><b>+ New project</b>. The name can wait.</span></li>'
 +'<li><span class="n">5</span><span>Each project shows <b>Next</b>: copy the brief link, or fill the brief in yourself on a call.</span></li>'
 +'<li><span class="n">6</span><span>Put the finished files in <b>Finished files in Dropbox</b>.</span></li>'
 +'<li><span class="n">7</span><span><b>Copy files link</b> and send it. Done.</span></li></ol></div></div>';

// ---------- Clients
function home(){document.title='Clients · cardopoli';
  const state=c=>!c.signin?'<span class="warn">No sign-in email</span>':!c.about?'About them: not answered':c.projects+' project'+(c.projects===1?'':'s');
  const rows=L.clients.map(c=>c.ok?'<a class="row" href="#'+h(c.slug)+'"><span class="who"><b>'+h(nice(c.name))+'</b><small>'+state(c)+'</small></span><span class="go">›</span></a>'
    :'<div class="row"><span class="who"><b>'+h(c.name)+'</b><small>Rename this folder in Dropbox: letters, numbers, spaces and hyphens only</small></span></div>').join('');
  const leads=L.leads.map((l,i)=>'<div class="lead"><div class="row"><span class="who"><b>'+h(l.who)+'</b><small>'+h([l.biz,l.day&&day(l.day)].filter(Boolean).join(' · '))+'</small></span><span class="row-acts"><button class="btn small" data-read="'+i+'" aria-expanded="false">Read</button><button class="btn small primary" data-lead="'+i+'">Make client</button></span></div><div class="lead-board" hidden></div></div>').join('');
  app.innerHTML='<div class="top"><div><h1>Clients</h1></div><div class="acts"><button class="btn primary" id="nc">+ New client</button></div></div><div id="ncp"></div>'
   +(L.clients.length>8?'<input class="f search" type="search" placeholder="Search clients" aria-label="Search clients">':'')
   +'<div class="list" id="cl">'+(rows||'<div class="row empty">No clients yet. Press + New client.</div>')+'</div>'
   +allProjects()
   +'<h2 class="sec">Enquiries</h2>'+(leads?'<div class="list">'+leads+'</div>':'<p class="empty">No new enquiries.</p>')
   +'<details class="share-doc"><summary>How it works</summary>'+HOW+'</details>'
   +'<p class="foot"><a href="'+h(L.dropbox)+'" target="_blank" rel="noopener">Clients in Dropbox ↗</a><a href="'+h(L.leadsFolder)+'" target="_blank" rel="noopener">Enquiries in Dropbox ↗</a><button class="btn small" data-help>Help</button></p>';
  if($('.search'))$('.search').oninput=e=>{const q=e.target.value.toLowerCase().trim();$$('#cl .row').forEach(r=>r.hidden=q&&!r.textContent.toLowerCase().includes(q))};
  $('#nc').onclick=()=>newClient();$$('[data-lead]').forEach(b=>b.onclick=()=>newClient(L.leads[b.dataset.lead]));
  $$('[data-read]').forEach(b=>b.onclick=async()=>{const l=L.leads[b.dataset.read],box=b.closest('.lead').querySelector('.lead-board');
    box.hidden=!box.hidden;b.setAttribute('aria-expanded',String(!box.hidden));b.textContent=box.hidden?'Read':'Close';if(box.hidden||box.dataset.done)return;
    box.textContent='Loading…';const r=await leadText(l);if(r.error){box.textContent=r.error;return}box.dataset.done='1';
    const form=['start','hello','profile','brief'].includes(l.form)?l.form:'start';if(window.ClientBoard)ClientBoard.render(box,r.text,form);else box.textContent=r.text})}
// every project of every client, newest first; each opens its card on the client page
function allProjects(){
  const rows=[].concat(...L.clients.filter(c=>c.ok).map(c=>(c.list||[]).map(p=>Object.assign({client:c},p)))).sort((a,b)=>b.order-a.order);
  if(!rows.length)return '';
  const word=['<span class="warn">Brief</span>','In progress','Finished files'];
  return '<h2 class="sec">All projects</h2><div class="list">'+rows.map(p=>'<a class="row" href="#'+h(p.client.slug)+'/'+h(p.slug)+'"><span class="who"><b>'+h(p.title)+'</b><small>'+h(nice(p.client.name))+' · '+h(p.when)+'</small></span><span class="row-acts"><small class="step-word">'+word[p.step]+'</small><span class="go">›</span></span></a>').join('')+'</div>';
}
const leadText=l=>fetch('/studio/links?do=lead&path='+encodeURIComponent(l.path),{redirect:'manual'}).then(r=>r.json()).catch(()=>({error:'Could not read the enquiry'}));
function newClient(lead){const p=$('#ncp');const name=lead?nice(lead.who):'';
  p.innerHTML='<div class="panel"><h3>New client</h3><div class="grid"><label>Full name<input class="f" id="nm" maxlength="40" placeholder="e.g. Rosamond Martin" value="'+h(name)+'"></label>'
   +'<label>Email address (how they sign in)<input class="f" id="ml" type="email" maxlength="254" placeholder="their email"></label>'
   +'<label>Code (2-8 letters, goes on project numbers and invoices)<input class="f" id="cd" maxlength="8" placeholder="e.g. RMAR"></label>'
   +(L.leads.length?'<label>Their enquiry<select class="f" id="ld"><option value="">None</option>'+L.leads.map(l=>'<option value="'+h(l.path)+'"'+(lead&&l.path===lead.path?' selected':'')+'>'+h(l.who+(l.day?' · '+l.day:''))+'</option>').join('')+'</select></label>':'')+'</div>'
   +'<div class="pacts"><button class="btn primary" id="mk">Make client</button><button class="btn" id="cx">Cancel</button><span class="note" id="msg"></span></div></div>';
  const nm=$('#nm',p),cd=$('#cd',p),ml=$('#ml',p);const sug=()=>{if(cd.dataset.typed)return;const w=nm.value.toUpperCase().replace(/[^A-Z0-9 ]/g,'').split(' ').filter(Boolean);cd.value=w.length>1?w[0][0]+w[w.length-1].slice(0,3):(w[0]||'').slice(0,4)};
  sug();nm.oninput=sug;cd.oninput=()=>{cd.dataset.typed=1;cd.value=cd.value.toUpperCase()};nm.focus();
  if(lead)leadText(lead).then(r=>{const m=(r.text||'').split('\\n').find(x=>x.startsWith('email: '));if(m&&!ml.value){try{ml.value=JSON.parse(m.slice(7))}catch(e){}}});
  $('#cx',p).onclick=()=>p.innerHTML='';
  $('#mk',p).onclick=async()=>{const m=$('#msg',p);m.className='note';m.textContent='Making…';const ld=$('#ld',p);
    const r=await post('new',{name:nm.value,code:cd.value,email:ml.value,leads:ld&&ld.value?[ld.value]:[]});
    if(r.error){m.className='note bad';m.textContent=r.error;return}if(r.accessError)alert('Client made, but the email was not saved: '+r.accessError);location.href='/studio/links#'+r.slug;location.reload()};
  p.scrollIntoView({block:'start',behavior:'smooth'})}

// ---------- One client: sign-in, about them, projects. Each project: its steps and one Next button.
async function client(s){
  const c=L.clients.find(x=>x.slug===s);if(!c)return home();document.title=nice(c.name)+' · Clients';
  const crumb='<nav class="crumb" aria-label="Breadcrumb"><a href="#">‹ Clients</a><span aria-hidden="true">›</span><span aria-current="page">'+h(nice(c.name))+'</span></nav>';
  app.innerHTML=crumb+'<div class="top"><div><h1>'+h(nice(c.name))+'</h1><p class="sub">Loading…</p></div></div>';
  let r;
  try{const response=await fetch('/studio/links?do=client&c='+encodeURIComponent(s),{redirect:'manual'});r=await response.json();if(!response.ok&&!r.error)throw Error('Could not load client');}catch(e){if(location.hash.slice(1).split('/')[0]===s)$('.sub').textContent='Could not load this client. Reload to try again.';return;}
  if(location.hash.slice(1).split('/')[0]!==s)return;
  if(r.error){$('.sub').textContent=r.error;return}c.r=r;
  const base='/studio/'+s,link=L.origin+base,who=first(c.name),email=r.signinMode!=='passcode',emails=r.emails||[];
  const ext=(href,label,cls)=>'<a class="btn small'+(cls?' '+cls:'')+'" href="'+h(href)+'" target="_blank" rel="noopener">'+h(label)+' ↗</a>';
  const tiny=(href,label)=>'<a href="'+h(href)+'" target="_blank" rel="noopener">'+h(label)+' ↗</a>';
  const copy=(text,label,cls)=>'<button class="btn small'+(cls?' '+cls:'')+'" data-copy="'+h(text)+'">'+h(label)+'</button>';
  const steps=list=>'<ol class="steps">'+list.map(x=>'<li class="'+x[1]+'">'+(x[1]==='done'?'✓ ':'')+h(x[0])+'</li>').join('')+'</ol>';
  let o=crumb+'<div class="top"><div><h1>'+h(nice(c.name))+'</h1><p class="sub">'+(r.codeSet?'Code '+h(r.code):'No code yet')+' · '+r.projects.length+' project'+(r.projects.length===1?'':'s')+'</p></div>'
   +'<div class="acts">'+ext(base,'All projects (client view)')+copy(link,'Copy all-projects link')+'<button class="btn small" id="em">Write email</button></div></div><div id="emp"></div>';
  if(!r.codeSet)o+='<div class="panel"><h3>Give '+h(who)+' a code</h3><p class="note" style="margin:0 0 12px">2-8 letters or numbers. It goes on every project number and invoice, e.g. RMAR.</p><div class="pacts" style="margin:0"><input class="f" id="code" maxlength="8" placeholder="e.g. RMAR" aria-label="Client code" style="width:160px"><button class="btn primary" id="savecode">Save code</button><span class="note" id="cmsg"></span></div></div>';
  // Sign-in
  const signin=email?(emails.length?'Signs in with '+h(emails.join(', ')):'<span class="warn">No email address yet, so '+h(who)+' can’t sign in</span>'):'Passcode <span class="badge">'+h(r.passcode)+'</span>';
  o+='<section class="card line-card"><div class="what"><b>Sign-in</b><small>'+signin+'</small></div><div class="row-acts">'
   +(email?'<button class="btn small'+(emails.length?'':' primary')+'" id="acc">'+(emails.length?'Change':'Add email')+'</button>':copy(r.passcode,'Copy passcode'))
   +'</div><div id="accp" class="full"></div></section>';
  // About them
  const about=r.profile&&r.profile.length;
  o+='<section class="card line-card doc-panel"><div class="what"><b>About '+h(who)+'</b><small>'+(r.profile===null?'Could not check Dropbox':about?'✓ Answered '+day(r.profile[0].modified):'Not answered yet: send the link')+'</small></div><div class="row-acts">'
   +(about?viewBtn:copy(link+'/profile','Copy link','primary'))+tiny(base+'/profile','Form')+'</div><div class="full">'+answers(r.profile,c,'')+'</div></section>';
  // Projects
  o+='<div class="sec-row"><h2 class="sec">Projects</h2>'+(r.codeSet?'<button class="btn small" id="np">+ New project</button>':'')+'</div><div id="npp"></div>';
  o+=r.projects.length?r.projects.map(p=>{
    const path=base+'/'+p.slug,plink=L.origin+path,briefIn=p.briefs&&p.briefs.length,files=p.delivered||0,stage=!briefIn?0:!files?1:2;
    const next=[
      [copy(plink+'/brief','Copy brief link','primary'),'Send it to '+h(who)+', or '+tiny(path+'/brief','fill it in yourself')+' on a call.'],
      [ext(p.dropbox+'/deliverables','Finished files in Dropbox','primary'),'Put the finished files there. They show on the client view straight away.'],
      [copy(plink,'Copy files link','primary'),files+' finished file'+(files===1?'':'s')+'. Send '+h(who)+' the link.']][stage];
    return '<article class="card project doc-panel" id="p-'+h(p.slug)+'"><div class="proj-head"><div><h3>'+h(p.title)+'</h3><p class="sub">'+h(p.when)+' · <span class="project-number">'+h(p.folder)+'</span> <button class="linkish" data-copy="'+h(p.folder)+'">Copy number</button></p></div>'+ext(path,'Client view')+'</div>'
     +steps([['Brief',briefIn?'done':'now'],['In progress',stage===1?'now':stage>1?'done':'later'],['Finished files',stage===2?'now':'later']])
     +'<div class="next"><span class="next-label">Next</span>'+next[0]+'<span class="note">'+next[1]+'</span></div>'
     +'<p class="more">'+(briefIn?viewBtn.replace('>View answers',' data-label="Brief answers">Brief answers').replace('btn small','linkish'):'')+tiny(path+'/brief','Brief form')+tiny(p.dropbox,'Project in Dropbox')+'</p>'
     +answers(p.briefs,c,p.slug)+'</article>';
  }).join(''):'<p class="empty">No projects yet.'+(r.codeSet?' Press + New project.':' Give this client a code first.')+'</p>';
  o+='<p class="foot">'+tiny(r.dropbox,'Client folder in Dropbox')+'<button class="btn small" data-help>Help</button></p>';
  app.innerHTML=o;
  $('#em').onclick=()=>emailPanel(c);
  if($('#acc'))$('#acc').onclick=()=>accessPanel(c);
  if(!r.codeSet){$('#savecode').onclick=async()=>{const m=$('#cmsg');m.className='note';m.textContent='Saving…';const x=await post('code',{client:s,code:$('#code').value});if(x.error){m.className='note bad';m.textContent=x.error}else client(s)}}
  else $('#np').onclick=()=>newProject(c);
}
// who can sign in: add or remove an address (history kept in Dropbox)
function accessPanel(c){const p=$('#accp'),emails=c.r.emails||[];
  if(p.innerHTML){p.innerHTML='';return}
  p.innerHTML='<div class="acc">'+emails.map(e=>'<div class="acc-row"><span>'+h(e)+'</span><button class="btn small" data-rm="'+h(e)+'">Remove</button></div>').join('')
   +'<div class="acc-row"><input class="f" id="addml" type="email" placeholder="another email address" aria-label="Email address"><button class="btn small primary" id="addbt">Add</button></div><p class="note" id="accmsg">Removing takes effect at once, on every device. Each change is kept in Dropbox.</p></div>';
  const go=async b=>{const m=$('#accmsg',p);m.className='note';m.textContent='Saving…';const x=await post('access',Object.assign({client:c.slug},b));if(x.error){m.className='note bad';m.textContent=x.error;return}client(c.slug)};
  $$('[data-rm]',p).forEach(b=>b.onclick=()=>{if(confirm('Stop '+b.dataset.rm+' signing in?'))go({remove:b.dataset.rm})});
  $('#addbt',p).onclick=()=>go({add:$('#addml',p).value});$('#addml',p).focus()}
// ---------- one email with everything: their page, passcode, what to do, every job with its links (wording in Sveltia > Settings > Client links)
function emailPanel(c){const p=$('#emp'),r=c.r,base=L.origin+'/studio/'+c.slug,key='cp-mail-'+c.slug;
  const jobs=r.projects.length?'Your jobs:\\n'+r.projects.map(x=>'- '+x.title+'\\n  Brief: '+base+'/'+x.slug+'/brief\\n  Files: '+base+'/'+x.slug).join('\\n')+'\\n\\n':'';
  const v={name:first(c.name),link:base,profile:base+'/profile',passcode:r.passcode||'',projects:jobs};
  const subj=fill(L.msg.email_subject||'Your page with cardopoli',v),body=r.signinMode==='passcode'?fill(L.msg.email||'Hi {name},\\n\\n{link}\\n\\nPasscode: {passcode}\\n\\n{projects}',v):base+'\\n\\nProfile: '+v.profile+'\\n\\n'+jobs;
  let to='';try{to=localStorage.getItem(key)||''}catch(e){}
  p.innerHTML='<div class="panel"><h3>Email '+h(first(c.name))+'</h3><div class="grid"><label>To<input class="f" id="eto" type="email" placeholder="their email" value="'+h(to)+'"></label>'
   +'<label>Subject<input class="f" id="esu" value="'+h(subj)+'"></label><label class="wide">Message (edit freely; the wording is in Sveltia > Settings > Client links)<textarea class="f" id="ebo" rows="16" style="font:inherit;line-height:1.5;padding:10px 12px">'+h(body)+'</textarea></label></div>'
   +'<div class="pacts"><button class="btn primary" id="eop">Open in Mail</button><button class="btn" id="ecp">Copy email text</button><button class="btn" id="ecx">Close</button><span class="note" id="emsg"></span></div></div>';
  const to_=$('#eto',p),su=$('#esu',p),bo=$('#ebo',p);
  to_.oninput=()=>{try{localStorage.setItem(key,to_.value.trim())}catch(e){}};
  $('#eop',p).onclick=()=>{const u='mailto:'+encodeURIComponent(to_.value.trim())+'?subject='+encodeURIComponent(su.value)+'&body='+encodeURIComponent(bo.value);
    if(u.length>1900)$('#emsg',p).textContent='Long message: if your mail app cuts it, use Copy message instead.';location.href=u};
  $('#ecp',p).onclick=()=>navigator.clipboard.writeText(su.value+'\\n\\n'+bo.value).then(()=>{$('#emsg',p).textContent='Copied ✓ (subject on the first line)'});
  $('#ecx',p).onclick=()=>p.innerHTML='';p.scrollIntoView({block:'start',behavior:'smooth'});bo.focus()}
function newProject(c){const p=$('#npp'),r=c.r;
  p.innerHTML='<div class="panel"><h3>New project</h3><div class="grid"><label>Kind of work<select class="f" id="k"><option value="">None</option>'+L.kinds.map(k=>'<option value="'+h(k.code)+'">'+h(k.label)+' ('+h(k.code)+')</option>').join('')+'</select></label>'
   +'<label>Name (optional)<input class="f" id="n" maxlength="40" placeholder="e.g. Spring classes"></label>'
   +'<label>Month<select class="f" id="m">'+L.months.map((m,i)=>'<option'+(i===L.now.m?' selected':'')+'>'+m+'</option>').join('')+'</select></label>'
   +'<label>Year<select class="f" id="y">'+[L.now.yy-1,L.now.yy,L.now.yy+1].map(y=>'<option'+(y===L.now.yy?' selected':'')+'>'+String(y).padStart(2,'0')+'</option>').join('')+'</select></label></div>'
   +'<div class="preview"><small>Project number (folder name and invoice)</small><span id="pv">Pick a kind of work or type a name</span></div>'
   +'<div class="pacts"><button class="btn primary" id="go" disabled>Create project</button><button class="btn" id="cx">Cancel</button><span class="note" id="msg"></span></div></div>';
  const v=()=>{const k=$('#k',p).value,n=slug($('#n',p).value).toUpperCase(),m=$('#m',p).value,y=$('#y',p).value;
    if(!k&&!n){$('#pv',p).textContent='Pick a kind of work or type a name';$('#go',p).disabled=true;return}
    const nn=Math.max(0,...r.projects.filter(x=>x.mon===m&&x.yy===y).map(x=>x.nn))+1;
    $('#pv',p).textContent='PRO-'+r.code+(k?'-'+k:'')+(n?'-'+n:'')+'_'+m+y+'_'+String(nn).padStart(2,'0');$('#go',p).disabled=false};
  $$('select,input',p).forEach(e=>e.addEventListener('input',v));$('#cx',p).onclick=()=>p.innerHTML='';$('#k',p).focus();
  $('#go',p).onclick=async()=>{const m=$('#msg',p);$('#go',p).disabled=true;m.className='note';m.textContent='Creating…';
    const x=await post('project',{client:c.slug,kind:$('#k',p).value,name:$('#n',p).value,mon:$('#m',p).value,yy:$('#y',p).value});
    if(x.error){m.className='note bad';m.textContent=x.error;$('#go',p).disabled=false;return}client(c.slug)}}

// the address decides the view, so Back and Forward work
const route=async()=>{const parts=decodeURIComponent(location.hash.slice(1)).split('/'),s=parts[0];scrollTo(0,0);if(!s)return home();
  await client(s);const t=parts[1]&&document.getElementById('p-'+parts[1]);if(t){t.scrollIntoView({block:'start'});t.classList.add('flash');setTimeout(()=>t.classList.remove('flash'),1400)}};
addEventListener('hashchange',route);route();
})();`;
