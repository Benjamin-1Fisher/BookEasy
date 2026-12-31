import http from 'node:http';
import {readFileSync} from 'node:fs';
import {MemoryBucket} from './bucket.mjs';
import worker from '../dist/server/index.js';
const env={BUCKET:new MemoryBucket()};
const port=Number(process.env.PORT)||Number(process.argv[process.argv.indexOf('--port')+1])||4173;
http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+req.headers.host);
    if(url.pathname==='/tests/ui.html'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(readFileSync('tests/ui.html'));return;
    }
    const buffers=[];for await(const b of req)buffers.push(b);
    const request=new Request(url,{method:req.method,headers:req.headers,body:buffers.length?Buffer.concat(buffers):undefined});
    const response=await worker.fetch(request,env,{waitUntil:()=>{}});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(err){console.error(err.message);res.writeHead(500);res.end()}
}).listen(port,'127.0.0.1');
