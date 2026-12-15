// Project baskets are independent of Dropbox folders. Legacy folder picks remain untouched.
export const validFile=p=>typeof p==='string'&&p.startsWith('/')&&p.length<=2000&&!/[\x00-\x1f\\]/.test(p)&&!p.split('/').slice(1).some(s=>!s||s==='.'||s==='..')&&/\.(jpe?g|png|gif|webp|avif|pdf|mp4|webm|m4v|mp3|wav|ogg|m4a)$/i.test(p);
export function projectPayload(v){
  if(!v||typeof v!=='object'||typeof v.title!=='string'||!v.title.trim()||v.title.length>200||!['new','add'].includes(v.choice))throw Error('Project name and action required');
  if(v.choice==='add'&&(typeof v.site!=='string'||!/^[a-z0-9][a-z0-9_-]{0,199}$/i.test(v.site)))throw Error('Enter the existing post slug');
  if(!Array.isArray(v.frames)||!v.frames.length||v.frames.length>500||!v.frames.every(validFile))throw Error('Select 1–500 supported files; TIFFs cannot be submitted');
  const frames=[...new Set(v.frames)];
  const cover=v.cover||'';
  if(cover&&(!frames.includes(cover)||!/\.(jpe?g|png|gif|webp|avif)$/i.test(cover)))throw Error('Cover must be a selected photograph');
  return {choice:v.choice,site:v.choice==='add'?v.site:'',frames,title:v.title.trim(),cover};
}
export const validProjectId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
