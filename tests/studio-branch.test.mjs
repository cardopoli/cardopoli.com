import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
assert.match(read('static/js/studio-editor.mjs'),/branch='main'/);
assert.match(read('static/admin/manage/settings.js'),/branch: 'main'/);
assert.doesNotMatch(read('static/js/studio-editor.mjs'),/branch='studio-development'/);
assert.match(read('static/js/studio-workspace.mjs'),/Tasker mutations are disabled/);
console.log('Production target and sandbox source checks passed');
