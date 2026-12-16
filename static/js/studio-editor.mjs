import {channel,launch,transferId,validateFrames,readSelection,reviewedOrder} from './studio-transfer.mjs';
import {selection,fileIssue} from './studio-library-selection.mjs';
import {publishBlock,githubError} from './studio-publish-status.mjs';
import {removeReference} from './studio-remove-media.mjs';
import {capturePoster} from './studio-poster.mjs';
import {bindMediaReorder} from './studio-drop-indicator.mjs';
import {sequence,consolidate,firstCover} from './studio-sequence.mjs';
import {legacyMedia,replaceLegacy} from './studio-legacy-media.mjs';
import {mountSignal} from './studio-signal.mjs';
import {mountVisual} from './studio-visual.mjs';
import {animateEntry,commandMenu,isTyping} from './studio-interaction.mjs';
import {loadPostCatalog,coverPath} from './post-catalog.mjs';
import {tagText,tagChanges,splitPost,field,mediaList,source,normalise,validSource,kind,extractBody,serialize} from './studio-editor-core.mjs';
import {formatSelection,previewLines} from './studio-format.mjs';
import {history,recoveryKey,compatibleRecovery} from './studio-recovery.mjs';
import {openDemo} from './studio-demo.mjs';
import {storeFile,readFile,forgetFile} from './studio-file-recovery.mjs';
const demoMode=new URLSearchParams(location.search).get('demo')==='1';
const demo=demoMode?openDemo(localStorage):null;
const $=id=>document.getElementById(id),repo=window.POSTS.repo,base='/repos/'+repo,branch='main';
let loadGeneration=0,token='',catalogue=[],original=null,slug='',blobSha='',items=[],uploads=new Map(),cover='',dirty=false,converted=false,mediaDirty=false,saving=false,isNew=false,initial={},dbPath='',dbQuery='',dbCursor=null,dbGeneration=0;
const signal=mountSignal($('studio-signal'));signal.set('loading');
const text=(id,s)=>$(id).textContent=s,notice=s=>{text('status',s);text('publish-message',s);$('status').dataset.busy=String(/^(Loading|Opening|Saving)/.test(s));syncSaveState();if(/^(Loading|Opening)/.test(s))signal.set('loading');else if(/failed|unavailable|error|not confirmed|changed elsewhere/i.test(s))signal.set('error');};
function syncSaveState(){$('save').textContent=demoMode?'Save draft locally':initial.draft===false?'Move to drafts':'Save draft';
$('publish').textContent=demoMode?'Simulate publish':initial.draft===false?'Publish changes':'Publish';
$('publish').disabled=$('save').disabled;
const n=$('save-state');n.dataset.dirty=String(dirty);n.textContent=saving?'Saving…':dirty?'Unsaved changes':'No unsaved changes';signal.set(saving?'saving':dirty?'editing':'ready');}
function el(tag,value){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;}
function button(label,fn){const e=el('button',label);e.type='button';e.onclick=fn;return e;}
const visual=mountVisual({source:$('body'),host:$('visual-body'),toggle:$('visual-toggle'),status:$('visual-status'),toolbar:document.querySelector('.formatting'),onChange:()=>{mark();drawLegacy();}});
const revisions=history();let recovering=false;let recoveryTimer;
function snapshot(){return JSON.stringify({tags:$('tags').value,title:$('title').value,client:$('client').value,layout:$('layout').value,body:$('body').value,items,cover,converted,mediaDirty});}
function controls(){ $('undo').disabled=!revisions.canUndo;$('redo').disabled=!revisions.canRedo; }
function storeRecovery(){clearTimeout(recoveryTimer);if(!dirty||saving)return;try{localStorage.setItem(recoveryKey((demoMode?'demo:':'')+slug),JSON.stringify({version:1,blobSha,snapshot:snapshot(),missingUploads:[...uploads.keys()].filter(k=>k===cover||items.some(i=>source(i)===k||i.poster===k))}));}catch{}}
function mark(media=false){dirty=true;syncSaveState();if(media)mediaDirty=true;if(!recovering){revisions.push(snapshot());controls();clearTimeout(recoveryTimer);recoveryTimer=setTimeout(storeRecovery,400);}}
function applySnapshot(raw){if(!raw)return;const s=JSON.parse(raw);recovering=true;try{for(const k of ['title','client','layout','body'])$(k).value=s[k];$('tags').value=s.tags??initial.tags??'';items=s.items;cover=s.cover;converted=s.converted;mediaDirty=s.mediaDirty;visual.refresh();dirty=true;syncSaveState();draw();controls();storeRecovery();}finally{recovering=false;}}
$('undo').onclick=()=>applySnapshot(revisions.undo());$('redo').onclick=()=>applySnapshot(revisions.redo());
function offerRecovery(){let record;try{record=JSON.parse(localStorage.getItem(recoveryKey((demoMode?'demo:':'')+slug))||'null');}catch{}$('recover').hidden=!compatibleRecovery(record,blobSha);$('recover').onclick=async()=>{try{const restored=new Map();for(const name of record.missingUploads||[]){const file=await readFile(name);if(!file)throw Error('Recovery file unavailable: '+name+'. Saved post unchanged.');restored.set(name,{file,preview:URL.createObjectURL(file)});}cleanup();uploads=restored;applySnapshot(record.snapshot);revisions.push(snapshot());controls();$('recover').hidden=true;notice('Recovered unsaved changes and local files. Review before saving.');}catch(e){notice(e.message);}};}
function clearRecovery(key){clearTimeout(recoveryTimer);try{localStorage.removeItem(recoveryKey((demoMode?'demo:':'')+key));}catch{}}
function encode(bytes){let out='';for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(out);}
const decode=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function gh(path,method='GET',body){const r=await fetch('https://api.github.com'+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){let detail='';try{detail=(await r.json()).message||'';}catch{}const e=Error(githubError(r.status,method,detail));e.status=r.status;throw e;}return r.json();}
function list(){const q=$('search').value.toLowerCase(),filter=$('filter').value,grid=$('post-grid');grid.classList.toggle('list',$('view').value==='list');const posts=catalogue.filter(p=>[p.title,p.client,...p.projects,...p.tags].join(' ').toLowerCase().includes(q)&&(filter==='all'||(filter==='draft')===p.draft));text('count',posts.length+' posts');grid.replaceChildren();for(const p of posts){const b=button('',()=>openPost(p.slug));b.className='post-tile';const preview=el('span',p.draft?'Draft':'No preview');preview.className='post-cover';const url=coverPath(p);if(url){const img=el('img');img.loading='lazy';img.alt='';img.src=url;img.onerror=()=>{preview.replaceChildren(document.createTextNode('Preview unavailable'));};preview.replaceChildren(img);}const caption=el('span');caption.className='post-caption';caption.append(el('strong',p.title),el('small',[p.client,p.draft?'Draft':'Published'].filter(Boolean).join(' · ')));b.append(preview,caption);grid.append(b);}if(!posts.length)grid.append(el('p','No matching posts. Clear search or choose All posts.'));}
function previewURL(s){if(!validSource(s))return '';if(uploads.has(s))return uploads.get(s).preview;if(/^https?:/i.test(s))return normalise(s);return s.startsWith('/')?s:'/work/'+encodeURIComponent(slug)+'/'+s.split('/').map(encodeURIComponent).join('/');}
function mediaPreview(item){const s=source(item),type=kind(s),url=previewURL(s);if(!url)return el('span','Unavailable');let e;if(type==='image'){e=el('img');e.alt=item.title||'';e.loading='lazy';}else if(type==='video'||type==='audio'){e=el(type);e.controls=true;e.preload=type==='video'?'metadata':'none';if(type==='video'&&item.poster)e.poster=previewURL(item.poster);}else{e=el('a',type==='pdf'?'Open PDF':'Open link');e.href=url;e.target='_blank';e.rel='noopener';return e;}e.src=url;e.onerror=()=>{e.title='Preview unavailable (draft media may not be deployed)';};return e;}
function ordered(){return sequence(items,$('body').value,field(original.fm,'media_in_gallery')==='true');}
function activateOrder(entries){if(saving)return false;const first=entries[0]?.item;if(first&&kind(source(first))==='video'&&!first.poster){notice('Generate or select a poster for the video before making it the cover.');return false;}if(entries.some(x=>x.legacy)){if(!confirm('Use this media order for the project? Recognised standalone photos and videos move into the gallery. Original files and other text are retained.'))return false;const x=consolidate(entries,$('body').value);items=x.items;$('body').value=x.body;visual.refresh();converted=true;}else items=entries.map(x=>x.item);cover=firstCover(items);mark(true);draw();return true;}
function reorder(i,j){if(saving||transferring||i===j)return;const entries=ordered();if(i<0||j<0||i>=entries.length||j>=entries.length)return;const x=entries.splice(i,1)[0];entries.splice(j,0,x);
if(activateOrder(entries)){
 const panel=$('cards').children[j].querySelector('details');
 panel.open=true;
 panel.querySelector('summary').focus();
}}
const mediaReorder=bindMediaReorder($('cards'),reorder,()=>!saving&&!transferring);
function drawLegacy(){draw();}
function draw(){const cards=$('cards'),entries=ordered();mediaReorder.reset();cards.replaceChildren();entries.forEach((entry,i)=>{const item=entry.item,card=el('div');card.className='card';card.dataset.index=String(i+1);const chosen=source(item)===cover||item.poster&&item.poster===cover;const handle=el('span',(i+1)+' / '+(chosen?'COVER':i===0?'FIRST':'MEDIA'));handle.className='handle';const media=mediaPreview(item);mediaReorder.attach(media,i);media.title='Drag to reorder';const details=el('details'),summary=el('summary','Edit media');
summary.setAttribute('aria-label','Edit media item '+(i+1));
details.append(summary);if(i===0&&kind(source(item))==='video'&&!item.poster&&!entry.legacy&&!cover)details.open=true;
const actions=el('div');actions.className='actions';if(i>0)actions.append(button('Move earlier',()=>reorder(i,i-1)));
if(i+1<entries.length)actions.append(button('Move later',()=>reorder(i,i+1)));if(i>0)actions.append(button('Move to first',()=>reorder(i,0)));else if(!chosen)actions.append(button('Use first as cover',()=>activateOrder(entries)));if(entry.legacy){
 actions.append(button('Remove',()=>{
   const body=$('body').value;
   if(body.slice(item.start,item.end)!==item.raw){notice('The text changed. Try again.');return;}
   if(saving||transferring)return;
   $('body').value=body.slice(0,item.start)+body.slice(item.end);
   if(chosen)cover=firstCover(ordered().map(entry=>entry.item));
   visual.refresh();mark();draw();notice('Media removed from composition. Undo to restore. Original file retained.');
 }));
 actions.append(button('Replace',()=>{const url=prompt('Replacement media URL or filename',item.file);if(url===null)return;try{const next=normalise(url.trim());if(kind(next)!==item.type)throw Error('Choose the same media type.');$('body').value=replaceLegacy($('body').value,item,next,validSource);if(cover===item.file&&item.type==='image')cover=next;visual.refresh();mark();draw();}catch(e){notice(e.message);}}));}else{
 actions.append(button('Replace',()=>{
   const value=prompt('New media link',item.url||'');
   if(!value)return;
   if(!validSource(value.trim())){notice('Invalid media link.');return;}
   const url=normalise(value.trim());
   if(!/^https?:\/\//i.test(url)||!validSource(url)||kind(url)!==kind(source(item))){
     notice('Choose a public link of the same media type.');return;
   }
   item.file='';item.url=url;
   if(chosen&&kind(url)==='image')cover=url;
   mark(true);draw();
 }));
 const caption=el('input');caption.setAttribute('aria-label','Caption or alternative text');caption.value=item.title||'';caption.placeholder='Caption / alt text';caption.oninput=()=>{item.title=caption.value;mark(true);};details.append(caption);if(kind(source(item))==='video'){const poster=el('input');poster.value=item.poster||'';poster.placeholder='Poster image link';poster.setAttribute('aria-label','Poster image link');poster.onchange=()=>{try{const value=poster.value.trim();if(value&&(!validSource(value)||kind(value)!=='image'))throw Error('Choose an image.');item.poster=value?normalise(value):'';if(i===0&&(!cover||chosen||converted||isNew))cover=firstCover([item]);mark(true);draw();}catch(e){notice(e.message);}};details.append(poster,button('Capture video frame',async()=>{const gen=loadGeneration;const itemRef=item,originalSource=source(item),originalPoster=item.poster;try{notice('Capturing video frame…');const blob=await capturePoster(previewURL(source(itemRef)));if(gen!==loadGeneration||saving||!items.includes(itemRef)||source(itemRef)!==originalSource||itemRef.poster!==originalPoster)return;const name='studio-poster-'+crypto.randomUUID().slice(0,12)+'.jpg';const file=new File([blob],name,{type:'image/jpeg'});uploads.set(name,{file,preview:URL.createObjectURL(file)});try{await storeFile(name,file);}catch{}if(gen!==loadGeneration||saving||!items.includes(itemRef)||source(itemRef)!==originalSource||itemRef.poster!==originalPoster)return;itemRef.poster=name;if(ordered()[0]?.item===itemRef)cover=name;mark(true);draw();notice('Video cover ready. Save to keep it.');}catch(e){notice(e.message+' You can paste an image link instead.');}}));}actions.append(button('Remove',()=>{if(saving||transferring)return;const remaining=removeReference(items,item);if(!remaining){notice('Media changed. Try again.');return;}items=remaining;if(chosen)cover=firstCover(ordered().map(entry=>entry.item));mark(true);draw();notice('Media removed from composition. Undo to restore. Original file retained.');}));}details.append(actions);card.append(handle,media,details);cards.append(card);});text('cover-info',cover?'Cover: '+cover:'No cover selected');$('convert').hidden=true;}
function cleanup(){mediaReorder.reset();sheetPort?.close();sheetPort=null;$('selection-offer').hidden=true;for(const x of uploads.values())URL.revokeObjectURL(x.preview);uploads.clear();}
function leave(){if(saving||transferring)return false;return !dirty||confirm('Discard unsaved changes?');}
async function openPost(id){if(!leave())return;const generation=++loadGeneration;try{notice('Opening post…');if(demoMode){const p=demo.read(id);if(!p)throw Error('Demo draft unavailable');const s=splitPost(p.markdown);cleanup();original=s;items=mediaList(s.fm);slug=id;blobSha=p.revision;isNew=false;populate();return;}const head=await gh(base+'/git/ref/heads/'+branch);const r=await gh(base+'/contents/content/work/'+encodeURIComponent(id)+'/index.md?ref='+head.object.sha);const s=splitPost(decode(r.content)),m=mediaList(s.fm);if(generation!==loadGeneration)return;for(const k of ['title','client','columns','draft','cover'])field(s.fm,k);cleanup();original=s;items=m;slug=id;blobSha=r.sha;isNew=false;populate();}catch(e){notice(e.message);}}
function populate(){resetLibrary();$('save').disabled=false;initial={tags:tagText(original.fm),title:field(original.fm,'title'),client:field(original.fm,'client'),columns:field(original.fm,'columns'),draft:field(original.fm,'draft')==='true',cover:field(original.fm,'cover')};$('tags').disabled=initial.tags===null;
$('tags').value=initial.tags??'';
$('tags').placeholder=initial.tags===null?'Edit these tags in Post Manager':'Separate tags with commas';
$('fallback').hidden=isNew||demoMode;
$('title').value=initial.title;$('client').value=initial.client;if(![...$('layout').options].some(x=>x.value===initial.columns))$('layout').append(new Option(initial.columns,initial.columns));$('layout').value=initial.columns;cover=initial.cover;$('body').value=original.body;$('fallback').href='https://github.com/cardopoli/cardopoli.com/blob/main/content/work/'+slug+'/index.md';$('chooser').hidden=true;$('editor').hidden=false;document.querySelector('.editor-inspector').open=false;animateEntry($('editor'));dirty=false;mediaDirty=false;converted=false;draw();visual.reset();revisions.reset(snapshot());controls();offerRecovery();notice(isNew?'New draft. Nothing saved yet.':'Post loaded.');}
function newPost(){if(!leave())return;++loadGeneration;cleanup();slug='';blobSha='';isNew=true;original=splitPost('---\ntitle: ""\ndraft: true\nhome: true\ncolumns: overview\ndate: '+new Date().toISOString().slice(0,10)+'\n---\n\n');items=[];populate();}
function addLink(s){try{s=s.trim();if(!/^https?:\/\//i.test(s))throw Error('Paste a full HTTP or HTTPS link.');s=normalise(s);if(/\.(tiff?)($|[?#])/i.test(s))throw Error('Convert TIFF to JPEG before adding.');items.push({url:s,file:'',title:''});if(isNew||converted||(!cover&&ordered().length===1))cover=firstCover(items);mark(true);draw();$('url').value='';notice('Media added to unsaved composition.');}catch(e){notice(e.message);}}
async function addFiles(files,libraryImport=false){if(saving||(transferring&&!libraryImport))return;const generation=loadGeneration;for(const f of files){if(kind(f.name)==='link'||!/\.(jpe?g|png|gif|webp|avif|mp4|webm|m4v|ogv|mp3|wav|ogg|m4a|flac|pdf)$/i.test(f.name)){notice('Unsupported file: '+f.name);continue;}if(f.size>10*1024*1024){notice('File over 10 MB: '+f.name+'. Use a public media link for now.');continue;}if(!f.size){notice('Empty file: '+f.name);continue;}const name='studio-'+crypto.randomUUID().slice(0,12)+'-'+f.name.replace(/[^a-zA-Z0-9._-]/g,'-');uploads.set(name,{file:f,preview:URL.createObjectURL(f)});try{await storeFile(name,f);}catch{notice('Local file recovery unavailable; keep this tab open.');}if(generation!==loadGeneration||saving||$('editor').hidden)return;items.push({file:name,url:'',title:''});if(isNew||converted||(!cover&&ordered().length===1))cover=firstCover(items);mark(true);}draw();}
$('convert').onclick=()=>{if(!confirm('Move standalone Markdown photographs into the media list? Original media files are retained. Existing video shortcodes and text stay as they are.'))return;const x=extractBody($('body').value);items.push(...x.items);$('body').value=x.remainder;converted=true;mark(true);draw();};
$('add').onclick=()=>addLink($('url').value);$('url').onkeydown=e=>{if(e.key==='Enter')addLink($('url').value);};$('files').onchange=e=>{addFiles([...e.target.files]);e.target.value='';};$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};$('drop').ondragleave=()=>$('drop').classList.remove('over');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');if(e.dataTransfer.files.length)addFiles([...e.dataTransfer.files]);else if(e.dataTransfer.getData('text/uri-list'))addLink(e.dataTransfer.getData('text/uri-list').trim());};
document.addEventListener('paste',e=>{if($('editor').hidden||saving||transferring||e.target.closest('input,textarea,[contenteditable=true]'))return;const fs=[...e.clipboardData.files];if(fs.length){e.preventDefault();addFiles(fs);}else if(/^https?:\/\/\S+$/i.test(e.clipboardData.getData('text').trim())){e.preventDefault();addLink(e.clipboardData.getData('text').trim());}});
$('editor').addEventListener('dragover',event=>{
 if(event.dataTransfer.types.includes('Files'))event.preventDefault();
});
$('editor').addEventListener('drop',event=>{
 if(event.target?.closest?.('#drop')||!event.dataTransfer.files.length)return;
 event.preventDefault();
 addFiles([...event.dataTransfer.files]);
});
const picker='/admin/dropbox-picker-api?';
let sheetPort=null,transferring=false;
function listenForSheet(port){
  sheetPort?.close();
  sheetPort=port;
  const generation=loadGeneration;
  let shared=null;
  port.onmessage=({data})=>{
    if(generation!==loadGeneration||saving||transferring||port!==sheetPort)return;
    const status=message=>port.postMessage({type:'review-status',message});
    const panel=$('selection-offer');
    function review(label,detail,accept){
      panel.hidden=false;
      const before=JSON.stringify(ordered());
      panel.replaceChildren(el('p',detail),button(label,()=>{
        if(generation!==loadGeneration||port!==sheetPort||transferring||saving)return;
        panel.hidden=true;
        if(before!==JSON.stringify(ordered())){
          notice('Media changed. Review the sequence again.');
          return status('Media changed. Review the sequence again.');
        }
        accept();
      }),button('Cancel',()=>{panel.hidden=true;status('Cancelled. Your order is unchanged.');}));
      notice('Contact Sheet is waiting for your decision.');
    }
    if(data?.type==='request-previews'){
      const entries=ordered();
      if(!entries.length)return status('No media in Editor yet. Select files below.');
      return review('Share previews','Review '+entries.length+' media previews in Contact Sheet? Your saved selection will stay separate.',()=>{
      shared=JSON.stringify(entries);
      port.postMessage({type:'previews',items:entries.map(({item})=>{
        const type=kind(source(item));
        const image=type==='image'?source(item):item.poster;
        return {kind:type,label:item.title||'',image:image?previewURL(image):''};
      })});
      });
    }
    if(data?.type==='review-order'){
      const entries=ordered();
      const next=reviewedOrder(entries,data.positions);
      if(!next||JSON.stringify(entries)!==shared)return status('Editor media changed. Review the sequence again.');
      if(next.every((entry,i)=>entry===entries[i]))return status('The order is unchanged.');
      return review('Apply order','Use the Contact Sheet order and set the first item as the cover? Nothing will be published.',()=>{
      if(!activateOrder(next))return status('Could not apply this order. Check the Editor message.');
      shared=null;
      notice('Order changed. Review before saving.');
      status('Order applied to the unsaved composition.');
      });
    }
    if(data?.type!=='offer')return;

    let frames;
    try{frames=validateFrames(data.frames);}catch(error){notice(error.message);return;}
    panel.hidden=false;
    panel.replaceChildren(el('strong','Contact Sheet · '+frames.length+' files in order'));
    const names=el('ol');
    for(const path of frames)names.append(el('li',path.split('/').pop()));
    const cancel=button('Cancel',()=>{panel.hidden=true;port.postMessage({type:'cancelled'});});
    const accept=button('Add to composition',async()=>{
      if(generation!==loadGeneration||saving||transferring||sheetPort!==port)return;
      if(!$('recover').hidden&&!dirty&&!confirm('An earlier unsaved version is available. Adding these files will replace its recovery copy. Continue?'))return;
      transferring=true;
      $('editor').inert=true;
      try{
        const files=await readSelection(frames,path=>fetch(picker+new URLSearchParams({do:'download',p:path}),{cache:'no-store'}),
          (i,n)=>notice('Preparing file '+i+' of '+n+'…'));
        if(generation!==loadGeneration||saving||sheetPort!==port)return;
        const staged=files.map(file=>({file,name:'studio-'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-')}));
        let recoverable=true;
        for(const {name,file} of staged){
          try{await storeFile(name,file);}catch{recoverable=false;}
        }
        if(generation!==loadGeneration||sheetPort!==port)return;
        for(const {name,file} of staged){
          uploads.set(name,{file,preview:URL.createObjectURL(file)});
          items.push({file:name,url:'',title:''});
        }
        if(isNew&&!$('title').value&&typeof data.title==='string')$('title').value=data.title.slice(0,200);
        if((isNew||converted)&&!cover)cover=firstCover(items);
        mark(true);draw();panel.hidden=true;
        port.postMessage({type:'added'});
        notice(files.length+' files added. Nothing saved.'+(recoverable?'':' Recovery unavailable. Keep this tab open.'));
      }catch(error){notice(error.message+' Selection not added. Try again or cancel.');}
      finally{transferring=false;$('editor').inert=false;}
    });
    panel.append(names,accept,cancel);
    port.postMessage({type:'received'});
    notice('Review the Contact Sheet selection before adding it.');
  };
}
$('open-sheet').onclick=()=>{
  if(demoMode){notice('Contact Sheet imports require the signed-in Editor.');return;}
  if(transferring||saving)return;
  $('selection-offer').hidden=true;
  launch('/studio/sheet',listenForSheet);
  notice('Select files in Contact Sheet, then send them back to this tab.');
};
const librarySelection=selection();
let visibleLibrary=new Map();
function refreshLibrary(){
 const selected=librarySelection.values();
 for(const [path,{entry,control}] of visibleLibrary){if(!entry.folder&&!fileIssue(entry)){const active=librarySelection.has(path);control.setAttribute('aria-pressed',String(active));control.querySelector('.library-check').textContent=active?'✓':'○';}}
 text('db-count',selected.length+' selected');
 $('db-add').textContent='Add '+selected.length+' selected';
 $('db-add').disabled=!selected.length||transferring;
 $('db-clear').disabled=!selected.length||transferring;
 $('db-select-all').disabled=transferring||![...visibleLibrary.values()].some(({entry})=>!fileIssue(entry)&&!librarySelection.has(entry.path));
}
function resetLibrary(){++dbGeneration;dbPath='';dbQuery='';dbCursor=null;librarySelection.clear();visibleLibrary.clear();$('browser').hidden=true;$('db-list').replaceChildren();text('db-result','');refreshLibrary();}
async function browse(path='',query='',append=false){
 if(demoMode||transferring)return;
 const seq=++dbGeneration,targetGeneration=loadGeneration;
 dbPath=path;dbQuery=query;
 if(!append){dbCursor=null;visibleLibrary.clear();$('db-list').replaceChildren();}
 text('db-status','Loading media…');$('db-more').hidden=true;refreshLibrary();
 try{
 const params=new URLSearchParams({do:query?'search':'list',p:path});if(query)params.set('q',query);if(append&&dbCursor)params.set('cursor',dbCursor);
 const r=await fetch(picker+params,{cache:'no-store'}),j=await r.json();
 if(seq!==dbGeneration||targetGeneration!==loadGeneration)return;if(!r.ok)throw Error(j.error||'Media library unavailable');
 for(const e of j.entries||[]){
 if(visibleLibrary.has(e.path))continue;
 const issue=fileIssue(e);
 const b=button((e.folder?'Folder: ':'')+e.name,()=>{if(e.folder){browse(e.path);return;}if(issue||transferring)return;librarySelection.toggle(e);refreshLibrary();});
 if(e.image){const img=el('img');img.src=picker+new URLSearchParams({do:'thumb',p:e.path});img.alt='';img.loading='lazy';b.prepend(img);}
 if(!e.folder){if(issue){b.disabled=true;b.append(el('small',issue));}else{b.setAttribute('aria-pressed','false');const check=el('span','○');check.className='library-check';check.setAttribute('aria-hidden','true');b.append(check);}}
 visibleLibrary.set(e.path,{entry:e,control:b});$('db-list').append(b);
 }
 dbCursor=j.cursor;$('db-more').hidden=!dbCursor;text('db-status',query?'Search: '+query:path||'Media library root');refreshLibrary();
 }catch(e){if(seq===dbGeneration&&targetGeneration===loadGeneration)text('db-status',e.message);}
}
async function importLibrary(){
 if(saving||transferring||$('editor').hidden)return;
 const batch=librarySelection.values();if(!batch.length)return;
 const generation=loadGeneration;let added=0;const failures=[];
 transferring=true;$('editor').inert=true;refreshLibrary();
 try{
 for(let i=0;i<batch.length;i++){
 const e=batch[i];if(generation!==loadGeneration)break;
 text('db-result','Importing '+(i+1)+' of '+batch.length+' · '+e.name);
 try{
 const res=await fetch(picker+new URLSearchParams({do:'download',p:e.path}),{cache:'no-store'});if(!res.ok)throw Error('Download failed');
 const data=await res.blob();if(generation!==loadGeneration||$('editor').hidden)break;
 const file=new File([data],e.name,{type:data.type});const issue=fileIssue(file);if(issue)throw Error(issue);
 const before=items.length;await addFiles([file],true);if(items.length!==before+1)throw Error('File was not added');
 librarySelection.remove(e.path);added++;
 }catch(err){failures.push(e.name+': '+err.message);}
 }
 }finally{transferring=false;$('editor').inert=false;refreshLibrary();}
 const result=added+' added to unsaved composition'+(failures.length?'. '+failures.length+' failed: '+failures.join('; '):'.');
 text('db-result',result);notice(result);
 if(!failures.length&&added===batch.length)$('browser').hidden=true;
}
$('db-add').onclick=importLibrary;
$('db-clear').onclick=()=>{librarySelection.clear();refreshLibrary();};
$('db-select-all').onclick=()=>{for(const {entry} of visibleLibrary.values())if(!fileIssue(entry))librarySelection.add(entry);refreshLibrary();};
$('dropbox').onclick=()=>{$('browser').hidden=false;browse(dbPath,dbQuery);};
$('db-close').onclick=()=>{$('browser').hidden=true;};
$('db-root').onclick=()=>browse();
$('db-up').onclick=()=>browse(dbPath.split('/').slice(0,-1).join('/'));
$('db-go').onclick=()=>browse('', $('db-search').value.trim());
$('db-more').onclick=()=>browse(dbPath,dbQuery,true);

for(const id of ['title','client','layout','body','tags'])$(id).addEventListener('input',()=>{mark();if(id==='body'){drawLegacy();}});
function richPreview(container,value){for(const l of previewLines(value)){const p=el(l.type==='heading'?'h'+Math.min(6,l.level+1):l.type==='quote'?'blockquote':'p');p.className='preview-'+l.type;const tokens=l.text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\x60[^\x60]+\x60)/g);for(const t of tokens){if(t.startsWith('**')&&t.endsWith('**')&&t.length>4)p.append(el('strong',t.slice(2,-2)));else if(t.startsWith('*')&&t.endsWith('*')&&t.length>2)p.append(el('em',t.slice(1,-1)));else if(t.charCodeAt(0)===96&&t.charCodeAt(t.length-1)===96&&t.length>2)p.append(el('code',t.slice(1,-1)));else p.append(document.createTextNode(t));}if(l.type==='list')p.prepend(document.createTextNode('• '));container.append(p);}}
for(const b of document.querySelectorAll('[data-format]')){b.onmousedown=e=>{if(visual.active())e.preventDefault();};b.onclick=()=>{if(visual.format(b.dataset.format))return;const a=$('body'),r=formatSelection(a.value,a.selectionStart,a.selectionEnd,b.dataset.format);a.value=r.value;a.focus();a.setSelectionRange(r.start,r.end);a.dispatchEvent(new Event('input',{bubbles:true}));};}
function showPreview(){const p=$('preview-area'),legacy=extractBody($('body').value),clips=legacyMedia($('body').value).filter(x=>x.type==='video');p.replaceChildren(el('h2',$('title').value),el('p',$('client').value));const grid=el('div');grid.className='preview-media layout-'+($('layout').value||'auto');for(const {item:i} of ordered()){const m=mediaPreview(i);if(i.poster&&m.tagName==='VIDEO')m.poster=previewURL(i.poster);grid.append(m);}p.append(grid);richPreview(p,extractBody($('body').value).remainder.replace(/^ {0,3}\{\{<\s*video\s+src="[^"\r\n]+"(?:\s+poster="[^"\r\n]+")?\s*>\}\}[ \t]*$/gm,''));if(!$('preview-dialog').open)$('preview-dialog').showModal();}
$('preview-top').onclick=showPreview;$('desktop').onclick=()=>{$('preview-area').classList.remove('mobile');};$('mobile').onclick=()=>{$('preview-area').classList.add('mobile');};$('close-preview').onclick=()=>$('preview-dialog').close();$('preview-dialog').addEventListener('close',()=>{$('preview-area').replaceChildren();});
$('back').onclick=()=>{if(leave()){++loadGeneration;++dbGeneration;clearRecovery(slug);cleanup();dirty=false;$('editor').hidden=true;$('chooser').hidden=false;animateEntry($('chooser'));}};
window.addEventListener('beforeunload',e=>{if(dirty){storeRecovery();e.preventDefault();e.returnValue='';}});
async function requestSave(draft){try{await savePost(draft);}catch(e){notice('Save failed: '+e.message+'. Unsaved composition retained.');}}
$('save').onclick=()=>requestSave(true);
$('publish').onclick=()=>requestSave(false);
function confirmSave(question,draft){
 const dialog=$('publish-dialog');
 if(dialog.open)return Promise.resolve(false);
 text('publish-question',question);
 $('publish-confirm').textContent=draft?'Confirm draft':'Confirm publish';
 return new Promise(resolve=>{dialog.returnValue='cancel';dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true});dialog.showModal();});
}
async function savePost(draft){
 const title=$('title').value.trim();const blocked=publishBlock({saving,transferring,disabled:$('save').disabled,title});if(blocked){notice(blocked);return;}const first=ordered()[0]?.item;
 if(!draft && (isNew||initial.draft||converted||(!cover&&mediaDirty)) && first && kind(source(first))==='video'&&!first.poster&&!cover){
   notice('Open Edit media and capture a frame or choose a poster before publishing. You can save a draft now.');
   return;
 }
 const question=draft?(initial.draft===false?'Move this published post to drafts? It will leave the website.':'Save this unpublished draft?'):'Publish this post on the live website?';
 if(!demoMode){notice('Review publishing confirmation below.');const accepted=await confirmSave(question,draft);if(!accepted){notice('Save cancelled. Unsaved changes retained.');return;}if(saving||transferring){notice('Another operation is running. Try again when it finishes.');return;}}
 let target=slug;if(isNew){target=title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(!target){notice('Use a title with letters or numbers.');return;}}if(!/^[a-z0-9][a-z0-9_-]{0,199}$/.test(target)){notice('Invalid post slug.');return;}
 if(demoMode){if(uploads.size){notice('Demo saves text and external media references only. Local files can be previewed and recovered, but require live editor mode to commit.');return;}try{const fields=tagChanges(initial.tags,$('tags').value);for(const [k,v] of Object.entries({title,client:$('client').value,columns:$('layout').value,draft,cover}))if(v!==initial[k])fields[k]=v;const markdown=serialize(original,{fields,body:$('body').value,...(mediaDirty?{media:items}:{})});const revision=demo.save(target,markdown,isNew?'':blobSha);clearRecovery(slug);slug=target;blobSha=revision;isNew=false;original=splitPost(markdown);populate();loadDemoCatalogue();notice('Saved locally in demo. No network writes.');}catch(e){notice(e.message);}return;}
 storeRecovery();saving=true;$('editor').inert=true;notice('Saving post: checking repository…');try{const head=(await gh(base+'/git/ref/heads/'+branch)).object.sha,commit=await gh(base+'/git/commits/'+head),path='content/work/'+target+'/index.md';let existing=null;try{existing=await gh(base+'/contents/'+path+'?ref='+head);}catch(e){if(e.status!==404)throw e;}if(isNew?existing:!existing||existing.sha!==blobSha)throw Error('Post changed elsewhere or title already exists. Nothing overwritten. Copy your changes before reloading.');
 const fields=tagChanges(initial.tags,$('tags').value);for(const [k,val] of Object.entries({title,client:$('client').value,columns:$('layout').value,draft,cover}))if(val!==initial[k])fields[k]=val;
 const changes={fields,body:$('body').value};if(mediaDirty)changes.media=items;const markdown=serialize(original,changes);const files=[{path,mode:'100644',type:'blob',content:markdown}];const added=new Set();for(const name of new Set([cover,...items.flatMap(item=>[source(item),item.poster])].filter(Boolean))){const u=uploads.get(name);if(!u||added.has(name))continue;added.add(name);notice('Saving post: uploading '+name+' ('+added.size+' files uploaded or in progress)');const b=await gh(base+'/git/blobs','POST',{content:encode(new Uint8Array(await u.file.arrayBuffer())),encoding:'base64'});files.push({path:'content/work/'+target+'/'+name,mode:'100644',type:'blob',sha:b.sha});}
 notice('Saving post: preparing commit…');const lg=await gh(base+'/contents/SITE-KIT-LOG.md?ref='+head);files.push({path:'SITE-KIT-LOG.md',mode:'100644',type:'blob',content:decode(lg.content)+'\n## '+new Date().toISOString().slice(0,10)+' - Studio editor save\n\nOwner saved '+target+' ('+(draft?'draft':'published')+'). Existing unknown metadata retained. Build verification pending.\n'});
 const tree=await gh(base+'/git/trees','POST',{base_tree:commit.tree.sha,tree:files}),c=await gh(base+'/git/commits','POST',{message:'Studio: save '+target,tree:tree.sha,parents:[head]});notice('Saving post: publishing commit…');await gh(base+'/git/refs/heads/'+branch,'PATCH',{sha:c.sha,force:false});
 let saved;try{saved=await gh(base+'/contents/'+path+'?ref='+c.sha);}catch{notice('Commit '+c.sha.slice(0,7)+' confirmed, but refresh failed. Reopen the post before further edits.');$('save').disabled=true;return;}for(const name of uploads.keys())forgetFile(name).catch(()=>{});clearRecovery(slug);blobSha=saved.sha;slug=target;isNew=false;original=splitPost(markdown);items=mediaList(original.fm);cleanup();populate();notice(draft?'Draft saved. Commit '+c.sha.slice(0,7)+'.':'Changes published to repository. Commit '+c.sha.slice(0,7)+'. Website build pending.');try{catalogue=await loadPostCatalog(window.POSTS);list();}catch{notice('Post saved. Reload to refresh the list.');}
 }catch(e){notice(e.message+' Unsaved composition retained.');}finally{saving=false;$('editor').inert=false;syncSaveState();if(dirty)storeRecovery();}};
$('search').oninput=list;$('filter').onchange=list;$('view').onchange=list;function start(type){
 if($('new').disabled)return;
 newPost();
 if(type==='link')$('url').focus();
 else if(type==='text')$('title').focus();
 else {
   const files=$('files'),all=files.accept;
   files.accept=all.split(',').filter(m=>m.startsWith(type==='photo'?'image/':type+'/')).join(',');
   files.click();
   files.accept=all;
 }
}
$('new').onclick=()=>start('text');
for(const button of document.querySelectorAll('[data-start]'))button.onclick=()=>start(button.dataset.start);
function loadDemoCatalogue(){catalogue=demo.list().map(p=>{const s=splitPost(p.markdown);return {slug:p.slug,title:field(s.fm,'title')||p.slug,client:field(s.fm,'client'),draft:field(s.fm,'draft')==='true',cover:'',projects:[],tags:[]};});list();}
(async()=>{try{if(demoMode){$('mode-note').textContent='Local demo - fictional records only. No GitHub or Dropbox writes.';$('dropbox').disabled=true;loadDemoCatalogue();notice('Demo ready. Open Sample project or create a draft.');return;}token=JSON.parse(localStorage.getItem('sveltia-cms.user')||'{}')?.token||'';if(!token)throw Error('Sign in to Sveltia first, then return to Studio.');const incoming=transferId(location.hash);
if(incoming){
  newPost();
  listenForSheet(channel(incoming));
  sheetPort.postMessage({type:'ready'});
  notice('Waiting for the selection. Keep Contact Sheet open.');
  loadPostCatalog(window.POSTS).then(posts=>{catalogue=posts;list();}).catch(()=>{});
  return;
}
catalogue=await loadPostCatalog(window.POSTS);list();notice(catalogue.length+' posts. Select one to edit or create a draft.');const id=new URLSearchParams(location.search).get('post');if(id&&catalogue.some(p=>p.slug===id))openPost(id);}catch(e){notice(e.message);for(const b of document.querySelectorAll('.starters button'))b.disabled=true;}})();

const openCommands=commandMenu(()=>{const editing=!$('editor').hidden;return [
 {label:'Find posts',run:()=>{if(editing){$('back').click();if(!$('editor').hidden)return;}$('search').focus();}},
 ...(!editing&&!$('new').disabled?[{label:'Create draft',run:()=> $('new').click()}]:[]),
 ...(editing&&!saving?[{label:'Preview composition',run:()=> $('preview-top').click()},...(!$('save').disabled?[{label:$('save').textContent,run:()=> $('save').click()}]:[]),...(!$('undo').disabled?[{label:'Undo',run:()=> $('undo').click()}]:[]),...(!$('redo').disabled?[{label:'Redo',run:()=> $('redo').click()}]:[])]:[]),
 {label:'Switch Clean / Terminal',run:()=> window.cpOwnerTheme?.toggle()}
];});
$('commands').onclick=openCommands;
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||$('editor').hidden||saving||transferring)return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!$('save').disabled)(initial.draft===false?$('publish'):$('save')).click();}
 if(!isTyping(e.target)&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}
});
