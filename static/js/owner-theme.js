/* Single shared owner preference. */
(function(){const key='cp-studio-theme',root=document.documentElement;
function read(){try{return localStorage.getItem(key)==='terminal'?'terminal':'clean'}catch{return 'clean'}}
function apply(t){if(document.body.dataset.cpBackend==='native'){const bar=document.getElementById('cp-owner');if(bar)bar.dataset.ownerTheme=t;}else root.dataset.theme=t;document.querySelectorAll('[data-cp-theme]').forEach(b=>{b.textContent=t==='terminal'?'Clean':'Terminal';b.setAttribute('aria-pressed',String(t==='terminal'))})}
function toggle(){const t=read()==='terminal'?'clean':'terminal';try{localStorage.setItem(key,t)}catch{}apply(t)}
function boot(){if(window.cpOwnerTheme)return;window.cpOwnerTheme={toggle};
const destination=document.getElementById('cp-destination');
if(destination)destination.onchange=()=>{const url=destination.value;destination.selectedIndex=0;if(url)location.assign(url);};
const bar=document.getElementById('cp-owner');document.querySelectorAll('[data-theme-fallback]').forEach(b=>b.hidden=!!bar);apply(read());document.addEventListener('click',e=>{if(e.target.closest('[data-cp-theme]'))toggle()});window.addEventListener('storage',e=>{if(e.key===key)apply(read())})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();