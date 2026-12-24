import {splitPost,mediaList,field,validSource,source,kind,serialize} from './studio-editor-core.mjs';
import {sequence,consolidate,firstCover} from './studio-sequence.mjs';
export function planAssets(records,tree){
 const blobs=new Map(tree.filter(x=>x.type==='blob').map(x=>[x.path,x]));
 const target=records[0].path.slice(0,-'index.md'.length),copies=[],claims=new Map();
 const remap=(record,ref)=>{
 if(!ref||/^https?:\/\//i.test(ref)||ref.startsWith('/'))return ref;
 if(!/^[^?#\\]+$/.test(ref)||ref.split('/').some(x=>!x||x==='.'||x==='..'||/%/.test(x)))throw Error('Unsupported local media address: '+ref);
 const from=record.path.slice(0,-'index.md'.length),blob=blobs.get(from+ref);
 // 100755 is an ordinary file with the executable flag (some uploads set it); for media it means nothing.
 if(blob&&blob.mode!=='100644'&&blob.mode!=='100755')throw Error('Unsupported media file mode: '+ref);
 const out=blob&&from!==target?'merged-media/'+record.slug+'/'+ref:ref;
 const destination=target+out,existing=blobs.get(destination),key=blob?'git:'+blob.sha:'library:'+ref;
 if(existing&&(!blob||existing.sha!==blob.sha))throw Error('Media name collision: '+out);
 if(claims.has(out)&&claims.get(out)!==key)throw Error('Media name collision: '+out);
 claims.set(out,key);
 if(blob&&from!==target&&!existing&&!copies.some(x=>x.path===destination))copies.push({path:destination,mode:'100644',type:'blob',sha:blob.sha});
 return out;
 };
 return {remap,copies};
}
export function prepareMerge(records,tree){
 if(records.length<2||new Set(records.map(r=>r.path)).size!==records.length)throw Error('Choose at least two different posts.');
 if(records.some(r=>!/^content\/work\/[a-z0-9_-]+\/index\.md$/.test(r.path)))throw Error('Only standard Work posts can be merged.');
 const {remap,copies}=planAssets(records,tree),items=[],bodies=[];
 for(const r of records){
 const p=splitPost(r.text);
 if(field(p.fm,'book_reader')||field(p.fm,'merged_into'))throw Error('Special book or previously merged posts require manual review.');
 const joined=consolidate(sequence(mediaList(p.fm),p.body,field(p.fm,'media_in_gallery')==='true'),p.body);
 // Do not move arbitrary relative embeds or links without a reliable resource rewrite.
 if(/(?:\]\(<?(?!https?:\/\/|\/|#|mailto:|tel:)[^\s)>]+|(?:src|href|poster)\s*=\s*["'](?!https?:\/\/|\/|#|mailto:|tel:)[^"']+|\{\{[<%][\s\S]*?(?:src|poster)\s*=)/i.test(joined.body))throw Error('Unsupported relative link or embed in '+r.slug+'; merge manually.');
 for(const item of joined.items){const m={...item};for(const k of ['file','url','poster'])if(m[k]){if(!validSource(m[k]))throw Error('Invalid media reference in '+r.slug);m[k]=remap(r,m[k]);}items.push(m);}
 const cover=field(p.fm,'cover');if(cover&&!validSource(cover))throw Error('Invalid cover in '+r.slug);
 if(r===records[0]&&cover)remap(r,cover);
 if(r!==records[0]&&cover&&!joined.items.some(x=>source(x)===cover||x.poster===cover)&&kind(cover)==='image')items.push({file:remap(r,cover),url:'',title:''});
 bodies.push(joined.body);
 }
 const main=splitPost(records[0].text),cover=field(main.fm,'cover')||firstCover(items);
 return {main,items,body:bodies.join('\n\n'),cover,copies};
}
