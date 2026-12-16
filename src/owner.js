import {areas} from '../static/js/studio-navigation.mjs';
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

// Group the owner navigation by activity, not by implementation.
function menu(path,pill=false) {
  const p=path.split('/').filter(Boolean);
  const sheet=p[0]==='studio'&&p[1]==='sheet';
  const now=p[0]==='studio'&&p[1]==='tasks'?'tasker':p[0]==='manage'&&p[1]==='terms'?'terms':sheet?'sheet':p[0]==='studio'?'clients':p[0]==='manage'?'overview':p[0]==='tools'?'tools':p[0]==='admin'&&p[1]==='workspace'?'workspace':p[0]==='admin'&&p[1]==='editor'?'editor':p[0]==='admin'&&p[1]==='dropbox-media'?'dropbox':p[0]==='admin'&&p[1]==='manage'?'posts':'admin';
  const a=(href,label,key)=>'<a href="'+href+'"'+(now===key?' class="here" aria-current="page"':'')+(pill?' target="_blank" rel="noopener"':'')+'>'+label+'</a>';
  const group=(label,items)=>'<span class="cp-navgroup"><span class="cp-navlabel">'+label+'</span>'+items+'</span>';
  const groups=areas.map(([name,links])=>group(name,links.map(link=>a(...link)).join(''))).join('');
  return a('/admin/workspace/','Studio','workspace')+
    '<select aria-label="Go to workspace" id="cp-destination"><option value="">Go to…</option>'+
    areas.map(([name,links])=>'<optgroup label="'+name+'">'+links.filter(([, ,key])=>now!=='admin'||key!=='dropbox').map(([url,label,key])=>'<option value="'+url+'"'+(key===now?' selected':'')+'>'+label+'</option>').join('')+'</optgroup>').join('')+
    '</select>'+(now==='admin'?a('/admin/dropbox-media/','Media Library','dropbox'):'')+'<noscript>'+groups+'</noscript><button type="button" data-cp-theme aria-pressed="false">Terminal</button>';
}
const GROUP_CSS='#cp-owner .cp-navgroup,#cp-float .cp-navgroup{display:inline-flex;align-items:center;flex-wrap:wrap;gap:5px;border-left:1px solid #444;padding-left:8px}#cp-owner .cp-navlabel,#cp-float .cp-navlabel{color:#bcbcbc;font:10px/1.2 monospace;text-transform:uppercase}#cp-float{max-width:calc(100vw - 24px);flex-wrap:wrap;box-sizing:border-box}';
const MOBILE_NAV_CSS = "/* Keep owner navigation contained on small screens; links never shrink into each other. */\n#cp-owner,#cp-float{box-sizing:border-box;min-width:0}\n#cp-owner a,#cp-float a,#cp-owner button,#cp-float button{box-sizing:border-box;flex:0 0 auto;white-space:nowrap;line-height:1.35;max-width:100%}\n#cp-owner .cp-navgroup,#cp-float .cp-navgroup{min-width:0;max-width:100%;box-sizing:border-box}\n@media(max-width:640px){\n #cp-owner,#cp-float{flex-wrap:wrap;justify-content:flex-start;align-content:flex-start;gap:5px;padding:8px}\n #cp-owner{width:100%;max-width:100%;max-height:40vh;overflow:auto;position:relative}\n #cp-float{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:auto;max-width:none;max-height:35vh;overflow:auto;border-radius:12px}\n #cp-owner .cp-navlabel,#cp-float .cp-navlabel,#cp-owner .sp,#cp-float .sp{display:none}\n #cp-owner .cp-navgroup,#cp-float .cp-navgroup{display:contents}\n #cp-owner a,#cp-float a,#cp-owner button,#cp-float button{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:6px 9px;border-radius:6px;font-size:12px;letter-spacing:normal;text-transform:none}\n}";
export function bar(pathname) {
  return '<style>'+BAR_CSS+GROUP_CSS+MOBILE_NAV_CSS+'</style><nav id="cp-owner" aria-label="Owner">'+menu(pathname)+'</nav><script>try{localStorage.setItem("cp-owner","1")}catch(e){}</script>';
}
export function floatBar() {
  return '<style>#cp-float{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;gap:5px;padding:6px;border-radius:12px;background:#111;color:#fff;font:12px/1.3 "Inter Tight",system-ui,sans-serif}#cp-float a{color:#fff;text-decoration:none;padding:6px 8px;border-radius:6px}#cp-float a:hover,#cp-float a:focus-visible{background:#333}'+GROUP_CSS+MOBILE_NAV_CSS+'</style><nav id="cp-float" aria-label="Owner">'+menu('/admin/',true)+'</nav><script>try{localStorage.setItem("cp-owner","1")}catch(e){}</script>';
}
// add the bar to an HTML response (and refresh the cookie so it covers all of /studio)
export async function withBar(response, request, env) {
  const v = await isOwner(request, env);
  if (!v || !(response.headers.get('content-type') || '').includes('text/html')) return response;
  const path = new URL(request.url).pathname;
  // which tool this is (for its colour); client pages and forms have none
  const tool = /^\/studio\/tasks\/?$/.test(path) ? 'tasker' : /^\/manage\/terms\/?$/.test(path) ? 'terms' : /^\/studio\/sheet\/?$/.test(path) ? 'posts' : /^\/studio\/links/.test(path) ? 'clients' : /^\/admin\/manage/.test(path) ? 'posts' : /^\/manage/.test(path) ? 'overview' : /^\/tools\//.test(path) ? 'tools' : '';
  const admin = /^\/admin\/?(index\.html)?$/.test(path);   // Sveltia itself has its own small link pill
  const backendIcon = /^\/studio(?:\/|$)/.test(path);
  const rewriter = new HTMLRewriter();
  rewriter.on('head',{element(el){el.append('<link rel="stylesheet" href="/css/owner-theme.css?v=7"><script src="/js/owner-theme.js?v=3" defer></script>',{html:true});}});
  if (backendIcon) rewriter.on('link[rel~="icon"]', {element(el){el.remove();}}).on('head', {element(el){el.append('<link rel="icon" href="/favicon-backend.svg?v=2" type="image/svg+xml">',{html:true});}});
  const out = rewriter.on('body', { element(el) { if (tool && !el.getAttribute('data-tool')) el.setAttribute('data-tool', tool); el.setAttribute('data-cp-backend', admin?'native':'true'); el.prepend(bar(path), { html: true }); if (tool === 'posts' && !/^\/studio\/sheet/.test(path)) el.setAttribute('data-owner', 'true'); } }).transform(response);
  const r = new Response(out.body, out);
  r.headers.append('set-cookie', ownerCookie(v));
  r.headers.set('cache-control', 'no-store');
  return r;
}
