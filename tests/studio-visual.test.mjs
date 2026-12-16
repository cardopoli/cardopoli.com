import assert from 'node:assert/strict';
import {blocks,joinBlocks,visualUpdate,escapeText} from '../static/js/studio-visual-core.mjs';
const md='Hello **world**\n\n![](a.jpg)\n\n{{< video "x" >}}\n\n## Heading\n\n<!--more-->\n';
let b=blocks(md);assert.equal(joinBlocks(b),md);assert.equal(b[0].editable,true);assert.equal(b[2].editable,false);assert.equal(b[4].editable,false);assert.throws(()=>visualUpdate(b,2,'bad'));b=visualUpdate(b,0,'Changed');assert.equal(joinBlocks(b),md.replace('Hello **world**','Changed'));assert.equal(escapeText('<script>'), '\\<script\\>');assert.equal(joinBlocks(blocks('')), '');
