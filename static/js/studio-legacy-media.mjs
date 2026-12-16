// Read existing standalone legacy media without migrating or rewriting the post.
export function legacyMedia(body){
 const out=[];let fence=null,comment=false,offset=0;
 for(const line of body.match(/[^\n]*\n|[^\n]+$/g)||[]){
 const start=offset;offset+=line.length;const clean=line.replace(/\r?\n$/,'');
 const f=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(clean);
 if(f&&!comment){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length&&!f[2].trim())fence=null;continue;}
 if(fence)continue;
 if(comment||clean.includes('<!--')){if(clean.includes('<!--'))comment=true;if(clean.includes('-->'))comment=false;continue;}
 const image=/^ {0,3}!\[([^\]\r\n]*)\]\(([^()\s<>]+)\)[ \t]*$/.exec(clean);
 if(image){out.push({file:image[2],title:image[1],type:'image',start,end:offset,raw:line});continue;}
 const clip=/^ {0,3}\{\{<\s*video\s+src="([^"\r\n]+)"(?:\s+poster="([^"\r\n]+)")?\s*>\}\}[ \t]*$/.exec(clean);
 if(clip)out.push({file:clip[1],poster:clip[2]||'',title:'',type:'video',start,end:offset,raw:line});
 }
 return out;
}
export function replaceLegacy(body,entry,url,valid){
 if(body.slice(entry.start,entry.end)!==entry.raw)throw Error('Source changed; reopen media card.');
 if(!valid(url)||/["\r\n()<>]/.test(url))throw Error('Unsupported replacement address.');
 const raw=entry.type==='video'?entry.raw.replace(/src="[^"]+"/,()=> 'src="'+url+'"'):entry.raw.replace(/\]\([^)]*\)/,()=> ']('+url+')');
 return body.slice(0,entry.start)+raw+body.slice(entry.end);
}
