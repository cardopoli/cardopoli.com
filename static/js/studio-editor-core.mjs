// Pilot: conservative YAML editing. Unknown fields and untouched body bytes survive.
export function splitPost(text){
 const m=/^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))([\s\S]*)$/.exec(text);
 if(!m)throw Error('Unsupported front matter. Open in Sveltia instead.');
 return {start:m[1],fm:m[2],end:m[3],body:m[4]};
}
function range(fm,key){
 const lines=fm.split(/\r?\n/),i=lines.findIndex(l=>l.startsWith(key+':'));
 if(i<0)return {lines,i,j:i};
 let j=i+1;while(j<lines.length&&(/^\s/.test(lines[j])||/^-\s/.test(lines[j])))j++;
 return {lines,i,j};
}
export function scalar(s){
 s=s.trim();if(!s)return '';
 if(s.startsWith('"'))return JSON.parse(s);
 if(s.startsWith("'")&&s.endsWith("'"))return s.slice(1,-1).replace(/''/g,"'");
 if(/^[|>&*!{]/.test(s))throw Error('Unsupported YAML value; use Sveltia.');
 return s;
}
export function field(fm,key){const {lines,i}=range(fm,key);return i<0?'':scalar(lines[i].slice(key.length+1));}
export function setField(fm,key,value){
 const {lines,i,j}=range(fm,key),line=key+': '+JSON.stringify(value);
 if(i<0)lines.push(line);else lines.splice(i,j-i,line);
 return lines.join('\n');
}
export function mediaList(fm){
 const {lines,i,j}=range(fm,'project_media');if(i<0)return [];
 const head=lines[i].slice('project_media:'.length).trim();
 let out=[];
 if(head){try{out=JSON.parse(head);}catch{throw Error('Complex media format; use Sveltia.');}}
 else {let item;for(const line of lines.slice(i+1,j)){
  const m=/^\s*(-\s+)?(file|url|title|poster):\s*(.*)$/.exec(line);
  if(!m)throw Error('Complex media entry; use Sveltia.');
  if(m[1]){item={};out.push(item);}if(!item||Object.hasOwn(item,m[2]))throw Error('Invalid media entry');item[m[2]]=scalar(m[3]);
 }}
 if(!Array.isArray(out)||out.some(x=>!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['file','url','title','poster'].includes(k))||Object.values(x).some(v=>typeof v!=='string')))throw Error('Unsupported media properties; use Sveltia.');
 return out;
}
export const source=x=>x.file||x.url||'';
export function validSource(s){
 if(typeof s!=='string'||!s.trim()||s!==s.trim()||/[\x00-\x1f\\]/.test(s)||s.startsWith('//'))return false;
 if(/^[a-z][a-z0-9+.-]*:/i.test(s)){try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
 return !s.split('/').some(p=>{try{const v=decodeURIComponent(p);return v==='..'||v==='.'||/[\\/\x00-\x1f]/.test(v);}catch{return true;}});
}
export function normalise(s){if(!validSource(s))throw Error('Invalid media address');if(!/^https?:/i.test(s))return s;const u=new URL(s);
 if(u.protocol==='https:'&&['www.dropbox.com','dropbox.com','dl.dropbox.com'].includes(u.hostname)&&/\.(jpe?g|png|gif|webp|avif|mp4|webm|m4v|ogv|mp3|wav|ogg|m4a|flac|pdf)$/i.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return u.href;}return s;
}
export function kind(s){const p=s.split(/[?#]/)[0];return /\.(jpe?g|png|gif|webp|avif)$/i.test(p)?'image':/\.(mp4|webm|m4v|ogv)$/i.test(p)?'video':/\.(mp3|wav|ogg|m4a|flac)$/i.test(p)?'audio':/\.pdf$/i.test(p)?'pdf':'link';}
export function extractBody(body){
 const items=[];let fence=null,comment=false,remainder='';
 for(const line of body.match(/[^\n]*\n|[^\n]+$/g)||[]){
  const clean=line.replace(/\r?\n$/,'');const f=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(clean);
  if(f&&!comment){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length&&!f[2].trim())fence=null;remainder+=line;continue;}
  if(fence||comment||clean.includes('<!--')){if(!fence){if(clean.includes('<!--'))comment=true;if(clean.includes('-->'))comment=false;}remainder+=line;continue;}
  const m=/^ {0,3}!\[([^\]\r\n]*)\]\(([^()\s<>]+)\)[ \t]*$/.exec(clean);
  if(m&&validSource(m[2])&&kind(m[2])==='image'){items.push({file:m[2],url:'',title:m[1]});continue;}
  remainder+=line;
 }
 return {items,remainder};
}
export function serialize(original,changes){
 let fm=original.fm;
 for(const [key,value] of Object.entries(changes.fields||{}))fm=setField(fm,key,value);
 if(changes.media!==undefined)fm=setField(fm,'project_media',changes.media);
 return original.start+fm+original.end+(changes.body===undefined?original.body:changes.body);
}

// Only offer editing when the existing tag list can be represented losslessly.
export function tagText(fm) {
 const {lines,i,j}=range(fm,'tags');
 if(i<0)return '';
 try {
  const head=lines[i].slice(5).trim();
  if(head && j!==i+1)return null;
  const tags=head?JSON.parse(head):lines.slice(i+1,j).map(line=>{
   const m=/^\s*-\s+(.+)$/.exec(line);
   if(!m||/[#:\[\]{}]/.test(m[1]))throw Error();
   return scalar(m[1]);
  });
  if(!Array.isArray(tags)||tags.some(t=>typeof t!=='string'||!t.trim()||/[,\r\n]/.test(t)))return null;
  return tags.join(', ');
 }catch{return null;}
}
export function tagChanges(initial,value){
 if(initial===null||initial===value)return {};
 return {tags:[...new Set(value.split(',').map(t=>t.trim()).filter(Boolean))]};
}
