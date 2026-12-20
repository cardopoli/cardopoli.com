import test from 'node:test';
import assert from 'node:assert/strict';
import {alert} from '../src/inbox.js';
const text='name: "Test"\nemail: "reader@example.com"\nneeds: ["Photo"]';
test('shared lead sends structured alert without caller address override',async()=>{let p;await alert({WEBSITE_MAIL:{available:async()=>true,sendLead:async m=>{p=m;return {accepted:true}}}},'/test/lead.md',text,'start');assert.match(p.subject,/New lead/);assert.equal(p.replyTo,'reader@example.com');assert.equal(p.to,undefined);assert.match(p.idempotencyKey,/^lead-[0-9a-f]{64}$/)});
test('existing local notification works before shared provider readiness',async()=>{let n=0;await alert({WEBSITE_MAIL:{available:async()=>false},ALERT_TO:'owner@example.com',EMAIL:{send:async()=>n++}},'/test/lead.md',text,'start');assert.equal(n,1)});
test('no fallback after ambiguous shared delivery',async()=>{let local=0;await alert({WEBSITE_MAIL:{available:async()=>true,sendLead:async()=>{throw Error('ambiguous')}},ALERT_TO:'owner@example.com',EMAIL:{send:async()=>local++}},'/test/lead.md',text,'start');assert.equal(local,0)});
