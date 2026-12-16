import {mountSignal} from './studio-signal.mjs';
import {commandMenu} from './studio-interaction.mjs';
const main=document.getElementById('main');mountSignal(document.getElementById('studio-signal'));
const destinations=[['Visual editor','/admin/editor/','Edit actual posts, text and media'],['Posts manager','/admin/manage/','Organise, filter and order posts'],['Dropbox','/admin/dropbox-media/','Browse connected files'],['Contact sheet','/studio/sheet','Select portfolio frames and prepare project requests'],['Clients','/studio/links','Manage clients, projects and deliverables'],['Tasker','/studio/tasks?site=cardopoli.com','Manage real requests and approvals'],['Tools','/tools/studio.html','Colour, typography and utilities'],['Overview','/manage/','Website status and workflow'],['Sveltia','/admin/','Native CMS fallback'],['Terms','/manage/terms/','Back-end glossary']];
const grid=document.createElement('div');grid.className='tiles';
for(const [label,url,desc] of destinations){const a=document.createElement('a');a.className='tile';a.href=url;const title=document.createElement('strong');title.textContent=label;const detail=document.createElement('span');detail.textContent=desc;a.append(title,detail);grid.append(a);}
const title=document.createElement('h1');title.textContent='Studio';const intro=document.createElement('p');intro.textContent='Live website administration';main.replaceChildren(title,intro,grid);
document.getElementById('commands').onclick=commandMenu(()=>destinations.map(([label,url])=>({label:'Open '+label,run:()=>location.assign(url)})));
