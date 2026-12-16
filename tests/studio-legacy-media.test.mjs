import assert from 'node:assert/strict';
import {legacyMedia,replaceLegacy} from '../static/js/studio-legacy-media.mjs';
const src='{{< video src="01.mp4" poster="cover.jpg" >}}\n\n![](02.jpg)\n\n~~~\n{{< video src="example.mp4" >}}\n~~~\n';
const items=legacyMedia(src);assert.equal(items.length,2);assert.equal(items[0].poster,'cover.jpg');assert.equal(items[0].type,'video');
const updated=replaceLegacy(src,items[0],'https://example.com/film.mp4',()=>true);
assert.equal(updated,src.replace('01.mp4','https://example.com/film.mp4'));
assert.throws(()=>replaceLegacy('changed',items[0],'x.mp4',()=>true));
