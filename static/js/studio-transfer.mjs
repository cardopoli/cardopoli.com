// Same-origin, temporary rendezvous between two tabs. No files or paths in the URL.
import {kind} from './studio-editor-core.mjs';
export function transferId(hash){
  return /^#studio-selection=([0-9a-f-]{36})$/.exec(hash)?.[1]||'';
}
export function channel(id){
  return new BroadcastChannel('cardopoli-selection-'+id);
}
export function launch(path,connect){
  const id=crypto.randomUUID();
  const port=channel(id);
  connect(port);
  window.open(path+'#studio-selection='+id,'_blank','noopener,noreferrer');
  return port;
}
export function validateFrames(frames){
  if(!Array.isArray(frames)||!frames.length||frames.length>500)throw Error('Choose between 1 and 500 files.');
  for(const path of frames){
    if(typeof path!=='string'||!path.startsWith('/')||path.length>2000||/[\\\x00-\x1f]/.test(path)||
       path.slice(1).split('/').some(segment=>!segment||segment==='.'||segment==='..')||
       kind(path.split('/').pop())==='link')throw Error('Unsupported selection. Choose photographs, video, audio or PDFs.');
  }
  return frames.slice();
}
export async function readSelection(frames,fetchFile,progress){
  const files=[];
  for(const [index,path] of validateFrames(frames).entries()){
    progress(index+1,frames.length);
    const response=await fetchFile(path);
    if(!response.ok)throw Error('Could not retrieve file '+(index+1)+'. Check your Media Library sign-in.');
    const blob=await response.blob();
    if(!blob.size||blob.size>10*1024*1024||/text\/html|application\/json/i.test(blob.type))
      throw Error('File '+(index+1)+' is unavailable or exceeds the 10 MB Editor limit.');
    files.push(new File([blob],path.split('/').pop(),{type:blob.type}));
  }
  return files;
}

// Return only positions to the original composition. Never reconstruct media
// records from a different tab or apply indices to a changed composition.
export function reviewedOrder(entries,positions){
  if(!Array.isArray(positions)||positions.length!==entries.length||
    new Set(positions).size!==entries.length||
    positions.some(i=>!Number.isInteger(i)||i<0||i>=entries.length))return null;
  return positions.map(i=>entries[i]);
}
