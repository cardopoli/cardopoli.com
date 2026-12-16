import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {areas} from '../static/js/studio-navigation.mjs';
import {tagText,tagChanges,splitPost,serialize,mediaList} from '../static/js/studio-editor-core.mjs';
import {recoveryKey} from '../static/js/studio-recovery.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('One catalogue for owner and homepage, with native Media Library link',async()=>{
 const {bar}=await import('../src/owner.js');
 assert.deepEqual(areas.map(([name])=>name),['Content','Media','Business','Workflow','Tools','System']);
 const html=bar('/admin/');
 assert.match(html,/<a href="\/admin\/dropbox-media\/"/);
 for(const [name,links] of areas){
   assert.ok(html.includes('<span class="cp-navlabel">'+name+'</span>'));
   for(const [url] of links)assert.ok(html.includes('href="'+url+'"'));
 }
 assert.match(read('static/js/studio-workspace.mjs'),/for\(const area of areas\)/);
});

test('Legacy metadata, body, custom cover and media remain unchanged during tag edits',()=>{
 const post=splitPost('---\ntitle: Old\ncover: custom.jpg\ncredits: retained\ntags:\n  - blue\nproject_media: [{"file":"one.gif"},{"file":"two.jpg"}]\n---\n![old](old.jpg)\n');
 assert.equal(tagText(post.fm),'blue');
 const next=splitPost(serialize(post,{fields:tagChanges('blue','blue, green, blue')}));
 assert.equal(next.fm,post.fm.replace('tags:\n  - blue','tags: ["blue","green"]'));
 assert.equal(next.body,post.body);
 assert.deepEqual(mediaList(next.fm),mediaList(post.fm));
 assert.equal(tagText('tags: ["one, two"]'),null);
 assert.deepEqual(tagChanges(null,''),{});
});

test('Manager filters and batches only matching records without mutating originals',()=>{
 const code=read('static/admin/manage/index.html');
 const part=(from,to)=>code.slice(code.indexOf(from),code.indexOf(to,code.indexOf(from)));
 const context={same:(a,b)=>a.toLowerCase()===b.toLowerCase(),$:id=>({value:id==='q'?'lake':''})};
 runInNewContext(part('function applyOps','const view =')+part('function filtered','function allTags'),context);
 const posts=['Lake North','Hill','Lake South'].map(title=>({title,tags:['old'],discipline:[],projects:[],client:'',home:true,draft:true}));
 const matches=context.filtered(posts);
 assert.equal(matches.length,2);
 for(const p of matches){
  const next=context.applyOps(p,[{t:'remTag',v:'old'},{t:'addTag',v:'new'},{t:'client',v:'Example'},{t:'addProj',v:'motion'},{t:'addDiscipline',v:'photography'},{t:'draft',v:false},{t:'home',v:false}]);
  assert.equal(next.tags.join(),'new');
  assert.equal(next.projects.join(),'motion');
  assert.equal(next.discipline.join(),'photography');
  assert.equal(next.client,'Example');
  assert.equal(next.home,false);
  assert.equal(next.draft,false);
  assert.equal(p.tags.join(),'old');
 }
});

// Exercise the real editor handlers with a minimal DOM, without network access.
test('Demo composition, mixed media, cover, undo, recovery and save',async()=>{
 class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.value='';this.options=[];this.classList={add(){},remove(){},toggle(){}};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(key,fn){this['on'+key]=fn;}
  setAttribute(){}
  focus(){}
  getBoundingClientRect(){const left=Math.max(0,Number(this.dataset.index||1)-1)*114;return {left,top:0,right:left+100,bottom:100};}
  click(){return this.onclick?.();}
  querySelector(tag){return this.children.find(n=>n.tagName===tag.toUpperCase());}
  querySelectorAll(){return [];}
 }
 const nodes=Object.fromEntries([...read('static/admin/editor/index.html').matchAll(/ id="([^"]+)"/g)].map(([,key])=>[key,new Element()]));
 nodes.filter.value='all';
 nodes.layout.options=[{value:'overview'}];
 const memory=new Map();
 globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 globalThis.document=Object.assign(new Element(),{body:new Element(),querySelector:()=>new Element(),getElementById:id=>id==='studio-signal'?null:nodes[id],createElement:tag=>new Element(tag),createTextNode:text=>({text})});
 globalThis.window=Object.assign(new Element(),{POSTS:{repo:'fiction/example'}});
 globalThis.location={search:'?demo=1'};
 globalThis.requestAnimationFrame=fn=>fn();
 globalThis.fetch=()=>{throw Error('Unexpected network request');};
 await import('../static/js/studio-editor.mjs');
 nodes.new.click();
 assert.equal(nodes.body.hidden,true);
 nodes.title.value='Lake';
 nodes.tags.value='Blue, Water';
 for(const file of ['lake.gif','still.jpg','clip.mp4']){
   nodes.url.value='https://example.invalid/'+file;
   nodes.add.click();
 }
 assert.equal(nodes.cards.children.length,3);
 const transfer=new Map();
 const dataTransfer={types:['application/x-studio-index'],setData:(k,v)=>transfer.set(k,v),getData:k=>transfer.get(k)};
 nodes.cards.children[1].querySelector('img').ondragstart({dataTransfer});
 const dropEvent={dataTransfer,clientX:10,clientY:40,preventDefault(){},stopPropagation(){}};
 nodes.cards.ondragover(dropEvent);
 assert.equal(nodes.cards.children[0].dataset.insert,'inline-before');
 nodes.cards.ondrop(dropEvent);
 assert.ok(nodes.cards.children.every(card=>!card.dataset.insert));
 assert.match(nodes['cover-info'].textContent,/still.jpg/);
 nodes.undo.click();
 assert.match(nodes['cover-info'].textContent,/lake.gif/);
 nodes.redo.click();
 const moveLater=nodes.cards.children[0].querySelector('details').querySelector('div').children.find(node=>node.textContent==='Move later');
 moveLater.click();
 assert.match(nodes['cover-info'].textContent,/lake.gif/);
 nodes.undo.click();
 assert.match(nodes['cover-info'].textContent,/still.jpg/);
 window.onbeforeunload({preventDefault(){}});
 assert.ok(memory.get(recoveryKey('demo:')));
 globalThis.confirm=()=>true;
 nodes.new.click();
 await nodes.recover.click();
 assert.equal(nodes.tags.value,'Blue, Water');
 assert.equal(nodes.cards.children.length,3);
 await nodes.save.click();
 const record=JSON.parse(memory.get('cardopoli-studio-demo-v1')).posts.lake;
 const post=splitPost(record.markdown);
 assert.match(post.fm,/draft: true/);
 assert.match(post.fm,/cover: "https:\/\/example.invalid\/still.jpg"/);
 assert.equal(mediaList(post.fm).length,3);
 assert.equal(tagText(post.fm),'Blue, Water');
 await nodes.publish.click();
 assert.match(JSON.parse(memory.get('cardopoli-studio-demo-v1')).posts.lake.markdown,/draft: false/);
 for(const [slug,source] of [['text',''],['audio','track.mp3'],['link','article'],['video','film.mp4']]){
   nodes.new.click();
   nodes.title.value=slug;
   if(source){nodes.url.value='https://example.invalid/'+source;nodes.add.click();}
   await nodes.save.click();
   const saved=()=>JSON.parse(memory.get('cardopoli-studio-demo-v1')).posts[slug].markdown;
   assert.match(saved(),/draft: true/);
   await nodes.publish.click();
   if(slug==='video'){
     assert.match(nodes.status.textContent,/poster/);
     const panel=nodes.cards.children[0].querySelector('details');
     const poster=panel.children.find(n=>n.placeholder==='Poster image link');
     poster.value='https://example.invalid/frame.jpg';
     poster.onchange();
     await nodes.publish.click();
     assert.match(saved(),/frame.jpg/);
   }
   assert.match(saved(),/draft: false/);
 }
});

test('Poster extraction requests a frame and handles decoding failure',async()=>{
 const {capturePoster}=await import('../static/js/studio-poster.mjs');
 let fail=false,drawn=false;
 const previous=globalThis.document;
 class Clip extends EventTarget{
  videoWidth=1920;videoHeight=1080;duration=10;
  set src(value){queueMicrotask(()=>this.dispatchEvent(new Event(fail?'error':'loadeddata')));}
  set currentTime(t){assert.equal(t,.5);queueMicrotask(()=>this.dispatchEvent(new Event('seeked')));}
  removeAttribute(){}
  load(){}
 }
 globalThis.document={createElement:tag=>tag==='video'?new Clip():{
  getContext:()=>({drawImage:(_,x,y,w,h)=>{drawn=true;assert.deepEqual([x,y,w,h],[0,0,1400,788]);}}),
  toBlob:(cb,type)=>cb(new Blob(['fixture'],{type}))
 }};
 try{
  const image=await capturePoster('blob:fixture');
  assert.ok(drawn);
  assert.equal(image.type,'image/jpeg');
  fail=true;
  await assert.rejects(capturePoster('blob:fixture'),/cannot be read/);
 }finally{globalThis.document=previous;}
});

test('Manager module parses in full, including the optional settings branches',async()=>{
 const {execFileSync}=await import('node:child_process');
 const html=read('static/admin/manage/index.html');
 const script=html.match(/<script type="module">([\s\S]+?)<\/script>/)[1];
 execFileSync(process.execPath,['--input-type=module','--check'],{input:script});
});
