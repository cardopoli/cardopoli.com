import assert from 'node:assert/strict';
import {openDemo} from '../static/js/studio-demo.mjs';
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};const d=openDemo(storage);assert.equal(d.list().length,1);const rev=d.save('new','example','');assert.equal(openDemo(storage).read('new').markdown,'example');assert.throws(()=>d.save('new','other','wrong'));assert.equal(d.read('new').revision,rev);
