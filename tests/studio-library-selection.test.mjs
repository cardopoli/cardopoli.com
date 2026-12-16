import test from 'node:test';
import assert from 'node:assert/strict';
import {selection,fileIssue} from '../static/js/studio-library-selection.mjs';
test('library selection persists in click order and deduplicates select all',()=>{const s=selection(),a={path:'/a',name:'a.jpg'},b={path:'/b',name:'b.jpg'};s.toggle(b);s.add(a);s.add(b);assert.deepEqual(s.values(),[b,a]);s.toggle(b);assert.deepEqual(s.values(),[a]);s.clear();assert.deepEqual(s.values(),[]);});
test('library identifies unsupported, empty and oversized files',()=>{assert.equal(fileIssue({name:'a.jpg',size:10}), '');assert.equal(fileIssue({name:'a.jpg',size:10485760}), '');assert.equal(fileIssue({name:'a.jpg',size:10485761}), 'Over 10 MB');assert.equal(fileIssue({name:'a.tif'}),'Unsupported format');assert.equal(fileIssue({name:'a.png',size:0}),'Empty file');});
