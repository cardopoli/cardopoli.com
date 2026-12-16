import assert from 'node:assert/strict';
import {test} from 'node:test';
import {once} from 'node:events';
import {chronological} from '../static/js/studio-archive.mjs';
import {channel,transferId,readSelection,validateFrames} from '../static/js/studio-transfer.mjs';

test('Archive sorts by date without mutating display order or losing undated posts',()=>{
 const posts=['2025-12-01','2026-02-30','2026-04-03T03:00:00+02:00','2026-04-22',''].map((date,id)=>({date,id}));
 const result=chronological(posts);
 assert.deepEqual(result.map(x=>x.p.id),[3,2,0,1,4]);
 assert.deepEqual(result.map(x=>x.month),['April 2026','April 2026','December 2025','Undated','Undated']);
 assert.deepEqual(posts.map(p=>p.id),[0,1,2,3,4]);
});
test('Contact Sheet and Editor pair by random reference and preserve sequence',async t=>{
 const id=crypto.randomUUID();
 assert.equal(transferId('#studio-selection='+id),id);
 assert.equal(transferId('#studio-selection=/private/image.jpg'),'');
 const sheet=channel(id),editor=channel(id);
 t.after(()=>{sheet.close();editor.close();});
 const message=once(editor,'message',{signal:AbortSignal.timeout(2500)});
 const frames=['/Example/03.jpg','/Second/01.gif','/Example/02.mp4'];
 sheet.postMessage({type:'offer',frames});
 const [event]=await message;
 assert.deepEqual(event.data.frames,frames);
 const progress=[];
 const files=await readSelection(event.data.frames,async path=>new Response(path),(i,n)=>progress.push([i,n]));
 assert.deepEqual(files.map(f=>f.name),['03.jpg','01.gif','02.mp4']);
 assert.deepEqual(progress,[[1,3],[2,3],[3,3]]);
});
test('Invalid, inaccessible and oversized selections never return partial results',async()=>{
 for(const list of [[],['../image.jpg'],['/a/../image.jpg'],['https://example.invalid/a.jpg'],['/bad.exe'],['/foo//b.jpg']]){
   assert.throws(()=>validateFrames(list));
 }
 const frames=['/one.jpg','/two.jpg'];
 await assert.rejects(readSelection(frames,async path=>new Response('x',{status:path===frames[1]?403:200}),()=>{}),/file 2/);
 await assert.rejects(readSelection(frames,async()=>new Response(new Uint8Array(10485761)),()=>{}),/10 MB/);
});
test('Review can reorder only the entire original sequence with no lost records',async()=>{
 const {reviewedOrder}=await import('../static/js/studio-transfer.mjs');
 const entries=[{item:{title:'First'}},{legacy:true,item:{title:'Second'}}];
 assert.equal(reviewedOrder(entries,[1,0])[0],entries[1]);
 for(const order of [[1],[0,0],[0,2],[-1,1],[0,'1'],null])assert.equal(reviewedOrder(entries,order),null);
});
