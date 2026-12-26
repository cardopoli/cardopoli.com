// Project numbers, one place for the rules (used by the link page, the client pages and the inbox).
//
//   PRO-<CODE>-<KIND>-<NAME>_<MON><YY>_<NN>     e.g. PRO-RMAR-PH-CLASSES_DEC26_01
//   KIND or NAME may be left out (not both):    PRO-RMAR-PH_DEC26_01, PRO-RMAR-CLASSES_DEC26_01
// CODE  = the client's code, in <CLIENT>/code.txt (2-8 letters/numbers); older folders without one use the folder
//         name without spaces (ROSAMOND MARTIN -> ROSAMONDMARTIN).
// KIND  = a code from the kinds list (static/client-settings.json, edited in /admin/ > Settings > Client links).
// NN    = the next free number for that client and month.
// The folder name is the project number (also on the invoice). The web address and the heading are read from it:
//   NAME given  -> /classes, "Classes";   no NAME -> /photo-dec26, "Photo".
// If two projects of one client would share an address, the later one gets the month added (classes-jan27).

import { accessToken } from './inbox.js';

export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DEFAULTS = {
  kinds: [
    { code: 'PH', word: 'photo', label: 'Photo' }, { code: 'VID', word: 'video', label: 'Video' },
    { code: 'AD', word: 'art-direction', label: 'Art direction' }, { code: 'WEB', word: 'website', label: 'Website design' },
    { code: 'WC', word: 'website-care', label: 'Website care' }, { code: 'GD', word: 'design', label: 'Graphic design' },
    { code: 'STR', word: 'strategy', label: 'Marketing strategy' }, { code: 'DM', word: 'digital', label: 'Digital marketing' },
    { code: 'CON', word: 'consultation', label: 'Consultation' },
  ],
  messages: {
    profile: 'Hi {name}, before we start, could you tell me a bit about you and your work here? It takes about ten minutes and saves as you go: {link}',
    brief: 'Hi {name}, here is the brief for {project}. Fill in what you can, nothing is set in stone: {link}',
    deliverables: 'Hi {name}, your files for {project} are ready. Pictures, video and downloads all in one place: {link}',
    projects: 'Hi {name}, all your projects with me live here: {link}',
  },
};

// the editable settings (kinds and messages), read from the site's own files
export async function settings(env, origin) {
  try {
    const r = await env.ASSETS.fetch(new Request(origin + '/client-settings.json'));
    if (r.ok) {
      const j = await r.json();
      const kinds = (j.kinds || []).filter(k => k && /^[A-Z0-9]{1,6}$/i.test(k.code || ''))
        .map(k => ({ code: k.code.toUpperCase(), word: slugify(k.word || k.label || k.code), label: k.label || k.code }));
      return { kinds: kinds.length ? kinds : DEFAULTS.kinds, messages: { ...DEFAULTS.messages, ...(j.messages || {}) } };
    }
  } catch (e) { /* fall back */ }
  return DEFAULTS;
}

export const slugify = s => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
export const clientSlug = name => name.toLowerCase().trim().replace(/\s+/g, '-');
const title = s => s.replace(/-/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const enc = s => s.replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// one folder name -> its parts, or null if it isn't a project
export function parse(folder, kinds) {
  const m = folder.match(/^PRO-([A-Z0-9]+)-(.+?)_([A-Z]{3})(\d{2})_(\d+)$/i);
  if (!m || !MONTHS.includes(m[3].toUpperCase())) return null;
  const parts = m[2].split('-');
  const kind = kinds.find(k => k.code === parts[0].toUpperCase()) || null;
  const name = kind ? parts.slice(1).join('-') : m[2];
  const mon = m[3].toUpperCase(), yy = m[4];
  return {
    folder, code: m[1].toUpperCase(), kind, name: name.toUpperCase(), mon, yy, nn: Number(m[5]),
    when: `${mon[0]}${mon.slice(1).toLowerCase()} 20${yy}`,
    title: name ? title(name) : kind.label,
    base: name ? slugify(name) : `${kind.word}-${mon.toLowerCase()}${yy}`,
    order: Number(yy) * 10000 + MONTHS.indexOf(mon) * 100 + Number(m[5]),
  };
}

// a client's folder entries -> their projects, oldest first, each with its own web address (slug)
export function projects(entries, kinds) {
  const list = entries.filter(e => e['.tag'] === 'folder').map(e => {
    const p = parse(e.name, kinds); if (p) p.path = e.path_display; return p;
  }).filter(Boolean).sort((a, b) => a.order - b.order);
  const used = new Set();
  for (const p of list) {
    let s = p.base;
    if (used.has(s)) s = `${p.base}-${p.mon.toLowerCase()}${p.yy}`;
    if (used.has(s)) s = `${s}-${String(p.nn).padStart(2, '0')}`;
    used.add(s); p.slug = s;
  }
  return list;
}

// ---- Dropbox helpers
export async function api(env, endpoint, body) {
  const t = await accessToken(env);
  return fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', redirect: 'manual', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
}
export async function listAll(env, path) {
  const out = [];
  let r = await api(env, 'files/list_folder', { path });
  if (!r.ok) return null;
  let page = await r.json();
  for (;;) {
    out.push(...(page.entries || []));
    if (!page.has_more) return out;
    page = await (await api(env, 'files/list_folder/continue', { cursor: page.cursor })).json();
  }
}
export async function writeText(env, path, text, overwrite) {
  const t = await accessToken(env);
  return fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: {
    authorization: 'Bearer ' + t, 'content-type': 'application/octet-stream',
    'dropbox-api-arg': enc(JSON.stringify({ path, mode: overwrite ? 'overwrite' : 'add', autorename: !overwrite, mute: false })) },
    body: new TextEncoder().encode(text) });
}
export async function readText(env, path) {
  const t = await accessToken(env);
  const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', redirect: 'manual', headers: {
    authorization: 'Bearer ' + t, 'dropbox-api-arg': enc(JSON.stringify({ path })) } });
  return r.ok ? r.text() : null;
}

// the client's code: code.txt in their folder, or the folder name without spaces for older folders
export async function clientCode(env, folder) {
  const t = (await readText(env, `${folder.path_display}/code.txt`) || '').trim().toUpperCase();
  return { code: /^[A-Z0-9]{2,8}$/.test(t) ? t : folder.name.toUpperCase().replace(/[^A-Z0-9]/g, ''), set: /^[A-Z0-9]{2,8}$/.test(t) };
}

// make a numbered project folder (with deliverables/ and working/) and return it
export async function makeProject(env, folder, code, kinds, { kind, name, mon, yy }) {
  const K = kinds.find(k => k.code === String(kind || '').toUpperCase()) || null;
  const NAME = slugify(name || '').toUpperCase();
  if (!K && !NAME) return { error: 'Pick a kind of work or type a name' };
  mon = String(mon || '').toUpperCase(); yy = String(yy || '');
  if (!MONTHS.includes(mon) || !/^\d{2}$/.test(yy)) return { error: 'Bad month' };
  const mine = projects(await listAll(env, folder.path_display) || [], kinds);
  const nn = Math.max(0, ...mine.filter(p => p.mon === mon && p.yy === yy).map(p => p.nn)) + 1;
  const number = `PRO-${code}${K ? '-' + K.code : ''}${NAME ? '-' + NAME : ''}_${mon}${yy}_${String(nn).padStart(2, '0')}`;
  const base = `${folder.path_display}/${number}`;
  for (const p of [base, `${base}/deliverables`, `${base}/working`]) {
    const r = await api(env, 'files/create_folder_v2', { path: p, autorename: false });
    if (!r.ok && r.status !== 409) return { error: 'Dropbox would not make the folder' };
  }
  const p = projects(await listAll(env, folder.path_display) || [], kinds).find(x => x.folder === number);
  return { ok: true, number, slug: p ? p.slug : '', path: base };
}

// Cancelled projects (23 Dec 2026): status.txt in the project folder says "cancelled". Nothing is moved or deleted;
// the client stops seeing it, Enrico can restore it (status.txt then says "active"). Its number stays used.
export async function projectStatus(env, folderPath) {
  const t = await readText(env, folderPath + '/status.txt');
  return t && t.trim().toLowerCase() === 'cancelled' ? 'cancelled' : 'active';
}
const cancelCache = new Map();   // per worker instance, 60 s: file downloads should not each cost three Dropbox calls
export const forgetCancelled = () => cancelCache.clear();
export async function cancelledFor(env, clientSlug, projectSlug, kinds) {
  const key = clientSlug + '/' + projectSlug, hit = cancelCache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  let value = false;
  const c = await findClient(env, clientSlug);
  if (c) {
    const p = projects(await listAll(env, c.path_display) || [], kinds).find(x => x.slug === projectSlug);
    value = !!p && await projectStatus(env, p.path) === 'cancelled';
  }
  cancelCache.set(key, { value, until: Date.now() + 60000 });
  return value;
}

// Rename a project (23 Dec 2026): only while nothing has gone out - no brief and nothing in deliverables. The folder,
// and with it the project number and the address, change; the running number stays unless the month changes.
export async function renameProject(env, folder, code, kinds, fromFolder, { kind, name, mon, yy }) {
  const K = kinds.find(k => k.code === String(kind || '').toUpperCase()) || null;
  const NAME = slugify(name || '').toUpperCase();
  if (!K && !NAME) return { error: 'Pick a kind of work or type a name' };
  mon = String(mon || '').toUpperCase(); yy = String(yy || '');
  if (!MONTHS.includes(mon) || !/^\d{2}$/.test(yy)) return { error: 'Bad month' };
  const mine = projects(await listAll(env, folder.path_display) || [], kinds);
  const cur = mine.find(p => p.folder === fromFolder);
  if (!cur) return { error: 'No such project' };
  const [inside, done] = await Promise.all([listAll(env, cur.path), listAll(env, cur.path + '/deliverables')]);
  if (!inside || inside.some(e => e['.tag'] === 'file' && /^brief(-.+)?\.md$/.test(e.name))) return { error: 'It already has a brief, so its links are out: cancel it and make a new one instead' };
  if (inside.some(e => e['.tag'] === 'folder' && e.name.toLowerCase() === 'proposals') && (await listAll(env, cur.path + '/proposals') || [1]).length) return { error: 'It already has proposals: cancel it and make a new one instead' };
  if (done === null || done.length) return { error: 'It already has finished files: cancel it and make a new one instead' };
  const nn = cur.mon === mon && cur.yy === yy ? cur.nn : Math.max(0, ...mine.filter(p => p.mon === mon && p.yy === yy).map(p => p.nn)) + 1;
  const number = `PRO-${code}${K ? '-' + K.code : ''}${NAME ? '-' + NAME : ''}_${mon}${yy}_${String(nn).padStart(2, '0')}`;
  if (number === cur.folder) return { ok: true, number, slug: cur.slug, same: true };
  const r = await api(env, 'files/move_v2', { from_path: cur.path, to_path: `${folder.path_display}/${number}`, autorename: false });
  if (!r.ok) return { error: r.status === 409 ? 'A project with that number already exists' : 'Dropbox would not rename the folder' };
  const p = projects(await listAll(env, folder.path_display) || [], kinds).find(x => x.folder === number);
  return { ok: true, number, slug: p ? p.slug : '' };
}

// a client folder from the address part (rosamond-martin finds "ROSAMOND MARTIN")
export async function findClient(env, slug) {
  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  const tries = [`${root}/${slug}`];
  if (slug.includes('-')) tries.push(`${root}/${slug.replace(/-/g, ' ')}`);
  for (const p of tries) {
    const r = await api(env, 'files/get_metadata', { path: p });
    if (r.ok) { const m = await r.json(); if (m['.tag'] === 'folder') return m; }
  }
  return null;
}
