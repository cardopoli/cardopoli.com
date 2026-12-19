// Only the fixed shared endpoint receives the existing Sveltia owner bearer.
export const SITE = 'cardopoli.com';
export const ORIGIN = 'https://' + SITE;
export const WWW_ORIGIN = 'https://www.' + SITE;
export const SERVICE = 'https://website-services.cardopoli.workers.dev';
export const LEGACY_TASKER = 'https://cardopoli.com/studio/tasks?site=' + SITE;
export function pageKey(value) {
  const u = new URL(value);
  if (![ORIGIN,WWW_ORIGIN].includes(u.origin) || u.username || u.password || SITE.length + u.pathname.length > 300) throw Error('Invalid page address.');
  return SITE + u.pathname;
}
// Only known page parameters cross from www to the canonical site's owner UI.
export function canonicalRoute(here,kind) {
  if(here.origin!==WWW_ORIGIN)return null;
  const old=new URLSearchParams(here.search), next=new URLSearchParams();
  if(kind==='note'){
    const value=old.get('u')||'';
    try{pageKey(value);const u=new URL(value);next.set('u',u.origin+u.pathname);next.set('t',(old.get('t')||'').slice(0,200));}catch{}
  }else if(kind==='view'){
    for(const key of ['tab','batch'])if(old.has(key))next.set(key,old.get(key));
  }else throw Error('Unknown task service.');
  return ORIGIN+(kind==='note'?'/manage/note/':'/manage/tasker/')+'?'+next;
}
export function legacyNote(value, title='') {
  const p=pageKey(value);
  return 'https://cardopoli.com/studio/note?' + new URLSearchParams({u:'https://'+p,t:title});
}
export function token(storage = globalThis.localStorage) {
  try {const t=JSON.parse(storage.getItem('sveltia-cms.user')||'{}').token;return typeof t==='string'?t:'';} catch{return '';}
}
export async function taskerFetch(kind,data,page,{fetcher=fetch,storage=globalThis.localStorage,here=globalThis.location}={}) {
  if(here.origin!==ORIGIN)throw Error('Use the Cardopoli website.');
  if(kind!=='view'&&kind!=='note')throw Error('Unknown task service.');
  const cfg=await fetcher('/backend.json',{cache:'no-store',redirect:'manual',credentials:'same-origin'});
  if(!cfg.ok||cfg.redirected)throw Error('Could not read service configuration.');
  const {services}=await cfg.json();
  if(services?.mode!=='shared'||services.origin!==SERVICE)throw Error('Shared service is disabled. Use the legacy route.');
  const t=token(storage);
  if(!t)throw Error('Sign in to Sveltia as the site owner, then refresh.');
  const query=new URLSearchParams({site:SITE});
  if(kind==='view') {
    const params=new URLSearchParams(here.search);
    for(const key of ['tab','batch'])if(params.has(key))query.set(key,params.get(key));
  } else if(page)query.set('p',page);
  const r=await fetcher(SERVICE+(kind==='view'?'/tasker':'/notes')+'?'+query,{
    method:data===undefined?'GET':'POST', mode:'cors',credentials:'omit',cache:'no-store',redirect:'manual',
    headers:{Authorization:'Bearer '+t,...(data===undefined?{}:{'content-type':'application/json'})},
    ...(data===undefined?{}:{body:JSON.stringify(data)}),
  });
  if(r.type==='opaqueredirect'||r.redirected||r.status===0||(r.status>=300&&r.status<400))throw Error('Unexpected service redirect. Refresh before retrying.');
  return r;
}
export async function requireOk(r) {
  if(r.ok)return r;
  if(r.status===403)throw Error('Owner access required. Sign in to Sveltia, then refresh.');
  if((r.headers.get('content-type')||'').includes('application/json')){
    const j=await r.json();throw Error(j.error||'Could not complete the request.');
  }
  throw Error('Task service unavailable ('+r.status+'). Refresh before retrying.');
}
// Only import the existing server renderer's text and UI vocabulary; no active HTML or arbitrary links.
const tags=new Set('HEADER MAIN H1 H2 H3 H4 NAV A SPAN P DIV SECTION ARTICLE BUTTON LABEL INPUT TEXTAREA DETAILS SUMMARY DIALOG FORM UL LI OL STRONG EM SMALL PRE CODE TIME B I BR DL DT DD'.split(' '));
const attrs=new Set('class id role aria-label aria-labelledby aria-current type name value checked disabled required readonly maxlength rows open target rel data-id data-revision data-action data-copy data-brief'.split(' '));
function safeLink(value) {
  try {
    const u=new URL(value,ORIGIN+'/manage/tasker/');
    if(u.username||u.password||u.protocol!=='https:')return false;
    if(u.origin===ORIGIN)return true;
    return u.origin==='https://github.com'&&/^\/cardopoli\/[a-zA-Z0-9._-]+\/commit\/[a-f0-9]{40}$/i.test(u.pathname)||u.origin==='https://chatgpt.com'&&u.pathname==='/';
  } catch{return false;}
}
export function importTasker(node,doc=document) {
  if(node.nodeType===3)return doc.createTextNode(node.textContent);
  if(node.nodeType!==1||!tags.has(node.tagName))return doc.createDocumentFragment();
  const el=doc.createElement(node.tagName.toLowerCase());
  for(const a of node.attributes) {
    if(a.name==='href'&&node.tagName==='A'&&safeLink(a.value))el.setAttribute(a.name,a.value);
    else if(attrs.has(a.name))el.setAttribute(a.name,a.value);
  }
  if(el.tagName==='A'&&el.target==='_blank')el.rel='noopener noreferrer';
  for(const child of node.childNodes)el.append(importTasker(child,doc));
  return el;
}
