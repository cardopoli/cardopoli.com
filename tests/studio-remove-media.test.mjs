import test from 'node:test';
import assert from 'node:assert/strict';
import {removeReference} from '../static/js/studio-remove-media.mjs';
import {firstCover} from '../static/js/studio-sequence.mjs';
test('remove newly added media by identity without mutating original list',()=>{const a={file:'a.jpg'},b={file:'b.jpg'},c={file:'c.jpg'};const items=[a,b,c];assert.deepEqual(removeReference(items,b),[a,c]);assert.deepEqual(items,[a,b,c]);assert.equal(removeReference(items,{file:'b.jpg'}),null);});
test('removing cover promotes next image and last removal clears cover',()=>{const a={file:'a.jpg'},b={file:'b.jpg'};assert.equal(firstCover(removeReference([a,b],a)),'b.jpg');assert.equal(firstCover(removeReference([a],a)),'');});
