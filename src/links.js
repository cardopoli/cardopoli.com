// /studio/links - Enrico's private link page. Locked with the Cloudflare secret STUDIO_KEY (typed once per browser,
// remembered a year). After the domain move, Cloudflare Access can guard /studio/links instead.
// What it does: every client folder in CLIENTS_ROOT with Open / Copy link / Copy message for each of their pages;
// new clients (folder + code.txt, a lead file moved in); new projects with the number built for you (src/projects.js);
// a how-to. Kinds of work and message wording: /admin/ > Settings > Client links (static/client-settings.json).

import { page, esc } from './studio.js';
import { hash, isOwner, ownerCookie } from './owner.js';
import { passcode } from './gate.js';
import { clientSigninMode } from './client-mode.js';
import { commissionJobs, COMMISSIONS } from './sheet.js';
import { read as readJson, write as writeJson } from './tasker.js';
import { settings, projects, projectStatus, forgetCancelled, renameProject, listAll, api, writeText, readText, clientCode, makeProject, clientSlug, MONTHS } from './projects.js';
import { proposalState, offerProposals, sendProposals } from './proposals.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const okSlug = s => /^[a-z0-9-]{1,40}$/.test(s);
// Past clients (23 Dec 2026): old jobs from Contact Sheet's COMMISSIONS folders, tagged to a client by Enrico, plus
// contact details. Kept in one private Dropbox file, never in the repository (it holds other people's emails).
const ARCHIVE = '/03_PROJECTS/ZZ_Websites/Cardopoli.com/Back end/client-archive.json';
const blankArchive = () => ({ version: 1, jobs: {}, clients: {} });
async function updateArchive(env, change) {
  for (let i = 0; i < 2; i++) {
    const { data, rev } = await readJson(env, ARCHIVE, blankArchive());
    if (!data || typeof data.jobs !== 'object' || typeof data.clients !== 'object') throw Error('client-archive.json is not readable');
    change(data);
    try { await writeJson(env, ARCHIVE, data, rev); return data; } catch (e) { if (i) throw e; }
  }
}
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
      const [delivered, inside] = await Promise.all([listAll(env, p.path + '/deliverables'), listAll(env, p.path)]);
      const cancelled = !!inside && inside.some(e => e['.tag'] === 'file' && e.name === 'status.txt') && await projectStatus(env, p.path) === 'cancelled';
      return { folder: p.folder, slug: p.slug, title: p.title, when: p.when, mon: p.mon, yy: p.yy, nn: p.nn, dropbox: dbxLink(p.path),
        kind: p.kind ? p.kind.code : '', name: p.name || '', briefs: documents(inside, 'brief'), analysis: !!inside && inside.some(e => e['.tag'] === 'file' && e.name.toLowerCase() === 'analysis.md'), proposals: await proposalState(env, p.path, inside, true), delivered: delivered ? delivered.length : null, cancelled };
    }));
    const signinMode=clientSigninMode(env,clientSlug(c.name));
    // Addresses that can sign in (owner page only). Missing or unreadable access.json means none.
    const { emails } = await readAccess(env, c.path_display, entries);
    return json({ code, codeSet, signinMode, emails, passcode: signinMode==='passcode'?await passcode(env,clientSlug(c.name)):'', dropbox: dbxLink(c.path_display), profile, projects: rows });
  }

  // Owner-only preview: resolve the document from actual Dropbox entries. do=analysis reads Enrico's own analysis.md
  // from the same folder as the answers; the client's pages never show it.
  if ((doing === 'document' || doing === 'analysis') && request.method === 'GET') {
    const c = bySlug(url.searchParams.get('c') || '');
    if (!c) return json({error:'No such client'}, 404);
    const project = url.searchParams.get('p');
    const entries = await listAll(env, c.path_display);
    if (!entries) return json({error:'Could not read client folder'}, 502);
    const p = project ? projects(entries, set.kinds).find(x => x.slug === project) : null;
    if (project && !p) return json({error:'No such project'}, 404);
    const folder = p ? p.path : c.path_display;
    const inside = p ? await listAll(env, folder) : entries;
    const docs = documents(inside, p ? 'brief' : 'profile');
    if (docs === null) return json({error:'Could not read document list'}, 502);
    if (doing === 'analysis') {
      const file = inside.find(e => e['.tag'] === 'file' && e.name.toLowerCase() === 'analysis.md');
      if (!file) return json({text:null, folder:dbxLink(folder)});
      const text = await readText(env, folder + '/' + file.name);
      if (text === null) return json({error:'Could not read the analysis'}, 502);
      const modified = file.server_modified || '';
      return json({text, modified, newer: !!docs[0] && !!modified && docs[0].modified > modified});
    }
    const name = url.searchParams.get('name');
    if (!docs.some(d => d.name === name)) return json({error:'Document not found'}, 404);
    const text = await readText(env, folder + '/' + name);
    if (text === null) return json({error:'Could not read document'}, 502);
    return json({text});
  }

  // ---- cancel or restore a project: status.txt in its folder (nothing moved or deleted)
  if (request.method === 'POST' && doing === 'status') {
    const c = bySlug(String(body.client || ''));
    if (!c) return json({ error: 'No such client' }, 404);
    const status = body.status === 'cancelled' ? 'cancelled' : 'active';
    const entries = await listAll(env, c.path_display);
    const { kinds } = await settings(env, url.origin);
    const p = entries && projects(entries, kinds).find(x => x.folder === String(body.project || ''));
    if (!p) return json({ error: 'No such project' }, 404);
    const r = await writeText(env, p.path + '/status.txt', status + '\n', true);
    forgetCancelled();
    return r.ok ? json({ ok: true, status }) : json({ error: 'Dropbox said no' }, 502);
  }

  // ---- start a project's proposals: makes its proposals folder (already there is fine)
  if (request.method === 'POST' && doing === 'proposals') {
    const c = bySlug(String(body.client || ''));
    const entries = c && await listAll(env, c.path_display);
    const p = entries && projects(entries, set.kinds).find(x => x.folder === String(body.project || ''));
    if (!p) return json({ error: 'No such project' }, 404);
    const r = await api(env, 'files/create_folder_v2', { path: p.path + '/proposals', autorename: false });
    return r.ok || r.status === 409 ? json({ ok: true }) : json({ error: 'Dropbox would not make the folder' }, 502);
  }

  // ---- choose which proposals the client sees, and email the link (only when Enrico presses Send)
  if (request.method === 'POST' && (doing === 'offer' || doing === 'offer-send')) {
    if (request.headers.get('origin') !== url.origin) return json({ error: 'Not allowed' }, 403);
    const c = bySlug(String(body.client || ''));
    const entries = c && await listAll(env, c.path_display);
    const p = entries && projects(entries, set.kinds).find(x => x.folder === String(body.project || ''));
    if (!p) return json({ error: 'No such project' }, 404);
    if (await projectStatus(env, p.path) === 'cancelled') return json({ error: 'This project is cancelled' }, 400);
    if (doing === 'offer') { const r = await offerProposals(env, p.path, body.files); return json(r, r.ok ? 200 : 400); }
    if (clientSigninMode(env, clientSlug(c.name)) !== 'email') return json({ error: 'This client does not sign in by email. Nothing was sent.' }, 400);
    const { emails } = await readAccess(env, c.path_display, entries);
    const r = await sendProposals(env, p.path, body, `${url.origin}/studio/${clientSlug(c.name)}/${p.slug}/proposals`, emails);
    return json(r, r.ok ? 200 : 400);
  }

  // ---- past clients: the jobs, the tags and the contact details
  if (doing === 'past' && request.method === 'GET') {
    const [jobs, archive] = await Promise.all([commissionJobs(env), readJson(env, ARCHIVE, blankArchive())]);
    return json({ jobs, archive: archive.data });
  }
  if (request.method === 'POST' && doing === 'past-tag') {
    const path = String(body.path || ''), client = String(body.client || '').trim().replace(/\s+/g, ' ');
    if (!path.startsWith(COMMISSIONS + '/') || path.includes('/../')) return json({ error: 'Not a past job' }, 400);
    if (client.length > 60) return json({ error: 'Name too long' }, 400);
    const data = await updateArchive(env, a => { if (!client && !body.private) delete a.jobs[path]; else a.jobs[path] = { client, private: !!body.private, tagged: new Date().toISOString() }; });
    return json({ ok: true, archive: data });
  }
  if (request.method === 'POST' && doing === 'past-rename') {
    const from = String(body.from || '').trim(), to = String(body.to || '').trim().replace(/\s+/g, ' ');
    if (!from || !to || to.length > 60) return json({ error: 'Type the new name' }, 400);
    const data = await updateArchive(env, a => {
      for (const t of Object.values(a.jobs)) if (t.client === from) t.client = to;
      const old = a.clients[from], keep = a.clients[to];
      if (old) { a.clients[to] = keep ? Object.fromEntries(Object.entries(keep).map(([k, v]) => [k, v || old[k] || v])) : old; delete a.clients[from]; }
    });
    return json({ ok: true, archive: data });
  }
  if (request.method === 'POST' && doing === 'past-client') {
    const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase();
    const site = String(body.website || '').trim(), insta = String(body.instagram || '').trim().replace(/^@/, '');
    if (!name || name.length > 60) return json({ error: 'No name' }, 400);
    if (email && !EMAIL.test(email)) return json({ error: 'That does not look like an email address' }, 400);
    if (site && !/^https?:\/\/\S+$/i.test(site)) return json({ error: 'Website must start with https://' }, 400);
    if (insta && !/^[A-Za-z0-9._]{1,30}$/.test(insta)) return json({ error: 'Instagram: just the handle' }, 400);
    const data = await updateArchive(env, a => { a.clients[name] = { contact: String(body.contact || '').trim().slice(0, 80), email, website: site, instagram: insta, notes: String(body.notes || '').slice(0, 2000), updated: new Date().toISOString() }; });
    return json({ ok: true, archive: data });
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

  // ---- rename a project (only before a brief or finished files exist)
  if (request.method === 'POST' && doing === 'rename') {
    const c = bySlug(String(body.client || ''));
    if (!c) return json({ error: 'No such client' }, 404);
    const { code, set: codeSet } = await clientCode(env, c);
    if (!codeSet) return json({ error: 'Give this client a code first' }, 400);
    const done = await renameProject(env, c, code, set.kinds, String(body.project || ''), body);
    forgetCancelled();
    return done.ok ? json(done) : json(done, 400);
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
      return { name: c.name, slug: clientSlug(c.name), ok: okSlug(clientSlug(c.name)), signin: emails.length,
        about: entries.some(e => e['.tag'] === 'file' && e.name === 'profile.md'), projects: projects(entries, set.kinds).length };
    })),
  };
  return page('Clients', `<div id="app"></div>${GUIDE}
    <script>window.LK=${JSON.stringify(data).replace(/</g, '\\u003c')};</script><script>${SCRIPT}</script><script src="/js/client-board.js?v=20261226-tables" defer></script>`, STYLE);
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
<li>On their page, <b>About them</b> › <b>Copy link</b>, and send it. Their answers arrive as profile.md; <b>View answers</b> lays them out. <b>Analysis</b>, beside it, shows your own analysis.md from the same folder; the client never sees it.</li></ol>
<h3>Each job</h3><ol>
<li><b>+ New project</b>: kind of work, the month, a name if you have one.</li>
<li>The project has a row each for <b>Brief</b>, <b>Proposals</b> and <b>Finished files</b>. The orange button is the next thing to do: first copy the brief link, or fill the brief in yourself on a call.</li>
<li>To offer a choice first, press <b>Add proposals</b> and put one text file per proposal (.md or .txt) in the folder it makes, with # and the title on the first line. A file called introduction.md shows above them, to read, not to choose. Press <b>Proposals</b> on the project to read them all and <b>tick</b> the ones the client should see: the rest stay hidden. <b>Email these</b> opens an email with the link; it goes only when you press Send, to the client's sign-in address, with a copy to you. The client compares, chooses one and can comment; the answer shows on the project.</li>
<li><b>Add files</b> opens the finished files folder in Dropbox. Subfolders (Photos, Video…) become sections on their page.</li>
<li><b>Copy files link</b> and send it. Adding or removing files later updates their page by itself.</li></ol>
<h3>Good to know</h3><ul>
<li><b>Sign-in</b> › <b>Change</b> adds or removes an email address. Removing stops access at once; every change is kept in Dropbox.</li>
<li><b>See as client</b> shows their page as they see it. The dashed line marked "Only you see this" is yours alone.</li>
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
.badge{display:inline-block;font:500 12px/1 var(--cp-font);letter-spacing:.04em;padding:5px 8px;border-radius:6px;background:color-mix(in srgb,var(--ink) 6%,transparent);border:1px solid var(--line);color:var(--ink);vertical-align:middle}
.badge.warn{background:#fff6e5;border-color:#f0d9a8}
h2.sec{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:36px 0 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}
h2.sec .btn{letter-spacing:0;text-transform:none}
.card{border:1px solid var(--line);border-radius:12px;background:var(--owner-control,#fff);padding:16px 18px;margin:0 0 12px}
.card h3{font:500 17px/1.3 var(--cp-font);margin:0}.card .meta{font-size:13px;color:var(--dim);margin:4px 0 0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}
.line{display:flex;flex-wrap:wrap;align-items:center;gap:8px 8px;padding:12px 0;border-top:1px solid var(--line)}.card>.line:first-child{border-top:0;padding-top:0}.card .meta+.line{margin-top:12px}
.line .what{flex:1 1 180px;min-width:0}.line .what b{display:block;font-weight:500}.line .what small{display:block;color:var(--dim);font-size:12px;margin-top:2px}
.list{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--owner-control,#fff)}
.list a.row,.list .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none}
.list .row:first-child{border-top:0}.list a.row:hover{background:color-mix(in srgb,var(--ink) 6%,transparent)}.list a.row .go{color:var(--dim);font-size:18px}
.list .row .who b{font-weight:500}.list .row .who small{display:block;color:var(--dim);font-size:12px;margin-top:2px}
.search{width:100%;margin:0 0 12px}
.empty{color:var(--dim);padding:16px 0}
.panel{border:1px solid var(--ink);border-radius:12px;padding:18px;margin:0 0 16px;background:var(--owner-control,#fff)}
.panel h3{font:500 17px/1.3 var(--cp-font);margin:0 0 14px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.grid label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--dim)}.grid .wide{grid-column:1/-1}
.preview{margin:16px 0 4px;padding:12px 14px;background:color-mix(in srgb,var(--ink) 6%,transparent);border-radius:8px;font:500 15px/1.3 var(--cp-font);word-break:break-all}.preview small{display:block;font:400 12px/1.4 var(--cp-font);color:var(--dim);margin-bottom:4px}
.pacts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px}.note{font-size:13px;color:var(--dim)}.note.bad{color:var(--bad)}
#help .how{border-radius:0;margin:18px 0 0}dialog#help{box-sizing:border-box;max-height:calc(100dvh - 32px);overflow:auto;max-width:720px;width:calc(100% - 32px);border:0;border-radius:14px;padding:22px 26px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
dialog#help::backdrop{background:rgba(0,0,0,.35)}dialog .hd{display:flex;justify-content:space-between;align-items:center}dialog h2{font:500 22px/1.2 var(--cp-font);margin:0}
dialog h3{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:22px 0 8px}dialog li{margin:0 0 6px;line-height:1.45}dialog ol,dialog ul{padding-left:20px;margin:0}
.how{display:grid;grid-template-columns:1fr 1fr;gap:28px;border:1px solid var(--line);border-radius:12px;background:color-mix(in srgb,var(--ink) 6%,transparent);padding:18px 20px;margin:0 0 24px}
.how h2{font:500 13px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:0 0 12px}
.how ol{list-style:none;padding:0;margin:0}.how li{display:flex;gap:10px;align-items:flex-start;margin:0 0 10px;line-height:1.45;font-size:14px}
.how .keep{font-size:13px;color:var(--dim);margin:12px 0 0;line-height:1.45}
.n{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border-radius:50%;background:var(--ink);color:#fff;font:500 11px/1 var(--cp-font);margin-right:8px;vertical-align:1px}
.how .n{margin:1px 0 0}.n.inv{background:var(--owner-control,#fff);color:var(--ink)}
@media(max-width:640px){.how{grid-template-columns:1fr;gap:16px}.grid{grid-template-columns:1fr}.line .what{flex-basis:100%}.line .btn{flex:1;padding:0 8px}.top h1{font-size:22px}}
.doc-panel{border-top:1px solid var(--line);padding:14px 0}.doc-top{display:flex;justify-content:space-between;align-items:center;gap:12px}.doc-top small{display:block;color:var(--dim);font-size:12px;margin-top:4px}.doc-content{padding:14px 0}.doc-content label{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px}.doc-text{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.6;background:var(--owner-panel,#fff);color:var(--owner-ink,#111);border:1px solid var(--owner-line,#e6e6e6);padding:16px;border-radius:8px;max-height:60vh;overflow:auto}.doc-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:0 0 12px}.doc-views{display:inline-flex;gap:0}.doc-views .btn{border-radius:0}.doc-views .btn:first-child{border-radius:8px 0 0 8px}.doc-views .btn:last-child{border-radius:0 8px 8px 0;margin-left:-1px}.doc-views .btn.on{background:var(--owner-ink,#111);color:var(--owner-panel,#fff);border-color:var(--owner-ink,#111)}.doc-board{color:var(--owner-ink,#111)}.cb-board{align-items:start;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row dense;gap:12px}.cb-head,.cb-card.wide{grid-column:1/-1}.cb-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 14px;padding:2px 0 4px}.cb-head b{font:500 22px/1.2 var(--cp-font)}.cb-head span,.cb-head small{color:var(--dim);font-size:13px}.cb-card{background:var(--owner-panel,#fff);border:1px solid var(--owner-line,#e6e6e6);border-radius:8px;padding:14px 16px;min-width:0}.cb-card h4{font:500 12px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin:0 0 12px}.cb-q{margin:0 0 14px}.cb-q:last-child{margin:0}.cb-label{display:block;font-size:12px;color:var(--dim);margin:0 0 4px}.cb-long,.cb-short{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}.cb-long{max-width:72ch}.cb-link{color:inherit;overflow-wrap:anywhere}.cb-chips{display:flex;flex-wrap:wrap;gap:6px}.cb-chip{border:1px solid var(--owner-line,#ddd);border-radius:999px;padding:5px 11px;font-size:13px}.cb-swatches{display:flex;flex-wrap:wrap;gap:10px}.cb-swatch{display:flex;flex-direction:column;gap:4px;font-size:11px;color:var(--dim)}.cb-colour{display:block;width:64px;height:64px;border-radius:6px;border:1px solid var(--owner-line,#ddd)}.cb-swatches.avoid .cb-colour{width:36px;height:36px;opacity:.85;background-image:linear-gradient(to top right,transparent calc(50% - 1px),var(--owner-panel,#fff) 50%,transparent calc(50% + 1px))!important}.cb-rate{display:grid;gap:12px}.cb-rate h5{font:500 11px/1 var(--cp-font);letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}.cb-rate-group.no{opacity:.55}.cb-specimen{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;padding:6px 0;border-top:1px solid var(--owner-line,#eee)}.cb-sample{font-size:24px;line-height:1.2}.cb-rate-group.no .cb-sample{text-decoration:line-through;text-decoration-thickness:1px}.cb-specimen small{color:var(--dim);font-size:12px}.cb-specimen img{width:120px;height:90px;object-fit:cover;border-radius:4px}.cb-links{display:grid;gap:8px}.cb-ref{border:1px solid var(--owner-line,#eee);border-radius:6px;padding:10px 12px}.cb-ref small{display:block;color:var(--dim);margin-top:4px;font-size:12px}.cb-empty{color:var(--dim)}.doc-analysis{color:var(--owner-ink,#111)}.doc-analysis>.note{margin:0 0 12px}.cb-notes{background:var(--owner-panel,#fff);border:1px solid var(--owner-line,#e6e6e6);border-radius:8px;padding:18px 20px;line-height:1.55;overflow-wrap:anywhere}.cb-notes>*{max-width:72ch}.cb-notes h3{font:500 20px/1.3 var(--cp-font);margin:0 0 10px}.cb-notes h4{font:500 16px/1.35 var(--cp-font);margin:22px 0 8px}.cb-notes h5{font:500 14px/1.35 var(--cp-font);margin:16px 0 6px}.cb-notes p{margin:0 0 10px}.cb-notes ul,.cb-notes ol{margin:0 0 12px;padding-left:20px}.cb-notes li{margin:0 0 6px}.cb-notes>:last-child{margin-bottom:0}.cb-dot{display:inline-block;width:.85em;height:.85em;border-radius:3px;border:1px solid var(--owner-line,#ccc);vertical-align:-.08em;margin-right:4px}@media (max-width:700px){.cb-board{grid-template-columns:1fr}}.share-doc{margin:0 0 10px}.share-doc summary{cursor:pointer;color:var(--dim);font-size:13px;padding:6px 0}.share-doc .line{border:0}

/* Client management: information, actions, then communication. */
.line-card{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:14px 18px}.line-card .what{flex:1 1 220px;min-width:0}.line-card .what b{display:block;font-weight:500}.line-card .what small{display:block;color:var(--dim);font-size:13px;margin-top:3px}.line-card .full{flex:1 1 100%}.line-card .full:empty{display:none}
.row-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.row-acts>a:not(.btn),.foot a{color:var(--dim);font-size:13px;text-decoration:underline;text-underline-offset:3px}
.warn{color:#a35f00;font-weight:500}.sec-row{display:flex;justify-content:space-between;align-items:center;margin:28px 0 12px}.sec-row .sec{margin:0}
.project{padding:16px 18px}.proj-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.proj-head h3{margin:0}
.job{margin-top:14px}#app .client-rows{border:0;padding:0;margin:0 0 36px;border-bottom:1px solid var(--line)}#accp:not(:empty){padding:0 0 14px}
#app :is(input,select,textarea,.preview,.cb-card,.cb-notes,.cb-ref,.past-toggle,.pc-card,.doc-text,.panel){border-radius:0}#app :is(label,.foot a,.grid textarea){font-family:var(--cp-font)}
.job-row{display:grid;grid-template-columns:130px 1fr auto;gap:4px 18px;align-items:center;min-height:36px;padding:12px 0;border-top:1px solid var(--line)}.job-row h4{font:500 15px/1.4 var(--cp-font);margin:0}.job-state{color:var(--dim);font-size:14px;overflow-wrap:anywhere}.job-state a{color:inherit;text-decoration:underline;text-underline-offset:3px}.job-acts{display:flex;gap:8px;justify-content:flex-end}
.job-foot{display:flex;flex-wrap:wrap;gap:0 20px;align-items:center;padding:6px 0;border-top:1px solid var(--line)}.job-foot a,.job-foot .linkish,.job-more summary{display:inline-flex;align-items:center;min-height:36px;color:var(--dim);font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.job-foot :is(a,.linkish,summary):hover{color:var(--ink)}
.job-more{margin-left:auto}#app .card .job-more summary{list-style:none;text-decoration:none;text-transform:none;letter-spacing:0;font:400 13px/1.4 var(--cp-font)}.job-more summary::-webkit-details-marker{display:none}.job-more summary::after{content:'▾';margin-left:6px}.job-more[open]{flex:1 1 100%;margin:0}.job-more[open] summary::after{content:'▴'}.job-more>div{display:flex;flex-wrap:wrap;gap:0 20px}
@media(max-width:640px){.job-row{grid-template-columns:1fr auto}.job-state{grid-column:1/-1;grid-row:2}}
.to{border:0;margin:0;min-width:0;padding:12px 0}.to legend{float:left;width:100%;padding:0;margin:0 0 6px;font-size:13px}.to legend+*{clear:both}.grid .to label{display:flex;flex-direction:row;align-items:center;gap:10px;min-height:36px;font-size:15px;color:var(--ink);cursor:pointer;overflow-wrap:anywhere}.to input{width:18px;height:18px;margin:0;flex:none;accent-color:var(--ink)}.offer-mail .panel{margin:12px 0}.offer-mail textarea{width:100%;box-sizing:border-box}
.st-wrap:has(>#app){width:100%;max-width:1280px;box-sizing:border-box}#app.wide{max-width:1200px}.pv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px;margin:0 0 20px;align-items:start}.pv{border:1px solid var(--line);background:var(--owner-panel,#fff);min-width:0}.pv.on{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
.pv-grid.long{grid-template-columns:minmax(0,1fr);max-width:820px}.pv-intro{grid-column:1/-1}.pv-intro .cb-notes{font-size:16px;line-height:1.6;padding-bottom:24px}.pv-kind{margin:16px 16px 0;font-size:13px;color:var(--dim)}.pv-intro .pv-kind+h2{margin-top:4px;font-size:24px}
.cb-table{overflow-x:auto;margin:0 0 14px}.cb-notes table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.45}.cb-notes :is(th,td){text-align:left;vertical-align:top;padding:8px 14px 8px 0;border-bottom:1px solid var(--line);overflow-wrap:normal}.cb-notes th{font-weight:500;border-bottom-color:currentColor}
.pv-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 16px;border-bottom:1px solid var(--line);font-size:14px}.pv-top label{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;color:var(--dim)}.pv.on .pv-top label{color:var(--ink);font-weight:500}.pv-top input{width:20px;height:20px;margin:0;flex:none;accent-color:var(--ink)}.pv-top a{color:var(--ink);text-decoration:underline;text-underline-offset:3px;white-space:nowrap;padding:8px 0}
.pv h2{font:500 19px/1.3 var(--cp-font);margin:16px 16px 0;overflow-wrap:anywhere}.pv .cb-notes{border:0;padding:10px 16px 16px;background:none}
.pv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;border:1px solid var(--ink);background:var(--owner-panel,#fff);padding:14px 16px}.pv-say{flex:1 1 260px;font-weight:500}.pv-say.bad{color:var(--bad)}#app.wide .project{padding:0;border:0}#app.wide .prop-answer{border:1px solid var(--line);padding:14px 16px;margin:0 0 16px}
.prop-answer{padding:12px 0;border-top:1px solid var(--line)}.prop-answer b{font-weight:500}.prop-answer small{display:block;color:var(--dim);font-size:13px;margin-top:2px}.prop-answer p{margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.linkish{background:none;border:0;padding:0;font:inherit;font-size:13px;color:var(--dim);text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:24px}.linkish:hover,.foot a:hover{color:var(--ink)}
.foot{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin:28px 0}.foot .btn{margin-left:auto}
.lead .row{border-top:1px solid var(--line)}.lead:first-child .row{border-top:0}.lead-board{padding:0 18px 16px}
.past-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:15px 18px;text-align:left;background:var(--owner-control,#fff);border:1px solid var(--line);border-radius:12px;margin-top:10px;cursor:pointer;font:inherit;color:inherit}.past-toggle b{display:block;font-weight:500}.past-toggle small{display:block;color:var(--dim);font-size:12px;margin-top:2px}.past-toggle[aria-expanded=true] .go{transform:rotate(90deg)}
#past{margin:12px 0 8px}.past-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.past-bar input{flex:1 1 220px}.past-back{margin:0 0 10px}
.pc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px}.pc-card{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--owner-control,#fff);color:inherit;font:inherit;cursor:pointer}.pc-card:hover{border-color:var(--ink)}
.pc-img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;background:var(--line)}.pc-img.none{background:repeating-linear-gradient(45deg,var(--line),var(--line) 6px,transparent 6px,transparent 12px)}
.pc-body{display:flex;flex-direction:column;gap:3px;padding:10px 12px 12px}.pc-body b{font-weight:500}.pc-body small{font-size:12px;color:var(--dim);overflow-wrap:anywhere}.pc-cur{font-size:11px;padding:1px 6px;border-radius:999px;border:1px solid currentColor;color:var(--ok);vertical-align:middle}.dim{opacity:.7}
.pc-profile .grid{margin:14px 0 8px}#prenbox .acc-row{margin-top:8px}.pc-job .pc-name{width:180px}.pc-private{margin:0 0 12px}.pc-notes{display:block;margin:0 0 4px}.pc-notes textarea{width:100%}
.pc-job{padding:12px 14px}.pc-job.busy{opacity:.5}.pc-strip{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:10px}.pc-job[data-path] .pc-strip{grid-template-columns:repeat(4,1fr)}.pc-strip .pc-img{border-radius:6px}.pc-name{width:200px}
@media(max-width:640px){.pc-strip{grid-template-columns:repeat(3,1fr)}.pc-name{width:100%}}
.cancelled{margin-top:14px}.cancelled .acc-row{padding:8px 0;border-top:1px solid var(--line)}
.acc{display:grid;gap:8px;margin-top:6px}.acc-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.acc-row input{flex:1 1 220px}
@media(max-width:640px){.foot .btn{margin-left:0}.lead .row{flex-wrap:wrap}.lead .row-acts{flex-wrap:nowrap}}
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
.share-item{padding:12px;background:color-mix(in srgb,var(--ink) 6%,transparent);border-radius:8px;margin:8px 0}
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
  if(e.target.closest('[data-help]')){if(!$('#help .how'))$('#help .hd').insertAdjacentHTML('afterend',HOW);$('#help').showModal();$('#help').scrollTop=0}if(e.target.closest('[data-close]'))$('#help').close()});
// A client's answers (questionnaire or a brief), read only: the toggle shows a board, Text shows the file.
function answers(docs,c,project){
  const options=(docs||[]).map(d=>'<option value="'+h(d.name)+'">'+h(d.name+(d.modified?' · '+d.modified.slice(0,10):''))+'</option>').join('');
  if(!options)return '';
  return '<div class="doc-content" hidden><div class="doc-bar"><label>Version <select class="f doc-select">'+options+'</select></label><span class="doc-views" role="group" aria-label="Show as"><button class="btn small on" data-doc-view="board" aria-pressed="true">Board</button><button class="btn small" data-doc-view="text" aria-pressed="false">Text</button><button class="btn small" data-doc-view="analysis" aria-pressed="false">Analysis</button></span></div><div class="doc-board" data-form="'+(project?'brief':'profile')+'"></div><pre class="doc-text" hidden data-client="'+h(c.slug)+'" data-project="'+h(project||'')+'"></pre><div class="doc-analysis" hidden></div></div>';
}
const viewBtn='<button class="btn small" data-doc-toggle aria-expanded="false">View answers</button>';
// Straight to the analysis: opens the answers panel on it; pressed again, closes the panel.
const analysisBtn='<button class="btn small" data-doc-analysis aria-expanded="false">Analysis</button>';
const showsAnalysis=panel=>!$('.doc-content',panel).hidden&&!$('.doc-analysis',panel).hidden;
document.addEventListener('click',e=>{const b=e.target.closest('[data-doc-analysis]');if(!b)return;const panel=b.closest('.doc-panel'),on=showsAnalysis(panel);
  if(on||$('.doc-content',panel).hidden)$('[data-doc-toggle]',panel).click();
  if(!on)$('[data-doc-view=analysis]',panel).click()});
async function loadDocument(panel){
  const out=$('.doc-text',panel), select=$('.doc-select',panel);out.textContent='Loading…';
  try{const q=new URLSearchParams({do:'document',c:out.dataset.client,p:out.dataset.project,name:select.value});const board=$('.doc-board',panel);board.textContent='Loading…';const r=await fetch('/studio/links?'+q,{redirect:'manual'});const data=await r.json();out.textContent=data.error||data.text||'Empty document.';
    if(data.text&&window.ClientBoard)ClientBoard.render(board,data.text,board.dataset.form);else board.textContent=data.error||'Empty document.';}catch(e){out.textContent='Could not load the document. Try again.';$('.doc-board',panel).textContent=out.textContent;}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-doc-toggle]');if(!b)return;const panel=b.closest('.doc-panel'),content=$('.doc-content',panel);content.hidden=!content.hidden;b.setAttribute('aria-expanded',String(!content.hidden));b.textContent=content.hidden?(b.dataset.label||'View answers'):(b.dataset.hide||'Hide answers');if(!content.hidden){$('[data-doc-view=board]',panel).click();loadDocument(panel)}else markAnalysis(panel)});
document.addEventListener('change',e=>{if(e.target.matches('.doc-select'))loadDocument(e.target.closest('.doc-panel'))});
// Board (read-only visual), the plain text of the same file, or Enrico's own analysis.md (never on the client's pages).
document.addEventListener('click',e=>{const b=e.target.closest('[data-doc-view]');if(!b)return;const panel=b.closest('.doc-panel'),view=b.dataset.docView;
  $('.doc-board',panel).hidden=view!=='board';$('.doc-text',panel).hidden=view!=='text';$('.doc-analysis',panel).hidden=view!=='analysis';$('.doc-select',panel).disabled=view==='analysis';
  $$('[data-doc-view]',panel).forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on))});markAnalysis(panel);if(view==='analysis')loadAnalysis(panel)});
function markAnalysis(panel){const b=$('[data-doc-analysis]',panel);if(b)b.setAttribute('aria-expanded',String(showsAnalysis(panel)))}
async function loadAnalysis(panel){
  const box=$('.doc-analysis',panel),out=$('.doc-text',panel);box.textContent='Loading…';
  try{const r=await fetch('/studio/links?'+new URLSearchParams({do:'analysis',c:out.dataset.client,p:out.dataset.project}),{redirect:'manual'});const d=await r.json();
    if(d.error){box.textContent=d.error;return}
    if(d.text===null){box.innerHTML='<p class="note">No analysis yet. Save one as <b>analysis.md</b> <a href="'+h(d.folder)+'" target="_blank" rel="noopener">in this Dropbox folder ↗</a> and it shows here.</p>';return}
    box.innerHTML='<p class="note">Only you see this.'+(d.modified?' Saved '+h(day(d.modified))+'.':'')+(d.newer?' <span class="warn">The answers have changed since.</span>':'')+'</p><div class="cb-notes"></div>';
    const target=$('.cb-notes',box);if(window.ClientBoard&&ClientBoard.notes)ClientBoard.notes(target,d.text);else{target.style.whiteSpace='pre-wrap';target.textContent=d.text}
  }catch(e){box.textContent='Could not load the analysis. Try again.'}
}
// ---------- How it works: the same steps as the pages
const HOW='<div class="how"><div><h2>Once per client</h2><ol>'
 +'<li><span class="n">1</span><span>An enquiry arrives under <b>Enquiries</b>. <b>Read</b> it here.</span></li>'
 +'<li><span class="n">2</span><span><b>Make client</b> with their email address: that is how they sign in.</span></li>'
 +'<li><span class="n">3</span><span><b>About them</b> › <b>Copy link</b> and send it. They fill it in once.</span></li></ol></div>'
 +'<div><h2>Every job</h2><ol start="4">'
 +'<li><span class="n">4</span><span><b>+ New project</b>. The name can wait.</span></li>'
 +'<li><span class="n">5</span><span>Send the brief link, or fill the brief in yourself on a call.</span></li>'
 +'<li><span class="n">6</span><span><b>Add files</b> opens the folder for the finished work.</span></li>'
 +'<li><span class="n">7</span><span><b>Copy files link</b> and send it. Done.</span></li></ol></div></div>';

// ---------- Clients
function home(){app.className='';document.title='Clients · cardopoli';
  const state=c=>!c.signin?'<span class="warn">No sign-in email</span>':!c.about?'About them: not answered':c.projects+' project'+(c.projects===1?'':'s');
  const rows=L.clients.map(c=>c.ok?'<a class="row" href="#'+h(c.slug)+'"><span class="who"><b>'+h(nice(c.name))+'</b><small>'+state(c)+'</small></span><span class="go">›</span></a>'
    :'<div class="row"><span class="who"><b>'+h(c.name)+'</b><small>Rename this folder in Dropbox: letters, numbers, spaces and hyphens only</small></span></div>').join('');
  const leads=L.leads.map((l,i)=>'<div class="lead"><div class="row"><span class="who"><b>'+h(l.who)+'</b><small>'+h([l.biz,l.day&&day(l.day)].filter(Boolean).join(' · '))+'</small></span><span class="row-acts"><button class="btn small" data-read="'+i+'" aria-expanded="false">Read</button><button class="btn small" data-lead="'+i+'">Make client</button></span></div><div class="lead-board" hidden></div></div>').join('');
  app.innerHTML='<div class="top"><div><h1>Clients</h1></div><div class="acts"><button class="btn primary" id="nc">+ New client</button></div></div><div id="ncp"></div>'
   +(L.clients.length>8?'<input class="f search" type="search" placeholder="Search clients" aria-label="Search clients">':'')
   +'<div class="list" id="cl">'+(rows||'<div class="row empty">No clients yet. Press + New client.</div>')+'</div>'
   +'<button class="row past-toggle" id="pt" aria-expanded="false" aria-controls="past"><span class="who"><b>Past clients</b><small>From your past jobs in Dropbox</small></span><span class="go">›</span></button><div id="past" hidden></div>'
   +'<h2 class="sec">Enquiries'+(L.leads.length?' ('+L.leads.length+')':'')+'</h2>'+(leads?'<div class="list">'+leads+'</div>':'<p class="empty">No new enquiries.</p>')
   +'<p class="foot"><a href="'+h(L.dropbox)+'" target="_blank" rel="noopener">Clients in Dropbox ↗</a><a href="'+h(L.leadsFolder)+'" target="_blank" rel="noopener">Enquiries in Dropbox ↗</a><button class="btn small" data-help>Help</button></p>';
  if($('.search'))$('.search').oninput=e=>{const q=e.target.value.toLowerCase().trim();$$('#cl .row').forEach(r=>r.hidden=q&&!r.textContent.toLowerCase().includes(q))};
  $('#pt').onclick=()=>{const box=$('#past'),open=box.hidden;box.hidden=!open;$('#pt').setAttribute('aria-expanded',String(open));if(open&&!box.dataset.done){box.dataset.done='1';loadPast()}};
  $('#nc').onclick=()=>newClient();$$('[data-lead]').forEach(b=>b.onclick=()=>newClient(L.leads[b.dataset.lead]));
  $$('[data-read]').forEach(b=>b.onclick=async()=>{const l=L.leads[b.dataset.read],box=b.closest('.lead').querySelector('.lead-board');
    box.hidden=!box.hidden;b.setAttribute('aria-expanded',String(!box.hidden));b.textContent=box.hidden?'Read':'Close';if(box.hidden||box.dataset.done)return;
    box.textContent='Loading…';const r=await leadText(l);if(r.error){box.textContent=r.error;return}box.dataset.done='1';
    const form=['start','hello','profile','brief'].includes(l.form)?l.form:'start';if(window.ClientBoard)ClientBoard.render(box,r.text,form);else box.textContent=r.text})}
// ---------- Past clients: old jobs (Contact Sheet's COMMISSIONS folders) tagged to a client, with contact details
let PAST=null;
const thumb=path=>'/studio/sheet?do=t&p='+encodeURIComponent(path);
const dbxWeb=path=>'https://www.dropbox.com/home'+path.split('/').map(encodeURIComponent).join('/');
async function loadPast(){const box=$('#past');box.innerHTML='<p class="empty">Loading past jobs…</p>';
  try{const r=await fetch('/studio/links?do=past',{redirect:'manual'});PAST=await r.json();if(PAST.error)throw Error(PAST.error)}catch(e){box.innerHTML='<p class="empty">Could not load past jobs. Try again later.</p>';return}
  pastGrid()}
function pastClients(){const byPath={};PAST.jobs.forEach(j=>byPath[j.path]=j);const out={};
  Object.entries(PAST.archive.jobs||{}).forEach(([path,t])=>{if(!t.client||t.private||!byPath[path])return;(out[t.client]=out[t.client]||[]).push(byPath[path])});
  Object.keys(PAST.archive.clients||{}).forEach(n=>{out[n]=out[n]||[]});
  return Object.entries(out).map(([name,jobs])=>({name,jobs:jobs.sort((a,b)=>b.year.localeCompare(a.year)),info:(PAST.archive.clients||{})[name]||{}})).sort((a,b)=>a.name.localeCompare(b.name))}
function untagged(){const t=PAST.archive.jobs||{};return PAST.jobs.filter(j=>!t[j.path])}
// first photograph of a job, loaded only when its card scrolls into view
const seen=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;seen.unobserve(e.target);const img=e.target;
  try{const r=await fetch('/studio/sheet?do=job&p='+encodeURIComponent(img.dataset.job)+'&offset=0').then(x=>x.json());const f=(r.frames||[])[Number(img.dataset.n||0)];if(f)img.src=thumb(f.path);else img.classList.add('none')}catch(err){img.classList.add('none')}}),{rootMargin:'200px'});
const lazyImg=(job,n)=>'<img class="pc-img" alt="" data-job="'+h(job)+'" data-n="'+(n||0)+'">';
function watchImgs(root){$$('img[data-job]:not([src])',root).forEach(i=>seen.observe(i))}
function pastGrid(q){const box=$('#past'),list=pastClients(),left=untagged(),cur=new Set(L.clients.map(c=>nice(c.name).toLowerCase()));
  const shown=list.filter(c=>!q||(c.name+' '+(c.info.email||'')+' '+c.jobs.map(j=>j.name).join(' ')).toLowerCase().includes(q));
  box.innerHTML='<div class="past-bar"><input class="f" type="search" id="pq" placeholder="Search past clients" aria-label="Search past clients" value="'+h(q||'')+'">'
   +(left.filter(j=>!j.priv).length?'<button class="btn small primary" id="sortgo">Sort past jobs ('+left.filter(j=>!j.priv).length+' left)</button>':'<span class="note">All past jobs sorted</span>')+'</div>'
   +(()=>{const t=PAST.archive.jobs||{},priv=PAST.jobs.filter(j=>t[j.path]&&t[j.path].private);return priv.length?'<details class="share-doc pc-private"><summary>Marked private ('+priv.length+')</summary>'+priv.map(j=>'<div class="acc-row"><span>'+h(j.name)+' <span class="dim">'+h(j.year)+'</span></span><button class="btn small" data-unpriv="'+h(j.path)+'">Not private</button></div>').join('')+'</details>':''})()
   +(shown.length?'<div class="pc-grid">'+shown.map(c=>{const years=c.jobs.map(j=>j.year);const span=years.length?(years[years.length-1]===years[0]?years[0]:years[years.length-1]+'-'+years[0]):'';
      return '<button class="pc-card" data-pc="'+h(c.name)+'">'+(c.jobs[0]?lazyImg(c.jobs[0].path):'<span class="pc-img none"></span>')+'<span class="pc-body"><b>'+h(c.name)+(cur.has(c.name.toLowerCase())?' <span class="pc-cur">Current</span>':'')+'</b><small>'+h(c.jobs.length+' job'+(c.jobs.length===1?'':'s')+(span?' · '+span:''))+'</small><small>'+(c.info.email?h(c.info.email):'<span class="dim">no email yet</span>')+'</small></span></button>'}).join('')+'</div>'
     :'<p class="empty">'+(list.length?'Nobody matches.':'No past clients yet. Press Sort past jobs to start: name the client for each job.')+'</p>');
  $('#pq').oninput=e=>{const v=e.target.value.toLowerCase().trim();pastGrid(v);const i=$('#pq');i.focus();i.setSelectionRange(v.length,v.length)};
  if($('#sortgo'))$('#sortgo').onclick=()=>pastSort();
  $$('[data-unpriv]',box).forEach(b=>b.onclick=async()=>{const r=await post('past-tag',{path:b.dataset.unpriv,client:''});if(!r.error){PAST.archive=r.archive;pastGrid(q)}});
  $$('[data-pc]',box).forEach(b=>b.onclick=()=>pastProfile(b.dataset.pc));watchImgs(box)}
function pastProfile(name){const box=$('#past'),c=pastClients().find(x=>x.name===name)||{name,jobs:[],info:{}},i=c.info,current=L.clients.find(x=>nice(x.name).toLowerCase()===name.toLowerCase());
  const names=pastClients().map(x=>x.name);
  box.innerHTML='<p class="past-back"><button class="linkish" id="pback">‹ Past clients</button></p><datalist id="pcnames">'+names.map(n=>'<option value="'+h(n)+'">').join('')+'</datalist><div class="card pc-profile"><div class="proj-head"><div><h3>'+h(name)+' <button class="linkish" id="pren">Rename</button></h3><p class="sub">'+h(c.jobs.length+' past job'+(c.jobs.length===1?'':'s'))+'</p><div id="prenbox"></div></div>'
   +(current?'<a class="btn small" href="#'+h(current.slug)+'">Current client ›</a>':'<button class="btn small primary" id="pmake">Make client</button>')+'</div>'
   +'<div class="grid"><label>Contact name<input class="f" id="pcn" maxlength="80" value="'+h(i.contact||'')+'"></label><label>Email<input class="f" id="pce" type="email" maxlength="254" value="'+h(i.email||'')+'"></label>'
   +'<label>Website<input class="f" id="pcw" placeholder="https://" value="'+h(i.website||'')+'"></label><label>Instagram<input class="f" id="pci" placeholder="handle" value="'+h(i.instagram||'')+'"></label></div>'
   +'<label class="pc-notes">Notes<textarea class="f" id="pcx" rows="2" maxlength="2000">'+h(i.notes||'')+'</textarea></label>'
   +'<div class="pacts"><button class="btn small primary" id="psave">Save</button>'+(i.email?'<a class="btn small" href="mailto:'+h(i.email)+'">Email '+h(name)+' ↗</a>':'')+(i.website?'<a class="btn small" href="'+h(i.website)+'" target="_blank" rel="noopener">Website ↗</a>':'')+(i.instagram?'<a class="btn small" href="https://www.instagram.com/'+h(i.instagram)+'/" target="_blank" rel="noopener">Instagram ↗</a>':'')+'<span class="note" id="pmsg"></span></div></div>'
   +'<h2 class="sec">Jobs</h2>'+(c.jobs.length?c.jobs.map(j=>'<div class="card pc-job"><div class="proj-head"><div><b>'+h(j.name)+'</b><p class="sub">'+h(j.year)+'</p></div><span class="row-acts">'+(j.site?'<a href="/work/'+h(j.site)+'/" target="_blank" rel="noopener">On the site ↗</a>':'')+'<a href="'+h(dbxWeb(j.path))+'" target="_blank" rel="noopener">In Dropbox ↗</a><input class="f pc-name" list="pcnames" value="'+h(name)+'" aria-label="Client for '+h(j.name)+'" data-move="'+h(j.path)+'"><button class="linkish" data-retag="'+h(j.path)+'">Back to sorting</button></span></div><div class="pc-strip">'+[0,1,2,3,4,5].map(n=>lazyImg(j.path,n)).join('')+'</div></div>').join(''):'<p class="empty">No jobs tagged to this client yet.</p>');
  $('#pback').onclick=()=>pastGrid();
  $('#psave').onclick=async()=>{const m=$('#pmsg');m.className='note';m.textContent='Saving…';
    const r=await post('past-client',{name,contact:$('#pcn').value,email:$('#pce').value,website:$('#pcw').value,instagram:$('#pci').value,notes:$('#pcx').value});
    if(r.error){m.className='note bad';m.textContent=r.error;return}PAST.archive=r.archive;pastProfile(name)};
  if($('#pmake'))$('#pmake').onclick=()=>{newClient(null,{name,email:$('#pce').value})};
  $('#pren').onclick=()=>{const b=$('#prenbox');if(b.innerHTML){b.innerHTML='';return}
    b.innerHTML='<div class="acc-row"><input class="f" id="prento" list="pcnames" value="'+h(name)+'" aria-label="New name"><button class="btn small primary" id="prengo">Rename</button></div><p class="note">Changes the name on all '+c.jobs.length+' jobs. Pick an existing name to merge the two.</p>';
    const i=$('#prento');i.focus();i.select();const go=async()=>{const to=i.value.trim();if(!to||to===name)return;const r=await post('past-rename',{from:name,to});if(r.error){alert(r.error);return}PAST.archive=r.archive;pastProfile(to)};
    $('#prengo').onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()}};
  $$('[data-move]',box).forEach(i=>{const go=async()=>{const to=i.value.trim();if(!to||to===name)return;i.disabled=true;const r=await post('past-tag',{path:i.dataset.move,client:to});if(r.error){alert(r.error);i.disabled=false;return}PAST.archive=r.archive;pastProfile(name)};
    i.onchange=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}}});
  $$('[data-retag]',box).forEach(b=>b.onclick=async()=>{const r=await post('past-tag',{path:b.dataset.retag,client:''});if(!r.error){PAST.archive=r.archive;pastProfile(name)}});
  watchImgs(box);box.scrollIntoView({block:'start'})}
function pastSort(){const box=$('#past'),left=untagged(),open=left.filter(j=>!j.priv),priv=left.filter(j=>j.priv),names=pastClients().map(c=>c.name);
  const row=j=>'<div class="card pc-job" data-path="'+h(j.path)+'"><div class="proj-head"><div><b>'+h(j.name)+'</b><p class="sub">'+h(j.year)+(j.site?' · on the site':'')+'</p></div><span class="row-acts"><input class="f pc-name" list="pcnames" placeholder="Client name" aria-label="Client for '+h(j.name)+'"><button class="btn small primary" data-tag>Save</button><button class="btn small" data-priv>Private</button></span></div><div class="pc-strip">'+[0,1,2,3].map(n=>lazyImg(j.path,n)).join('')+'</div></div>';
  box.innerHTML='<p class="past-back"><button class="linkish" id="pback">‹ Past clients</button></p><p class="note">Name the client for each job: type a new name or pick one you have used. <b>Private</b> keeps a job out of the database. Leave any you are unsure of.</p>'
   +'<datalist id="pcnames">'+names.map(n=>'<option value="'+h(n)+'">').join('')+'</datalist>'
   +(open.map(row).join('')||'<p class="empty">Nothing left to sort.</p>')
   +(priv.length?'<details class="share-doc"><summary>Looks private ('+priv.length+')</summary>'+priv.map(row).join('')+'</details>':'');
  $('#pback').onclick=()=>pastGrid();
  const save=async(card,body)=>{card.classList.add('busy');const r=await post('past-tag',Object.assign({path:card.dataset.path},body));card.classList.remove('busy');
    if(r.error){alert(r.error);return}PAST.archive=r.archive;card.remove();const dl=$('#pcnames');if(body.client&&![...dl.options].some(o=>o.value===body.client))dl.insertAdjacentHTML('beforeend','<option value="'+h(body.client)+'">')};
  $$('[data-tag]',box).forEach(b=>{const card=b.closest('.pc-job'),inp=$('.pc-name',card);const go=()=>{const v=inp.value.trim();if(v)save(card,{client:v})};b.onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()}});
  $$('[data-priv]',box).forEach(b=>b.onclick=()=>save(b.closest('.pc-job'),{client:'',private:true}));
  watchImgs(box)}
const leadText=l=>fetch('/studio/links?do=lead&path='+encodeURIComponent(l.path),{redirect:'manual'}).then(r=>r.json()).catch(()=>({error:'Could not read the enquiry'}));
function newClient(lead,preset){const p=$('#ncp');const name=lead?nice(lead.who):preset?preset.name:'';
  p.innerHTML='<div class="panel"><h3>New client</h3><div class="grid"><label>Full name<input class="f" id="nm" maxlength="40" placeholder="e.g. Rosamond Martin" value="'+h(name)+'"></label>'
   +'<label>Email address (how they sign in)<input class="f" id="ml" type="email" maxlength="254" placeholder="their email"></label>'
   +'<label>Code (2-8 letters, goes on project numbers and invoices)<input class="f" id="cd" maxlength="8" placeholder="e.g. RMAR"></label>'
   +(L.leads.length?'<label>Their enquiry<select class="f" id="ld"><option value="">None</option>'+L.leads.map(l=>'<option value="'+h(l.path)+'"'+(lead&&l.path===lead.path?' selected':'')+'>'+h(l.who+(l.day?' · '+l.day:''))+'</option>').join('')+'</select></label>':'')+'</div>'
   +'<div class="pacts"><button class="btn primary" id="mk">Make client</button><button class="btn" id="cx">Cancel</button><span class="note" id="msg"></span></div></div>';
  const nm=$('#nm',p),cd=$('#cd',p),ml=$('#ml',p);const sug=()=>{if(cd.dataset.typed)return;const w=nm.value.toUpperCase().replace(/[^A-Z0-9 ]/g,'').split(' ').filter(Boolean);cd.value=w.length>1?w[0][0]+w[w.length-1].slice(0,3):(w[0]||'').slice(0,4)};
  sug();nm.oninput=sug;cd.oninput=()=>{cd.dataset.typed=1;cd.value=cd.value.toUpperCase()};nm.focus();if(preset&&preset.email)ml.value=preset.email;
  if(lead)leadText(lead).then(r=>{const m=(r.text||'').split('\\n').find(x=>x.startsWith('email: '));if(m&&!ml.value){try{ml.value=JSON.parse(m.slice(7))}catch(e){}}});
  $('#cx',p).onclick=()=>p.innerHTML='';
  $('#mk',p).onclick=async()=>{const m=$('#msg',p);m.className='note';m.textContent='Making…';const ld=$('#ld',p);
    const r=await post('new',{name:nm.value,code:cd.value,email:ml.value,leads:ld&&ld.value?[ld.value]:[]});
    if(r.error){m.className='note bad';m.textContent=r.error;return}if(r.accessError)alert('Client made, but the email was not saved: '+r.accessError);location.href='/studio/links#'+r.slug;location.reload()};
  p.scrollIntoView({block:'start',behavior:'smooth'})}

// ---------- One client: sign-in, about them, projects. Each project: one row for each part of the job.
async function client(s){app.className='';
  const c=L.clients.find(x=>x.slug===s);if(!c)return home();document.title=nice(c.name)+' · Clients';
  const crumb='<nav class="crumb" aria-label="Breadcrumb"><a href="#">‹ Clients</a><span aria-hidden="true">›</span><span aria-current="page">'+h(nice(c.name))+'</span></nav>';
  app.innerHTML=crumb+'<div class="top"><div><h1>'+h(nice(c.name))+'</h1><p class="sub">Loading…</p></div></div>';
  let r;
  try{const response=await fetch('/studio/links?do=client&c='+encodeURIComponent(s),{redirect:'manual'});r=await response.json();if(!response.ok&&!r.error)throw Error('Could not load client');}catch(e){if(location.hash.slice(1)===s)$('.sub').textContent='Could not load this client. Reload to try again.';return;}
  if(location.hash.slice(1)!==s)return;
  if(r.error){$('.sub').textContent=r.error;return}c.r=r;
  const base='/studio/'+s,link=L.origin+base,who=first(c.name),email=r.signinMode!=='passcode',emails=r.emails||[];
  const ext=(href,label,cls)=>'<a class="btn small'+(cls?' '+cls:'')+'" href="'+h(href)+'" target="_blank" rel="noopener">'+h(label)+' ↗</a>';
  const tiny=(href,label)=>'<a href="'+h(href)+'" target="_blank" rel="noopener">'+h(label)+' ↗</a>';
  const copy=(text,label,cls)=>'<button class="btn small'+(cls?' '+cls:'')+'" data-copy="'+h(text)+'">'+h(label)+'</button>';
  let o=crumb+'<div class="top"><div><h1>'+h(nice(c.name))+'</h1><p class="sub">'+(r.codeSet?'Code '+h(r.code):'No code yet')+' · '+r.projects.length+' project'+(r.projects.length===1?'':'s')+'</p></div>'
   +'<div class="acts">'+ext(base,'See as client')+'<button class="btn" id="em">Write email</button></div></div><div id="emp"></div>';
  if(!r.codeSet)o+='<div class="panel"><h3>Give '+h(who)+' a code</h3><p class="note" style="margin:0 0 12px">2-8 letters or numbers. It goes on every project number and invoice, e.g. RMAR.</p><div class="pacts" style="margin:0"><input class="f" id="code" maxlength="8" placeholder="e.g. RMAR" aria-label="Client code" style="width:160px"><button class="btn primary" id="savecode">Save code</button><span class="note" id="cmsg"></span></div></div>';
  // One row each: how they sign in, and what they told you about themselves
  const row=(name,state,acts)=>'<div class="job-row"><h4>'+name+'</h4><div class="job-state">'+state+'</div><div class="job-acts">'+acts+'</div></div>',about=r.profile&&r.profile.length;
  o+='<section class="client-rows doc-panel">'
   +row('Sign-in',email?(emails.length?h(emails.join(', ')):'<span class="warn">No email address yet, so '+h(who)+' can’t sign in</span>'):'Passcode <span class="badge">'+h(r.passcode)+'</span>',
     (email?'<button class="btn small'+(emails.length?'':' primary')+'" id="acc">'+(emails.length?'Change':'Add email')+'</button>':copy(r.passcode,'Copy passcode'))+copy(link,'Copy page link'))+'<div id="accp"></div>'
   +row('About '+h(who),r.profile===null?'<span class="warn">Could not check Dropbox. Reload to try again.</span>':about?'✓ Answered '+h(day(r.profile[0].modified))+'. '+tiny(base+'/profile','Edit answers'):'Not answered yet. '+tiny(base+'/profile','Fill it in yourself'),
     r.profile===null?'':about?analysisBtn+viewBtn:copy(link+'/profile','Copy link','primary'))+answers(r.profile,c,'')+'</section>';
  // Projects
  o+='<div class="sec-row"><h2 class="sec">Projects</h2>'+(r.codeSet?'<button class="btn small" id="np">+ New project</button>':'')+'</div><div id="npp"></div>';
  const live=r.projects.filter(p=>!p.cancelled),gone=r.projects.filter(p=>p.cancelled);
  o+=live.length?live.map(p=>{
    const path=base+'/'+p.slug,plink=L.origin+path,briefIn=p.briefs&&p.briefs.length,files=p.delivered||0,o=p.proposals||{},ans=o.answer,offering=briefIn&&!files&&o.folder&&!(ans&&ans.choice);
    const list=(o.files||[]).filter(f=>!f.intro),done=ans&&ans.choice,now=!briefIn?'brief':offering?'proposals':'files',main=k=>k===now?'primary':'';
    // One row for each part of the job: its name, where it stands, its button. The filled button is the next thing to do.
    const brief=p.briefs===null?row('Brief','<span class="warn">Could not check Dropbox. Reload to try again.</span>',''):briefIn?row('Brief','✓ Answered '+h(day(p.briefs[0].modified)),(p.analysis?analysisBtn:'')+viewBtn.replace('>View answers',' data-label="Read brief" data-hide="Hide brief">Read brief'))
      :row('Brief','Not answered yet. '+tiny(path+'/brief','Fill it in yourself'),copy(plink+'/brief','Copy brief link',main('brief')));
    const offer=o.folder?row('Proposals',o.count===null?'<span class="warn">Could not check Dropbox. Reload to try again.</span>':(done?'✓ '+h(who)+' chose: '+h(ans.title):!list.length?'None written yet':list.length+' written, '+(o.count||'none')+' shown to '+h(who)+(o.sent?', emailed '+h(day(o.sent.at)):'')),'<a class="btn small '+main('proposals')+'" href="#'+h(s)+'/'+h(p.slug)+'">Proposals</a>')
      :row('Proposals','None','<button class="btn small" data-propose="'+h(p.folder)+'">Add proposals</button>');
    const finished=row('Finished files',files?files+' file'+(files===1?'':'s')+' on '+h(who)+'’s page. '+tiny(p.dropbox+'/deliverables','Add more'):'None yet',files?copy(plink,'Copy files link',main('files')):ext(p.dropbox+'/deliverables','Add files',main('files')));
    return '<article class="card project doc-panel" id="p-'+h(p.slug)+'"><h3>'+h(p.title)+'</h3><p class="sub">'+h(p.when)+' · <span class="project-number">'+h(p.folder)+'</span></p>'
     +'<div class="job">'+brief+answers(p.briefs,c,p.slug)+offer+(ans&&(ans.comment||ans.changed||ans.unreadable||!done)?answerBox(ans):'')+finished+'</div>'
     +'<div class="job-foot">'+tiny(path,'See as client')+tiny(p.dropbox,'Project in Dropbox')+'<details class="job-more"><summary>More</summary><div>'
      +(briefIn?tiny(path+'/brief','Edit brief'):'')+'<button class="linkish" data-copy="'+h(p.folder)+'">Copy number</button>'+(!briefIn&&!files&&!list.length?'<button class="linkish" data-rename="'+h(p.folder)+'">Rename project</button>':'')+'<button class="linkish" data-cancel="'+h(p.folder)+'" data-title="'+h(p.title)+'">Cancel project</button></div></details></div></article>';
  }).join(''):'<p class="empty">No projects'+(gone.length?' on the go':' yet')+'.'+(r.codeSet?' Press + New project.':' Give this client a code first.')+'</p>';
  if(gone.length)o+='<details class="share-doc cancelled"><summary>Cancelled ('+gone.length+')</summary>'+gone.map(p=>'<div class="acc-row"><span><b>'+h(p.title)+'</b> <span class="project-number">'+h(p.folder)+'</span></span><button class="btn small" data-restore="'+h(p.folder)+'">Restore</button></div>').join('')+'<p class="note">Cancelled projects are hidden from '+h(who)+' and their links stop opening. Everything stays in Dropbox; the number stays used.</p></details>';
  o+='<p class="foot">'+tiny(r.dropbox,'Client folder in Dropbox')+'<button class="btn small" data-help>Help</button></p>';
  app.innerHTML=o;
  $('#em').onclick=()=>emailPanel(c);
  if($('#acc'))$('#acc').onclick=()=>accessPanel(c);
  const setStatus=async(project,status)=>{const x=await post('status',{client:s,project,status});if(x.error)alert(x.error);else client(s)};
  $$('[data-cancel]').forEach(b=>b.onclick=()=>{if(confirm('Cancel '+b.dataset.title+'? '+who+' stops seeing it and its links stop opening. You can restore it.'))setStatus(b.dataset.cancel,'cancelled')});
  $$('[data-restore]').forEach(b=>b.onclick=()=>setStatus(b.dataset.restore,'active'));
  $$('[data-propose]').forEach(b=>b.onclick=async()=>{b.disabled=true;const x=await post('proposals',{client:s,project:b.dataset.propose});if(x.error){alert(x.error);b.disabled=false}else location.hash=s+'/'+r.projects.find(p=>p.folder===b.dataset.propose).slug});
  $$('[data-rename]').forEach(b=>b.onclick=()=>newProject(c,r.projects.find(x=>x.folder===b.dataset.rename)));
  if(!r.codeSet){$('#savecode').onclick=async()=>{const m=$('#cmsg');m.className='note';m.textContent='Saving…';const x=await post('code',{client:s,code:$('#code').value});if(x.error){m.className='note bad';m.textContent=x.error}else client(s)}}
  else $('#np').onclick=()=>newProject(c);
}
const answerBox=ans=>'<div class="prop-answer"><b>'+(ans.unreadable?'Could not read the answer to the proposals':ans.choice?'Chose: '+h(ans.title):'Proposals: comment, none chosen yet')+'</b><small>'+h([day(ans.at),ans.by==='owner'?'sent from your browser':''].filter(Boolean).join(' · '))+(ans.changed?' <span class="warn">That proposal has changed since.</span>':'')+'</small>'+(ans.comment?'<p>'+h(ans.comment)+'</p>':'')+'</div>';
// ---------- Enrico's own page for one project's proposals: every one in full, ticked or not. The client's page only ever
// shows the ticked ones. Ticks save at once, one at a time; the page then redraws in place.
async function proposalsView(s,slug,quiet){
  const here=s+'/'+slug,keep=scrollY,c=L.clients.find(x=>x.slug===s);if(!c)return home();app.className='wide';document.title='Proposals · '+nice(c.name);
  const top=x=>'<nav class="crumb" aria-label="Breadcrumb"><a href="#">‹ Clients</a><span aria-hidden="true">›</span><a href="#'+h(s)+'">'+h(nice(c.name))+'</a><span aria-hidden="true">›</span><span aria-current="page">'+h(x)+'</span></nav>';
  if(!quiet)app.innerHTML=top('Proposals')+'<div class="top"><div><h1>Proposals</h1><p class="sub" role="status">Loading…</p></div></div>';
  const stop=t=>{if(decodeURIComponent(location.hash.slice(1))===here)app.innerHTML=top('Proposals')+'<div class="top"><div><h1>Proposals</h1><p class="sub" role="alert">'+h(t)+'</p></div></div>'};
  let r;try{r=await(await fetch('/studio/links?do=client&c='+encodeURIComponent(s),{redirect:'manual'})).json()}catch(e){return stop('Could not load the proposals. Reload to try again.')}
  if(!window.ClientBoard&&document.readyState==='loading')await new Promise(go=>addEventListener('DOMContentLoaded',go,{once:true}));
  if(decodeURIComponent(location.hash.slice(1))!==here)return;
  if(r.error)return stop(r.error);c.r=r;
  const p=r.projects.find(x=>x.slug===slug);if(!p||p.cancelled)return stop(p?'This project is cancelled. Restore it on the client’s page first.':'No such project.');
  const o=p.proposals||{},list=o.files||[],who=first(c.name),link=L.origin+'/studio/'+s+'/'+slug+'/proposals',folder=p.dropbox+'/proposals',mail=r.signinMode!=='passcode'&&r.emails.length;
  if(o.count===null)return stop('Could not check the proposals in Dropbox. Reload to try again.');
  const add=!o.folder?'<button class="btn small" data-make>Add proposals</button>':'<a class="btn small" href="'+h(folder)+'" target="_blank" rel="noopener">Proposals folder in Dropbox ↗</a>';
  app.innerHTML=top(p.title+': proposals')+'<div class="top"><div><h1>Proposals</h1><p class="sub">'+h(p.title)+' · Only you see this page. Tick the ones '+h(who)+' can see.</p></div><div class="acts">'+add+'</div></div>'
   +(o.answer?answerBox(o.answer):'')
   +(list.length?'<div class="pv-grid'+(o.long?' long':'')+'">'+list.map(f=>'<article class="pv'+(f.on?' on':'')+(f.intro?' pv-intro':'')+'"><div class="pv-top"><label><input type="checkbox" value="'+h(f.file)+'" aria-label="Show to '+h(who)+': '+h(f.title)+'"'+(f.on?' checked':'')+(f.tooLong&&!f.on?' disabled':'')+'><span>'+(f.on?h(who)+' can see this':'Hidden from '+h(who))+'</span></label><a href="'+h(folder)+'?preview='+encodeURIComponent(f.file)+'" target="_blank" rel="noopener" aria-label="Edit '+h(f.title)+' in Dropbox">Edit ↗</a></div>'+(f.intro?'<p class="pv-kind">Introduction, above the proposals</p>':'')+'<h2>'+h(f.title)+'</h2><div class="cb-notes"></div></article>').join('')+'</div>'
     +'<div class="project"><div class="pv-bar"><span role="status" class="pv-say">'+h(who)+(o.count?' can see '+o.count+' of '+list.filter(f=>!f.intro).length+' proposals'+(list.some(f=>f.intro&&f.on)?' and the introduction':''):' can’t see any of these yet')+'. '+(o.sent?'Emailed '+h(day(o.sent.at))+(o.sent.to?' to '+h(o.sent.to):'')+'.':'Not emailed yet.')+(mail?'':' Add a sign-in email on the client’s page to email them from here.')+'</span>'
      +(o.count?'<a class="btn small" href="'+h(link)+'" target="_blank" rel="noopener">See as client ↗</a><button class="btn small'+(mail?'':' primary')+'" data-copy="'+h(link)+'">Copy link</button>':'')
      +(mail?'<button class="btn small primary" id="pvmail"'+(o.count?'':' disabled')+'>'+(o.sent?'Email again':'Email these')+'</button>':'')+'</div><div class="offer-mail"></div></div>'
    :'<p class="empty">No proposals yet. '+(o.folder?'Put one text file per proposal (.md or .txt) in the Dropbox folder, with # and the title on the first line, then reload this page. A file called introduction.md shows above them, as a page to read, not a choice.':'Press Add proposals to make their folder in Dropbox.')+'</p>');
  $$('.pv .cb-notes',app).forEach((e,i)=>{const f=list[i];if(f.tooLong||f.unread||!f.text)e.textContent=f.tooLong?'Too long to show.':f.unread?'Could not read this file. Reload to try again.':'Only a title so far.';else if(window.ClientBoard&&ClientBoard.notes)ClientBoard.notes(e,f.text);else{e.style.whiteSpace='pre-wrap';e.textContent=f.text}});
  if(quiet)scrollTo(0,keep);
  if($('[data-make]'))$('[data-make]').onclick=async e=>{e.target.disabled=true;const x=await post('proposals',{client:s,project:p.folder});if(x.error){alert(x.error);e.target.disabled=false}else proposalsView(s,slug,true)};
  if($('#pvmail'))$('#pvmail').onclick=()=>offerMail(c,p,$('.project',app));
  const boxes=$$('.pv input',app);
  boxes.forEach(b=>b.onchange=async()=>{const files=boxes.filter(i=>i.checked).map(i=>i.value),off=boxes.map(i=>i.disabled),say=$('.pv-say',app);boxes.forEach(i=>i.disabled=true);if($('#pvmail'))$('#pvmail').disabled=true;$('.offer-mail',app).innerHTML='';say.className='pv-say';say.textContent='Saving…';
    let x;try{x=await post('offer',{client:s,project:p.folder,files})}catch(e){x={error:'Could not save. Try again.'}}
    if(x.error){b.checked=!b.checked;boxes.forEach((i,n)=>i.disabled=off[n]);if($('#pvmail'))$('#pvmail').disabled=!o.count;say.className='pv-say bad';say.textContent=x.error;return}
    await proposalsView(s,slug,true);const again=$$('.pv input',app).find(i=>i.value===b.value);if(again)again.focus({preventScroll:true})})}
// The email with the proposals link. Wording: Admin > Settings > Client links > Messages > Proposals; without it, only the link.
function offerMail(c,p,card){const box=$('.offer-mail',card),r=c.r,link=L.origin+'/studio/'+c.slug+'/'+p.slug+'/proposals',on=p.proposals.files.filter(f=>f.on),v={name:first(c.name),project:p.title,link};
  if(box.innerHTML){box.innerHTML='';return}
  const text=fill(L.msg.proposals||'{link}',v);
  box.innerHTML='<div class="panel"><h3>Email '+h(v.name)+'</h3><p class="note">With the link to: '+on.map(f=>h(f.title)).join(', ')+'.</p><div class="grid"><fieldset class="wide to"><legend>To</legend>'+r.emails.map(e=>'<label><input type="checkbox" value="'+h(e)+'"'+(r.emails.length===1?' checked':'')+'>'+h(e)+'</label>').join('')+'</fieldset>'
   +'<label class="wide">Subject<input class="f" maxlength="200" value="'+h(fill(L.msg.proposals_subject||'{project}: proposals',v))+'"></label><label class="wide">Message<textarea class="f" rows="8" maxlength="10000" style="font:inherit;line-height:1.5;padding:10px 12px"></textarea></label></div>'
   +'<div class="pacts"><button class="btn primary" data-go>Send</button><button class="btn" data-no>Close</button><span class="note" role="status">From info@cardopoli.com, with a copy to you.</span></div></div>';
  const area=$('textarea',box),go=$('[data-go]',box),note=$('.pacts .note',box);area.value=text.includes(link)?text:text+'\\n\\n'+link;
  const say=(t,bad)=>{note.className='note'+(bad?' bad':'');note.textContent=t};
  $('[data-no]',box).onclick=()=>box.innerHTML='';
  go.onclick=async()=>{const to=$$('.to input:checked',box).map(i=>i.value);if(!to.length){say('Tick who it goes to.',true);return}
    if(!confirm('Send this email to '+to.join(', ')+' now? It cannot be called back.'))return;
    go.disabled=true;say('Sending…');let x;
    try{x=await post('offer-send',{client:c.slug,project:p.folder,to,subject:$('.grid input.f',box).value,message:area.value,files:on.map(f=>f.file)})}catch(e){x={error:'The email was not confirmed. Before sending again, check whether a copy reached you.'}}
    if(x.error){say(x.error,true);go.disabled=false;return}
    if(x.warning)alert(x.warning);proposalsView(c.slug,p.slug,true)};
  box.scrollIntoView({block:'nearest',behavior:'smooth'});area.focus({preventScroll:true})}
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
  let to='';try{to=localStorage.getItem(key)||''}catch(e){}to=to||(r.emails||[]).join(', ');
  p.innerHTML='<div class="panel"><h3>Email '+h(first(c.name))+'</h3><div class="grid"><label>To<input class="f" id="eto" type="email" multiple placeholder="their email" value="'+h(to)+'"></label>'
   +'<label>Subject<input class="f" id="esu" value="'+h(subj)+'"></label><label class="wide">Message (edit freely)<textarea class="f" id="ebo" rows="16" style="font:inherit;line-height:1.5;padding:10px 12px">'+h(body)+'</textarea></label></div>'
   +'<div class="pacts"><button class="btn primary" id="eop">Open in Mail</button><button class="btn" id="ecp">Copy email text</button><button class="btn" id="ecx">Close</button><span class="note" id="emsg"></span></div></div>';
  const to_=$('#eto',p),su=$('#esu',p),bo=$('#ebo',p);
  to_.oninput=()=>{try{localStorage.setItem(key,to_.value.trim())}catch(e){}};
  $('#eop',p).onclick=()=>{const u='mailto:'+encodeURIComponent(to_.value.trim())+'?subject='+encodeURIComponent(su.value)+'&body='+encodeURIComponent(bo.value);
    if(u.length>1900)$('#emsg',p).textContent='Long message: if your mail app cuts it, use Copy email text instead.';location.href=u};
  $('#ecp',p).onclick=()=>navigator.clipboard.writeText(su.value+'\\n\\n'+bo.value).then(()=>{$('#emsg',p).textContent='Copied ✓ (subject on the first line)'});
  $('#ecx',p).onclick=()=>p.innerHTML='';p.scrollIntoView({block:'start',behavior:'smooth'});bo.focus()}
function newProject(c,old){const p=$('#npp'),r=c.r;
  p.innerHTML='<div class="panel"><h3>'+(old?'Rename '+h(old.title):'New project')+'</h3>'+(old?'<p class="note">The project number and its address change. If you have already sent its brief link, that link will stop working.</p>':'')+'<div class="grid"><label>Kind of work<select class="f" id="k"><option value="">None</option>'+L.kinds.map(k=>'<option value="'+h(k.code)+'">'+h(k.label)+' ('+h(k.code)+')</option>').join('')+'</select></label>'
   +'<label>Name (optional)<input class="f" id="n" maxlength="40" placeholder="e.g. Spring classes"></label>'
   +'<label>Month<select class="f" id="m">'+L.months.map((m,i)=>'<option'+(i===L.now.m?' selected':'')+'>'+m+'</option>').join('')+'</select></label>'
   +'<label>Year<select class="f" id="y">'+[L.now.yy-1,L.now.yy,L.now.yy+1].map(y=>'<option'+(y===L.now.yy?' selected':'')+'>'+String(y).padStart(2,'0')+'</option>').join('')+'</select></label></div>'
   +'<div class="preview"><small>Project number (folder name and invoice)</small><span id="pv">Pick a kind of work or type a name</span></div>'
   +'<div class="pacts"><button class="btn primary" id="go" disabled>'+(old?'Rename':'Create project')+'</button><button class="btn" id="cx">Cancel</button><span class="note" id="msg"></span></div></div>';
  if(old){$('#k',p).value=old.kind;$('#n',p).value=old.name?old.title:'';$('#m',p).value=old.mon;$('#y',p).value=old.yy}
  const v=()=>{const k=$('#k',p).value,n=slug($('#n',p).value).toUpperCase(),m=$('#m',p).value,y=$('#y',p).value;
    if(!k&&!n){$('#pv',p).textContent='Pick a kind of work or type a name';$('#go',p).disabled=true;return}
    const nn=old&&old.mon===m&&old.yy===y?old.nn:Math.max(0,...r.projects.filter(x=>x.mon===m&&x.yy===y).map(x=>x.nn))+1;
    $('#pv',p).textContent='PRO-'+r.code+(k?'-'+k:'')+(n?'-'+n:'')+'_'+m+y+'_'+String(nn).padStart(2,'0');$('#go',p).disabled=false};
  $$('select,input',p).forEach(e=>e.addEventListener('input',v));$('#cx',p).onclick=()=>p.innerHTML='';$('#k',p).focus();if(old){v();p.scrollIntoView({block:'start',behavior:'smooth'})}
  $('#go',p).onclick=async()=>{const m=$('#msg',p);$('#go',p).disabled=true;m.className='note';m.textContent=old?'Renaming…':'Creating…';
    const x=await post(old?'rename':'project',{client:c.slug,project:old?old.folder:'',kind:$('#k',p).value,name:$('#n',p).value,mon:$('#m',p).value,yy:$('#y',p).value});
    if(x.error){m.className='note bad';m.textContent=x.error;$('#go',p).disabled=false;return}client(c.slug)}}

// the address decides the view, so Back and Forward work
const route=()=>{const [s,p]=decodeURIComponent(location.hash.slice(1)).split('/');scrollTo(0,0);p?proposalsView(s,p):s?client(s):home()};
addEventListener('hashchange',route);route();
})();`;
