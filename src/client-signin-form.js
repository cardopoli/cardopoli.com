// The shipped browser script is also exercised verbatim by the form tests.
// Explicit rendering lets us attach the handlers before Turnstile can return a pass.
export const CLIENT_SIGNIN_SCRIPT = String.raw`<script>
(function(){
  const form=document.getElementById('cp-client-request-code');
  const widget=document.getElementById('cp-client-check');
  const token=document.getElementById('cp-client-check-token');
  const send=document.getElementById('cp-client-send');
  const retry=document.getElementById('cp-client-retry');
  const status=document.getElementById('cp-client-check-status');
  let generation=0,widgetId=null,loader=null,timer=null,validUntil=0,submitting=false;
  function clearTimer(){window.clearTimeout(timer);timer=null;}
  function state(kind,message){
    send.disabled=kind!=='ready';
    send.textContent=kind==='pending'?'One moment…':kind==='sending'?'Sending…':'Send code';
    retry.hidden=kind!=='failed';
    status.classList.toggle('cp-client-sr-only',kind!=='failed');
    status.textContent=message;
    if(kind!=='ready'&&kind!=='sending'){token.value='';validUntil=0;}
  }
  function failed(run,message){
    if(run!==generation||submitting)return;
    clearTimer();
    // Ignore late callbacks from a failed check, even if the script loads late.
    generation++;
    state('failed',message||'Security check did not finish. Please try again.');
  }
  function start(){
    const run=++generation;
    clearTimer();
    submitting=false;
    state('pending','Checking that you are not a robot.');
    if(loader){loader.remove();loader=null;}
    if(widgetId!==null){try{window.turnstile.remove(widgetId);}catch{}widgetId=null;}
    function render(){
      if(run!==generation)return;
      clearTimer();
      try{
        widgetId=window.turnstile.render(widget,{
          sitekey:widget.dataset.sitekey,action:'email-login',appearance:'interaction-only',size:'compact',
          'response-field':false,retry:'never','refresh-expired':'manual','refresh-timeout':'manual',
          callback:function(value){
            if(run!==generation||submitting)return;
            if(typeof value!=='string'||!value){failed(run);return;}
            token.value=value;
            // Turnstile passes last five minutes; leave a small margin for the POST.
            validUntil=Date.now()+290000;
            state('ready','Security check complete. Send code is available.');
            clearTimer();
            timer=window.setTimeout(()=>failed(run,'Security check expired. Please try again.'),290000);
          },
          'error-callback':()=>failed(run),
          'expired-callback':()=>failed(run,'Security check expired. Please try again.'),
          'timeout-callback':()=>failed(run,'Security check timed out. Please try again.'),
          'unsupported-callback':()=>failed(run,'Security check is unavailable in this browser. Please try again.')
        });
      }catch{failed(run);}
    }
    if(window.turnstile&&typeof window.turnstile.render==='function'){render();return;}
    loader=document.createElement('script');
    loader.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    loader.async=true;
    loader.addEventListener('load',render,{once:true});
    loader.addEventListener('error',()=>failed(run),{once:true});
    timer=window.setTimeout(()=>failed(run),20000);
    document.head.appendChild(loader);
  }
  form.addEventListener('submit',function(event){
    // Covers Enter and requestSubmit as well as clicks. Siteverify still runs on the server.
    if(submitting||send.disabled||!token.value||Date.now()>=validUntil){
      event.preventDefault();
      if(!submitting&&!send.disabled)failed(generation,'Security check expired. Please try again.');
      return;
    }
    submitting=true;
    clearTimer();
    state('sending','Requesting your code.');
  });
  retry.addEventListener('click',()=>{start();document.getElementById('client-email').focus();});
  // A returned page must not reuse the previous one-use response or a disabled submitting button.
  window.addEventListener('pageshow',event=>{if(event.persisted)start();});
  start();
})();
</script>`;
