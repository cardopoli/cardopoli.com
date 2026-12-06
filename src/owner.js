// Enrico's own navigation bar: on every /studio page (client pages and forms), the Post manager (/manage/), Tools
// (/tools/) and, as a small floating version, the website admin (/admin/). ONLY shown to a browser that has typed the
// passcode on /studio/links (cookie cp_links). Clients never see it.

export const COOKIE = 'cp_links';
export async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cardopoli-links:' + s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function isOwner(request, env) {
  if (!env.STUDIO_KEY) return false;
  const has = (request.headers.get('cookie') || '').split(/;\s*/).filter(c => c.startsWith(COOKIE + '=')).map(c => c.slice(COOKIE.length + 1));
  const want = await hash(env.STUDIO_KEY);
  return has.includes(want) ? want : false;
}
export const ownerCookie = v => `${COOKIE}=${v}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;

const BAR_CSS = `#cp-owner{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:8px 12px;background:#111;color:#fff;font:13px/1.3 "Inter Tight",system-ui,sans-serif}
#cp-owner a,#cp-owner button{color:#fff;text-decoration:none;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:6px 10px;font:inherit;cursor:pointer}
#cp-owner a:hover,#cp-owner button:hover{background:rgba(255,255,255,.2)}#cp-owner a:focus-visible,#cp-owner button:focus-visible{outline:2px solid #fff;outline-offset:1px}
#cp-owner .here{background:var(--tool,#fff);color:var(--tool-ink,#111);border-color:var(--tool,#fff)}#cp-owner .div{width:1px;height:20px;background:rgba(255,255,255,.25)}#cp-owner .sp{flex:1}#cp-owner small{opacity:.45}
@media print{#cp-owner{display:none}}`;

// the bar for this address
export function bar(pathname) {
  const p = pathname.split('/').filter(Boolean).map(decodeURIComponent);   // studio, client, project, ...
  const inStudio = p[0] === 'studio';
  const client = inStudio && p[1] && p[1].toLowerCase() !== 'links' ? p[1].toLowerCase() : '';
  const proj = client && p[2] && !['profile', 'f', 'zip'].includes(p[2]) ? p[2] : '';
  const a = (href, label, here) => `<a href="${href}"${here ? ' class="here"' : ''}>${label}</a>`;
  const items = [
    '<button onclick="history.back()" title="Back">‹ Back</button>',
    '<button onclick="history.forward()" title="Forward">Forward ›</button>',
    '<span class="div"></span>',
    a('/studio/links', 'Clients', inStudio && !client),
    client && a(`/studio/links#${client}`, 'This client'),
    client && a(`/studio/${client}`, 'Projects page', p.length === 2),
    proj && a(`/studio/${client}/${proj}`, 'Deliverables', p.length === 3),
    client && a(`/studio/${client}/profile`, 'Profile form', p[2] === 'profile'),
    a('/admin/manage/', 'Posts', p[0] === 'admin' && p[1] === 'manage'),
    a('/manage/', 'Overview', p[0] === 'manage'),
    a('/tools/studio.html', 'Tools', p[0] === 'tools'),
    '<span class="sp"></span>',
    a('/admin/', 'Website admin', p[0] === 'admin' && !p[1]), a('/', 'Website'),
    '<small>Only you see this bar</small>',
  ].filter(Boolean);
  // remember this browser as Enrico's, so the public pages show him an "Edit this page" pill (layouts/_default/baseof.html)
  return `<style>${BAR_CSS}</style><nav id="cp-owner" aria-label="Owner">${items.join('')}</nav><script>try{localStorage.setItem('cp-owner','1')}catch(e){}</script>`;
}

// Sveltia fills the whole window, so there the bar is a small floating pill instead
export function floatBar() {
  const a = (href, label) => `<a href="${href}">${label}</a>`;
  return `<style>#cp-float{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;gap:4px;padding:5px;border-radius:999px;background:#111;box-shadow:0 6px 24px rgba(0,0,0,.25);font:12px/1 "Inter Tight",system-ui,sans-serif}
#cp-float a{color:#fff;text-decoration:none;padding:6px 10px;border-radius:999px}#cp-float a:hover{background:rgba(255,255,255,.18)}</style>
<script>try{localStorage.setItem('cp-owner','1')}catch(e){}</script><nav id="cp-float" aria-label="Owner">${a('/studio/links', 'Clients')}${a('/admin/manage/', 'Posts')}${a('/manage/', 'Overview')}${a('/tools/studio.html', 'Tools')}${a('/', 'Website')}</nav>`;
}

// add the bar to an HTML response (and refresh the cookie so it covers all of /studio)
export async function withBar(response, request, env) {
  const v = await isOwner(request, env);
  if (!v || !(response.headers.get('content-type') || '').includes('text/html')) return response;
  const path = new URL(request.url).pathname;
  // which tool this is (for its colour); client pages and forms have none
  const tool = /^\/studio\/links/.test(path) ? 'clients' : /^\/admin\/manage/.test(path) ? 'posts' : /^\/manage/.test(path) ? 'overview' : /^\/tools\//.test(path) ? 'tools' : '';
  const admin = /^\/admin\/?(index\.html)?$/.test(path);   // Sveltia itself has its own small link pill
  const out = new HTMLRewriter().on('body', { element(el) { if (tool && !el.getAttribute('data-tool')) el.setAttribute('data-tool', tool); if (!admin) el.prepend(bar(path), { html: true }); } }).transform(response);
  const r = new Response(out.body, out);
  r.headers.append('set-cookie', ownerCookie(v));
  r.headers.set('cache-control', 'no-store');
  return r;
}
