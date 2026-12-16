import assert from 'node:assert/strict';
import {STATES,waveY,pulseSize} from '../static/js/studio-signal.mjs';
assert.equal(STATES.ready.speed,0);assert.equal(STATES.error.speed,0);
assert(STATES.saving.speed>STATES.editing.speed);
for(let x=0;x<=240;x+=2)for(let j=0;j<6;j++){const y=waveY(x,j,.3,1);assert(Number.isFinite(y));assert(y>=0&&y<=48);}
assert(pulseSize(1,1,.5,.5)>0);
