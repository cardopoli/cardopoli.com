import test from 'node:test';
import assert from 'node:assert/strict';
import {publishBlock,githubError} from '../static/js/studio-publish-status.mjs';
test('publish guards explain blocked actions',()=>{assert.equal(publishBlock({title:'Post'}),'');assert.match(publishBlock({title:'Post',transferring:true}),/import/);assert.match(publishBlock({title:'',saving:false}),/title/);assert.match(publishBlock({title:'Post',disabled:true}),/Reopen/);});
test('GitHub error retains useful reason',()=>assert.match(githubError(403,'POST','Resource not accessible'),/Resource not accessible/));
