// Page notes (8 Dec 2026): Enrico leaves directions on any page of the live site ("Note" in the owner pill);
// they're saved in one Dropbox file, keyed by page address, for the next assistant to act on ("do the notes").
// Owner only (same cookie as /studio/links); visitors get 404. Never touches the repo, so saving doesn't rebuild the site.
import { isOwner } from './owner.js';
import { accessToken } from './inbox.js';

const FILE = '/03_PROJECTS/ZZ_Websites/Cardopoli/Site notes/_site-notes.json';   // website folder, never a client-shared folder
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const arg = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

async function load(env) {
  const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: {
    authorization: 'Bearer ' + await accessToken(env), 'dropbox-api-arg': arg({ path: FILE }) } });
  if (r.status === 409) return { notes: {} };
  if (!r.ok) throw new Error('Dropbox said ' + r.status);
  try { const d = await r.json(); return d && d.notes ? d : { notes: {} }; } catch { return { notes: {} }; }
}

export async function notes(request, env, url) {
  if (!(await isOwner(request, env))) return new Response('Not found', { status: 404 });
  try {
    const data = await load(env);
    if (request.method === 'GET') {
      const p = url.searchParams.get('p');
      return json(p ? { page: p, note: data.notes[p] || null } : data);
    }
    if (request.method === 'POST') {
      const b = await request.json().catch(() => null);
      if (!b || typeof b.p !== 'string' || !b.p.startsWith('/') || b.p.length > 300) return json({ error: 'bad page' }, 400);
      const text = String(b.text || '').trim().slice(0, 4000);
      if (text) data.notes[b.p] = { text, title: String(b.title || '').slice(0, 200), updated: new Date().toISOString() };
      else delete data.notes[b.p];
      data.about = 'Directions Enrico left on cardopoli.com pages. Act on them (asking him first), then remove each note and log what was done.';
      const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: {
        authorization: 'Bearer ' + await accessToken(env), 'content-type': 'application/octet-stream',
        'dropbox-api-arg': arg({ path: FILE, mode: 'overwrite', mute: true }) }, body: JSON.stringify(data, null, 1) });
      return r.ok ? json({ ok: true, count: Object.keys(data.notes).length }) : json({ error: 'Dropbox said ' + r.status }, 502);
    }
    return json({ error: 'method' }, 405);
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
