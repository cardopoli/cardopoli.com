import test from 'node:test';
import assert from 'node:assert/strict';
import {SITE,ORIGIN,WWW_ORIGIN,SERVICE,canonicalRoute,taskerFetch,legacyNote,pageKey,requireOk} from '../static/js/tasker-client.mjs';
const storage={getItem:()=>JSON.stringify({token:'fictional-owner'})};
const here={origin:ORIGIN,search:'?site=cardopoli.com&tab=batches&batch=abc'};
const config=(services={origin:SERVICE,mode:'shared'})=>Response.json({services});
test('fixed host, repo credential transport and manual redirects',async()=>{
  const calls=[];
  await taskerFetch('view',{action:'sync'},undefined,{storage,here,fetcher:async(url,init)=>{
    calls.push([url,init]);return calls.length===1?config():Response.json({ok:true});
  }});
  assert.equal(calls[0][0],'/backend.json');assert.equal(calls[0][1].headers,undefined);
  const [url,init]=calls[1];assert.equal(url,SERVICE+'/tasker?site='+SITE+'&tab=batches&batch=abc');
  assert.equal(init.redirect,'manual');assert.equal(init.credentials,'omit');assert.equal(init.headers.Authorization,'Bearer fictional-owner');assert.equal(init.headers.Origin,undefined);assert.equal(init.method,'POST');
  assert.equal(init.body,JSON.stringify({action:'sync'}));
});
test('legacy or tampered config, missing bearer and foreign page never send credentials',async()=>{
  for(const opts of [{cfg:config({origin:'https://evil.example',mode:'shared'})},{cfg:config({origin:SERVICE,mode:'legacy'})},{storage:{getItem:()=>null}},{here:{origin:'https://evil.example'}}]){
    let calls=0;
    await assert.rejects(taskerFetch('note',undefined,SITE+'/',{storage,here,...opts,fetcher:async()=>{calls++;assert.equal(calls,1);return opts.cfg||config()}}));
    assert.ok(calls<=1);
  }
});
test('page keys and fallback links accept only canonical Cardopoli page keys',()=>{
  assert.equal(pageKey(ORIGIN+'/example/?x=2#top'),SITE+'/example/');
  for(const p of ['http://'+SITE,'https://'+SITE+'.example/','https://user@'+SITE,'https://enricopolicardo.com/'])assert.throws(()=>pageKey(p));
  const old=new URL(legacyNote(ORIGIN+'/example/','title'));
  assert.equal(old.origin,'https://cardopoli.com');assert.equal(old.searchParams.get('u'),ORIGIN+'/example/');
});
test('redirects and denied response cannot succeed or replay',async()=>{
  for(const r of [new Response(null,{status:302}),{type:'opaqueredirect',status:0}]){
    let calls=0;
    await assert.rejects(taskerFetch('note',{p:SITE+'/',text:'x'},undefined,{here,storage,fetcher:async()=>++calls===1?config():r}),/redirect/);
    assert.equal(calls,2);
  }
  await assert.rejects(requireOk(new Response(null,{status:403})),/Owner access/);
});

test('www is canonicalised before any credential transport; only known parameters retained',async()=>{
  assert.equal(pageKey(WWW_ORIGIN+'/work/example/'),SITE+'/work/example/');
  const note=new URL(canonicalRoute({origin:WWW_ORIGIN,search:'?u='+encodeURIComponent(WWW_ORIGIN+'/work/example/')+'&t=Example&token=never-send'},'note'));
  assert.equal(note.origin,ORIGIN);assert.equal(note.searchParams.get('u'),WWW_ORIGIN+'/work/example/');assert.equal(note.searchParams.has('token'),false);
  const task=new URL(canonicalRoute({origin:WWW_ORIGIN,search:'?tab=batches&batch=abc&site=cardopoli.com&token=no'},'view'));
  assert.equal(task.origin,ORIGIN);assert.equal(task.search,'?tab=batches&batch=abc');
  assert.equal(canonicalRoute({origin:ORIGIN,search:''},'note'),null);
  await assert.rejects(taskerFetch('view',undefined,undefined,{here:{origin:WWW_ORIGIN,search:''},storage,fetcher:async()=>{throw Error('must not fetch')}}),/Use the Cardopoli website/);
});

test('Cardopoli inline Note stays gated, fail-closed, and keeps explicit fallback',async()=>{
  const {readFileSync}=await import('node:fs');
  const html=readFileSync(new URL('../layouts/_default/baseof.html',import.meta.url),'utf8');
  assert.match(html,/localStorage.getItem\('cp-owner'\) !== '1'/);
  assert.match(html,/taskerFetch\('note',o,o===undefined\?page:undefined\)/);
  assert.match(html,/if\(busy \|\| controls\[0\].disabled\)return/);
  assert.match(html,/legacy.href = '\/studio\/note\?'/);
  assert.match(html,/busy=true; enable\(false\); legacy.hidden=true/);
  assert.match(html,/tasks.href = '\/manage\/tasker\/'/);
  const legacyTasker=readFileSync(new URL('../static/manage/tasker/index.html',import.meta.url),'utf8');
  assert.match(legacyTasker,/https:\/\/cardopoli.com\/studio\/tasks\?site=cardopoli.com/);
});
