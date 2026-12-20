import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import {passcode} from '../src/gate.js';
import {hash} from '../src/owner.js';

const site='https://cardopoli.com', env={CLIENTS_ROOT:'/04_CLIENTS',STUDIO_KEY:'mock-owner-key-only',CLIENT_KEY:'mock-client-key-only',INBOX_REFRESH_TOKEN:'mock',INBOX_APP_KEY:'mock',INBOX_APP_SECRET:'mock'};
const payload={form:'start',code:'test-client',project:'',profile:false,markdown:'name: "Synthetic test"\nneeds: []'};
const req=(path,body=payload,headers={})=>new Request(site+path,{method:'POST',headers:{origin:site,'content-type':'application/json',...headers},body:JSON.stringify(body)});
const mocked=async fn=>{const old=globalThis.fetch,calls=[];globalThis.fetch=async (url,init)=>{
 calls.push([String(url),init]);
 if(String(url).endsWith('/oauth2/token'))return Response.json({access_token:'mock',expires_in:3600});
 if(String(url).endsWith('/get_metadata'))return Response.json({'.tag':'folder',path_display:'/04_CLIENTS/test-client'});
 if(String(url).endsWith('/upload'))return Response.json({});
 return Response.json({});
};try{await fn(calls)}finally{globalThis.fetch=old}};
const profile={...payload,form:'profile',profile:true};
const briefing={...payload,form:'brief',project:'sample'};
test('public endpoint rejects private forms and missing/foreign origin without any Dropbox or mail call',async()=>mocked(async calls=>{
 for(const b of [profile,briefing])assert.equal((await worker.fetch(req('/inbox',b),env)).status,403);
 assert.equal((await worker.fetch(req('/inbox',payload,{origin:'https://other.test'}),env)).status,403);
 const noOrigin=new Request(site+'/inbox',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
 assert.equal((await worker.fetch(noOrigin,env)).status,403);
 assert.equal(calls.length,0);
}));
test('untrusted public campaign code always files to LEADS, never looks up client folder',async()=>mocked(async calls=>{
 const res=await worker.fetch(req('/inbox'),env);assert.equal(res.status,200);
 assert.ok(calls.every(([u])=>!u.endsWith('/get_metadata')));
 const upload=calls.find(([u])=>u.endsWith('/upload'));assert.match(JSON.parse(upload[1].headers['dropbox-api-arg']).path,/^\/04_CLIENTS\/LEADS\/_inbox\//);
}));
test('private paths reject signed-out requests and another client cookie before Dropbox',async()=>mocked(async calls=>{
 assert.equal((await worker.fetch(req('/studio/test-client/profile',profile),env)).status,403);
 assert.equal((await worker.fetch(req('/studio/test-client/sample/brief',briefing),env)).status,403);
 const code=await passcode(env,'another-client'),proof=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('client-ok:'+code))).toString('hex');
 assert.equal((await worker.fetch(req('/studio/test-client/profile',profile,{cookie:'cp_c_another_client='+proof}),env)).status,403);
 assert.equal(calls.length,0);
}));
test('existing owner or client cookie allows only matching private form',async()=>mocked(async calls=>{
 const owner='cp_links='+await hash(env.STUDIO_KEY);
 assert.equal((await worker.fetch(req('/studio/test-client/profile',{...profile,code:'another'},{cookie:owner}),env)).status,403);
 assert.equal((await worker.fetch(req('/studio/test-client/sample/brief',{...briefing,project:'other'},{cookie:owner}),env)).status,403);
 assert.equal(calls.length,0);
 const code=await passcode(env,'test-client'),proof=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('client-ok:'+code))).toString('hex');
 const result=await worker.fetch(req('/studio/test-client/profile',profile,{cookie:'cp_c_test_client='+proof}),env);
 assert.equal(result.status,200);
 const upload=calls.find(([u])=>u.endsWith('/upload'));assert.equal(JSON.parse(upload[1].headers['dropbox-api-arg']).path,'/04_CLIENTS/test-client/profile.md');
}));
test('streamed oversized body and wrong content type rejected before storage',async()=>mocked(async calls=>{
 assert.equal((await worker.fetch(req('/inbox',{...payload,markdown:'x'.repeat(205000)}),env)).status,413);
 assert.equal((await worker.fetch(req('/inbox',payload,{'content-type':'text/plain'}),env)).status,415);
 assert.equal(calls.length,0);
}));
