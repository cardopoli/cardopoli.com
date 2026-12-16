import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shared=read('static/css/studio-terminal.css'),pub=read('static/css/cardopoli.css');
for(const token of ['--cp-paper:#090909','--cp-ink:#ff6b1a','--cp-dim:#df985f','--cp-soft:#22140d','--cp-accent:#ff6b1a']){
 assert(pub.includes(token),token+' absent from public CSS');
 assert(shared.includes(token),token+' absent from Studio CSS');
}
assert(shared.includes('/fonts/VT323-Regular.ttf'));
for(const page of ['static/admin/editor/index.html','static/admin/workspace/index.html'])assert(read(page).includes('/css/studio-terminal.css'));
for(const css of ['static/css/studio-editor.css','static/css/studio-workspace.css'])assert(!read(css).includes('#b6f5a8'));
console.log('Terminal identity source checks passed');
