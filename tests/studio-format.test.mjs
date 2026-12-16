import assert from 'node:assert/strict';
import {formatSelection as f,previewLines as p} from '../static/js/studio-format.mjs';
assert.equal(f('abc',0,3,'bold').value,'**abc**');assert.equal(f('one\ntwo',0,7,'list').value,'- one\n- two');assert.equal(p('## Hello')[0].level,2);assert.equal(p('<script>alert(1)</script>')[0].text,'<script>alert(1)</script>');console.log('Formatting fixtures passed');
