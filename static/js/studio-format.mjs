// Source-preserving Markdown formatting, with an intentionally small safe preview subset.
export function formatSelection(value,start,end,action){
 const selected=value.slice(start,end),before=value.slice(0,start),after=value.slice(end);
 const pair={bold:['**','**','Bold text'],italic:['*','*','Italic text'],link:['[','](https://example.com)','Link text'],code:['\x60','\x60','Code']}[action];
 if(pair){const inner=selected||pair[2];return {value:before+pair[0]+inner+pair[1]+after,start:start+pair[0].length,end:start+pair[0].length+inner.length};}
 const prefix={heading:'## ',list:'- ',quote:'> '}[action];if(!prefix)throw Error('Unknown format');
 const lineStart=value.lastIndexOf('\n',Math.max(0,start-1))+1,lineEnd=value.indexOf('\n',end),stop=lineEnd<0?value.length:lineEnd;
 const block=value.slice(lineStart,stop).split('\n').map(l=>prefix+l).join('\n');return {value:value.slice(0,lineStart)+block+value.slice(stop),start:lineStart,end:lineStart+block.length};
}
export function previewLines(value){return value.split(/\r?\n/).filter(l=>l.trim()&&!/^<!--more-->$/.test(l.trim())).map(l=>{const h=/^(#{1,6})\s+(.*)$/.exec(l);if(h)return {type:'heading',level:h[1].length,text:h[2]};if(/^[-*]\s+/.test(l))return {type:'list',text:l.slice(2)};if(/^>\s?/.test(l))return {type:'quote',text:l.replace(/^>\s?/,'')};return {type:'paragraph',text:l};});}
