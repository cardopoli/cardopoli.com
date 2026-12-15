// Pure submission identity helpers. Never rotate on a network or sync failure.
export function fingerprint(s){
 return JSON.stringify({choice:s.choice,site:s.choice==='add'?s.site:'',title:String(s.title||'').trim(),frames:[...new Set(s.frames||[])],cover:s.cover||'',...(s.choice==='new'?{metadata:s.metadata}: {})});
}
export function prepareRequest(s,uuid){
 if(s.sentFingerprint&&s.sentFingerprint!==fingerprint(s)){s.id=uuid();delete s.sentFingerprint;delete s.sentTask;}
 return s;
}
export function recoverConflict(s,uuid){s.id=uuid();delete s.sentFingerprint;delete s.sentTask;return s;}
