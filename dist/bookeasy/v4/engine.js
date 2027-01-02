// Private KAV demo. One tab, one salon across all three plans. No customer data.
(() => {
const key='kav.bookeasy.sample.4';
const team=['דניאל','נועם'];
const faces=['daniel','noam'].map(x=>'/bookeasy/sandbox/staff-'+x+'.webp');
const days=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
const pad=n=>String(n).padStart(2,'0');
const hm=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(-2));
// Use numeric parts so the date key does not depend on locale punctuation.
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const local=()=>{
 const {year,month,day,hour,minute}=Object.fromEntries(clock.formatToParts(new Date()).map(p=>[p.type,p.value]));
 return year+'-'+month+'-'+day+' '+hour+':'+minute;
};
const today=()=>local().slice(0,10);
const instant=d=>new Date(d+'T12:00:00Z');
const weekday=d=>instant(d).getUTCDay();
const shift=(d,n)=>new Date(instant(d).getTime()+86400000*n).toISOString().slice(0,10);
const fmt=d=>days[weekday(d)]+' '+Number(d.slice(-2))+'/'+Number(d.slice(5,7));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const tier=document.querySelector('.be-join').dataset.tier;
const entry='/b/'+tier+'/';
const q=new URLSearchParams(location.search);
const plan=['basic','plus','premium'].includes(q.get('demo'))?q.get('demo'):tier;
const back=new URLSearchParams({demo:plan});
if(/^[1-9]\d*$/.test(q.get('staff')))back.set('staff',q.get('staff'));
const url=(manage=false)=>entry+'?'+back+(manage?'&manage=1':'');
const logo='/bookeasy/kav.svg';
const draft=()=>({
 name:'קו • מספרה',icon:logo, tone:'', title:'תספורת בקצב שלכם',
 services:[
 {name:'תספורת',price:85,min:30,staff:[0,1],desc:'דירוג, עבודה במספריים ועיצוב לסיום'},
 {name:'עיצוב זקן',price:45,min:15,staff:[0],desc:'סידור השפם וגימור קו הלחיים והצוואר'},
 {name:'צביעת שיער',price:180,min:75,staff:[1],desc:'התאמת גוון, צביעה ושטיפה'}
 ],
 hours:team.map((_,i)=>days.map((_,j)=>j===6?null:[540+i*60,j===5?810:1080])),
 added:[],statuses:{},wait:[],last:''
});
function read(){try{return JSON.parse(sessionStorage.getItem(key))||draft()}catch{return draft()}}
let db=read();
function save(){try{sessionStorage.setItem(key,JSON.stringify(db));return true}catch{return false}}
const assignments=i=>db.services.flatMap((s,j)=>s.staff.includes(i)?[j]:[]);
const names=['אופיר','גל','תומר','בר','דניאלה','דור','איתי','אורי','רוני','עומר','ליאור','דנה','יובל','אלון','גיא','אילן'];
function records(d){
 const rows=[];
 const day=weekday(d);
 if(day!==6)team.forEach((_,i)=>{
   const starts=i?[600,675,780,870,945,1035]:[540,615,705,750,840,930,1020];
   starts.forEach((start,j)=>{
     const s=i?[0,2,0,0,2,0][j]:[0,1,0,0,1,0,1][j];
     const sample=draft().services[s];
     if(day===5&&start+sample.min>810)return;
     const id=d+'-'+i+'-'+start;
     const status=(j===3&&i===1)?'cancelled':d+' '+hm(start+sample.min)<=local()?'completed':'confirmed';
     rows.push({id,d,i,start,s,min:sample.min,price:sample.price,name:sample.name,client:names[(day+i*7+j)%names.length],status});
   });
 });
 return [...rows,...db.added.filter(r=>r.d===d)].map(r=>({...r,status:db.statuses[r.id]||r.status})).sort((a,b)=>a.start-b.start);
}
function slots(d,i,s,rows=records(d)){
 const hours=db.hours[i]?.[weekday(d)], service=db.services[s];
 if(!hours||!service?.staff.includes(i)||d<today())return [];
 const result=[], now=local();
 for(let t=hours[0];t+service.min<=hours[1];t+=15){
   if(d+' '+hm(t)<=now)continue;
   if(!rows.some(r=>r.i===i&&r.status!=='cancelled'&&t<r.start+r.min&&r.start<t+service.min))result.push(t);
 }
 return result;
}
const tariff=s=>`<bdi>${s.price} ₪</bdi> · ${s.min} דקות`;
const person=i=>`<img class="person" width="46" height="46" src="${faces[i]}" alt="">${team[i]}`;
const ctx=window.Kav={db,team,faces,days,pad,hm,minutes,local,today,weekday,shift,fmt,esc,tier,entry,plan,url,logo,draft,save,assignments,records,slots,tariff,person};
ctx.bundle=b=>{
 const biz=b.business;
 if(db.icon!==logo)biz.logo=db.icon;
 biz.name=db.name;
 if(db.title!==draft().title||tier==='basic')biz.coverTitle=biz.title=db.title;
 if(tier==='basic')biz.description='בחרו ספר, שירות ושעה פנויה.';
 const tones={teal:'#155453',blue:'#27496a',rose:'#80394b'};
 if(tones[db.tone])biz.color=biz.accent=tones[db.tone];
 b.services=db.services.map((s,j)=>({businessId:biz.id,id:biz.id+'_s'+j,name:s.name,description:s.desc,price:s.price,durationMinutes:s.min,isActive:true}));
 b.availabilityRules=days.map((_,j)=>{
  const open=db.hours.map(h=>h[j]).filter(Boolean);
  return {dayOfWeek:j,isActive:!!open.length,startTime:open.length?hm(Math.min(...open.map(h=>h[0]))):'00:00',endTime:open.length?hm(Math.max(...open.map(h=>h[1]))):'00:00'};
 });
 return b;
};
document.documentElement.dataset.kav=tier;
document.documentElement.dataset.tone=db.tone;
addEventListener('pageshow',e=>{if(e.persisted&&JSON.stringify(read())!==JSON.stringify(db))location.reload()});
})();
