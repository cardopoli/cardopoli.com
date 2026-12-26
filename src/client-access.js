// Cardopoli-local authorisation. The central service authenticates an email, not a client folder.
import { CLIENT_ORIGIN, clientSigninMode, clientSlugValid } from './client-mode.js';
import { accessToken } from './inbox.js';
import { api, clientSlug } from './projects.js';
import { page, esc } from './studio.js';
import { CLIENT_SIGNIN_SCRIPT } from './client-signin-form.js';

const SESSION = '__Host-cp_client_session';
const CHALLENGE = '__Host-cp_client_challenge';
const MAX_FORM = 16 * 1024;
const DAY = 86400000;
const tokenOk = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const emailOf = v => typeof v === 'string' ? v.trim().toLowerCase() : '';
const emailOk = v => v.length <= 254 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(v);
const rootOf = env => (env.CLIENTS_ROOT || '/Clients').replace(/\/+$/, '');
const cookieValue = (request, name) => {
  const values = (request.headers.get('cookie') || '').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));
  return values.length === 1 ? values[0].slice(name.length+1) : '';
};
const cookie = (name, value, age) => `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b=>b.toString(16).padStart(2,'0')).join('');
const safeDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v) ? Date.parse(v) : NaN;
const accessPath = slug => '/studio/'+slug+'/_access';
const basePath = slug => '/studio/'+slug;
const headers = {'cache-control':'private, no-store','referrer-policy':'same-origin','x-content-type-options':'nosniff'};
export function privateResponse(response) {
  const h = new Headers(response.headers);
  for (const [k,v] of Object.entries(headers)) h.set(k,v);
  return new Response(response.body,{status:response.status,headers:h});
}
const denied = (status=403) => new Response('Private page not available.',{status,headers});
const redirect = (location,cookies=[]) => {
  const h=new Headers({...headers,location});
  for (const c of cookies) h.append('set-cookie',c);
  return new Response(null,{status:303,headers:h});
};

// Require one real, unambiguous, direct child of CLIENTS_ROOT, never LEADS or an owner route.
function validFolder(env, slug, folder) {
  return folder?.['.tag']==='folder' && typeof folder.id==='string' && folder.id.startsWith('id:') &&
    typeof folder.name==='string' && clientSlug(folder.name)===slug &&
    typeof folder.path_display==='string' && folder.path_display.toLowerCase()===(rootOf(env)+'/'+folder.name).toLowerCase() &&
    !folder.name.includes('/') && clientSlugValid(slug);
}
async function missing(r) {
  if (r.status!==409) return false;
  try { const j=await r.json(); return j.error?.['.tag']==='path' && j.error.path?.['.tag']==='not_found'; } catch { return false; }
}
export async function resolveAccessClient(env,slug) {
  if (!clientSlugValid(slug)) return null;
  const choices=[slug,...(slug.includes('-')?[slug.replace(/-/g,' ')]:[])], matches=[];
  for (const name of choices) {
    const r=await api(env,'files/get_metadata',{path:rootOf(env)+'/'+name});
    if (!r.ok) { if (await missing(r)) continue; return null; }
    const folder=await r.json();
    if (!validFolder(env,slug,folder)) return null;
    if (!matches.some(m=>m.id===folder.id)) matches.push(folder);
  }
  return matches.length===1?matches[0]:null;
}
export function activeGrant(document,address,now=Date.now()) {
  if (document?.version!==1 || !Array.isArray(document.assignedEmails)) return null;
  const email=emailOf(address), entries=[];
  if (!emailOk(email)) return null;
  for (const entry of document.assignedEmails) {
    const assignedAt=safeDate(entry?.assignedAt),revokedAt=entry?.revokedAt===null?null:safeDate(entry?.revokedAt);
    if (!emailOk(emailOf(entry?.email)) || !Number.isFinite(assignedAt) || assignedAt>now ||
        (revokedAt!==null && (!Number.isFinite(revokedAt)||revokedAt<assignedAt||revokedAt>now))) return null;
    if (emailOf(entry.email)===email) entries.push({assignedAt,revokedAt});
  }
  const active=entries.filter(e=>e.revokedAt===null);
  if (active.length!==1) return null;
  if (entries.some(e=>e.revokedAt!==null && e.revokedAt>=active[0].assignedAt)) return null;
  return active[0];
}
async function readGrant(env,folder,email) {
  const t=await accessToken(env);
  const path=folder.path_display+'/access.json';
  const r=await fetch('https://content.dropboxapi.com/2/files/download',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{authorization:'Bearer '+t,'dropbox-api-arg':JSON.stringify({path}).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))}});
  if (!r.ok) return null;
  const size=Number(r.headers.get('content-length')||0);
  if(size>65536) return null;
  const reader=r.body?.getReader(); if(!reader)return null;
  let count=0,text='';const decoder=new TextDecoder();
  while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>65536){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
  try{return activeGrant(JSON.parse(text+decoder.decode()),email);}catch{return null;}
}
async function getSession(request,env) {
  const token=cookieValue(request,SESSION);
  if (!tokenOk(token)||new URL(request.url).origin!==CLIENT_ORIGIN) return null;
  const session=await env.CARDOPOLI_AUTH?.session({origin:CLIENT_ORIGIN,token});
  const now=Date.now();
  if (!session?.ok || !emailOk(emailOf(session.email)) || !Number.isFinite(session.issuedAt) ||
      !Number.isFinite(session.expires) || session.issuedAt>now || session.expires<=now ||
      session.expires-session.issuedAt!==30*DAY) return null;
  return {...session,email:emailOf(session.email),token};
}
async function authorisedFolder(env,slug,session) {
  if (clientSigninMode(env,slug)!=='email') return null;
  const folder=await resolveAccessClient(env,slug);
  if (!folder) return null;
  const grant=await readGrant(env,folder,session.email);
  return grant && session.issuedAt>=grant.assignedAt?folder:null;
}
export async function clientEmailAccess(request,env,slug) {
  try{
    const session=await getSession(request,env);
    if (!session) return null;
    const folder=await authorisedFolder(env,slug,session);
    return folder?{folder,session}:null;
  }catch{return null;}
}
const STYLE='<style>.cp-client-signin{max-width:420px;margin:12vh 0 0}.cp-client-signin h1{font:500 26px/1.2 var(--cp-font);margin:0 0 8px}.cp-client-signin p a{text-decoration:underline;text-underline-offset:3px}.cp-client-signin form{margin:0 0 24px}.cp-client-signin p{margin:0 0 18px}.cp-client-signin label{display:block;margin:14px 0 6px}.cp-client-signin input:not([type=hidden]){box-sizing:border-box;width:100%;min-height:46px;font:inherit;padding:8px 12px;border:1px solid currentColor;border-radius:4px;background:transparent;color:inherit}.cp-client-signin button,.cp-client-signin a.st-action{margin-top:12px;min-height:44px}.cp-client-signin #cp-client-check{margin:14px 0;max-width:100%}.cp-client-signin button:disabled{opacity:.6;cursor:not-allowed}.cp-client-signin .cp-client-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.cp-client-signin #cp-client-check-status:not(.cp-client-sr-only){margin:12px 0 0}.cp-client-signin button[hidden]{display:none}.cp-client-signin .st-list{margin:12px 0}.cp-client-signin .st-list a{min-height:44px}.cp-client-signin :focus-visible{outline:2px solid currentColor;outline-offset:3px}</style>';
function screen(title,body,status=200,cookies=[],widget=false) {
  const html=page(title,'<section class="cp-client-signin">'+body+'</section>'+(widget?CLIENT_SIGNIN_SCRIPT:''),STYLE);
  const h=new Headers(html.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
  for(const c of cookies)h.append('set-cookie',c);
  return new Response(html.body,{status,headers:h});
}
function safeNext(slug,next) {
  const base=basePath(slug);
  if(typeof next!=='string'||next.length>1500||!next.startsWith(base)||/[\x00-\x20\\]/.test(next))return base;
  try{
    const u=new URL(next,CLIENT_ORIGIN);
    if(u.origin!==CLIENT_ORIGIN||!(u.pathname===base||u.pathname.startsWith(base+'/'))||u.pathname.includes('/_access'))return base;
    return u.pathname;
  }catch{return base;}
}
async function ready(env) {
  try {return typeof env.CLIENT_SIGNIN_SITE_KEY==='string'&&env.CLIENT_SIGNIN_SITE_KEY.length>0&&await env.CARDOPOLI_AUTH?.available()===true;}catch{return false;}
}
const unavailable = () => screen('Sign in','<h1>Sign in</h1><p role="alert">Email sign-in is temporarily unavailable. Please contact <a href="mailto:info@cardopoli.com">info@cardopoli.com</a>.</p>',503);
export async function emailSignInPage(env,slug,next,status=401) {
  if(!await ready(env))return unavailable();
  return screen('Sign in',`<h1>Sign in to your client page</h1><p>Enter the email address assigned to you.</p>
<form id="cp-client-request-code" method="post" action="${accessPath(slug)}">
<input type="hidden" name="operation" value="request"><input type="hidden" name="next" value="${esc(safeNext(slug,next))}">
<label for="client-email">Email address</label><input id="client-email" name="email" type="email" autocomplete="email" required maxlength="254">
<div id="cp-client-check" data-sitekey="${esc(env.CLIENT_SIGNIN_SITE_KEY)}"></div>
<input type="hidden" id="cp-client-check-token" name="cf-turnstile-response" value="">
<button id="cp-client-send" class="st-action st-primary" type="submit" disabled>One moment…</button>
<p id="cp-client-check-status" class="cp-client-sr-only" role="status" aria-live="polite">Checking that you are not a robot.</p>
<button id="cp-client-retry" class="st-action" type="button" hidden>Try again</button>
<noscript><p>JavaScript is needed for the security check. Please enable it and reload this page.</p></noscript></form>
<p><a href="${esc(safeNext(slug,next))}">Already signed in? Continue</a></p><p><a href="/privacy/">Privacy</a></p>`,status,[],true);
}
function challengePage(slug,state,wrong=false,cookies=[]) {
  return screen('Enter your code',`<h1>Enter your code</h1><p>If this address is authorised, your six-digit code will arrive from info@cardopoli.com. It expires after 10 minutes.</p>
<form method="post" action="${accessPath(slug)}">
<input type="hidden" name="operation" value="verify">
<label for="client-code">Six-digit code</label><input id="client-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required>
${wrong?'<p role="alert">That code is invalid or has expired. Check it or request a new one.</p>':''}
<button class="st-action st-primary" type="submit">Sign in</button></form>
<p>Wait at least one minute before requesting another code.</p><a class="st-action" href="${accessPath(slug)}">Request another code</a>`,wrong?401:200,cookies);
}
function readChallenge(request,slug) {
  try {
    const raw=cookieValue(request,CHALLENGE);if(!raw||raw.length>3000)return null;
    const state=JSON.parse(decodeURIComponent(raw));
    return state.client===slug&&tokenOk(state.challenge)&&emailOk(emailOf(state.email))?
      {client:slug,email:emailOf(state.email),challenge:state.challenge,next:safeNext(slug,state.next)}:null;
  }catch{return null;}
}
async function fields(request) {
  if(!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(request.headers.get('content-type')||'') ||
      Number(request.headers.get('content-length')||0)>MAX_FORM) return null;
  const reader=request.body?.getReader();if(!reader)return null;
  let count=0,text='';const decoder=new TextDecoder();
  while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>MAX_FORM){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
  return new URLSearchParams(text+decoder.decode());
}
async function chooser(env,slug,auth) {
  // Read only on explicit switch; never reveal unassigned client names.
  const entries=[];let r=await api(env,'files/list_folder',{path:rootOf(env)});
  if(!r.ok)return unavailable();
  let data=await r.json();
  for(let pages=0;;pages++){
    entries.push(...(data.entries||[]));
    if(!data.has_more)break;
    if(pages>=19)return unavailable();
    r=await api(env,'files/list_folder/continue',{cursor:data.cursor});
    if(!r.ok)return unavailable();data=await r.json();
  }
  const groups=new Map();
  for(const f of entries){if(f?.['.tag']!=='folder'||typeof f.name!=='string')continue;
    const key=clientSlug(f.name);
    if(!validFolder(env,key,f)||clientSigninMode(env,key)!=='email')continue;
    const list=groups.get(key)||[];list.push(f);groups.set(key,list);}
  const allowed=[];
  for(const [key,list] of groups){
    if(list.length!==1)continue;
    const grant=await readGrant(env,list[0],auth.session.email);
    if(grant&&auth.session.issuedAt>=grant.assignedAt)allowed.push({key,name:list[0].name});
  }
  return screen('Your clients',`<h1>Your clients</h1><ul class="st-list">${allowed.map(row=>`<li><a href="${basePath(row.key)}">${esc(row.name)}</a></li>`).join('')}</ul>
<form method="post" action="${accessPath(slug)}"><input type="hidden" name="operation" value="logout"><button class="st-action" type="submit">Sign out</button></form>`);
}
export async function accessEndpoint(request,env,slug) {
  if(clientSigninMode(env,slug)!=='email'||new URL(request.url).origin!==CLIENT_ORIGIN)return denied(404);
  if(request.method==='GET'||request.method==='HEAD'){
    const auth=await clientEmailAccess(request,env,slug);
    if(auth){try{return await chooser(env,slug,auth);}catch{return unavailable();}}
    return emailSignInPage(env,slug,basePath(slug),200);
  }
  if(request.method!=='POST'||request.headers.get('origin')!==CLIENT_ORIGIN)return denied();
  try{
    const form=await fields(request);if(!form)return denied(400);
    const op=form.get('operation');
    if(op==='logout'){
      const token=cookieValue(request,SESSION);
      if(tokenOk(token)){
        const result=await env.CARDOPOLI_AUTH?.revoke({origin:CLIENT_ORIGIN,token});
        if(result?.ok!==true)return unavailable();
      }
      return redirect(basePath(slug),[cookie(SESSION,'',0),cookie(CHALLENGE,'',0)]);
    }
    if(!await ready(env))return unavailable();
    if(op==='request'){
      const email=emailOf(form.get('email')),turnstile=form.get('cf-turnstile-response')||'',ip=request.headers.get('cf-connecting-ip')||'';
      const state={client:slug,email:emailOk(email)?email:'',challenge:random(),next:safeNext(slug,form.get('next'))};
      // Identical outward response for unassigned, unknown, rejected/limited and accepted requests.
      if(emailOk(email)&&turnstile.length>0&&turnstile.length<=2048&&/^[0-9a-f:.]{1,64}$/i.test(ip)){
        try{
          const folder=await resolveAccessClient(env,slug);
          const grant=folder&&await readGrant(env,folder,email);
          if(grant){
            const result=await env.CARDOPOLI_AUTH.requestCode({origin:CLIENT_ORIGIN,email,ip,turnstile});
            if(result?.ok===true&&tokenOk(result.challenge))state.challenge=result.challenge;
          }
        }catch{/* do not enumerate assignments or expose provider errors */}
      }
      return challengePage(slug,state,false,[cookie(CHALLENGE,encodeURIComponent(JSON.stringify(state)),600)]);
    }
    if(op==='verify'){
      const state=readChallenge(request,slug),code=form.get('code');
      if(!state||!/^\d{6}$/.test(code||''))return challengePage(slug,state,true);
      let result;
      try{
        const folder=await resolveAccessClient(env,slug);
        if(folder&&await readGrant(env,folder,state.email))result=await env.CARDOPOLI_AUTH.verifyCode({origin:CLIENT_ORIGIN,email:state.email,challenge:state.challenge,code});
        if(result?.ok===true&&tokenOk(result.token)&&emailOf(result.email)===state.email){
          // Recheck the newly issued session and current assignment before setting any cookie.
          const row=await env.CARDOPOLI_AUTH.session({origin:CLIENT_ORIGIN,token:result.token});
          const now=Date.now();
          if(row?.ok===true&&emailOf(row.email)===state.email&&Number.isFinite(row.issuedAt)&&row.issuedAt<=now&&
             Number.isFinite(row.expires)&&row.expires>now&&row.expires-row.issuedAt===30*DAY&&
             await authorisedFolder(env,slug,{...row,email:state.email})){
            const old=cookieValue(request,SESSION);
            if(tokenOk(old)&&old!==result.token){const revoked=await env.CARDOPOLI_AUTH.revoke({origin:CLIENT_ORIGIN,token:old});if(revoked?.ok!==true)throw Error('session rotation unavailable');}
            return redirect(state.next,[cookie(SESSION,result.token,Math.min(30*86400,Math.floor((row.expires-now)/1000))),cookie(CHALLENGE,'',0)]);
          }
        }
      }catch{/* no credential or provider detail leaves this endpoint */}
      if(tokenOk(result?.token)){try{await env.CARDOPOLI_AUTH.revoke({origin:CLIENT_ORIGIN,token:result.token});}catch{}}
      return challengePage(slug,state,true);
    }
    return denied(400);
  }catch{return unavailable();}
}
