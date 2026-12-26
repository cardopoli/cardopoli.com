import { forgetCancelled } from '../src/projects.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { passcode } from '../src/gate.js';
import { hash } from '../src/owner.js';
import { activeGrant, resolveAccessClient, clientEmailAccess } from '../src/client-access.js';
import { clientSigninMode } from '../src/client-mode.js';

const site='https://cardopoli.com',day=86400000,owner='mock-owner-key-only',email='owner@example.test';
const token='a'.repeat(64),challenge='b'.repeat(64),sessionCookie='__Host-cp_client_session='+token;
const now=Date.now(),time=n=>new Date(n).toISOString();
const grant=(e=email,t=now-day,revokedAt=null)=>({email:e,assignedAt:time(t),revokedAt:revokedAt===null?null:time(revokedAt)});
const document=(...rows)=>({version:1,assignedEmails:rows});
const folder=name=>({'.tag':'folder',id:'id:'+name,name,path_display:'/04_CLIENTS/'+name});
const testFolder=folder('TEST'),second=folder('SECOND'),other=folder('OTHER');
const get=(path,cookie='')=>new Request(site+path,{headers:{cookie}});
const post=(path,fields,cookie='',origin=site)=>new Request(site+path,{method:'POST',headers:{origin,cookie,'cf-connecting-ip':'192.0.2.1','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields)});
const jsonPost=(path,body,cookie='')=>new Request(site+path,{method:'POST',headers:{origin:site,cookie,'content-type':'application/json'},body:JSON.stringify(body)});
const requestCode={operation:'request',email,'cf-turnstile-response':'mock-challenge',next:'/studio/test/sample'};
const profile={form:'profile',code:'test',project:'',profile:true,markdown:'name: "Mock"'};
const issue=(over={})=>({ok:true,email,issuedAt:now,expires:now+30*day,...over});
const missing=()=>Response.json({error:{'.tag':'path',path:{'.tag':'not_found'}}},{status:409});
function fixture(){
 const statuses=new Map();
 const docs=new Map([[testFolder.path_display,document(grant())],[second.path_display,document(grant())],[other.path_display,document(grant('someone@example.test'))]]);
 const folders=[testFolder,second,other];
 const calls=[],sent=[],verified=[],revoked=[],files=[];
 let session=issue(),allow=true,verifyOK=true;
 const env={CLIENTS_ROOT:'/04_CLIENTS',STUDIO_KEY:owner,CLIENT_KEY:'mock-client-key-only',INBOX_REFRESH_TOKEN:'mock',INBOX_APP_KEY:'mock',INBOX_APP_SECRET:'mock',CLIENT_SIGNIN_MODE:'email',CLIENT_SIGNIN_SITE_KEY:'mock-public-site-key',
   CARDOPOLI_AUTH:{available:async()=>allow,requestCode:async p=>{sent.push(p);return {ok:true,challenge}},verifyCode:async p=>{verified.push(p);return verifyOK&&p.code==='123456'&&p.challenge===challenge?{ok:true,email,token}:{ok:false}},session:async p=>{calls.push('session');return p.token===token?session:{ok:false}},revoke:async p=>{revoked.push(p);session={ok:false};return {ok:true}}},
   ASSETS:{fetch:async r=>new Response('<html><body>Mock asset</body></html>',{headers:{'content-type':'text/html'}})}};
 const fetcher=async(url,init)=>{
  assert.equal(init.redirect,'manual');const u=String(url);calls.push(u);
  const arg=init.headers?.['dropbox-api-arg']?JSON.parse(init.headers['dropbox-api-arg']):init.body&&typeof init.body==='string'?JSON.parse(init.body):{};
  if(u.endsWith('/oauth2/token'))return Response.json({access_token:'mock',expires_in:3600});
  if(u.endsWith('/get_metadata')){
   const f=folders.find(f=>f.path_display.toLowerCase()===arg.path.toLowerCase());
   return f?Response.json(f):missing();
  }
  if(u.endsWith('/list_folder')){
   if(arg.path==='/04_CLIENTS')return Response.json({entries:folders,has_more:false});
   if(arg.path.toLowerCase()==='/04_clients/test')return Response.json({entries:[{'.tag':'folder',name:'PRO-TEST-SAMPLE_DEC26_01',path_display:'/04_CLIENTS/TEST/PRO-TEST-SAMPLE_DEC26_01'}],has_more:false});
   return Response.json({entries:[],has_more:false});
  }
  if(u.endsWith('/files/download')){
   if(arg.path.endsWith('/access.json')){const doc=docs.get(arg.path.slice(0,-12));return doc?Response.json(doc):missing();}
   if(arg.path.endsWith('/status.txt'))return statuses.has(arg.path)?new Response(statuses.get(arg.path)):missing();
   files.push({path:arg.path,range:init.headers.range});
   return new Response('mock contents',{status:init.headers.range?206:200,headers:{'content-range':'bytes 0-12/13','content-length':'13'}});
  }
  if(u.endsWith('/get_thumbnail_v2'))return new Response('mock jpg');
  if(u.endsWith('/download_zip'))return new Response('mock zip');
  if(u.endsWith('/upload')){files.push({path:arg.path});return Response.json({});}
  if(u.endsWith('/get_temporary_link'))throw Error('client must not get a temporary link');
  throw Error('unexpected simulated fetch '+u);
 };
 return {env,docs,statuses,folders,calls,sent,verified,revoked,files,fetcher,setSession:v=>session=v,setReady:v=>allow=v,setVerify:v=>verifyOK=v};
}
async function mocked(f,fn){const old=globalThis.fetch;globalThis.fetch=f.fetcher;try{await fn()}finally{globalThis.fetch=old}}
function challengeCookie(r){return r.headers.getSetCookie().find(s=>s.startsWith('__Host-cp_client_challenge=')).split(';')[0];}
test('default passcodes and pilot scope, bad modes fail closed',async()=>{
 const f=fixture();delete f.env.CLIENT_SIGNIN_MODE;
 assert.equal(clientSigninMode(f.env,'test'),'passcode');assert.equal(clientSigninMode({CLIENT_SIGNIN_MODE:'pilot'},'test'),'email');assert.equal(clientSigninMode({CLIENT_SIGNIN_MODE:'pilot'},'second'),'passcode');
 assert.equal(clientSigninMode({CLIENT_SIGNIN_MODE:'typo'},'test'),'disabled');
 await mocked(f,async()=>{
  assert.equal((await worker.fetch(get('/studio/test/_access'),f.env)).status,404);
  assert.equal((await worker.fetch(post('/studio/test/_access',requestCode),f.env)).status,404);
  assert.match(await (await worker.fetch(get('/studio/test'),f.env)).text(),/Passcode/);
  assert.equal(f.calls.length,0);assert.equal(f.sent.length,0);
 });
});
test('only active dated grants, re-add invalidates old session and ambiguous folders fail closed',async()=> {
 assert.ok(activeGrant(document(grant()),email,now));
 assert.equal(activeGrant(document(grant(email,now-day,now-1)),email,now),null);
 assert.equal(activeGrant(document(grant(),grant()),email,now),null);
 assert.equal(activeGrant(document(grant(email,now-day,now-1),grant(email,now-day)),email,now),null);
 const f=fixture();
 await mocked(f,async()=>{
  assert.ok(await clientEmailAccess(get('/studio/test',sessionCookie),f.env,'test'));
  f.docs.set(testFolder.path_display,document(grant(email,now-day,now-500),grant(email,now-200)));
  f.setSession(issue({issuedAt:now-1000,expires:now-1000+30*day}));
  assert.equal(await clientEmailAccess(get('/studio/test',sessionCookie),f.env,'test'),null);
  f.setSession(issue());assert.ok(await clientEmailAccess(get('/studio/test',sessionCookie),f.env,'test'));
  f.folders.push(folder('A B'),folder('A-B'));
  assert.equal(await resolveAccessClient(f.env,'a-b'),null);
 });
});
test('signed-out and alternate paths denied; owner and passcode rollback unchanged',async()=>{
 const f=fixture();await mocked(f,async()=>{
  assert.equal((await worker.fetch(get('/Studio/test/sample'),f.env)).status,404);
  assert.equal((await worker.fetch(get('/studio/%74est/sample'),f.env)).status,404);
  assert.equal((await worker.fetch(get('/studio/leads'),f.env)).status,404);
  const code=await passcode(f.env,'test'),proof=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('client-ok:'+code))).toString('hex'),legacy='cp_c_test='+proof;
  assert.equal((await worker.fetch(get('/studio/test/sample/f/photo.jpg',legacy),f.env)).status,403);
  assert.equal((await worker.fetch(jsonPost('/studio/test/profile',profile,legacy),f.env)).status,403);
  assert.equal((await worker.fetch(get('/studio/test',legacy),f.env)).status,401);
  assert.equal((await worker.fetch(jsonPost('/studio/test/profile',profile,'cp_links='+await hash(owner)),f.env)).status,200);
  f.env.CLIENT_SIGNIN_MODE='passcode';
  assert.equal((await worker.fetch(get('/studio/test/profile',legacy),f.env)).status,200);
 });
});
test('canonical origin, unassigned generic response, request and verification only for assigned address',async()=>{
 const f=fixture();await mocked(f,async()=>{
  assert.equal((await worker.fetch(post('/studio/test/_access',requestCode,'','https://elsewhere.test'),f.env)).status,403);
  assert.equal(f.calls.length,0);
  const denied=await worker.fetch(post('/studio/test/_access',{...requestCode,email:'unassigned@example.test'}),f.env);
  assert.equal(denied.status,200);assert.equal(f.sent.length,0);
  const accepted=await worker.fetch(post('/studio/test/_access',requestCode),f.env);
  assert.equal(accepted.status,200);assert.equal(await accepted.text(),await denied.text());
  assert.equal(f.sent.length,1);assert.deepEqual(f.sent[0],{origin:site,email,ip:'192.0.2.1',turnstile:'mock-challenge'});
  assert.match(accepted.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  const c=challengeCookie(accepted);
  assert.equal((await worker.fetch(post('/studio/other/_access',{operation:'verify',code:'123456'},c),f.env)).status,401);
  assert.equal(f.verified.length,0);
  assert.equal((await worker.fetch(post('/studio/test/_access',{operation:'verify',code:'999999'},c),f.env)).status,401);
  const ok=await worker.fetch(post('/studio/test/_access',{operation:'verify',code:'123456'},c),f.env);
  assert.equal(ok.status,303);assert.equal(ok.headers.get('location'),'/studio/test/sample');
  assert.match(ok.headers.get('set-cookie'),/__Host-cp_client_session=[a-f0-9]{64}; Path=\/; Max-Age=\d+; Secure; HttpOnly; SameSite=Strict/);
  assert.match(ok.headers.get('cache-control'),/no-store/);
 });
});
test('membership on every request: switch only assigned folders, files and forms denied after revocation',async()=>{
 const f=fixture();await mocked(f,async()=>{
  const chooser=await worker.fetch(get('/studio/test/_access',sessionCookie),f.env);
  assert.equal(chooser.status,200);const html=await chooser.text();assert.match(html,/\/studio\/second/);assert.doesNotMatch(html,/\/studio\/other/);
  assert.equal((await worker.fetch(get('/studio/other/sample/f/photo.jpg',sessionCookie),f.env)).status,403);
  assert.equal((await worker.fetch(jsonPost('/studio/other/profile',{...profile,code:'other'},sessionCookie),f.env)).status,403);
  const file=await worker.fetch(new Request(site+'/studio/test/sample/f/photo.jpg',{headers:{cookie:sessionCookie,range:'bytes=0-12'}}),f.env);
  assert.equal(file.status,206);assert.equal(await file.text(),'mock contents');assert.equal(file.headers.get('location'),null);assert.match(file.headers.get('cache-control'),/no-store/);
  assert.equal(f.files[0].path,'/04_CLIENTS/TEST/PRO-TEST-SAMPLE_DEC26_01/deliverables/photo.jpg');
  const zip=await worker.fetch(get('/studio/test/sample/zip',sessionCookie),f.env);assert.equal(zip.status,200);assert.match(zip.headers.get('cache-control'),/no-store/);
  const thumb=await worker.fetch(get('/studio/test/sample/f/photo.jpg?v=thumb',sessionCookie),f.env);assert.equal(thumb.status,200);assert.match(thumb.headers.get('cache-control'),/no-store/);
  assert.equal((await worker.fetch(jsonPost('/studio/test/profile',profile,sessionCookie),f.env)).status,200);
  assert.equal(f.files.at(-1).path,'/04_CLIENTS/TEST/profile.md');
  f.docs.set(testFolder.path_display,document(grant(email,now-day,now)));
  assert.equal((await worker.fetch(get('/studio/test/sample/f/photo.jpg',sessionCookie),f.env)).status,403);
  assert.equal((await worker.fetch(jsonPost('/studio/test/profile',profile,sessionCookie),f.env)).status,403);
  assert.equal((await worker.fetch(get('/studio/second',sessionCookie),f.env)).status,200);
  const logout=await worker.fetch(post('/studio/second/_access',{operation:'logout'},sessionCookie),f.env);
  assert.equal(logout.status,303);assert.equal(f.revoked.length,1);
  assert.equal((await worker.fetch(get('/studio/second',sessionCookie),f.env)).status,401);
 });
});
test('readiness and failed assignment lookup fail closed without a send',async()=>{
 const f=fixture();await mocked(f,async()=>{
  f.setReady(false);
  assert.equal((await worker.fetch(post('/studio/test/_access',requestCode),f.env)).status,503);
  assert.equal(f.sent.length,0);
  f.setReady(true);f.docs.delete(testFolder.path_display);
  assert.equal((await worker.fetch(post('/studio/test/_access',requestCode),f.env)).status,200);
  assert.equal(f.sent.length,0);assert.equal(await clientEmailAccess(get('/studio/test',sessionCookie),f.env,'test'),null);
 });
});

// Exercise the actual script delivered in the HTML, not a separate state machine.
// No Cloudflare, Dropbox or email requests are sent by these tests.
test('initial and resend sign-in forms fail closed before script or pass; same-origin remains',async()=>{
 const f=fixture();await mocked(f,async()=>{
  const initial=await worker.fetch(get('/studio/test'),f.env);
  const html=await initial.text();
  assert.equal(initial.headers.get('referrer-policy'),'same-origin');
  assert.match(html,/<button id="cp-client-send"[^>]*type="submit" disabled>One moment…<\/button>/);
  assert.match(html,/<input type="hidden" id="cp-client-check-token" name="cf-turnstile-response" value="">/);
  assert.match(html,/<noscript>/);assert.match(html,/role="status" aria-live="polite"/);
  const next=await worker.fetch(post('/studio/test/_access',{...requestCode,'cf-turnstile-response':''}),f.env);
  assert.equal(f.sent.length,0);assert.match(await next.text(),/href="\/studio\/test\/_access">Request another code/);
  const resend=await worker.fetch(get('/studio/test/_access'),f.env);
  assert.match(await resend.text(),/<button id="cp-client-send"[^>]* disabled>One moment…<\/button>/);
 });
});

import vm from 'node:vm';
import { CLIENT_SIGNIN_SCRIPT } from '../src/client-signin-form.js';
function clientFormBrowser({loaded=true}={}){
 const events=()=>{const handlers=new Map();return {addEventListener(name,fn){handlers.set(name,fn)},fire(name,detail={}){let prevented=false;handlers.get(name)?.({...detail,preventDefault(){prevented=true}});return prevented;}}};
 const elements=Object.fromEntries(['cp-client-request-code','cp-client-check','cp-client-check-token','cp-client-send','cp-client-retry','cp-client-check-status','client-email'].map(id=>[id,{...events(),value:'',dataset:{sitekey:'mock-public-site-key'},classList:{toggle(){}},focus(){},hidden:false,disabled:false}]));
 const form=elements['cp-client-request-code'],send=elements['cp-client-send'],token=elements['cp-client-check-token'],retry=elements['cp-client-retry'],status=elements['cp-client-check-status'];
 const scripts=[],widgets=[],removed=[],timers=new Map();let timerId=0,clock=100000;
 const api={render(el,options){assert.equal(el,elements['cp-client-check']);widgets.push(options);return 'widget-'+widgets.length},remove(id){removed.push(id)}};
 const window={...events(),setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId},clearTimeout(id){timers.delete(id)}};
 if(loaded)window.turnstile=api;
 const document={getElementById:id=>elements[id],createElement:()=>({...events(),remove(){this.removed=true;}}),head:{appendChild(el){scripts.push(el)}}};
 vm.runInNewContext(CLIENT_SIGNIN_SCRIPT.replace(/^<script>\s*|\s*<\/script>$/g,''),{document,window,Date:{now:()=>clock}});
 return {form,send,token,retry,status,widgets,removed,scripts,window,api,advance:ms=>{clock+=ms},fireTimer:ms=>{const entry=[...timers.values()].find(t=>t.ms===ms);assert.ok(entry);entry.fn()},pass:()=>widgets.at(-1).callback('mock-pass'),submit:()=>form.fire('submit')};
}
test('request button enables only on a fresh pass, submits one token once, and resets on back navigation',()=>{
 const b=clientFormBrowser();assert.equal(b.send.disabled,true);assert.equal(b.send.textContent,'One moment…');assert.equal(b.submit(),true);
 assert.equal(b.widgets[0].action,'email-login');assert.equal(b.widgets[0]['response-field'],false);
 b.pass();assert.equal(b.send.disabled,false);assert.equal(b.send.textContent,'Send code');assert.equal(b.token.value,'mock-pass');
 assert.equal(b.submit(),false);assert.equal(b.send.disabled,true);assert.equal(b.send.textContent,'Sending…');assert.equal(b.submit(),true);
 b.widgets[0]['expired-callback']();assert.equal(b.token.value,'mock-pass');
 b.window.fire('pageshow',{persisted:true});assert.equal(b.token.value,'');assert.equal(b.send.disabled,true);assert.equal(b.submit(),true);assert.deepEqual(b.removed,['widget-1']);
 b.widgets[0].callback('stale');assert.equal(b.send.disabled,true);b.pass();assert.equal(b.send.disabled,false);
});
test('expiry, timeout, unsupported and error callbacks clear the pass, offer retry and ignore stale callbacks',()=>{
 for(const name of ['expired-callback','timeout-callback','unsupported-callback','error-callback']){
  const b=clientFormBrowser();b.pass();b.widgets[0][name]();
  assert.equal(b.send.disabled,true,name);assert.equal(b.retry.hidden,false,name);assert.equal(b.token.value,'');assert.match(b.status.textContent,/try again/i);assert.equal(b.submit(),true);
  b.widgets[0].callback('stale');assert.equal(b.send.disabled,true);b.retry.fire('click');assert.equal(b.retry.hidden,true);assert.equal(b.send.textContent,'One moment…');
  b.pass();assert.equal(b.send.disabled,false);assert.equal(b.token.value,'mock-pass');
 }
 const timed=clientFormBrowser();timed.pass();timed.fireTimer(290000);assert.equal(timed.send.disabled,true);assert.equal(timed.token.value,'');
 const slept=clientFormBrowser();slept.pass();slept.advance(290000);assert.equal(slept.submit(),true);assert.equal(slept.retry.hidden,false);assert.equal(slept.token.value,'');
});
test('slow or blocked Turnstile script offers retry without trusting a late response',()=>{
 const b=clientFormBrowser({loaded:false});assert.equal(b.send.disabled,true);assert.equal(b.scripts.length,1);assert.equal(b.submit(),true);
 b.fireTimer(20000);assert.equal(b.retry.hidden,false);assert.equal(b.token.value,'');
 b.window.turnstile=b.api;b.scripts[0].fire('load');assert.equal(b.widgets.length,0);
 b.retry.fire('click');assert.equal(b.widgets.length,1);assert.equal(b.scripts[0].removed,true);b.pass();assert.equal(b.send.disabled,false);
 const blocked=clientFormBrowser({loaded:false});blocked.scripts[0].fire('error');assert.equal(blocked.retry.hidden,false);blocked.retry.fire('click');assert.equal(blocked.scripts.length,2);assert.equal(blocked.send.disabled,true);
 blocked.window.turnstile=blocked.api;blocked.scripts[1].fire('load');blocked.pass();assert.equal(blocked.send.disabled,false);
});

test('form identity is scoped to the same authenticated folder, owner and client agree',async()=>{
 const f=fixture();f.env.CLIENT_SIGNIN_MODE='pilot';
 await mocked(f,async()=>{
  const out=await worker.fetch(get('/studio/test/profile?saved=1',sessionCookie),f.env);
  assert.equal(out.status,200);assert.match(out.headers.get('cache-control'),/no-store/);
  const identity=await out.json();assert.deepEqual(identity,{clientName:'Test',projectTitle:'',saved:null,viewer:'client',client:'test',project:''});
  const ownerCookie='cp_links='+await hash(owner);
  assert.deepEqual(await (await worker.fetch(get('/studio/test/profile?saved=1',ownerCookie),f.env)).json(),{...identity,viewer:'owner'});
  assert.deepEqual(await (await worker.fetch(get('/studio/test/sample/brief?saved=1',sessionCookie),f.env)).json(),{clientName:'Test',projectTitle:'Sample',saved:null,viewer:'client',client:'test',project:'sample'});
  assert.equal((await worker.fetch(get('/studio/test/profile?saved=1'),f.env)).status,403);
  assert.equal((await worker.fetch(get('/studio/other/profile?saved=1',sessionCookie),f.env)).status,403);
  const code=await passcode(f.env,'other'),proof=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('client-ok:'+code))).toString('hex');
  const legacy='cp_c_other='+proof;
  assert.equal((await worker.fetch(get('/studio/test/profile?saved=1',legacy),f.env)).status,403);
  assert.deepEqual(await (await worker.fetch(get('/studio/other/profile?saved=1',legacy),f.env)).json(),{clientName:'Other',projectTitle:'',saved:null,viewer:'client',client:'other',project:''});
  assert.equal(f.files.length,0);
 });
});

test('saved answers: newest of the right form, from the authorised folder only',async()=>{
 const f=fixture();f.env.CLIENT_SIGNIN_MODE='pilot';
 const at=(name,when,size=40)=>({'.tag':'file',name,size,server_modified:when});
 const listings={'/04_clients/test':[{'.tag':'folder',name:'PRO-TEST-SAMPLE_DEC26_01',path_display:'/04_CLIENTS/TEST/PRO-TEST-SAMPLE_DEC26_01'},
   at('profile-2026-12-01.md','2026-12-22T10:00:00Z'),at('profile.md','2026-12-20T10:00:00Z'),at('profile-big.md','2026-12-23T10:00:00Z',70000),at('notes.md','2026-12-23T11:00:00Z')],
  '/04_clients/test/pro-test-sample_dec26_01':[at('brief.md','2026-12-10T10:00:00Z'),at('brief-20261220-1200.md','2026-12-20T12:00:00Z'),at('profile.md','2026-12-23T12:00:00Z')]};
 const read=[],base=f.fetcher;
 f.fetcher=async(url,init)=>{
  const u=String(url),arg=init.headers?.['dropbox-api-arg']?JSON.parse(init.headers['dropbox-api-arg']):init.body&&typeof init.body==='string'?JSON.parse(init.body):{};
  if(u.endsWith('/list_folder')&&listings[arg.path.toLowerCase()]){assert.equal(init.redirect,'manual');return Response.json({entries:listings[arg.path.toLowerCase()],has_more:false});}
  if(u.endsWith('/files/download')&&/\.md$/.test(arg.path)){assert.equal(init.redirect,'manual');read.push(arg.path);return new Response('saved:'+arg.path.split('/').pop());}
  return base(url,init);
 };
 await mocked(f,async()=>{
  const p=await (await worker.fetch(get('/studio/test/profile?saved=1',sessionCookie),f.env)).json();
  assert.equal(p.saved.name,'profile.md');assert.equal(p.saved.markdown,'saved:profile.md');
  const b=await (await worker.fetch(get('/studio/test/sample/brief?saved=1',sessionCookie),f.env)).json();
  assert.equal(b.saved.name,'brief-20261220-1200.md');assert.equal(b.projectTitle,'Sample');
  assert.equal((await worker.fetch(get('/studio/test/profile?saved=1'),f.env)).status,403);
  assert.equal((await worker.fetch(get('/studio/other/profile?saved=1',sessionCookie),f.env)).status,403);
  assert.deepEqual(read,['/04_CLIENTS/TEST/profile.md','/04_CLIENTS/TEST/PRO-TEST-SAMPLE_DEC26_01/brief-20261220-1200.md']);
  assert.equal(f.files.length,0);
 });
});

test('a cancelled project is closed to the client, open to the owner, and checked only after sign-in',async()=>{
 forgetCancelled();const f=fixture();f.env.CLIENT_SIGNIN_MODE='pilot';
 f.statuses.set('/04_CLIENTS/TEST/PRO-TEST-SAMPLE_DEC26_01/status.txt','cancelled\n');
 await mocked(f,async()=>{
  const before=f.calls.length;
  assert.equal((await worker.fetch(get('/studio/test/sample'),f.env)).status,401);
  assert.ok(!f.calls.slice(before).some(c=>/status\.txt/.test(c)),'no status read before sign-in');
  for(const path of ['/studio/test/sample','/studio/test/sample/f/photo.jpg','/studio/test/sample/brief','/studio/test/sample/brief?saved=1'])
   assert.equal((await worker.fetch(get(path,sessionCookie),f.env)).status,404,path);
  assert.equal((await worker.fetch(jsonPost('/studio/test/sample/brief',{form:'brief',client:'test',project:'sample',answers:{}},sessionCookie),f.env)).status,404);
  assert.notEqual((await worker.fetch(get('/studio/test/sample','cp_links='+await hash(owner)),f.env)).status,404);
  assert.equal((await worker.fetch(get('/studio/test/profile',sessionCookie),f.env)).status,200);
 });
});

test('analysis.md: owner Clients page only, next to the right answers, never on a client page',async()=>{
 const f=fixture();const base='/04_CLIENTS/TEST',proj=base+'/PRO-TEST-SAMPLE_DEC26_01';
 const file=(name,at)=>({'.tag':'file',name,size:20,server_modified:at});
 const lists={[base]:[{'.tag':'folder',name:'PRO-TEST-SAMPLE_DEC26_01',path_display:proj},file('profile.md','2026-12-26T19:00:00Z'),file('analysis.md','2026-12-26T18:00:00Z')],[proj]:[file('brief.md','2026-12-20T10:00:00Z')]};
 const texts={[base+'/analysis.md']:'# Private reading',[base+'/profile.md']:'answers'};const read=[],writes=[];const fallback=f.fetcher;
 f.fetcher=async(url,init)=>{const u=String(url);
  if(u.endsWith('/upload')||/files\/(move|delete|create)/.test(u))writes.push(u);
  if(u.endsWith('/list_folder')){const p=JSON.parse(init.body).path;if(lists[p])return Response.json({entries:lists[p],has_more:false});}
  if(u.endsWith('/files/download')){const p=JSON.parse(init.headers['dropbox-api-arg']).path;if(texts[p]){read.push(p);return new Response(texts[p]);}}
  return fallback(url,init);};
 const own='cp_links='+await hash(owner),ask=(q,c)=>worker.fetch(get('/studio/links?do=analysis&'+q,c),f.env);
 await mocked(f,async()=>{
  assert.deepEqual(await (await ask('c=test',own)).json(),{text:'# Private reading',modified:'2026-12-26T18:00:00Z',newer:true});
  lists[base][2].server_modified='2026-12-26T20:00:00Z';
  assert.equal((await (await ask('c=test',own)).json()).newer,false);
  const none=await (await ask('c=test&p=sample',own)).json();
  assert.equal(none.text,null);assert.match(none.folder,/PRO-TEST-SAMPLE_DEC26_01$/);
  lists[proj].push(file('analysis.md','2026-12-21T10:00:00Z'));texts[proj+'/analysis.md']='Project reading';
  assert.equal((await (await ask('c=test&p=sample',own)).json()).text,'Project reading');
  assert.equal((await ask('c=nobody',own)).status,404);assert.equal((await ask('c=test&p=nothing',own)).status,404);
  read.length=0;
  for(const cookie of ['',sessionCookie]){
   const r=await ask('c=test',cookie),body=await r.text();
   assert.ok(!body.includes('Private reading'));assert.match(body,/lk-login/);
   for(const path of ['/studio/test','/studio/test/profile?saved=1','/studio/test/analysis.md','/studio/test/sample','/studio/test/sample/f/analysis.md','/studio/test/sample/f/../analysis.md']){
    const page=await (await worker.fetch(get(path,cookie),f.env)).text();
    assert.ok(!/Private reading|Project reading/.test(page),path);
   }
  }
  assert.ok(!read.some(p=>p.endsWith('analysis.md')));
  assert.deepEqual(writes,[]);
 });
});

test('proposals: signed-in client compares, chooses and comments; every answer kept; only that client and project',async()=>{
 forgetCancelled();const f=fixture();const base='/04_CLIENTS/TEST',proj=base+'/PRO-TEST-SAMPLE_DEC26_01',p='/studio/test/sample/proposals';
 const file=(name,at,size=40)=>({'.tag':'file',name,size,server_modified:at}),dir=(name,path)=>({'.tag':'folder',name,path_display:path});
 const T='2026-12-26T10:00:00Z',lists={[base]:[dir('PRO-TEST-SAMPLE_DEC26_01',proj)],[proj]:[file('brief.md',T),dir('working',proj+'/working')],[proj+'/proposals']:[]};
 const texts={[proj+'/proposals/10-last.md']:'Plain last',[proj+'/proposals/2-second.md']:'# Second <b>\n\nTwo & <script>bad()</script>',[proj+'/proposals/1-first.txt']:'# First way\r\n\r\nOne',[proj+'/working/draft.md']:'SECRET DRAFT'};
 const mails=[],folders=[];f.env.WEBSITE_MAIL={available:async()=>true,sendLead:async m=>{mails.push(m);return {accepted:true}}};
 let clock=0;const fallback=f.fetcher;
 f.fetcher=async(url,init)=>{const u=String(url);
  if(u.endsWith('/upload')&&/offered\.json"/.test(init.headers['dropbox-api-arg'])){const a=JSON.parse(init.headers['dropbox-api-arg']);assert.equal(a.mode,'overwrite');if(!texts[a.path])lists[proj].push(file('proposals-offered.json',T));texts[a.path]=new TextDecoder().decode(init.body);return Response.json({});}
  if(u.endsWith('/list_folder')){const l=lists[JSON.parse(init.body).path];if(l)return Response.json({entries:l,has_more:false});}
  if(u.endsWith('/create_folder_v2')){folders.push(JSON.parse(init.body).path);return Response.json({});}
  if(u.endsWith('/files/download')){const t=texts[JSON.parse(init.headers['dropbox-api-arg']).path];if(t!==undefined)return new Response(t);}
  if(u.endsWith('/upload')){const a=JSON.parse(init.headers['dropbox-api-arg']);assert.equal(a.mode,'add');assert.equal(a.autorename,true);while(texts[a.path]!==undefined)a.path=a.path.replace(/\.md$/,' (1).md');
   texts[a.path]=new TextDecoder().decode(init.body);lists[proj].push(file(a.path.split('/').pop(),'2026-12-27T10:00:0'+(++clock)+'Z'));return Response.json({});}
  return fallback(url,init);};
 const own='cp_links='+await hash(owner),page=async(path,c=sessionCookie)=>(await worker.fetch(get(path,c),f.env)).text();
 const send=(body,c=sessionCookie,path=p)=>worker.fetch(jsonPost(path,body,c),f.env);
 const state=async()=>(await (await worker.fetch(get('/studio/links?do=client&c=test',own),f.env)).json()).projects[0].proposals;
 await mocked(f,async()=>{
  assert.doesNotMatch(await page('/studio/test/sample'),/Proposals/);assert.deepEqual(await state(),{folder:false,count:0,answer:null});
  const offer=(files,c=own)=>worker.fetch(jsonPost('/studio/links?do=offer',{client:'test',project:'PRO-TEST-SAMPLE_DEC26_01',files},c),f.env);
  assert.equal((await send({choice:'',comment:'hi'})).status,404);
  // the owner makes the folder; nobody else can
  const make=c=>worker.fetch(jsonPost('/studio/links?do=proposals',{client:'test',project:'PRO-TEST-SAMPLE_DEC26_01'},c),f.env);
  await make(sessionCookie);assert.deepEqual(folders,[]);assert.equal((await make(own)).status,200);assert.deepEqual(folders,[proj+'/proposals']);
  lists[proj].push(dir('proposals',proj+'/proposals'));
  assert.match(await page(p),/No proposals here yet/);
  lists[proj+'/proposals'].push(file('10-last.md',T),file('2-second.md',T),file('1-first.txt',T),file('.hidden.md',T),file('price.pdf',T));
  // nothing shows until the owner ticks it; a client cannot tick
  assert.match(await page(p),/No proposals here yet/);assert.doesNotMatch(await page('/studio/test/sample'),/Proposals/);assert.equal((await send({choice:'1-first.txt',saved:T,comment:''})).status,404);
  assert.deepEqual((await state()).files.map(x=>[x.title,x.on]),[['First way',false],['Second <b>',false],['last',false]]);
  await offer(['1-first.txt'],sessionCookie);assert.equal(texts[proj+'/proposals-offered.json'],undefined);
  assert.equal((await offer(['../working/draft.md'])).status,400);assert.equal((await offer(['1-first.txt'])).status,200);
  assert.match(await page(p),/First way/);assert.doesNotMatch(await page(p),/Second/);
  // the owner reads every proposal in full; the hidden ones never reach a client, on any address
  assert.deepEqual((await state()).files.map(x=>[x.text.length>0,x.on]),[[true,true],[true,false],[true,false]]);
  for(const c of [sessionCookie,''])for(const path of [p,'/studio/test','/studio/test/sample','/studio/test/sample/brief?saved=1','/studio/test/sample/f/2-second.md','/studio/test/sample/f/../proposals/2-second.md','/studio/test/sample/proposals/2-second.md','/studio/links?do=client&c=test','/studio/links?do=document&c=test&p=sample&name=2-second.md'])
   assert.doesNotMatch((await page(path,c)).replaceAll('2-second.md',''),/Second|Two &|Plain last/,path+c);
  // introduction.md: hidden until ticked, then above the proposals; never a choice and never enough on its own
  lists[proj+'/proposals'].push(file('introduction.md',T));texts[proj+'/proposals/introduction.md']='# Where you are\n\nRECAP';
  assert.deepEqual((await state()).files.slice(0,2).map(x=>[x.file,x.intro,x.on]),[['introduction.md',true,false],['1-first.txt',false,true]]);
  assert.doesNotMatch(await page(p),/RECAP|Where you are/);
  await offer(['introduction.md']);assert.equal((await state()).count,0);assert.match(await page(p),/No proposals here yet/);assert.doesNotMatch(await page(p),/RECAP/);
  assert.equal((await send({choice:'introduction.md',saved:T,comment:''})).status,404);
  await offer(['introduction.md','1-first.txt']);assert.equal((await state()).count,1);
  const both=await page(p);assert.match(both,/RECAP[\s\S]*Choose a proposal[\s\S]*First way/);assert.equal(both.match(/name="choice" value="[^"]/g).length,1);
  assert.equal((await send({choice:'introduction.md',saved:T,comment:''})).status,409);
  lists[proj+'/proposals'].pop();await offer(['1-first.txt']);
  assert.equal((await send({choice:'2-second.md',saved:T,comment:''})).status,409);
  assert.equal((await offer(['10-last.md','2-second.md','1-first.txt'])).status,200);
  // page: in number order, file text never becomes HTML, drafts stay private
  const html=await page(p);assert.deepEqual([...html.matchAll(/Proposal \d<\/span>([^<]*)/g)].map(m=>m[1]),['First way','Second &lt;b&gt;','last']);
  assert.ok(html.includes('&lt;script&gt;bad()'));assert.doesNotMatch(html,/<script>bad|SECRET DRAFT|hidden\.md|price\.pdf|Only you see this/);
  assert.match(await page('/studio/test/sample'),/See the proposals/);assert.match(await page('/studio/test'),/Proposals to choose from/);
  // refused: signed out, another client, another site, no answer, unknown or changed file
  assert.equal((await worker.fetch(get(p),f.env)).status,401);
  const pick={choice:'1-first.txt',saved:T,comment:'Can we start in January?\n\n**Comment**\n\n"quoted"'};
  assert.equal((await send(pick,'')).status,403);assert.equal((await send(pick,sessionCookie,'/studio/other/sample/proposals')).status,403);
  assert.equal((await worker.fetch(new Request(site+p,{method:'POST',headers:{origin:'https://elsewhere.test',cookie:sessionCookie,'content-type':'application/json'},body:JSON.stringify(pick)}),f.env)).status,403);
  assert.equal((await send({choice:'',comment:'  '})).status,400);assert.equal((await send({choice:'',comment:'x'.repeat(5001)})).status,400);assert.equal((await send({choice:'',comment:'x'.repeat(40000)})).status,400);
  for(const choice of ['nope.md','../working/draft.md'])assert.equal((await send({...pick,choice})).status,409);
  assert.equal((await send({...pick,saved:'2026-12-01T00:00:00Z'})).status,409);
  assert.equal(clock,0);assert.equal(mails.length,0);
  // a comment without a choice, then a choice: both kept, the newest counts
  assert.equal((await send({choice:'',comment:'Not sure'})).status,200);
  assert.match(texts[proj+'/proposals-answer.md'],/^choice: ""$/m);assert.match(await page('/studio/test'),/Proposals to choose from/);
  assert.equal((await send(pick)).status,200);assert.equal(clock,2);
  const s=await state();assert.equal(s.count,3);assert.equal(s.answer.title,'First way');assert.equal(s.answer.comment,pick.comment);assert.equal(s.answer.by,'client');assert.equal(s.answer.changed,false);
  assert.match(mails[1].text,/Proposal answer from TEST[\s\S]*Chose: First way/);assert.equal(mails[1].replyTo,email);
  assert.match(await page(p),/You chose: First way/);assert.match(await page('/studio/test/sample'),/Proposals ✓/);assert.doesNotMatch(await page('/studio/test'),/Proposals to choose from/);
  lists[proj+'/proposals'].find(e=>e.name==='1-first.txt').server_modified='2026-12-28T10:00:00Z';
  assert.equal((await state()).answer.changed,true);assert.match(await page(p),/has changed since you chose it/);
  // the owner's own answer is marked as such; a cancelled project is closed
  assert.equal((await send({choice:'',comment:'On a call'},own)).status,200);assert.equal((await state()).answer.by,'owner');
  forgetCancelled();lists[proj].push(file('status.txt',T));f.statuses.set(proj+'/status.txt','cancelled\n');
  assert.equal((await worker.fetch(get(p,sessionCookie),f.env)).status,404);assert.equal((await send(pick)).status,404);
 });forgetCancelled();
});

test('proposals email: owner only, only to sign-in addresses, only what is ticked, once',async()=>{
 forgetCancelled();const f=fixture();const base='/04_CLIENTS/TEST',proj=base+'/PRO-TEST-SAMPLE_DEC26_01',T='2026-12-26T10:00:00Z',link=site+'/studio/test/sample/proposals';
 const file=(name,at=T)=>({'.tag':'file',name,size:40,server_modified:at}),dir=(name,path)=>({'.tag':'folder',name,path_display:path});
 const lists={[base]:[dir('PRO-TEST-SAMPLE_DEC26_01',proj),file('access.json')],[proj]:[file('brief.md'),dir('proposals',proj+'/proposals'),file('proposals-offered.json')],[proj+'/proposals']:[file('1-a.md'),file('2-b.md')]};
 const texts={[proj+'/proposals/1-a.md']:'# A',[proj+'/proposals/2-b.md']:'# B',[proj+'/proposals-offered.json']:JSON.stringify({files:['2-b.md']})};
 const sent=[];let fail=null,saveOK=true;f.env.ALERT_TO='studio@example.test';f.env.EMAIL={send:async m=>{if(fail)throw Object.assign(Error('x'),{code:fail});sent.push(m)}};
 const fallback=f.fetcher;f.fetcher=async(url,init)=>{const u=String(url);
  if(u.endsWith('/list_folder')){const l=lists[JSON.parse(init.body).path];if(l)return Response.json({entries:l,has_more:false});}
  if(u.endsWith('/files/download')){const t=texts[JSON.parse(init.headers['dropbox-api-arg']).path];if(t!==undefined)return new Response(t);}
  if(u.endsWith('/upload')){if(!saveOK)return new Response('',{status:500});const a=JSON.parse(init.headers['dropbox-api-arg']);assert.equal(a.mode,'add');texts[a.path]=new TextDecoder().decode(init.body);lists[proj].push(file(a.path.split('/').pop(),new Date().toISOString()));return Response.json({});}
  return fallback(url,init);};
 const own='cp_links='+await hash(owner),good={client:'test',project:'PRO-TEST-SAMPLE_DEC26_01',to:[email],subject:'Hello\nBcc: x@example.test',message:'Here: '+link+'.',files:['2-b.md']};
 const go=(over={},c=own,origin=site)=>worker.fetch(new Request(site+'/studio/links?do=offer-send',{method:'POST',headers:{origin,cookie:c,'content-type':'application/json'},body:JSON.stringify({...good,...over})}),f.env);
 await mocked(f,async()=>{
  for(const c of ['',sessionCookie])assert.match(await (await go({},c)).text(),/lk-login/);
  assert.equal((await go({},own,'https://elsewhere.test')).status,403);
  for(const over of [{to:[]},{to:['stranger@example.test']},{to:[email,'stranger@example.test']},{subject:' '},{message:'No link'},{message:'x '+link+'-other'},{files:['1-a.md']},{files:['1-a.md','2-b.md']},{project:'nothing'}]){const r=await go(over);assert.ok(r.status>=400,JSON.stringify(over));assert.ok((await r.json()).error);}
  f.env.CLIENT_SIGNIN_MODE='passcode';assert.equal((await go()).status,400);f.env.CLIENT_SIGNIN_MODE='email';
  fail='E_RECIPIENT_PLAN_RESTRICTED';assert.match((await (await go()).json()).error,/Nothing was sent/);fail='E_INTERNAL_SERVER_ERROR';assert.match((await (await go()).json()).error,/not confirmed/);fail=null;
  assert.equal(sent.length,0);assert.ok(!Object.keys(texts).some(k=>/proposals-email/.test(k)));
  assert.deepEqual(await (await go()).json(),{ok:true});
  assert.deepEqual(sent,[{from:{email:'info@cardopoli.com',name:'cardopoli'},to:[email],bcc:['studio@example.test'],subject:'Hello Bcc: x@example.test',text:'Here: '+link+'.'}]);
  const s=(await (await worker.fetch(get('/studio/links?do=client&c=test',own),f.env)).json()).projects[0].proposals;assert.equal(s.sent.to,email);assert.equal(s.count,1);
  assert.match((await (await go()).json()).error,/less than a minute/);assert.equal(sent.length,1);
  lists[proj].pop();saveOK=false;assert.match((await (await go()).json()).warning,/was sent/);assert.equal(sent.length,2);
 });
});
