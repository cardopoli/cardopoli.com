const monthName=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
export function chronological(posts){
  return posts.map(p=>{
    const stamp=/^\d{4}-\d{2}-\d{2}/.exec(p.date||'')?.[0];
    const date=stamp?new Date(stamp+'T00:00:00Z'):null;
    const valid=date&&Number.isFinite(+date)&&date.toISOString().startsWith(stamp);
    return {p,key:valid?stamp:'',month:valid?monthName.format(date):'Undated'};
  }).sort((a,b)=>b.key.localeCompare(a.key));
}
