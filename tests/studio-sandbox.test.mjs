import assert from 'node:assert/strict';
import {initial,apply} from '../static/js/studio-sandbox-core.mjs';
let s=initial();const original=JSON.stringify(s);let c=apply(s,{type:'client',id:'c',name:'Test client'});assert.equal(JSON.stringify(s),original);
c=apply(c,{type:'project',id:'p',name:'Test project',client:'c'});c=apply(c,{type:'archive-project',id:'p'});assert.equal(c.projects[0].status,'archived');c=apply(c,{type:'restore-project',id:'p'});assert.equal(c.projects[0].status,'active');
c=apply(c,{type:'task',id:'t',name:'Test'});assert.throws(()=>apply(c,{type:'transition',id:'t',status:'completed'}));for(const status of ['reviewed','approved','completed'])c=apply(c,{type:'transition',id:'t',status});assert.equal(c.tasks[0].status,'completed');assert.throws(()=>apply(c,{type:'media',id:'m',name:'test.tiff'}));c=apply(c,{type:'media',id:'m',name:'test.jpg'});c=apply(c,{type:'select',id:'m'});assert.equal(c.media[0].selected,true);
