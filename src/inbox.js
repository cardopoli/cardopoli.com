// /inbox (POST) - files a sent form into the client's Dropbox folder.
//
// The brief page sends { form, code, markdown }. The answers are saved as
//   <CLIENTS_ROOT>/<CODE>/_inbox/<form>-<date>-<time>.md
// only if <CLIENTS_ROOT>/<CODE>/ already exists: Enrico makes that folder when he takes a client on, so the folder
// is the invitation and strangers can't fill his Dropbox. Nothing else is possible through this door.
//
// Needs its own Dropbox app with write access, as three secrets on this worker:
//   INBOX_APP_KEY, INBOX_APP_SECRET, INBOX_REFRESH_TOKEN   (hugo-site-kit docs/client-projects.md)
// and, optionally, the variable CLIENTS_ROOT (default "/Clients").

const MAX_BYTES = 200 * 1024;
let token = null, tokenUntil = 0;

async function accessToken(env) {
  if (token && Date.now() < tokenUntil) return token;
  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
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

export async function inbox(request, env) {
  const origin = new URL(request.url).origin;
  if (request.method !== 'POST') return answer(405, { error: 'POST only' }, origin);
  // only the site's own pages may send
  const from = request.headers.get('origin');
  if (from && from !== origin) return answer(403, { error: 'not allowed' }, origin);
  if (!env.INBOX_REFRESH_TOKEN) return answer(503, { error: 'inbox not connected yet' }, origin);
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return answer(413, { error: 'too long' }, origin);

  let job;
  try { job = JSON.parse(await request.text()); } catch { return answer(400, { error: 'bad request' }, origin); }
  const code = String(job.code || '').trim();
  const form = String(job.form || 'brief').trim().toLowerCase();
  const text = String(job.markdown || '');
  if (!/^[A-Za-z0-9-]{2,40}$/.test(code) || !/^[a-z0-9-]{1,40}$/.test(form)) return answer(400, { error: 'bad code' }, origin);
  if (!text || text.length > MAX_BYTES) return answer(400, { error: 'empty or too long' }, origin);

  const root = (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
  const folder = `${root}/${code}`;
  const t = await accessToken(env);
  const api = (endpoint, body) => fetch('https://api.dropboxapi.com/2/' + endpoint, {
    method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  // the client's folder must already exist (Dropbox paths ignore letter case)
  const meta = await api('files/get_metadata', { path: folder });
  if (!meta.ok) return answer(404, { error: 'unknown client' }, origin);
  const m = await meta.json();
  if (m['.tag'] !== 'folder') return answer(404, { error: 'unknown client' }, origin);

  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);   // 2026-12-03-19-30
  const path = `${m.path_display}/_inbox/${form}-${stamp}.md`;
  const up = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + t, 'content-type': 'application/octet-stream',
      'dropbox-api-arg': JSON.stringify({ path, mode: 'add', autorename: true, mute: false })
        .replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) },
    body: new TextEncoder().encode(text),
  });
  if (!up.ok) return answer(502, { error: 'could not save' }, origin);
  return answer(200, { ok: true }, origin);
}
