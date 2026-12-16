// The marker describes an insertion slot in the original sequence, not a swap.
export const mediaDragType='application/x-studio-index';
export function insertionAt(rects,x,y){
  if(!rects.length||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const rows=[];
  rects.forEach((rect,index)=>{
    let row=rows.at(-1);
    if(!row||Math.abs(row.top-rect.top)>2){row={top:rect.top,bottom:rect.bottom,cards:[]};rows.push(row);}
    row.bottom=Math.max(row.bottom,rect.bottom);
    row.cards.push({rect,index});
  });
  const horizontal=rows.some(row=>row.cards.length>1);
  if(!horizontal){
    const index=rects.findIndex(rect=>y<(rect.top+rect.bottom)/2);
    return index<0?{index:rects.length-1,side:'after',axis:'block'}:{index,side:'before',axis:'block'};
  }
  const distance=row=>Math.max(row.top-y,y-row.bottom,0);
  const row=rows.reduce((best,next)=>distance(next)<distance(best)?next:best);
  const target=row.cards.find(({rect})=>x<(rect.left+rect.right)/2);
  return target?{index:target.index,side:'before',axis:'inline'}:{index:row.cards.at(-1).index,side:'after',axis:'inline'};
}
export function destinationIndex(from,marker,count){
  if(!marker||!Number.isInteger(from)||from<0||from>=count||marker.index<0||marker.index>=count)return null;
  const slot=marker.index+(marker.side==='after'?1:0);
  return slot>from?slot-1:slot;
}
export function bindMediaReorder(container,move,canDrag=()=>true){
  let from=null,marked=null;
  const clear=()=>{if(marked)delete marked.dataset.insert;marked=null;};
  const reset=()=>{clear();from=null;};
  const internal=event=>from!==null&&Array.from(event.dataTransfer?.types||[]).includes(mediaDragType);
  function locate(event){
    const cards=Array.from(container.children);
    const marker=insertionAt(cards.map(card=>card.getBoundingClientRect()),event.clientX,event.clientY);
    return {cards,marker,to:destinationIndex(from,marker,cards.length)};
  }
  container.ondragover=event=>{
    if(!internal(event)||!canDrag()){clear();return;}
    event.preventDefault();
    event.dataTransfer.dropEffect='move';
    const {cards,marker,to}=locate(event);
    clear();
    if(to===null||to===from)return;
    marked=cards[marker.index];marked.dataset.insert=marker.axis+'-'+marker.side;
  };
  container.ondragleave=event=>{
    if(event.relatedTarget&&container.contains(event.relatedTarget))return;
    const r=container.getBoundingClientRect();
    if(event.relatedTarget||event.target===container||event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)clear();
  };
  container.ondrop=event=>{
    if(!internal(event))return;
    event.preventDefault();event.stopPropagation();
    const allowed=canDrag()&&event.dataTransfer.getData(mediaDragType)===String(from);
    const start=from,to=allowed?locate(event).to:null;
    reset();
    if(to!==null&&to!==start)move(start,to);
  };
  function attach(media,index){
    media.draggable=true;
    media.ondragstart=event=>{
      reset();
      if(!canDrag()){event.preventDefault();return;}
      from=index;event.dataTransfer.setData(mediaDragType,String(index));event.dataTransfer.effectAllowed='move';
    };
    media.ondragend=reset;
  }
  return {attach,reset};
}
