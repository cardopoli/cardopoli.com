import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {insertionAt,destinationIndex,bindMediaReorder,mediaDragType} from '../static/js/studio-drop-indicator.mjs';
const rect=(left,top,width=100,height=100)=>({left,top,right:left+width,bottom:top+height});
const grid=[rect(0,0),rect(114,0),rect(228,0),rect(0,114),rect(114,114)];
test('Insertion slots cover both sides, gaps, row breaks and a single column',()=>{
  const cases=[
    [grid,-5,40,{index:0,side:'before',axis:'inline'}],
    [grid,107,40,{index:1,side:'before',axis:'inline'}],
    [grid,210,40,{index:2,side:'before',axis:'inline'}],
    [grid,335,40,{index:2,side:'after',axis:'inline'}],
    [grid,5,150,{index:3,side:'before',axis:'inline'}],
    [grid,214,180,{index:4,side:'after',axis:'inline'}],
    [[rect(0,0),rect(0,114)],45,106,{index:1,side:'before',axis:'block'}],
    [[rect(0,0),rect(0,114)],45,218,{index:1,side:'after',axis:'block'}]
  ];
  for(const [rects,x,y,expected] of cases)assert.deepEqual(insertionAt(rects,x,y),expected);
  assert.equal(insertionAt([],0,0),null);
});
test('Destination index accounts for removing the dragged item, in both directions',()=>{
  const before=index=>({index,side:'before'}),after=index=>({index,side:'after'});
  assert.equal(destinationIndex(0,before(2),5),1);
  assert.equal(destinationIndex(0,after(2),5),2);
  assert.equal(destinationIndex(4,before(0),5),0);
  assert.equal(destinationIndex(2,after(4),5),4);
  assert.equal(destinationIndex(2,after(1),5),2);
  assert.equal(destinationIndex(2,before(2),5),2);
  assert.equal(destinationIndex(-1,before(0),5),null);
});
test('Drag feedback and drop agree; no-op, cancellation, foreign files and redraw clear the marker',()=>{
  const cards=grid.map(r=>({dataset:{},getBoundingClientRect:()=>r}));
  const container={children:cards,contains:node=>cards.includes(node),getBoundingClientRect:()=>rect(0,0,328,214)};
  const moves=[];let allowed=true;
  const controller=bindMediaReorder(container,(from,to)=>moves.push([from,to]),()=>allowed);
  const media={};controller.attach(media,0);
  const store=new Map(),dt={types:[mediaDragType],setData:(k,v)=>store.set(k,v),getData:k=>store.get(k)};
  const event=(x,y,other={})=>({dataTransfer:dt,clientX:x,clientY:y,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...other});
  const markers=()=>cards.map(c=>c.dataset.insert||null);
  const clear=()=>assert.ok(markers().every(x=>x===null));
  media.ondragstart(event(10,10));
  const hover=event(107,40);container.ondragover(hover);clear();assert.ok(hover.prevented); // same slot
  container.ondragover(event(210,40));assert.equal(cards[2].dataset.insert,'inline-before');
  container.ondragleave(event(210,40,{relatedTarget:cards[2]}));assert.equal(cards[2].dataset.insert,'inline-before');
  container.ondragover(event(335,40));assert.equal(cards[2].dataset.insert,'inline-after');
  const drop=event(335,40);container.ondrop(drop);assert.deepEqual(moves,[[0,2]]);assert.ok(drop.prevented&&drop.stopped);clear();
  media.ondragstart(event(10,10));container.ondragover(event(214,180));assert.equal(cards[4].dataset.insert,'inline-after');
  container.ondragleave(event(400,180,{target:container}));clear();
  container.ondragover(event(214,180));media.ondragend();clear();
  media.ondragstart(event(10,10));container.ondragover(event(214,180));controller.reset();clear();
  const foreign=event(210,40,{dataTransfer:{types:['Files']}});container.ondragover(foreign);container.ondrop(foreign);assert.ok(!foreign.prevented);clear();
  media.ondragstart(event(10,10));container.ondragover(event(214,180));allowed=false;container.ondrop(event(214,180));clear();assert.deepEqual(moves,[[0,2]]);
});
test('Insertion styles are non-interactive and cover all four edges',()=>{
  const css=readFileSync(new URL('../static/css/studio-insertion.css',import.meta.url),'utf8');
  for(const edge of ['inline-before','inline-after','block-before','block-after'])assert.ok(css.includes('[data-insert="'+edge+'"]'));
  assert.match(css,/position:absolute/);assert.match(css,/pointer-events:none/);
});
