// Shared keyboard and motion behaviour, with native dialog focus trapping.
export function animateEntry(element){if(!element)return;element.classList.remove('studio-enter');requestAnimationFrame(()=>element.classList.add('studio-enter'));}
export function commandMenu(commands){
 const dialog=document.createElement('dialog');dialog.className='studio-command';dialog.setAttribute('aria-labelledby','studio-command-title');
 const title=document.createElement('h2');title.id='studio-command-title';title.textContent='Quick actions';
 const input=document.createElement('input');input.type='search';input.placeholder='Find an action';input.setAttribute('aria-label','Find an action');
 const list=document.createElement('div'),hint=document.createElement('p');hint.textContent='Enter to run the first result. Escape to close.';
 const close=document.createElement('button');close.className='command-close';close.textContent='Close';close.onclick=()=>dialog.close();
 let matches=[];function run(c){dialog.close();c.run();}
 function render(){const q=input.value.trim().toLowerCase();matches=commands().filter(c=>c.label.toLowerCase().includes(q));list.replaceChildren();for(const c of matches){const b=document.createElement('button');b.textContent=c.label;b.onclick=()=>run(c);list.append(b);}if(!matches.length){const p=document.createElement('p');p.textContent='No matching actions';list.append(p);}}
 input.oninput=render;input.onkeydown=e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();run(matches[0]);}};
 dialog.append(close,title,input,list,hint);document.body.append(dialog);
 const open=()=>{if(dialog.open)return;input.value='';render();dialog.showModal();input.focus();};
 document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(dialog.open)dialog.close();else if(!document.querySelector('dialog[open]'))open();}});
 return open;
}
export function isTyping(target){return !!target?.closest?.('input,textarea,select,[contenteditable=true]');}
