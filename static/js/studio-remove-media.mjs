export function removeReference(items,item){const index=items.indexOf(item);return index<0?null:items.filter((_,i)=>i!==index);}
