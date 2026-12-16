import assert from 'node:assert/strict';
import {splitPost,mediaList,field,serialize,normalise,extractBody,validSource} from '../static/js/studio-editor-core.mjs';
const s=splitPost('---\ntitle: Old\ncredits:\n  - role: Client\n    name: Test\nproject_media:\n  - file: 01.jpg\n    url: ""\n    title: Test\n---\n\n![](02.jpg)\n\nText\n');
assert.equal(mediaList(s.fm)[0].file,'01.jpg');
assert.equal(field(s.fm,'title'),'Old');
assert.equal(extractBody(s.body).items[0].file,'02.jpg');
const next=serialize(s,{fields:{title:'New'},media:mediaList(s.fm)});
assert(next.includes('credits:\n  - role: Client\n    name: Test'));
assert.equal(splitPost(next).body,s.body);
assert.equal(normalise('https://www.dropbox.com/scl/fi/test/video.mp4?rlkey=test&dl=0'),'https://www.dropbox.com/scl/fi/test/video.mp4?rlkey=test&raw=1');
assert.equal(normalise('https://example.com/dropbox.com/video.mp4?dl=0'),'https://example.com/dropbox.com/video.mp4?dl=0');
assert(!validSource('javascript:alert(1)'));assert(!validSource('../x.jpg'));
console.log('Studio editor core passed');

const posterPost=splitPost('---\nproject_media:\n  - file: clip.mp4\n    poster: still.jpg\n---\n');assert.equal(mediaList(posterPost.fm)[0].poster,'still.jpg');assert.equal(mediaList(splitPost(serialize(posterPost,{media:mediaList(posterPost.fm)})).fm)[0].poster,'still.jpg');
