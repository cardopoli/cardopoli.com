// Owner-only, read-only Dropbox picker. Existing auth and media delivery are unchanged.
const ROOTS = [
  {label:'All Dropbox',path:''},
  {label:'Website media',path:'/03_PROJECTS/ZZ_Websites/Cardopoli.com/Photos'},
  {label:'Commission photographs',path:'/00_Images/00_Photos/COMMISSIONS'}
];
const TYPES = /\.(jpe?g|png|webp|gif|avif|pdf|mp4|webm|m4v|mp3|wav|ogg|m4a)$/i;
const IMAGES = /\.(jpe?g|png|webp|gif|avif)$/i;
const MAX = 25000000;
const headers = {'cache-control':'private, no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
const json = (data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json'}});
const ascii = value=>JSON.stringify(value).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export function allowedPath(path) {
  if(path==='')return true;
  return typeof path==='string'&&path.startsWith('/')&&path.length<=2000&&!/[\x00-\x1f\\]/.test(path)&&!path.split('/').some((s,i)=>i>0&&(!s||s==='.'||s==='..'));
}
export function createPicker({isOwner,accessToken,fetcher=fetch}) {
  return async function picker(request,env,url) {
    if(!await isOwner(request,env))return json({error:'Owner sign-in required. Open Clients and sign in first.'},403);
    if(request.method!=='GET')return json({error:'Read only'},405);
    if(request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Invalid origin'},403);
    const action=url.searchParams.get('do')||'roots';
    if(action==='roots')return json({roots:ROOTS,maxBytes:MAX});
    const path=url.searchParams.get('p');
    if(!allowedPath(path))return json({error:'Invalid Dropbox path'},400);
    if(!['list','search','thumb','download'].includes(action))return json({error:'Unknown operation'},400);
    if(action==='thumb'&&!IMAGES.test(path)||action==='download'&&!TYPES.test(path))return json({error:'Unsupported file type (including TIFF)'},415);
    if(!env.INBOX_REFRESH_TOKEN)return json({error:'Existing Dropbox connection is not configured.'},503);
    try {
      const token=await accessToken(env);
      const auth={authorization:'Bearer '+token};
      const rpc=(endpoint,body)=>fetcher('https://api.dropboxapi.com/2/files/'+endpoint,{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(body)});
      if(action==='search'){
        const cursor=url.searchParams.get('cursor');
        const q=(url.searchParams.get('q')||'').trim();
        if(!q||q.length>200)return json({error:'Enter a search term (up to 200 characters)'},400);
        const r=await rpc(cursor?'search/continue_v2':'search_v2',cursor?{cursor}:{query:q,options:{path,max_results:100,filename_only:true}});
        if(!r.ok)return json({error:'Dropbox search unavailable ('+r.status+'). Folder browsing still works.'},502);
        const data=await r.json();
        const entries=(data.matches||[]).map(m=>m.metadata?.metadata).filter(e=>e&&allowedPath(e.path_display)&& (e['.tag']==='folder'||e['.tag']==='file'&&TYPES.test(e.name))).map(e=>({name:e.name,path:e.path_display,folder:e['.tag']==='folder',size:e.size||0,image:IMAGES.test(e.name)}));
        return json({entries,cursor:data.has_more?data.cursor:null});
      }
      if(action==='list'){
        const cursor=url.searchParams.get('cursor');
        const r=await rpc(cursor?'list_folder/continue':'list_folder',cursor?{cursor}:{path,recursive:false,limit:100,include_deleted:false});
        if(!r.ok)return json({error:'Dropbox folder unavailable ('+r.status+')'},502);
        const data=await r.json();
        const entries=(data.entries||[]).filter(e=>allowedPath(e.path_display)&& (e['.tag']==='folder'||e['.tag']==='file'&&TYPES.test(e.name))).map(e=>({name:e.name,path:e.path_display,folder:e['.tag']==='folder',size:e.size||0,image:IMAGES.test(e.name)}));
        return json({entries,cursor:data.has_more?data.cursor:null});
      }
      if(action==='thumb'){
        const r=await fetcher('https://content.dropboxapi.com/2/files/get_thumbnail_v2',{method:'POST',headers:{...auth,'dropbox-api-arg':ascii({resource:{'.tag':'path',path},format:'jpeg',size:'w256h256',mode:'fitone_bestfit'})}});
        if(!r.ok)return json({error:'Preview unavailable'},404);
        return new Response(r.body,{headers:{...headers,'content-type':'image/jpeg'}});
      }
      const meta=await rpc('get_metadata',{path});
      if(!meta.ok)return json({error:'File unavailable'},404);
      const m=await meta.json();
      if(m['.tag']!=='file'||!allowedPath(m.path_display)||!TYPES.test(m.name)||m.is_downloadable===false)return json({error:'Unsupported file'},415);
      if(!Number.isFinite(m.size)||m.size>MAX)return json({error:'File exceeds Sveltia upload limit (25 MB). Use existing external-link workflow.'},413);
      const r=await fetcher('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{...auth,'dropbox-api-arg':ascii({path:m.id||path})}});
      if(!r.ok)return json({error:'Download unavailable'},502);
      // Validate returned revision and size before handing a file to the owner.
      let result;try{result=JSON.parse(r.headers.get('dropbox-api-result')||'{}')}catch{}
      if(!result||result.rev!==m.rev||result.size!==m.size){await r.body?.cancel();return json({error:'File changed. Refresh and retry.'},409);}
      return new Response(r.body,{headers:{...headers,'content-type':'application/octet-stream','content-disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(m.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}});
    }catch{return json({error:'Dropbox connection unavailable. Existing tools are unchanged.'},502);}
  };
}
