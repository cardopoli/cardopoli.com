// The public gallery protocol accepts only a public folder share and short-lived
// capabilities issued from that folder's actual entries. No raw account paths.
const media=/\.(jpe?g|png|webp|gif|avif|mp4|webm|m4v|mp3|wav|ogg|m4a|aac|flac|aiff?)$/i;
const idPattern=/^id:[A-Za-z0-9_-]{1,200}$/;
const ttl=300000;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
function shareURL(s){
  if(typeof s!=='string'||s.length>2048)return null;
  try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port||!['www.dropbox.com','dropbox.com'].includes(u.hostname)||!/^\/(scl\/fo|sh)\/[^/]+/.test(u.pathname))return null;u.hash='';return u.href}catch{return null}
}
const publicFolder=m=>m?.['.tag']==='folder'&&m.link_permissions?.resolved_visibility?.['.tag']==='public'&&m.link_permissions?.allow_download===true&&m.link_permissions?.require_password!==true&&(!m.expires||Date.parse(m.expires)>Date.now());
const validEntry=e=>e?.['.tag']==='file'&&typeof e.name==='string'&&e.name.length<=255&&!/[\/\\\x00-\x1f]/.test(e.name)&&media.test(e.name)&&idPattern.test(e.id)&&typeof e.rev==='string'&&e.rev.length<=128;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
export function createPublicDropbox({accessToken,fetcher=fetch,now=Date.now}){
  return async function publicDropbox(request,env){
    if(request.method!=='POST')return json({error:'POST only'},405);
    let job;try{const s=await request.text();if(s.length>16384)return json({error:'Invalid request'},400);job=JSON.parse(s)}catch{return json({error:'Invalid request'},400)}
    const body=job?.body;
    if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid request'},400);
    const action=job.endpoint;
    if(!['files/list_folder','files/list_folder/continue','files/get_temporary_link'].includes(action))return json({error:'Not allowed'},403);
    // Reject unrestricted account paths before any provider request.
    const url=action==='files/list_folder'&&body.path===''&&body.recursive!==true?shareURL(body.shared_link?.url):null;
    const raw=action==='files/get_temporary_link'?body.path:body.cursor;
    if(action==='files/list_folder'&&!url||action!=='files/list_folder'&&(typeof raw!=='string'||!raw.startsWith('gallery:')||raw.length>16000))return json({error:'Public folder share required'},403);
    if(!env.DROPBOX_APP_SECRET||!env.DROPBOX_REFRESH_TOKEN)return json({error:'Gallery unavailable'},503);
    try{
      const key=await crypto.subtle.importKey('raw',enc.encode('public-gallery-v1:'+env.DROPBOX_APP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
      async function sign(value){const data=b64(enc.encode(JSON.stringify({...value,exp:now()+ttl})));return 'gallery:'+data+'.'+b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(data))))}
      async function verify(cap,kind){try{const [data,mac,...rest]=cap.slice(8).split('.');if(rest.length||!data||!mac||!await crypto.subtle.verify('HMAC',key,unb64(mac),enc.encode(data)))return null;const v=JSON.parse(dec.decode(unb64(data)));return v.kind===kind&&v.exp>now()&&v.exp<=now()+ttl&&shareURL(v.url)===v.url?v:null}catch{return null}}
      const kind=action==='files/get_temporary_link'?'file':'cursor';
      const cap=action==='files/list_folder'?null:await verify(raw,kind);
      if(action!=='files/list_folder'&&!cap)return json({error:'Refresh the public gallery'},403);
      const link=url||cap.url;
      const token=await accessToken(env);
      const rpc=async(endpoint,payload)=>{
        const r=await fetcher('https://api.dropboxapi.com/2/'+endpoint,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(10000)});
        if(!r.ok)throw Error('Dropbox unavailable');return r.json()
      };
      const folder=await rpc('sharing/get_shared_link_metadata',{url:link});
      if(!publicFolder(folder))return json({error:'Public downloadable folder share required'},403);
      if(kind==='file'){
        if(!idPattern.test(cap.id)||typeof cap.name!=='string'||!validEntry({'.tag':'file',name:cap.name,id:cap.id,rev:cap.rev}))return json({error:'Refresh the public gallery'},403);
        const m=await rpc('sharing/get_shared_link_metadata',{url:link,path:'/'+cap.name});
        if(m['.tag']!=='file'||m.id!==cap.id||m.rev!==cap.rev)return json({error:'File changed. Refresh gallery.'},409);
        const result=await rpc('files/get_temporary_link',{path:cap.id});
        if(result.metadata?.id!==cap.id||result.metadata?.rev!==cap.rev||typeof result.link!=='string')return json({error:'File changed. Refresh gallery.'},409);
        const target=new URL(result.link);if(target.protocol!=='https:'||target.username||target.password)return json({error:'Gallery unavailable'},502);
        return json({link:target.href});
      }
      const listing=action==='files/list_folder'?await rpc(action,{path:'',recursive:false,include_deleted:false,shared_link:{url:link},limit:2000}):await rpc(action,{cursor:cap.cursor});
      if(!Array.isArray(listing.entries))throw Error('Invalid listing');
      const entries=await Promise.all(listing.entries.filter(validEntry).map(async e=>({'.tag':'file',name:e.name,path_lower:await sign({kind:'file',url:link,id:e.id,name:e.name,rev:e.rev})})));
      const cursor=listing.has_more&&typeof listing.cursor==='string'&&listing.cursor.length<=8000?await sign({kind:'cursor',url:link,cursor:listing.cursor}):null;
      return json({entries,has_more:!!cursor,cursor});
    }catch{return json({error:'Public gallery unavailable'},502)}
  }
}
