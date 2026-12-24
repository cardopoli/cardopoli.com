import test from 'node:test';import assert from 'node:assert/strict';
import {addToPost,alreadyOn} from '../static/js/tasker-apply.mjs';
const post='---\ntitle: "X"\nproject_media: [{"file":"01.jpg","url":"","title":"a"}]\n---\n\nText\n';
test('Apply adds Portfolio photos to the end of the post list, once',()=>{
  const r=addToPost(post,['x-1.jpg','x-2.jpg']);
  assert.equal(r.added,2);
  assert.match(r.text,/project_media: \[\{"file":"01.jpg","url":"","title":"a"\},\{"file":"Portfolio\/x-1.jpg","url":"","title":""\},\{"file":"Portfolio\/x-2.jpg","url":"","title":""\}\]\n---\n\nText\n$/);
  assert.equal(addToPost(r.text,['x-1.jpg']).added,0);
});
test('Apply adds a list to a post without one, and refuses a list it cannot read',()=>{
  const r=addToPost('---\ntitle: "X"\n---\nBody',['y.jpg']);
  assert.equal(r.text,'---\ntitle: "X"\nproject_media: [{"file":"Portfolio/y.jpg","url":"","title":""}]\n---\nBody');
  assert.throws(()=>addToPost('---\nproject_media: [oops\n---\n',['y.jpg']),/usual form/);
});
test('Apply spots photos already on the post by their original name',()=>{
  const text='project_media: [{"file":"Portfolio/unit-london-add-01-_DSC7922.jpg"},{"file":"Portfolio/unit-london-add-15-Unit-Interiors-Exhibition0085.jpg"}]';
  assert.deepEqual(alreadyOn(text,['/a/_DSC7922.jpg','/a/_DSC0001.jpg','/a/Unit Interiors + Exhibition0085.jpg']),['/a/_DSC7922.jpg','/a/Unit Interiors + Exhibition0085.jpg']);
});
