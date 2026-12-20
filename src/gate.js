// Client passcodes (4 Dec 2026). Every client page - /studio/<client>, their projects, deliverables, zips, the profile
// and brief forms - asks for that client's passcode once; the browser then remembers it for a year (a cookie for
// /studio/<client> only). Enrico (the owner cookie from /studio/links) never gets asked.
//
// The passcode is worked out from the client's address and a secret, so nothing is stored anywhere:
// six letters/numbers with no look-alikes (no 0/O, 1/I/L). It shows on the Clients page and in every Copy message.
// The secret is CLIENT_KEY if set, otherwise STUDIO_KEY. To give every client a new passcode, set or change CLIENT_KEY
// (Cloudflare > Workers > cardopoli > Settings > Variables and secrets). /studio/links has its own passcode.

import { isOwner } from './owner.js';
import { page, esc } from './studio.js';

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const enc = s => new TextEncoder().encode(s);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

export async function passcode(env, client) {
  const secret = env.CLIENT_KEY || env.STUDIO_KEY;
  if (!secret) return '';
  const key = await crypto.subtle.importKey('raw', enc(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc('client-passcode:' + client.toLowerCase())));
  return [...b.slice(0, 6)].map(x => ABC[x % ABC.length]).join('');
}
const cookieName = client => 'cp_c_' + client.replace(/[^a-z0-9]/g, '_');
const proof = async code => hex(await crypto.subtle.digest('SHA-256', enc('client-ok:' + code)));
const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Check the existing owner or client session without reading a submission body.
export async function clientCanAccess(request, env, client) {
  if (await isOwner(request, env)) return true;
  const code = await passcode(env, client);
  if (!code) return false;
  const want = await proof(code), name = cookieName(client);
  return (request.headers.get('cookie') || '').split(/;\s*/).some(c => c === name + '=' + want);
}

// null = let them in; otherwise the passcode page (or the redirect after a right passcode)
export async function gate(request, env, url) {
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const client = (parts[1] || '').toLowerCase();
  if (parts[0] !== 'studio' || !client || client === 'links') return null;
  if (await isOwner(request, env)) return null;
  const code = await passcode(env, client);
  if (!code) return page('Not available', '<p class="st-empty" style="padding:20vh 0">This page isn\'t available just now.</p>');
  const want = await proof(code);
  const name = cookieName(client);
  const has = (request.headers.get('cookie') || '').split(/;\s*/).some(c => c === name + '=' + want);
  if (has) return null;

  let wrong = false;
  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    if (form && clean(form.get('code')) === code) {
      return new Response(null, { status: 303, headers: {
        location: url.pathname + url.search,
        'set-cookie': `${name}=${want}; Path=/studio/${encodeURIComponent(client)}; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store' } });
    }
    wrong = true;
    await new Promise(r => setTimeout(r, 800));   // slows down guessing
  }
  const r = page('Private page', `<form class="st-gate" method="post" action="${esc(url.pathname + url.search)}">
    <h1>This page is private</h1>
    <p>Type the passcode from the message you were sent. You only need to do this once on this device.</p>
    <label>Passcode<input name="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="12" required autofocus></label>
    ${wrong ? '<p class="bad">That passcode doesn\'t match. Check the message, or ask Enrico.</p>' : ''}
    <button type="submit">Open</button>
  </form>`, `<style>.st-gate{max-width:360px;margin:16vh 0 0}.st-gate h1{font:500 22px/1.3 var(--cp-font);margin:0 0 8px}
.st-gate p{color:var(--cp-dim);margin:0 0 20px}.st-gate label{display:flex;flex-direction:column;gap:6px;font:500 11px/1 var(--cp-mono,monospace);letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim)}
.st-gate input{font:500 20px/1 var(--cp-mono,monospace);letter-spacing:.2em;text-transform:uppercase;min-height:46px;padding:0 12px;border:1px solid #cfcfcf;border-radius:8px;color:#111}
.st-gate button{margin-top:14px;min-height:40px;padding:0 18px;border-radius:8px;border:1px solid #111;background:#111;color:#fff;font:500 14px/1 var(--cp-font);cursor:pointer}
.st-gate .bad{color:#b3261e;margin:12px 0 0}</style>`);
  return new Response(r.body, { status: wrong ? 401 : 200, headers: r.headers });
}
