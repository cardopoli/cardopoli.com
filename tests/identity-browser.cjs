// Run against this checkout only. Intercept all requests, including remote
// providers. No user cookies, credentials, real posts or uploads are used.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(file,'utf8');
const origin = 'https://fixture.invalid';
const types = {'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2'};
async function serve(route,base,fixture){
  const url=new URL(route.request().url());
  if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
  if(fixture.has(url.pathname))return route.fulfill({contentType:'text/html',body:fixture.get(url.pathname)});
  const name=decodeURIComponent(url.pathname);
  const file=path.resolve(base,'.'+name+(name.endsWith('/')?'index.html':''));
  if(!file.startsWith(path.resolve(base)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'Missing fixture'});
  return route.fulfill({path:file,contentType:types[path.extname(file)]});
}
async function exercise(browser,base,fixture,routes,tools){
  const errors=[];
  fs.mkdirSync('ui-screens',{recursive:true});
  for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:960},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route('**/*',r=>serve(r,base,fixture));
    for(const route of routes){
      const p=await context.newPage();
      p.setDefaultTimeout(4000);
      p.on('pageerror',e=>console.log('Script diagnostic',route,e.message.slice(0,140)));
      const id=route.replace(/[^a-z0-9]+/gi,'-');
      try{
        await p.addInitScript(({tools})=>{
          localStorage.setItem(tools?'cp-tools-interface-v1':'cp-studio-theme','clean');
        },{tools});
        await p.goto(origin+route,{waitUntil:'domcontentloaded',timeout:18000});
        const button=p.locator(tools?'[data-studio-switch]':'#cp-owner [data-cp-theme]');
        await button.waitFor({state:'visible'});
        const native=route==='/admin/';
        if(!tools){
          assert.equal(await p.locator('#cp-owner .cp-navgroup').count(),6);
          assert.equal(await p.locator('#cp-owner a').count(),13);
          if(width>800)assert.ok(await p.locator('#cp-owner .cp-navlabel').first().isVisible());
        }
        if(route.includes('editor/?demo')){
          await p.locator('#new').click();
          await p.locator('#title').fill('Fictional summer');
          await p.locator('#tags').fill('studio, summer');
          assert.ok(await p.locator('#visual-body').isVisible());
        }
        for(const theme of ['clean','terminal']){
          await p.waitForFunction(({theme,native})=>native?document.querySelector('#cp-owner').dataset.ownerTheme===theme:document.documentElement.dataset.studioUi===theme,{theme,native});
          await p.evaluate(()=>document.fonts.ready);
          const state=await p.evaluate(native=>{
            const el=native?document.querySelector('#cp-owner'):document.body;
            const css=getComputedStyle(el);
            const images=[...document.querySelectorAll('canvas,img,video')];
            return {ink:css.color,paper:css.backgroundColor,font:css.fontFamily,
              width:document.documentElement.scrollWidth,
              filters:images.map(i=>getComputedStyle(i).filter),
              fontLoaded:document.fonts.check('18px VT323')};
          },native);
          console.log(width,route,theme,JSON.stringify({...state,filters:state.filters.length}));
          if(native){
            assert.equal(await p.locator('html').getAttribute('data-studio-ui'),null);
            assert.equal(await p.locator('#cp-owner').evaluate(el=>getComputedStyle(el).position),'static');
          }else{
            assert.equal(state.paper,theme==='clean'?'rgb(255, 255, 255)':'rgb(9, 9, 9)');
            assert.match(state.font,theme==='clean'?/Helvetica Neue/:/VT323/);
            if(theme==='terminal')assert.ok(state.fontLoaded);
          }
          if(route==='/studio/links'){
            const preview=await p.locator('.doc-text').evaluate(el=>{const css=getComputedStyle(el);return {ink:css.color,paper:css.backgroundColor,text:el.textContent};});
            assert.equal(preview.text,'Example saved answers');
            assert.equal(preview.ink,theme==='clean'?'rgb(17, 17, 17)':'rgb(255, 107, 26)');
            assert.equal(preview.paper,theme==='clean'?'rgb(255, 255, 255)':'rgb(9, 9, 9)');
          }
          if(route==='/admin/workspace/'){
            const href=await p.locator('a[data-studio-app]').first().getAttribute('href');
            assert.ok(href.endsWith('#studio-theme='+theme));
            assert.equal(await p.locator('a[href*="opportunities/#"]').count(),0);
          }
          if(theme==='clean')p.cleanFilters=state.filters;
          else if(state.filters.length===p.cleanFilters.length)assert.deepEqual(state.filters,p.cleanFilters);
          await p.screenshot({path:'ui-screens/'+width+id+theme+'.png',timeout:10000,animations:'disabled'});
          if(theme==='clean')await button.click();
        }
        await button.click();
        await p.waitForFunction(native=>native?document.querySelector('#cp-owner').dataset.ownerTheme==='clean':document.documentElement.dataset.studioUi==='clean',native);
      }catch(e){
        errors.push([route,width,e.message]);
        console.error(route,width,e.message);
        await p.screenshot({path:'ui-screens/'+width+id+'error.png',timeout:3000}).catch(()=>{});
      }finally{await p.close();}
    }
    await context.close();
  }
  assert.deepEqual(errors,[]);
}
(async()=>{
 const {bar,hash,COOKIE}=await import('../src/owner.js');
 const {sheet}=await import('../src/sheet.js');
 const {renderTasker}=await import('../src/tasker.js');
 const env={STUDIO_KEY:'local-fictional-owner'};
 const url=new URL('/studio/sheet',origin);
 const req=new Request(url,{headers:{cookie:COOKIE+'='+await hash(env.STUDIO_KEY)}});
 const fixture=new Map();
 function add(route,html,tool=''){
   const native=route==='/admin/';
   const assets='<link rel="stylesheet" href="/css/owner-theme.css"><script defer src="/js/owner-theme.js"></script>'+
     (native||html.includes('studio-identity.css')?'':'<link rel="stylesheet" href="/css/studio-identity.css"><link rel="stylesheet" href="/css/studio-surfaces.css">');
   const markup=bar(route);
   let body=html.replace('</head>',assets+'</head>').replace(/<body([^>]*)>/,(_,attr)=>'<body'+attr+' data-cp-backend="'+(native?'native':'true')+'"'+(tool&&!attr.includes('data-tool=')?' data-tool="'+tool+'"':'')+'>'+(native?'':markup));
   if(native)body=body.replace('</body>',markup+'</body>');
   fixture.set(route,body);
 }
 for(const route of ['/admin/workspace/','/admin/editor/','/admin/manage/','/admin/dropbox-media/','/admin/','/tools/studio.html']){
   add(route,read('static'+route+(route.endsWith('/')?'index.html':'')),route.includes('/tools/')?'tools':'');
 }
 add('/studio/sheet',await (await sheet(req,env,url)).text(),'posts');
 add('/studio/tasks',renderTasker({tasks:{},batches:{}},'cardopoli.com',new URLSearchParams()),'tasker');
 const example=(title,content)=>'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/css/backend.css"></head><body><main><div class="top"><h1>'+title+'</h1></div>'+content+'</main></body></html>';
 const docStyle=read('src/links.js').match(/\.doc-text\{[^}]+\}/)[0];
 add('/studio/links',example('Clients','<style>'+docStyle+'</style><div class="list"><a class="row" href="#example">Example client</a></div><pre class="doc-text">Example saved answers</pre>'),'clients');
 add('/manage/',example('Overview','<div class="tools"><a class="tool" href="/admin/editor/">Editor</a></div>'),'overview');
 add('/manage/terms/',example('Terms','<p>Publishing glossary</p>'),'terms');
 const browser=await chromium.launch({channel:'chrome'});
 try{await exercise(browser,'static',fixture,[...fixture.keys()].map(r=>r==='/admin/editor/'?r+'?demo=1':r),false);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
