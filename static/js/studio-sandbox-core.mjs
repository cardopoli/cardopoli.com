// Local fictional fixtures only. No production connector or client records.
export const KEY='cp-studio-sandbox-v1';
export function initial(){return {version:1,clients:[],projects:[],tasks:[],media:[],design:{layout:'overview',background:'#ffffff',ink:'#111111'}};}
const clean=s=>typeof s==='string'?s.trim().slice(0,200):'';
export function apply(state,action){
 const next=JSON.parse(JSON.stringify(state));
 if(!action||typeof action!=='object')throw Error('Invalid action');
 const id=clean(action.id),name=clean(action.name);
 const unique=(list)=>{if(!id||list.some(x=>x.id===id))throw Error('Duplicate or missing ID');};
 const find=(list)=>{const x=list.find(x=>x.id===id);if(!x)throw Error('Record not found');return x;};
 switch(action.type){
 case 'client':unique(next.clients);if(!name)throw Error('Enter a client name');next.clients.push({id,name});break;
 case 'project':unique(next.projects);if(!name||!next.clients.some(x=>x.id===action.client))throw Error('Choose a client and project name');next.projects.push({id,name,client:action.client,status:'active'});break;
 case 'archive-project':find(next.projects).status='archived';break;
 case 'restore-project':find(next.projects).status='active';break;
 case 'task':unique(next.tasks);if(!name)throw Error('Enter a task title');next.tasks.push({id,name,status:'prepared'});break;
 case 'transition':{const t=find(next.tasks),allowed={prepared:['reviewed'],reviewed:['approved','prepared'],approved:['completed','reviewed'],completed:[]};if(!allowed[t.status].includes(action.status))throw Error('Invalid task transition');t.status=action.status;break;}
 case 'media':unique(next.media);if(!name||!/\.(jpg|jpeg|png|webp|gif|mp4|webm|mp3|wav|pdf)$/i.test(name))throw Error('Unsupported media');next.media.push({id,name,selected:false});break;
 case 'select':{const m=find(next.media);m.selected=!m.selected;break;}
 case 'design':if(!['overview','masonry','slide','carousel','1','2','3'].includes(action.layout)||!/^#[0-9a-f]{6}$/i.test(action.background)||!/^#[0-9a-f]{6}$/i.test(action.ink))throw Error('Invalid design');next.design={layout:action.layout,background:action.background,ink:action.ink};break;
 default:throw Error('Unknown action');
 }
 return next;
}
