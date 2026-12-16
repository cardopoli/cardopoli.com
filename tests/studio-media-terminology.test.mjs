import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');import {areas} from '../static/js/studio-navigation.mjs';
const nav=Object.fromEntries(areas);
assert.deepEqual(nav.Workflow[0].slice(0,2),['/studio/tasks?site=cardopoli.com','Tasker']);
assert.deepEqual(nav.Media[0].slice(0,2),['/admin/dropbox-media/','Media Library']);
assert.ok(read('static/admin/manage/index.html').includes('New post from Contact Sheet'));assert.ok(read('src/sheet.js').includes('New post from Contact Sheet'));assert.ok(read('static/js/dropbox-admin-modal.js').includes("getElementById('cp-owner')"));