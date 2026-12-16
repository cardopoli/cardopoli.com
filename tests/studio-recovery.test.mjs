import assert from 'node:assert/strict';
import {history,recoveryKey,compatibleRecovery} from '../static/js/studio-recovery.mjs';
const h=history();h.reset('a');h.push('b');h.push('c');assert.equal(h.undo(),'b');assert.equal(h.undo(),'a');assert.equal(h.redo(),'b');h.push('d');assert.equal(h.redo(),null);assert(!compatibleRecovery({version:1,blobSha:'old',snapshot:'x'},'new'));assert(recoveryKey('test').includes('development'));console.log('Recovery fixtures passed');
