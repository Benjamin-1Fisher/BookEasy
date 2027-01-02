// Manager demo only. No network, customer fields, real payments or persistence.
const {today,shift,hm,local,team,pad,records,esc}=window.Kav;
const sheet=document.createElement('link');
sheet.rel='stylesheet';
sheet.href=new URL('income.css?v=14',import.meta.url);
document.head.append(sheet);
const months='ינואר פברואר מרץ אפריל מאי יוני יולי אוגוסט ספטמבר אוקטובר נובמבר דצמבר'.split(' ');
const money=value=>'<bdi>'+value.toLocaleString('he-IL')+' ₪</bdi>';
const total=rows=>rows.reduce((a,r)=>a+r.amount,0);
const statuses={paid:'שולם',expected:'צפוי',unpaid:'ללא תשלום מתועד'};
const short=d=>Number(d.slice(-2))+'/'+Number(d.slice(5,7));

function ledger(year,now){
 const cutoff=shift(now.slice(0,10),55);
 const rows=[];
 function add(r,day,kind,amount,paidAt='',label=''){
   rows.push({day,booking:r.d,month:+day.slice(5,7),i:r.i,time:hm(r.start),service:r.name,price:r.price,paidAt,amount,kind,label});
 }
 for(let day=year+'-01-01';day<=cutoff&&day.startsWith(year+'-');day=shift(day,1)){
   for(const r of records(day)){
     const {initial,paid}=Kav.paymentState(r);
     if(initial)add(r,day,'paid',initial.amount,initial.paidAt);
     if(paid||r.status==='cancelled'||!r.price)continue;
     const kind=r.status==='completed'||day+' '+hm(r.start)<=now?'unpaid':'expected';
     add(r,day,kind,r.price);
   }
 }
 // Date of entry determines the financial period, even for next month's appointment.
 for(const log of Object.values(Kav.db.journal)){
   for(const ev of log.events){
     if(+ev.at.slice(0,4)===year&&ev.at<=now)
       add(log,ev.at.slice(0,10),ev.delta?'paid':'audit',ev.delta,ev.at,ev.label);
   }
 }
 return rows.sort((a,b)=>a.day.localeCompare(b.day)||(a.paidAt.slice(-5)||a.time).localeCompare(b.paidAt.slice(-5)||b.time));
}
function aggregate(rows){
 const data={paid:[],expected:[],unpaid:[],audit:[]};
 for(const r of rows)data[r.kind].push(r);
 return data;
}
const cell=value=>{
 let s=String(value).replace(/[\r\n\t]/g,' ');
 if(!Number.isFinite(value)&&/^[\s\u200b-\u200f\ufeff]*[=+@-]/u.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
};
function download(rows,scope){
 const header=['מקור','תאריך תור','שעת התחלה','עובד','שירות','מחיר בהזמנה (₪)','מצב','מועד רישום (ישראל)','שולם (₪)','צפוי (₪)','ללא תשלום מתועד (₪)'];
 const lines=[header,...rows.map(r=>['הדגמה בלבד',r.booking,r.time,team[r.i],r.service,r.price,r.label||statuses[r.kind],r.paidAt,
    ...['paid','expected','unpaid'].map(k=>r.kind===k?r.amount:0)])];
 const csv='\ufeff'+lines.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.download='BookEasy-demo-'+scope+'.csv';link.href=url;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function createReport(){
 let year=+today().slice(0,4),month=+today().slice(5,7),staff=-1,annual=false,root,active,first,last,now;
 const cache=new Map();
 const select=(name,label,options,value)=>'<label>'+label+'<select data-pick="'+name+'">'+options.map(([k,t])=>'<option value="'+k+'" '+(value===k?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 const narrow=rows=>staff===-1?rows:rows.filter(r=>r.i===staff);
 const yearRows=y=>{
   if(!cache.has(y))cache.set(y,ledger(y,now));
   return narrow(cache.get(y));
 };
 function listing(rows){
   const groups=new Map();
   for(const row of rows){
     if(!groups.has(row.day))groups.set(row.day,[]);
     groups.get(row.day).push(row);
   }
   const entries=[...groups];
   return entries.map(([day,lines])=>{
     const sums=aggregate(lines);
     return '<details class="inc-day"><summary><span>'+short(day)+'</span>'+money(total(sums.paid))+money(total(sums.expected))+'</summary>'+
      lines.map(r=>'<div class="inc-entry"><div><bdi>'+(r.paidAt.slice(-5)||r.time)+'</bdi> · '+team[r.i]+' · '+esc(r.service)+(r.day!==r.booking?' · תור ב־'+short(r.booking):'')+'</div><div><span class="'+r.kind+'">'+esc(r.label||statuses[r.kind])+'</span> '+(r.kind==='audit'?'':money(r.amount))+'</div></div>').join('')+'</details>';
   }).join('');
 }
 function yearList(rows,start){
   return months.slice(start,start+6).map((label,index)=>{
     const j=start+index;
     const items=rows.filter(r=>r.month===j+1),g=aggregate(items);
     return '<button data-month="'+(j+1)+'" aria-label="'+label+' '+year+', שולם '+total(g.paid)+' שקלים, צפוי '+total(g.expected)+' שקלים, לפירוט"><span>'+label+'</span>'+money(total(g.paid))+money(total(g.expected))+'</button>';
   }).join('');
 }
 function paint(focus){
   const rows=yearRows(year);
   active=annual?rows:rows.filter(r=>r.month===month);
   const g=aggregate(active),period=annual?year:months[month-1]+' '+year;
   const empty=!active.length;
   const picker=select('year','שנה',Array.from({length:last-first+1},(_,i)=>[last-i,last-i]),year)+
    (annual?'':select('month','חודש',months.map((m,i)=>[i+1,m]),month))+
    select('staff','עובד',[[-1,'כל הצוות'],...team.map((t,i)=>[i,t])],staff);
   root.innerHTML=`
   <div class="inc-tools"><div class="inc-switch" role="group" aria-label="תקופת הדוח">
   <button data-span="month" aria-pressed="${!annual}">חודשי</button><button data-span="year" aria-pressed="${annual}">שנתי</button></div>
   <button data-export="period" ${empty?'disabled':''} aria-label="הורדת CSV של ${period}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>הורדת CSV</button></div>
   <div class="inc-pick">${picker}</div>
   <div class="inc-head"><button data-hop="-1" aria-label="${annual?'השנה הקודמת':'החודש הקודם'}" ${year===first&&(annual||month===1)?'disabled':''}>→</button>
    <h2 tabindex="-1">${period}</h2><button data-hop="1" aria-label="${annual?'השנה הבאה':'החודש הבא'}" ${year===last&&(annual||month===12)?'disabled':''}>←</button></div>
   <div class="inc-totals" aria-live="polite" aria-atomic="true">${[['paid','שולם בפועל','רישומי תשלום'],['expected','הכנסה צפויה','תורים מאושרים']].map(([k,label,noun])=>`<div><span>${label}</span><strong data-sum="${k}">${money(total(g[k]))}</strong><small>${g[k].length.toLocaleString('he-IL')} ${noun}</small></div>`).join('')}</div>
   ${g.unpaid.length?`<p class="inc-pending">${money(total(g.unpaid))} ללא תשלום מתועד · לא נכללו בסכומים</p>`:''}
   <p class="inc-note">דוח לדוגמה בלבד · התכונה בפיתוח. סיום טיפול אינו אישור תשלום.</p>
   ${empty?'<p class="inc-empty">אין תורים או תשלומים בתקופה שנבחרה.</p>':''}
   ${annual||!empty?`<div class="inc-data ${annual?'inc-annual':''}">${(annual?[0,6]:[0]).map(start=>`<div class="inc-table"><div class="inc-key"><span>${annual?'חודש':'תאריך'}</span><span>שולם</span><span>צפוי</span></div>${annual?yearList(rows,start):listing(active)}</div>`).join('')}</div>`:''}
   <details class="inc-help"><summary>איך מחושבים הסכומים?</summary>
   <p>שולם בפועל כולל רק תשלומים מדומים שנרשמו בתקופה לפי שעון ישראל. הצפי כולל רק תורים עתידיים מאושרים עד ${short(shift(today(),55))}/${shift(today(),55).slice(0,4)}. המחיר נשמר בעת קביעת התור.</p>
   <p>תור שבוטל יוצא מהצפי. תשלום נשמר עד לרישום החזר או תיקון. הפחתות נכללות ביום הרישום. תור שהסתיים ללא תשלום מתועד מופיע בנפרד. אין כאן גבייה או דוח חשבונאי.</p></details>
   <div class="inc-history"><button data-export="history">הורדת כל ההיסטוריה ב־CSV</button>
   <small>מינואר ${first} עד היום · ${staff===-1?'כל הצוות':team[staff]} · ללא תחזית</small></div>`;
   if(focus){
     const el=root.querySelector(focus);
     (el&&!el.disabled?el:root.querySelector('h2')).focus({preventScroll:true});
   }
 }
 return {mount(target,resetPeriod){
   if(resetPeriod){year=+today().slice(0,4);month=+today().slice(5,7);staff=-1;annual=false}
   root=target;now=local();first=+now.slice(0,4)-2;last=first+3;cache.clear();
   target.removeAttribute('aria-busy');paint();
   function refreshClock(){
     if(now===local())return;
     now=local();first=+now.slice(0,4)-2;last=first+3;
     year=Math.max(first,Math.min(last,year));cache.clear();paint();
   }
   target.onchange=e=>{
     refreshClock();
     const field=e.target.dataset.pick;if(!field)return;
     const n=+e.target.value;
     if(field==='staff')staff=n;
     if(field==='month')month=n;
     if(field==='year')year=n;
     paint('[data-pick="'+field+'"]');
   };
   target.onclick=e=>{
     const btn=e.target.closest('button');if(!btn||btn.disabled)return;
     const a=btn.dataset;
     if(a.export){
       refreshClock();
       const history=a.export==='history';
       const rows=history?[first,first+1,first+2].flatMap(yearRows).filter(r=>r.kind!=='expected'&&r.day<=today()):active;
       download(rows,(history?'history':annual?year:year+'-'+pad(month))+'-'+(staff===-1?'team':'worker'+(staff+1)));
       return;
     }
     if(a.span){annual=a.span==='year';paint('[data-span="'+a.span+'"]')}
     if(a.hop){
       if(annual)year+=+a.hop;
       else {month+=+a.hop;if(month===13){month=1;year++}if(!month){month=12;year--}}
       paint('[data-hop="'+a.hop+'"]');
     }
     if(a.month){annual=false;month=+a.month;paint('h2');root.scrollIntoView({block:'start',behavior:'instant'})}
   };
 }};
}
