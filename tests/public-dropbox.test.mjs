import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicDropbox} from '../src/public-dropbox.mjs';
const publicLink='https://www.dropbox.com/scl/fo/fictional-folder?rlkey=fictional';
const env={DROPBOX_APP_SECRET:'fictional-secret',DROPBOX_REFRESH_TOKEN:'fictional-token'};
const file={'.tag':'file',id:'id:fictional',rev:'001',name:'frame.jpg',path_lower:'/private-example/frame.jpg'};
const permissions={resolved_visibility:{'.tag':'public'},allow_download:true,require_password:false};
function mock({visibility='public',password=false,download=true,change=false,redirect=false}={}){
 const calls=[];let stamp=1000;
 const run=createPublicDropbox({now:()=>stamp,accessToken:async()=>{calls.push('oauth');return 'fictional-token'},fetcher:async(url,init)=>{
   assert.equal(init.redirect,'manual');const endpoint=url.split('/2/')[1],b=JSON.parse(init.body);calls.push([endpoint,b]);
   if(redirect)return new Response(null,{status:302});
   if(endpoint==='sharing/get_shared_link_metadata')return Response.json(b.path?{...file,rev:change?'002':file.rev}:{'.tag':'folder',link_permissions:{...permissions,resolved_visibility:{'.tag':visibility},require_password:password,allow_download:download}});
   if(endpoint==='files/list_folder'||endpoint==='files/list_folder/continue')return Response.json({entries:[file,{...file,name:'source.tiff'},{'.tag':'folder',name:'child'}],has_more:endpoint==='files/list_folder',cursor:'fictional-cursor'});
   if(endpoint==='files/get_temporary_link')return Response.json({metadata:file,link:'https://dl.dropboxusercontent.com/fictional'});
   throw Error('unexpected')
 }});
 const req=(endpoint,body)=>run(new Request('https://cardopoli.com/dropbox-api',{method:'POST',body:JSON.stringify({endpoint,body})}),env);
 const list=()=>req('files/list_folder',{path:'',shared_link:{url:publicLink},recursive:false});
 return {calls,req,list,advance:()=>stamp+=301000}
}
test('public folder produces only opaque signed media entries and usable links',async()=>{const m=mock();const r=await m.list();assert.equal(r.status,200);const j=await r.json();assert.equal(j.entries.length,1);assert.equal(j.entries[0].name,'frame.jpg');assert(!JSON.stringify(j).includes('/private-example'));assert(j.entries[0].path_lower.startsWith('gallery:'));assert.equal((await m.req('files/get_temporary_link',{path:j.entries[0].path_lower})).status,200);assert.equal((await m.req('files/list_folder/continue',{cursor:j.cursor})).status,200)});
test('raw paths, unscoped list and raw cursors rejected without provider access',async()=>{const m=mock();for(const [e,b] of [['files/list_folder',{path:'/private'}],['files/get_temporary_link',{path:'id:fictional'}],['files/list_folder/continue',{cursor:'fictional-cursor'}],['files/list_folder',{path:'',shared_link:{url:'https://example.invalid/sh/fictional'}}]])assert.equal((await m.req(e,b)).status,403);assert.equal(m.calls.length,0)});
test('non-public, password and download-disabled shares cannot list',async()=>{for(const options of [{visibility:'team'},{password:true},{download:false}]){const m=mock(options);assert.equal((await m.list()).status,403);assert.equal(m.calls.length,2)}});
test('tampered and expired capabilities are denied without another upstream call',async()=>{const m=mock();const j=await(await m.list()).json();const cap=j.entries[0].path_lower;const before=m.calls.length;assert.equal((await m.req('files/get_temporary_link',{path:cap.slice(0,-4)+'AAAA'})).status,403);m.advance();assert.equal((await m.req('files/get_temporary_link',{path:cap})).status,403);assert.equal(m.calls.length,before)});
test('membership revision change and redirects fail closed',async()=>{const m=mock({change:true});const j=await(await m.list()).json();assert.equal((await m.req('files/get_temporary_link',{path:j.entries[0].path_lower})).status,409);assert(!m.calls.some(c=>Array.isArray(c)&&c[0]==='files/get_temporary_link'));assert.equal((await mock({redirect:true}).list()).status,502)});
