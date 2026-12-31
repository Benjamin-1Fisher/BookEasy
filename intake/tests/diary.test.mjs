import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const js=read('diary.js');
const code=js.slice(js.indexOf('const currency='),js.indexOf('function options('));
const {entries,minutes,clock,money}=vm.runInNewContext(code+';({entries,minutes,clock,money})');
const day={from:minutes('09:00'),to:minutes('17:00'),valid:true};
test('Availability uses only complete service windows and exact agorot',()=>{
  const slots=entries(day,{duration:30});
  assert.equal(slots.length,16);assert.equal(slots[0],'09:00');assert.equal(slots.at(-1),'16:30');
  assert.equal(money(slots.length*10000),'1,600 ₪');
  assert.equal(money(entries(day,{duration:45}).length*12725),'1,272.50 ₪');
  assert.equal(entries({...day,to:minutes('09:29')},{duration:30}).length,0);
  assert.equal(clock(minutes('00:15')),'00:15');
});
test('Closed days, incomplete or invalid services have no times',()=>{
  assert.equal(entries(null,{duration:30}).length,0);
  assert.equal(entries({valid:false},{duration:30}).length,0);
  for(const duration of [0,-15,12,15.3,361,null,undefined])assert.equal(entries(day,{duration}).length,0);
  assert.equal(entries(day,null).length,0);
});
test('No sample bookings or appointment actions in the intake',()=>{
  assert.doesNotMatch(js+read('index.html'),/ברבר סטודיו|תספורת גבר|הדגמה|לדוגמה|הוספת תור|data-view/);
  assert.doesNotMatch(js,/localStorage|window\.open|wa\.me|fetch\(|XMLHttpRequest|navigator\.sendBeacon/);
});
test('Two local image inputs never added to FormData, no network upload on selection',()=>{
  const tags=read('index.html').match(/<input [^>]*type="file"[^>]*>/g);
  assert.equal(tags.length,2);
  for(const t of tags){assert.doesNotMatch(t,/\sname=/);assert.match(t,/image\/png,image\/jpeg,image\/webp/);}
  assert.doesNotMatch(read('assets.js'),/window\.open|wa\.me|fetch\(|XMLHttpRequest|navigator\.sendBeacon/);
});
