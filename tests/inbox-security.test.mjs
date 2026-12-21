import test from 'node:test';
import assert from 'node:assert/strict';
import {inbox} from '../src/inbox.js';
import {verifyEnquiry} from '../src/inbox-security.js';

const url = 'https://cardopoli.com/inbox';
const on = { INBOX_TURNSTILE_ENABLED:'true', INBOX_TURNSTILE_SITE_KEY:'test-public-key', TURNSTILE_SECRET:'test-secret-placeholder' };
const payload = {form:'start',markdown:'name: "Synthetic test"',turnstileToken:'test-token'};
const req = (body=payload) => new Request(url,{method:'POST',headers:{origin:'https://cardopoli.com','content-type':'application/json'},body:JSON.stringify(body)});
test('status exposes only public configuration, and plain GET remains 405',async()=>{
  const request = new Request(url+'?security=1');
  assert.deepEqual(await (await inbox(request,{})).json(),{enabled:false});
  assert.deepEqual(await (await inbox(request,on)).json(),{enabled:true,siteKey:'test-public-key'});
  assert.equal((await inbox(request,{INBOX_TURNSTILE_ENABLED:'true'})).status,503);
  assert.equal((await inbox(new Request(url),on)).status,405);
});
test('missing, malformed and oversized tokens rejected before any provider or Dropbox call',async()=>{
  const old=globalThis.fetch;
  globalThis.fetch=async()=>{throw Error('must not fetch')};
  try{
    for(const token of [undefined, null, 123, '', 'x'.repeat(2049)])assert.equal((await inbox(req({...payload,turnstileToken:token}),on)).status,403);
    assert.equal((await inbox(req(),{INBOX_TURNSTILE_ENABLED:'true'})).status,503);
    assert.equal((await inbox(req(),{})).status,503); // only inbox configuration is missing, as before
  }finally{globalThis.fetch=old}
});
test('server checks action and hostname, refuses provider errors and never follows redirects',async()=>{
  const old=globalThis.fetch;
  try{
    for(const [answer, status] of [
      [Response.json({success:false}),403],
      [Response.json({success:true,hostname:'other.example',action:'enquiry'}),403],
      [Response.json({success:true,hostname:'cardopoli.com',action:'login'}),403],
      [Response.json({success:false,'error-codes':['internal-error']}),503],
      [new Response('',{status:302,headers:{location:'https://other.example'}}),503],
      [Response.json({success:true,hostname:'cardopoli.com',action:'enquiry'}),null],
    ]){
      let calls=0; globalThis.fetch=async (u,i)=>{calls++;assert.equal(u,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(i.redirect,'manual');assert.deepEqual(JSON.parse(i.body),{secret:on.TURNSTILE_SECRET,response:'test-token'});return answer;};
      assert.equal((await verifyEnquiry(req(),on,'test-token'))?.status??null,status);assert.equal(calls,1);
    }
    globalThis.fetch=async()=>{throw Error('network')};
    assert.equal((await verifyEnquiry(req(),on,'test-token')).status,503);
  }finally{globalThis.fetch=old}
});
test('private authenticated submissions are exempt from public protection',async()=>{
  const profile={...payload,form:'profile',code:'test-client',profile:true,turnstileToken:undefined};
  const request=new Request('https://cardopoli.com/studio/test-client/profile',{method:'POST',headers:{origin:'https://cardopoli.com','content-type':'application/json'},body:JSON.stringify(profile)});
  const response=await inbox(request,{INBOX_TURNSTILE_ENABLED:'true'},{client:'test-client',project:'',profile:true});
  assert.deepEqual(await response.json(),{error:'inbox not connected yet'});
});

test('public challenge is checked before any Dropbox call or lead notification',async()=>{
  const old=globalThis.fetch;
  const calls=[];
  const env={...on,CLIENTS_ROOT:'/04_CLIENTS',INBOX_REFRESH_TOKEN:'mock',INBOX_APP_KEY:'mock',INBOX_APP_SECRET:'mock',WEBSITE_MAIL:{
    available:async()=>true,sendLead:async()=>{calls.push('mail');return {accepted:true}}
  }};
  let success=false;
  globalThis.fetch=async (url,init)=>{
    const u=String(url);
    if(u.includes('siteverify')){
      calls.push('verify');
      return Response.json({success,hostname:'cardopoli.com',action:'enquiry'});
    }
    if(u.endsWith('/oauth2/token')){calls.push('token');return Response.json({access_token:'mock',expires_in:3600})}
    if(u.endsWith('/upload')){calls.push('upload');assert.match(JSON.parse(init.headers['dropbox-api-arg']).path,/^\/04_CLIENTS\/LEADS\/_inbox\//)}
    else calls.push('folder');
    return Response.json({});
  };
  try{
    assert.equal((await inbox(req(),env)).status,403);
    assert.deepEqual(calls,['verify']);
    success=true;
    assert.equal((await inbox(req(),env)).status,200);
    assert.deepEqual(calls,['verify','verify','token','folder','upload','mail']);
  }finally{globalThis.fetch=old}
});
