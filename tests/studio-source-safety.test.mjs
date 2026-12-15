import assert from 'node:assert/strict';
import {extractBody,validSource} from '../static/js/studio-editor-core.mjs';
const body='![](a.jpg)\n~~~md\n![](example.jpg)\n~~~\n<!--\n![](hidden.jpg)\n-->\n    ![](code.jpg)\nText\n';
assert.deepEqual(extractBody(body).items.map(i=>i.file),['a.jpg']);
assert.equal(extractBody(body).remainder,body.slice('![](a.jpg)\n'.length));
assert.equal(validSource('%2e%2e/private.jpg'),false);
assert.equal(validSource('a%2fb.jpg'),false);
assert.equal(validSource(' https://example.com/a.jpg'),false);
assert.equal(validSource('Portfolio/a.jpg'),true);
