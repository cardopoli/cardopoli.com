(() => {
'use strict';
function init(){
  const bar=document.getElementById('cp-owner')||document.getElementById('cp-float');if(!bar)return false;
  const link=bar.querySelector('a[href="/admin/dropbox-media/"]');if(!link)return false;
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Media Library picker');Object.assign(dialog.style,{width:'min(1100px,96vw)',height:'min(850px,90vh)',padding:'0',border:'1px solid #aaa',borderRadius:'8px',zIndex:'2147483647'});
  const header=document.createElement('div');Object.assign(header.style,{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 14px',background:'var(--owner-panel,#fff)',color:'var(--owner-ink,#111)',font:'14px system-ui'});
  const title=document.createElement('span');title.textContent='Media Library';const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();header.append(title,close);
  const frame=document.createElement('iframe');frame.title='Private media browser';Object.assign(frame.style,{border:'0',width:'100%',height:'calc(100% - 45px)'});dialog.append(header,frame);document.body.append(dialog);
  link.textContent='Media Library';link.title='Browse private media for this post';link.setAttribute('aria-haspopup','dialog');link.removeAttribute('target');link.addEventListener('click',e=>{e.preventDefault();if(!frame.getAttribute('src'))frame.src='/admin/dropbox-media/?embed=1';dialog.showModal();});dialog.addEventListener('close',()=>link.focus());
  return true;
}
if(!init()){const observer=new MutationObserver(()=>{if(init())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),15000);}
})();