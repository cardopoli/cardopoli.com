import assert from 'node:assert/strict';
import {fingerprint,prepareRequest,recoverConflict} from '../static/js/project-identity.mjs';
const s={id:'old',choice:'new',title:'Goldie',frames:['/a.jpg','/b.jpg'],cover:'/a.jpg',metadata:{client:'fabric',projects:['commissions']}};
const f=fingerprint(s);s.sentFingerprint=f;s.sentTask='task';
prepareRequest(s,()=> 'unused');assert.equal(s.id,'old');
s.frames.push('/c.jpg');prepareRequest(s,()=> 'new');assert.equal(s.id,'new');assert.equal(s.sentFingerprint,undefined);assert.equal(s.frames.length,3);assert.equal(s.metadata.client,'fabric');
prepareRequest(s,()=> 'unused');assert.equal(s.id,'new');
const before=fingerprint(s);recoverConflict(s,()=> 'recovery');assert.equal(s.id,'recovery');assert.equal(fingerprint(s),before);assert.equal(s.cover,'/a.jpg');
console.log('Project identity tests passed');
