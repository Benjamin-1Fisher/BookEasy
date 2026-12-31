import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/form.js', import.meta.url),'utf8');
function element(){
 return {children:[], textContent:'', append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},querySelector(){return null}};
}
function fixture(){
 const map=new Map(['#business','#team','#review','#people','#amount','#worker-count','#receipt-lines'].map(key=>[key,element()]));
 const document={querySelector:k=>map.get(k),createElement:element};
 const ctx=vm.createContext({document});
 vm.runInContext(source.slice(0,source.indexOf('function service(')),ctx);
 return {map, setWorkers(names){
  map.get('#people').children=names.map(name=>({querySelector:k=>k==='.name'?{value:name}:null}));
  vm.runInContext('updateReceipt()',ctx);
  return {rows:map.get('#receipt-lines').children.map(row=>row.children.map(node=>node.textContent)),total:map.get('#amount').textContent,count:map.get('#worker-count').textContent};
 }};
}
test('receipt shows each worker, sums live and reindexes on removal',()=>{
 const f=fixture();
 assert.deepEqual(f.setWorkers(['']),{rows:[['עובד 1','49 ₪']],total:'49 ₪',count:'עובד אחד'});
 assert.deepEqual(f.setWorkers(['דניאל','נועם','']),{rows:[['עובד 1 · דניאל','49 ₪'],['עובד 2 · נועם','20 ₪'],['עובד 3','20 ₪']],total:'89 ₪',count:'3 עובדים'});
 assert.deepEqual(f.setWorkers(['נועם','']),{rows:[['עובד 1 · נועם','49 ₪'],['עובד 2','20 ₪']],total:'69 ₪',count:'2 עובדים'});
 assert.equal(f.setWorkers(['נועם']).total,'49 ₪');
});
