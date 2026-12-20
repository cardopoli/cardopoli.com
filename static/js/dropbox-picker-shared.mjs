// Explicit Phase 3a pilot. The existing picker is unchanged by default.
const origin='https://cardopoli.com';
const endpoint='https://website-services.cardopoli.workers.dev/media-picker';
export async function pickerFetch(action,p,extra={}, {location=globalThis.location,storage=globalThis.localStorage,fetcher=fetch}={}){
  if(location.origin!==origin)throw Error('Open the Media Library on cardopoli.com.');
  if(!['roots','list','search','thumb','download'].includes(action))throw Error('Unknown media operation.');
  let token;
  try{token=JSON.parse(storage.getItem('sveltia-cms.user')||'{}')?.token;}catch{}
  if(typeof token!=='string'||!token)throw Error('Sign in to Sveltia, then reopen this Media Library.');
  const params=new URLSearchParams({site:'cardopoli.com',do:action});
  if(p!==undefined)params.set('p',p);
  for(const key of ['cursor','q'])if(typeof extra[key]==='string')params.set(key,extra[key]);
  const r=await fetcher(endpoint+'?'+params,{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'manual'});
  if(r.status===403)throw Error('Owner sign-in required. Sign in to Sveltia, then reopen this Media Library.');
  if(r.type==='opaqueredirect'||r.status>=300&&r.status<400)throw Error('Unexpected service redirect.');
  return r;
}
