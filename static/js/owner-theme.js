/* Single shared owner preference. */
(function(){const key='cp-studio-theme',root=document.documentElement;
function read(){try{return localStorage.getItem(key)==='terminal'?'terminal':'clean'}catch{return 'clean'}}
function apply(t){if(document.body.dataset.cpBackend==='native'){const bar=document.getElementById('cp-owner');if(bar)bar.dataset.ownerTheme=t;}else root.dataset.theme=t;
if(document.body.dataset.cpBackend!=='native'){
  root.dataset.studioUi=t;
  for(const a of document.querySelectorAll('a[data-studio-app]')){
    const url=new URL(a.href);
    if(url.origin==='https://cardopoli.github.io'&&url.pathname.startsWith('/tools/')){
      url.hash='studio-theme='+t;
      a.href=url.href;
    }
  }
}
document.querySelectorAll('[data-cp-theme]').forEach(b=>{b.textContent=t==='terminal'?'Clean':'Terminal';b.setAttribute('aria-pressed',String(t==='terminal'))})}
function toggle(){const t=read()==='terminal'?'clean':'terminal';try{localStorage.setItem(key,t)}catch{}apply(t)}
const preferenceKey='cp-studio-appearance-v1';
const choices={
  font:{system:'system-ui,sans-serif',mono:'ui-monospace,monospace',serif:'Georgia,serif'},
  accent:{blue:'#8edaff',lime:'#b8e87c',rose:'#ffadbe'},
  density:{compact:'8px',roomy:'22px'}
};
function preferences(){
  try{return JSON.parse(localStorage.getItem(preferenceKey))||{};}catch{return {};}
}
function appearance(p){
  const target=document.body.dataset.cpBackend==='native'?document.getElementById('cp-owner'):root;
  if(!target?.style)return;
  const token=(name,value)=>value?target.style.setProperty(name,value):target.style.removeProperty(name);
  for(const [key,names] of Object.entries({
    font:['--studio-font','--owner-font','--font'],
    accent:['--studio-accent','--owner-accent','--accent'],
    density:['--studio-gap']
  })){
    const value=Object.hasOwn(choices[key],p[key])?choices[key][p[key]]:null;
    for(const name of names)token(name,value);
  }
  token('--studio-glow',p.glow===false?'none':null);
  token('--studio-scanline',p.lines===false?'transparent':null);
  token('--owner-scan',p.lines===false?'none':null);
}
function configure(){
  const form=document.getElementById('appearance-controls');
  function refresh(p){
    appearance(p);
    if(!form)return;
    for(const name of Object.keys(choices))form.elements.namedItem(name).value=p[name]||'';
    for(const name of ['glow','lines'])form.elements.namedItem(name).checked=p[name]!==false;
  }
  refresh(preferences());
  window.addEventListener('storage',event=>{if(event.key===preferenceKey)refresh(preferences());});
  if(!form)return;
  function save(p){
    refresh(p);
    const status=document.getElementById('appearance-status');
    try{localStorage.setItem(preferenceKey,JSON.stringify(p));status.textContent='Saved on this device.';}
    catch{status.textContent='Applied for this tab only.';}
  }
  form.onchange=()=>{
    const p={};
    for(const name of Object.keys(choices))p[name]=form.elements.namedItem(name).value;
    for(const name of ['glow','lines'])p[name]=form.elements.namedItem(name).checked;
    save(p);
  };
  form.onreset=event=>{event.preventDefault();save({});};
}
function boot(){if(window.cpOwnerTheme)return;window.cpOwnerTheme={toggle};configure();
const workspace=document.querySelector('#cp-owner a[href="/admin/workspace/"]');
const apps=document.querySelector('#cp-owner a[href="/admin/workspace/#applications"]');
if(workspace&&apps&&/^\/admin\/workspace(?:\/index\.html|\/)?$/.test(location.pathname)){
  function markWorkspace(){
    const current=location.hash==='#applications'?apps:workspace;
    for(const link of [workspace,apps]){
      link.classList.toggle('here',link===current);
      if(link===current)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
  }
  markWorkspace();
  window.addEventListener('hashchange',markWorkspace);
}
const bar=document.getElementById('cp-owner');document.querySelectorAll('[data-theme-fallback]').forEach(b=>b.hidden=!!bar);apply(read());document.addEventListener('click',e=>{if(e.target.closest('[data-cp-theme]'))toggle()});window.addEventListener('storage',e=>{if(e.key===key)apply(read())})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();