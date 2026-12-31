const DAY=86400000, TTL=30*DAY, LIMIT=10*1024*1024;
const types={png:'image/png',jpg:'image/jpeg',webp:'image/webp'};
const common={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
const fail=status=>new Response(null,{status,headers:common});
function format(data){
  const b=new Uint8Array(data);
  const at=(n,...v)=>v.every((x,i)=>b[n+i]===x);
  if(b.length<24)return;
  if(at(0,137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82)&&at(b.length-8,73,69,78,68,174,66,96,130))return 'png';
  if(at(0,255,216,255)&&at(b.length-2,255,217))return 'jpg';
  if(at(0,82,73,70,70)&&at(8,87,69,66,80,86,80,56)&&new DataView(data).getUint32(4,true)+8===b.length)return 'webp';
}
// Separate keys by expiration time for bounded, opportunistic cleanup.
async function sweep(bucket,prefix,now){
  const page=await bucket.list({prefix,limit:60});
  const expired=page.objects.filter(o=>Number(o.key.split('/')[1])<=now).map(o=>o.key);
  if(expired.length)await bucket.delete(expired);
}
async function allow(req,bucket,now){
  const period=900000, end=(Math.floor(now/period)+1)*period;
  const ip=req.headers.get('CF-Connecting-IP')||'local';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(end+'/'+ip));
  const key='limits/'+end+'/'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  for(let i=0;i<3;i++){
    const current=await bucket.head(key);
    const count=Number(current?.customMetadata?.count||0);
    if(count>=20)return false;
    const onlyIf=current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'};
    if(await bucket.put(key,String(count+1),{onlyIf,customMetadata:{count:String(count+1)}}))return true;
  }
  return false;
}
async function upload(req,url,bucket,ctx,kind){
  if(req.headers.get('Origin')!==url.origin||req.headers.get('X-BookEasy')!=='basic')return fail(403);
  const size=Number(req.headers.get('Content-Length'));
  if(!Number.isSafeInteger(size)||size<=0||size>LIMIT)return fail(413);
  const type=req.headers.get('Content-Type');
  if(!Object.values(types).includes(type))return fail(415);
  const now=Date.now();
  if(!await allow(req,bucket,now))return fail(429);
  const bytes=await req.arrayBuffer(),ext=format(bytes);
  if(bytes.byteLength!==size||types[ext]!==type)return fail(415);
  const expires=now+TTL;
  const key='images/'+expires+'/'+crypto.randomUUID()+'/'+kind+'.'+ext;
  await bucket.put(key,bytes,{httpMetadata:{contentType:type}});
  for(const prefix of ['images/','limits/'])ctx.waitUntil(sweep(bucket,prefix,now).catch(()=>{}));
  return Response.json({path:'/'+key,expires},{headers:common});
}
export default {
 async fetch(req,env,ctx){
  const url=new URL(req.url),path=url.pathname;
  try{
    const target=path.match(/^\/api\/images\/(logo|background)$/);
    if(target&&req.method==='POST')return await upload(req,url,env.BUCKET,ctx,target[1]);
    if(!['GET','HEAD'].includes(req.method))return fail(405);
    const match=path.match(/^\/images\/(\d{13})\/[0-9a-f-]{36}\/(logo|background)\.(jpg|png|webp)$/);
    const head=req.method==='HEAD';
    if(match){
      if(Number(match[1])<=Date.now())return fail(410);
      const obj=await env.BUCKET[head?'head':'get'](path.slice(1));
      if(!obj)return fail(404);
      return new Response(head?null:obj.body,{headers:{...common,'Content-Type':types[match[3]],
        'Content-Disposition':'inline; filename="bookeasy-'+match[2]+'.'+match[3]+'"',
        'Content-Security-Policy':"default-src 'none'; sandbox; frame-ancestors 'none'"}});
    }
    const file=files[path==='/'?'/index.html':path];
    if(!file)return fail(404);
    const [type,value]=file;
    const body=head?null:type==='font/woff2'?Uint8Array.from(atob(value),c=>c.charCodeAt(0)):value;
    return new Response(body,{headers:{...common,'Content-Type':type}});
  }catch{return fail(503)}
 }
};
