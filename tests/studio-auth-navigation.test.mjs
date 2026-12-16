import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {hash, COOKIE, withBar} from '../src/owner.js';
import {areas} from '../static/js/studio-navigation.mjs';

const themeScript=readFileSync(new URL('../static/js/owner-theme.js', import.meta.url),'utf8');
const env={STUDIO_KEY:'fictional-fixture-only'};
const cookie=COOKIE+'='+await hash(env.STUDIO_KEY);
const links=[['/admin/workspace/','Studio'],...areas.flatMap(([,items])=>items)];
const routes=[
  ...links.filter(([url])=>url!=='/'),
  ['/admin','Sveltia'],['/admin/index.html','Sveltia'],
  ['/admin/editor/?post=sample','Editor'],['/admin/dropbox-media/?embed=1','Media Library'],
  ['/studio/sheet?legacy=1','Contact Sheet'],['/studio/example','Clients'],
  ['/studio/example/profile','Clients'],['/studio/example/project','Clients'],
  ['/studio/example/project/brief','Clients'],['/manage','Overview'],['/manage/terms','Terms']
];
const request=(path,value)=>new Request(new URL(path,'https://fixture.invalid'),{headers:{cookie:value}});
const response=()=>new Response('<html><head></head><body><main>Fixture</main></body></html>',{headers:{'content-type':'text/html'}});

// Model only the Worker rewriter operations used by withBar. No browser layout.
class FixtureRewriter {
  handlers=[];
  on(selector,handler){this.handlers.push([selector,handler]);return this;}
  transform(input){
    const nodes={};
    for(const [tag,handler] of this.handlers){
      if(tag!=='head'&&tag!=='body')continue;
      const node=nodes[tag]??={before:'',after:'',attrs:{}};
      handler.element({
        getAttribute:key=>node.attrs[key],
        setAttribute:(key,value)=>node.attrs[key]=value,
        prepend:html=>node.before=html+node.before,
        append:html=>node.after+=html
      });
    }
    return new Response(JSON.stringify(nodes),input);
  }
}

function checkTheme(url,backend,theme,active){
  const listeners={},storage=new Map([['cp-studio-theme',theme]]);
  const bar={dataset:{}},root={dataset:{}},button={setAttribute(k,v){this[k]=v;}};
  const addEventListener=(name,fn)=>listeners[name]=fn;
  const anchors=links.map(([href,label])=>({
    href,label,current:label===active,classList:{toggle(){}},
    setAttribute(){this.current=true;},removeAttribute(){this.current=false;}
  }));
  const document={
    body:{dataset:{cpBackend:backend}},documentElement:root,addEventListener,
    getElementById:id=>id==='cp-owner'?bar:null,
    querySelector:selector=>anchors.find(a=>selector==='#cp-owner a[href="'+a.href+'"]'),
    querySelectorAll:selector=>selector==='[data-cp-theme]'?[button]:[]
  };
  const location=new URL(url,'https://fixture.invalid');
  runInNewContext(themeScript,{window:{addEventListener},document,location,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  const native=backend==='native';
  const verify=t=>{
    assert.equal(native?bar.dataset.ownerTheme:root.dataset.theme,t);
    if(native)assert.equal(root.dataset.theme,undefined);
    assert.equal(button.textContent,t==='clean'?'Terminal':'Clean');
    assert.equal(button['aria-pressed'],String(t==='terminal'));
  };
  verify(theme);
  listeners.click({target:{closest:()=>button}});
  verify(theme==='clean'?'terminal':'clean');
  if(location.pathname==='/admin/workspace/'){
    assert.deepEqual(anchors.filter(a=>a.current).map(a=>a.label),[location.hash?'Creative applications':'Studio']);
    location.hash=location.hash?'':'#applications';
    listeners.hashchange();
    assert.deepEqual(anchors.filter(a=>a.current).map(a=>a.label),[location.hash?'Creative applications':'Studio']);
  }
}

test('No owner navigation for anonymous, invalid-cookie or non-HTML responses',async()=>{
  for(const [path] of routes){
    for(const value of ['',COOKIE+'=wrong']){
      const input=response();
      assert.equal(await withBar(input,request(path,value),env),input);
    }
  }
  const json=Response.json({});
  assert.equal(await withBar(json,request('/admin/',cookie),env),json);
});

for(const [path,label] of routes)for(const theme of ['clean','terminal']){
  test('Authenticated Worker fixture '+path+' '+theme,async t=>{
    const old=globalThis.HTMLRewriter;
    globalThis.HTMLRewriter=FixtureRewriter;
    t.after(()=>{if(old)globalThis.HTMLRewriter=old;else delete globalThis.HTMLRewriter;});
    const output=await withBar(response(),request(path,cookie),env);
    assert.equal(output.headers.get('cache-control'),'no-store');
    const {body,head}=await output.json();
    assert.match(head.after,/href="\/css\/owner-theme\.css\?v=\d+"/);
    assert.match(head.after,/src="\/js\/owner-theme\.js\?v=\d+"/);
    const native=label==='Sveltia';
    assert.equal(body.attrs['data-cp-backend'],native?'native':'true');
    assert.equal(native?body.before:body.after,'');
    const markup=native?body.after:body.before;
    assert.doesNotMatch(markup,/<select|<noscript|Go to…/);
    assert.equal(markup.match(/data-cp-theme/g)?.length,1);
    assert.deepEqual([...markup.matchAll(/class="cp-navlabel">([^<]+)/g)].map(m=>m[1]),areas.map(([name])=>name));
    const anchors=[...markup.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
    assert.deepEqual(anchors.map(m=>[m[1],m[3]]),links.map(([url,title])=>[url,title]));
    const active=anchors.filter(m=>m[2].includes('aria-current="page"')).map(m=>m[3]);
    assert.deepEqual(active,[label==='Creative applications'?'Studio':label]);
    checkTheme(path,body.attrs['data-cp-backend'],theme,active[0]);
  });
}
