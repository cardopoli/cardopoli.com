// Owner-authorised Desire Lines adapter. This is intentionally not a general cross-site API.
export const DLE_SITE='desirelineseditions.co.uk';
const DLE_ORIGIN='https://'+DLE_SITE;
const OWNER_ID=24299062; // Enrico's connected GitHub account, independently verified
const denied=()=>new Response('Owner sign-in required',{status:403,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
export async function isDleOwner(request,fetcher=fetch){
 const token=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{10,512})$/)?.[1];
 if(!token||request.headers.get('origin')!==DLE_ORIGIN)return false;
 const headers={authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'Cardopoli-Desire-Lines-Owner'};
 // 'manual', not 'error': this Worker's compatibility date (2026-11-10) throws on redirect:'manual'. A redirect is never followed; !ok refuses it.
 try{
  const user=await fetcher('https://api.github.com/user',{headers,redirect:'manual'});
  if(!user.ok||(await user.json()).id!==OWNER_ID)return false;
  const repo=await fetcher('https://api.github.com/repos/cardopoli/desire-lines-editions',{headers,redirect:'manual'});
  if(!repo.ok)return false;
  const p=(await repo.json()).permissions;return !!(p?.push||p?.admin||p?.maintain);
 }catch{return false}
}
const validPage=p=>typeof p==='string'&&p.length<=300&&p.startsWith(DLE_SITE+'/');
export async function dleBridge(request,env,url,handlers,fetcher=fetch){
 if(!['GET','POST'].includes(request.method))return new Response('Method not allowed',{status:405});
 if(!await isDleOwner(request,fetcher))return denied();
 const options={authorised:true,scope:DLE_SITE,origin:DLE_ORIGIN};
 if(url.pathname==='/studio/dle-tasker')return handlers.taskPage(request,env,url,options);
 if(url.pathname==='/studio/dle-notes'){
  if(request.method==='GET'&&!validPage(url.searchParams.get('p')))return denied();
  if(request.method==='POST'){
   const b=await request.clone().json().catch(()=>null);
   if(!validPage(b?.p))return denied();
  }
  return handlers.notes(request,env,url,options);
 }
 return new Response('Not found',{status:404});
}
