import assert from 'node:assert/strict';
import {allowedPath,createPicker} from '../src/dropbox-picker-core.mjs';
const root='/03_PROJECTS/ZZ_Websites/Cardopoli.com/Photos';
assert(allowedPath(root));assert(allowedPath(root+'/a.jpg'));assert(allowedPath(''));assert(allowedPath(root+'x/a.jpg'));assert(!allowedPath(root+'/../secret'));assert(allowedPath('/04_CLIENTS/a.jpg'));assert(!allowedPath('relative.jpg'));assert(!allowedPath('/bad//file.jpg'));
const env={INBOX_REFRESH_TOKEN:'fixture'};
let calls=[];
const picker=createPicker({isOwner:async r=>r.headers.get('cookie')==='fixture',accessToken:async()=> 'fixture',fetcher:async(u,o)=>{calls.push(u);if(u.endsWith('/list_folder'))return Response.json({entries:[{'.tag':'file',name:'a.jpg',path_display:root+'/a.jpg',size:3},{'.tag':'file',name:'a.tiff',path_display:root+'/a.tiff',size:3},{'.tag':'file',name:'secret.jpg',path_display:'/invalid/../secret.jpg',size:3}],has_more:false});if(u.endsWith('/get_metadata'))return Response.json({'.tag':'file',name:'a.jpg',path_display:root+'/a.jpg',size:3,rev:'1'});if(u.endsWith('/download'))return new Response('abc',{headers:{'dropbox-api-result':JSON.stringify({rev:'1',size:3})}});throw Error('unexpected endpoint');}});
async function req(action,p,owner=true,method='GET'){const u=new URL('https://cardopoli.test/admin/dropbox-picker-api');u.searchParams.set('do',action);if(p!==undefined)u.searchParams.set('p',p);return picker(new Request(u,{method,headers:owner?{cookie:'fixture'}:{}}),env,u);}
assert.equal((await req('list',root,false)).status,403);assert.equal(calls.length,0);
assert.equal((await req('list',root,true,'POST')).status,405);
assert.equal((await req('list','/04_CLIENTS/../private')).status,400);
assert.equal((await req('download',root+'/a.tiff')).status,415);
assert.equal(calls.length,0);
const rootList=await req('list','');assert.equal(rootList.status,200);const list=await req('list',root);assert.equal(list.status,200);assert.equal((await list.json()).entries.length,1);assert.equal(list.headers.get('cache-control'),'private, no-store');
const file=await req('download',root+'/a.jpg');assert.equal(file.status,200);assert.equal(await file.text(),'abc');assert.match(file.headers.get('content-disposition'),/attachment/);
console.log('Dropbox picker mock tests passed');
