import assert from 'node:assert/strict';
import {previewRoute as r} from '../src/studio-preview-guard.mjs';
assert.equal(r('GET','/admin/editor/','localhost'),200);
assert.equal(r('GET','/studio/tasks','localhost'),403);
assert.equal(r('POST','/admin/editor/','localhost'),405);
assert.equal(r('GET','/admin/editor/','cardopoli.com'),503);
assert.equal(r('GET','/admin/dropbox-picker-api','localhost'),403);
