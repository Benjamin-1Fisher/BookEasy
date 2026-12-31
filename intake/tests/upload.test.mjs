import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {MemoryBucket} from '../scripts/bucket.mjs';
const root='https://bookeasy.example';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=','base64');
const headers={'Content-Length':String(png.length),'Content-Type':'image/png','Origin':root,'X-BookEasy':'basic'};
const upload=(extra={})=>({method:'POST',body:png,headers:{...headers,...extra}});
function fixture(){
 const env={BUCKET:new MemoryBucket()};
 return (path,opts)=>worker.fetch(new Request(root+path,opts),env,{waitUntil:()=>{}});
}
test('upload and retrieve two distinct links without a login',async()=>{
 const request=fixture();
 const paths=new Set();
 for(const name of ['logo','background']){
   const res=await request('/api/images/'+name,upload());assert.equal(res.status,200);
   const {path,expires}=await res.json();paths.add(path);
   assert.ok(path.endsWith('/'+name+'.png'));assert.ok(expires>Date.now()+29*86400000);
   const result=await request(path);
   assert.equal(result.headers.get('content-type'),'image/png');
   assert.deepEqual(Buffer.from(await result.arrayBuffer()),png);
   assert.equal((await request(path.replace(String(expires),'1000000000000'))).status,410);
   assert.equal((await request(path.replace(/[\da-f-]{36}/,crypto.randomUUID()))).status,404);
 }
 assert.equal(paths.size,2);
});
test('protect uploads against bad inputs, cross-origin writes and bursts',async()=>{
 const request=fixture(), post=h=>request('/api/images/logo',upload(h));
 assert.equal((await post({Origin:'https://other.example'})).status,403);
 assert.equal((await post({'Content-Length':'10485761'})).status,413);
 assert.equal((await post({'Content-Type':'image/jpeg'})).status,415);
 assert.equal((await post({'Content-Type':'text/html'})).status,415);
 assert.equal((await request('/images/')).status,404);
 for(let i=0;i<19;i++)assert.equal((await post()).status,200);
 assert.equal((await post()).status,429);
});
