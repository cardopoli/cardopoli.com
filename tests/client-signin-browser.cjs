// Real desktop/mobile browser journey with an intercepted Turnstile script and POST.
// No live provider, Dropbox, client data or emails are used.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const origin='https://fixture.invalid',entry='/studio/test',access=entry+'/_access';
const widgetScript=`window.turnstile={render(el,options){window.fixtureWidget=options;return 'mock-widget';},remove(){window.fixtureWidget=null;}};`;
(async()=>{
 const {emailSignInPage,accessEndpoint}=await import('../src/client-access.js');
 const env={CLIENT_SIGNIN_MODE:'pilot',CLIENT_SIGNIN_SITE_KEY:'mock-public-site-key',CARDOPOLI_AUTH:{available:async()=>true}};
 const login=await emailSignInPage(env,'test',entry),html=await login.text();
 // A missing token never accesses storage or calls requestCode. This renders the real next screen.
 const code=await accessEndpoint(new Request('https://cardopoli.com'+access,{
  method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',origin:'https://cardopoli.com'},body:'operation=request&email=visitor%40example.test'
 }),env,'test');
 const codeHtml=await code.text();
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:width===390?844:960},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block',reducedMotion:'reduce'});
   const posts=[];let blockWidget=false;
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin==='https://challenges.cloudflare.com'&&url.pathname==='/turnstile/v0/api.js'){
     assert.equal(url.searchParams.get('render'),'explicit');
     return blockWidget?route.abort():route.fulfill({contentType:'text/javascript',body:widgetScript});
    }
    if(url.origin!==origin)return route.abort();
    if(req.method()==='POST'&&url.pathname===access){posts.push({body:new URLSearchParams(req.postData()),origin:(await req.allHeaders()).origin});return route.fulfill({contentType:'text/html',headers:{'referrer-policy':'same-origin'},body:codeHtml});}
    if(req.method()==='GET'&&(url.pathname===entry||url.pathname===access))return route.fulfill({status:200,contentType:'text/html',headers:{'referrer-policy':'same-origin'},body:html});
    const root=path.resolve('static'),file=path.resolve(root,'.'+url.pathname);
    if(req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
    return route.fulfill({status:404,body:''});
   });
   const page=await context.newPage();page.setDefaultTimeout(6000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const send=page.locator('#cp-client-send'),retry=page.locator('#cp-client-retry'),email=page.locator('#client-email');
   const waitWidget=()=>page.waitForFunction(()=>!!window.fixtureWidget);
   const call=(name,value)=>page.evaluate(({name,value})=>window.fixtureWidget[name](value),{name,value});
   await page.goto(origin+entry,{waitUntil:'domcontentloaded'});await waitWidget();
   assert.equal(await send.isDisabled(),true);assert.equal(await send.innerText(),'One moment…');
   await email.fill('visitor@example.test');await email.press('Enter');
   await page.evaluate(()=>document.getElementById('cp-client-request-code').requestSubmit());
   assert.equal(posts.length,0);
   await call('callback','mock-pass');assert.equal(await send.isEnabled(),true);assert.equal(await send.innerText(),'Send code');
   const bounds=await send.boundingBox();assert.ok(bounds.height>=44);assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);
   for(const name of ['expired-callback','timeout-callback','error-callback']){
    await call(name);assert.equal(await send.isDisabled(),true);assert.equal(await retry.isVisible(),true);
    assert.equal(await email.inputValue(),'visitor@example.test');assert.equal(await page.locator('#cp-client-check-token').inputValue(),'');
    await retry.click();await waitWidget();assert.equal(await send.isDisabled(),true);await call('callback','mock-pass');assert.equal(await send.isEnabled(),true);
   }
   // Two synchronous requests must still result in only a single browser POST.
   await page.evaluate(()=>{const f=document.getElementById('cp-client-request-code');f.requestSubmit();f.requestSubmit();});
   await page.getByRole('heading',{name:'Enter your code'}).waitFor();assert.equal(posts.length,1);
   assert.equal(posts[0].body.get('email'),'visitor@example.test');assert.deepEqual(posts[0].body.getAll('cf-turnstile-response'),['mock-pass']);assert.equal(posts[0].origin,origin);
   await page.getByRole('link',{name:'Request another code'}).click();await waitWidget();assert.equal(await send.isDisabled(),true);assert.equal(posts.length,1);
   // A blocked script is recoverable without losing the entered email.
   blockWidget=true;await page.reload({waitUntil:'domcontentloaded'});await retry.waitFor({state:'visible'});
   await email.fill('visitor@example.test');assert.equal(await send.isDisabled(),true);blockWidget=false;
   await retry.click();await waitWidget();await call('callback','fresh-pass');assert.equal(await send.isEnabled(),true);assert.equal(await email.inputValue(),'visitor@example.test');assert.equal(posts.length,1);
   assert.deepEqual(errors,[]);
   console.log('Client sign-in form: '+width+'px passed (no live mail).');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
