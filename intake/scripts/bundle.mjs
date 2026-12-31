import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
const types = {html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml', woff2:'font/woff2', txt:'text/plain'};
const files = {};
for (const name of readdirSync('public',{recursive:true}).sort()){
  if (name==='fonts') continue;
  const ext=name.split('.').pop();
  if (!Object.hasOwn(types,ext)) throw Error(name);
  const binary=ext==='woff2';
  files['/'+name]=[types[ext]+(binary?'':'; charset=utf-8'),readFileSync('public/'+name,binary?'base64':'utf8')];
}
writeFileSync('dist/server/index.js','const files='+JSON.stringify(files)+';\n'+readFileSync('worker/index.js','utf8'));
