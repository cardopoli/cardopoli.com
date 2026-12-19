import test from 'node:test';import assert from 'node:assert/strict';import {dleBridge} from '../src/dle-bridge.mjs';
const owner=24299062,origin='https://desirelineseditions.co.uk';
const fetcher=(id=owner,write=true)=>async url=>url.endsWith('/user')?Response.json({id}):Response.json({permissions:{push:write}});
const handlers={taskPage:async(r,e,u,options)=>Response.json(options),notes:async(r,e,u,options)=>Response.json(options)};
const call=(path,{token='github-owner-test',source=origin,method='GET',body,fetcher:fetch=fetcher()}={})=>{const url=new URL('https://cardopoli.com'+path);return dleBridge(new Request(url,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),origin:source},...(body===undefined?{}:{body:JSON.stringify(body)})}),{},url,handlers,fetch)};
test('DLE bridge requires exact owner, write permission and origin',async()=>{for(const opts of [{token:''},{fetcher:fetcher(20)},{fetcher:fetcher(owner,false)},{source:'https://other.test'}])assert.equal((await call('/studio/dle-tasker',opts)).status,403);const r=await call('/studio/dle-tasker?site=cardopoli.com');assert.equal((await r.json()).scope,'desirelineseditions.co.uk')});
test('only notes for Desire Lines are allowed; broad listing and other sites denied',async()=>{for(const path of ['/studio/dle-notes','/studio/dle-notes?p=cardopoli.com/x','/studio/dle-notes?p=desirelineseditions.co.uk.evil/x'])assert.equal((await call(path)).status,403);assert.equal((await call('/studio/dle-notes?p=desirelineseditions.co.uk/catalogue/')).status,200);assert.equal((await call('/studio/dle-notes',{method:'POST',body:{p:'cardopoli.com/x'}})).status,403);assert.equal((await call('/studio/dle-notes',{method:'POST',body:{p:'desirelineseditions.co.uk/x',text:'sample'}})).status,200)});

test('owner check uses manual redirects and refuses a redirect from GitHub', async () => {
 const { isDleOwner } = await import('../src/dle-bridge.mjs');
 const req = new Request('https://cardopoli.com/studio/dle-notes', { headers: { authorization: 'Bearer ' + 'x'.repeat(20), origin: 'https://desirelineseditions.co.uk' } });
 const seen = [];
 const ok = await isDleOwner(req, async (u, o) => { seen.push(o.redirect); return u.endsWith('/user') ? Response.json({ id: 24299062 }) : Response.json({ permissions: { push: true } }); });
 assert.equal(ok, true);
 assert.deepEqual(seen, ['manual', 'manual']);
 const redirected = await isDleOwner(req, async () => new Response(null, { status: 302, headers: { location: 'https://example.com/' } }));
 assert.equal(redirected, false);
});
