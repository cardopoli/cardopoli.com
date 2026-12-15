import {blocks,joinBlocks,escapeText,visualUpdate} from './studio-visual-core.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function mountVisual({source,host,toggle,status,toolbar,onChange}){
 let parts=[],active=false,focus=null;
 function sync(){source.value=joinBlocks(parts);onChange();}
 function inline(n,raw){
  for(const s of raw.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)){
   if(s.startsWith('**')&&s.endsWith('**')&&s.length>4)n.append(el('strong',s.slice(2,-2)));
   else if(s.startsWith('*')&&s.endsWith('*')&&s.length>2)n.append(el('em',s.slice(1,-1)));
   else n.append(document.createTextNode(s));
  }
 }
 function serializeInline(n){if(n.nodeType===3)return escapeText(n.nodeValue);if(n.nodeType!==1)return '';const content=[...n.childNodes].map(serializeInline).join('');switch(n.tagName){case 'B':case 'STRONG':return content?'**'+content+'**':'';case 'I':case 'EM':return content?'*'+content+'*':'';case 'BR':return ' ';default:return content;}}
 function update(i,n){const h=n.dataset.heading||'';const raw=h+[...n.childNodes].map(serializeInline).join('');parts=visualUpdate(parts,i,raw);sync();}
 function render(){
  focus=null;host.replaceChildren();
  parts.forEach((p,i)=>{
   if(!p.editable){if(!p.raw.trim())return;const lock=el('details');lock.className='protected-block';lock.append(el('summary','Protected source · '+p.raw.slice(0,45).replace(/\s+/g,' ')),el('pre',p.raw));host.append(lock);return;}
   const n=el('div');n.className='visual-paragraph';n.contentEditable='true';n.setAttribute('role','textbox');n.setAttribute('aria-label','Text block '+(i+1));n.setAttribute('aria-multiline','false');n.dataset.index=String(i);
   const h=/^(#{1,6}) (.*)$/.exec(p.raw);n.dataset.heading=h?h[1]+' ':'';if(h)n.dataset.level=String(h[1].length);
   inline(n,h?h[2]:p.raw);n.onfocus=()=>{focus=n;};n.oninput=()=>update(i,n);
   n.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();update(i,n);parts.splice(i+1,0,{raw:'\n\n',editable:false},{raw:'',editable:true});sync();render();host.querySelector('[data-index="'+(i+2)+'"]')?.focus();}};
   n.onpaste=e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain').replace(/\r?\n/g,' '));update(i,n);};
   n.ondrop=e=>e.preventDefault();host.append(n);
  });
 }
 function setMode(value){active=value;source.hidden=active;host.hidden=!active;toggle.textContent=active?'Markdown source':'Visual editor';toggle.setAttribute('aria-pressed',String(active));status.textContent=active?'Edit formatted text directly. Complex embeds remain protected; switch to source to edit them.':'Edit the original Markdown. Visual mode protects unsupported blocks.';if(active){parts=blocks(source.value);render();}toolbar.querySelectorAll('[data-format]').forEach(b=>{b.disabled=active&&!['bold','italic','heading'].includes(b.dataset.format);});}
 toggle.onclick=()=>setMode(!active);
 return {active:()=>active,refresh:()=>{if(active){parts=blocks(source.value);render();}},reset:()=>setMode(true),format(action){if(!active)return false;if(!focus)return true;const n=focus,i=Number(n.dataset.index);n.focus();if(action==='heading'){n.dataset.heading=n.dataset.heading?'':'## ';n.dataset.level=n.dataset.heading?'2':'';update(i,n);}else if(action==='bold'||action==='italic'){document.execCommand(action,false,null);update(i,n);}return true;}};
}
