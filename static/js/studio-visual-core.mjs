// Conservative visual text blocks: preserve unsupported Markdown as immutable source blocks.
export function blocks(source){
 const parts=source.split(/(\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*)/);return parts.map((raw,i)=>({raw,editable:i%2===0&&safeBlock(raw)}));
}
function safeBlock(s){
 if(!s.trim())return true;
 // Only an explicitly supported subset; multiline code, HTML, shortcodes, images,
 // tables, links with nested syntax and custom markup remain byte-for-byte source.
 if(/[<>{}\[\]\\\x60|~]/.test(s)||/^\s{4}|\t|^\s*[-+*]\s|^\s*\d+[.)]\s|^\s*>|^---|^===/m.test(s))return false;
 return !s.includes('\n')&&!s.includes('\r')&&(!s.includes('*')||/^(?:[^*]|\*\*[^*\n]+\*\*|\*[^*\n]+\*)+$/.test(s));
}
export function joinBlocks(parts){return parts.map(p=>p.raw).join('');}
export function escapeText(s){return s.replace(/[\\*_\[\]\x60<>]/g,'\\$&').replace(/\r?\n/g,' ');}
export function visualUpdate(parts,index,raw){if(!parts[index]?.editable)throw Error('Protected source block');return parts.map((p,i)=>i===index?{...p,raw}:p);}
