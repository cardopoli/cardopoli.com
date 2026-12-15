// Store unsaved files locally, separately from metadata and credentials.
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('cp-studio-development-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transaction(mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('files',mode),r=fn(tx.objectStore('files'));tx.oncomplete=()=>resolve(r?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage aborted'));});}finally{d.close();}}
export const storeFile=(key,file)=>transaction('readwrite',s=>s.put(file,key));
export const readFile=key=>transaction('readonly',s=>s.get(key));
export const forgetFile=key=>transaction('readwrite',s=>s.delete(key));
