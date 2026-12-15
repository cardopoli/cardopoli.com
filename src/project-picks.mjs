// Project baskets are independent of Dropbox folders. Legacy folder picks remain untouched.
export const validFile=p=>typeof p==='string'&&p.startsWith('/')&&p.length<=2000&&!/[\x00-\x1f\\]/.test(p)&&!p.split('/').slice(1).some(s=>!s||s==='.'||s==='..')&&/\.(jpe?g|png|gif|webp|avif|pdf|mp4|webm|m4v|mp3|wav|ogg|m4a)$/i.test(p);
export function projectPayload(v){
  if(!v||typeof v!=='object'||typeof v.title!=='string'||!v.title.trim()||v.title.length>200||!['new','add'].includes(v.choice))throw Error('Project name and action required');
  if(v.choice==='add'&&(typeof v.site!=='string'||!/^[a-z0-9][a-z0-9_-]{0,199}$/i.test(v.site)))throw Error('Enter the existing post slug');
  if(!Array.isArray(v.frames)||!v.frames.length||v.frames.length>500||!v.frames.every(validFile))throw Error('Select 1–500 supported files; TIFFs cannot be submitted');
  const frames=[...new Set(v.frames)];
  const cover=v.cover||'';
  if(cover&&(!frames.includes(cover)||!/\.(jpe?g|png|gif|webp|avif)$/i.test(cover)))throw Error('Cover must be a selected photograph');
  const payload={choice:v.choice,site:v.choice==='add'?v.site:'',frames,title:v.title.trim(),cover};
  if(v.metadata!==undefined){
    const m=v.metadata;
    if(!m||typeof m!=='object'||Array.isArray(m))throw Error('Invalid post metadata');
    const str=(s,n)=>{if(typeof s!=='string'||s.length>n)throw Error('Invalid metadata text');return s.trim();};
    const list=(a,allowed)=>{if(!Array.isArray(a)||a.length>100)throw Error('Invalid classification');const values=[...new Set(a.map(s=>str(s,100)).filter(Boolean))];if(allowed&&values.some(s=>!allowed.includes(s)))throw Error('Unknown classification');return values;};
    const projects=list(m.projects,["commissions","personal","ecom","still-life","people","creative-direction","motion"]),discipline=list(m.discipline,["photography","motion","creative-direction","graphic-design","brand-strategy","marketing-strategy","digital-marketing","web-design","website-management","consultation"]);
    if(v.choice==='new'&&!projects.length)throw Error('Choose a category');
    if(m.draft!==true||typeof m.home!=='boolean')throw Error('New requests must remain drafts until separately approved for publication');
    const date=str(m.date,10);if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid date');
    payload.metadata={client:str(m.client,200),projects,discipline,tags:list(m.tags),date,draft:true,home:m.home,instructions:str(m.instructions,4000)};
  }
  return payload;
}
export const validProjectId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
