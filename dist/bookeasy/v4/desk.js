(() => {
if(new URLSearchParams(location.search).get('manage')!=='1') return;
const {db,team,faces,days,hm,minutes,today,weekday,shift,fmt,esc,url,save,assignments,records,slots,tariff,person,logo,draft}=Kav;

const payCSS=document.createElement('link');
payCSS.rel='stylesheet';payCSS.href='/bookeasy/v4/payment.css?v=15';document.head.append(payCSS);
// Standalone sample receipts keyed to immutable seeded appointment IDs.
// [staff, start, receipt time, amount]. Some work has no receipt.
// No automatic status or tariff edit can create a payment.
const samplePayments=[
 [0,540,570,85],[0,615,630,45],[0,705,735,85],[0,750,780,85],
 [0,840,855,45],[0,930,960,85],[0,1020,1035,45],
 [1,600,630,85],[1,675,750,180],[1,780,810,85],[1,945,1020,180],[1,1035,1065,85]
];
function receipts(day,now){
 const result=new Map(), n=Math.floor(Date.parse(day)/86400000);
 if(day>now.slice(0,10))return result;
 samplePayments.forEach(([i,start,time,amount],j)=>{
   if((n+3*j)%11===0)return;
   const paidAt=day+' '+hm(time);
   if(paidAt<=now)result.set(day+'-'+i+'-'+start,{paidAt,amount});
 });
 return result;
}
// The first manual action freezes the original sample receipt, even if time advances.
db.journal??={};
function ledgerState(r){
 const saved=db.journal[r.id];
 const initial=saved?saved.initial:receipts(r.d,Kav.local()).get(r.id);
 const events=saved?.events||[];
 const paid=events.length?events.at(-1).paid:!!initial;
 return {initial,events,paid};
}
Kav.paymentState=ledgerState;

const tabs={day:'יומן',book:'הזמנות',income:'הכנסות',services:'שירותים',hours:'צוות ושעות',profile:'פרופיל העסק',summary:'סקירה'};
Kav.manage=()=>{
 const app=document.getElementById('app');
 const query=new URLSearchParams(location.search);
 let report,resetPeriod=false;
 function income(){return '<div id="income" aria-busy="true">טוענים את הדוח…</div>'}
 async function showIncome(){
   const target=app.querySelector('#income');
   try{
     const {createReport}=await import('./income.js?v=15');
     if(!target.isConnected)return;
     report??=createReport();
     report.mount(target,resetPeriod);resetPeriod=false;
   }catch{
     if(target.isConnected){
       target.removeAttribute('aria-busy');
       target.textContent='לא ניתן לטעון את הדוח. אפשר לרענן את העמוד ולנסות שוב.';
     }
   }
 }
 const recent=db.added.find(r=>r.id===db.last);
 let date=recent?.d||today(),view='day',filter=-1,worker=0,sid=0;
 if(!recent)for(let k=0;k<7&&!records(date).length;k++)date=shift(date,1);
 const isShown=r=>filter===-1||r.i===filter;
 const sumRows=()=>records(date).filter(isShown);
 const span=r=>`<bdi>${hm(r.start)} – ${hm(r.start+r.min)}</bdi>`;
 let mode='all', cancelledOnly=false;
 if(query.get('view')==='income')view='income';
 const symbols={
 income:'M3 5h18v14H3z M3 9h18M7 15h3m4 0h3',
 day:'M3 6h18v15H3z M7 3v5m10-5v5M3 11h18M7 15h3m4 0h3',
 book:'M5 4h14v17H5z M9 2v4m6-4v4M9 11h6m-6 5h4',
 services:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-5 2v4',
 hours:'M15 21v-2a6 5 0 0 0-12 0v2M9 4a4 4 0 1 0 .01 0M16 4a4 4 0 0 1 0 8m2 3q4 1 3 6',
 profile:'M4 10v11h16V10M2 10l3-7h14l3 7q-3 4-7 0-3 4-6 0-4 4-7 0M10 21v-6h4v6',
 summary:'M4 20V10m8 10V4m8 16v-6',
 next:'M15 5l-7 7 7 7',prev:'M9 5l7 7-7 7',menu:'M3 6h18M3 12h18M3 18h18',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
 clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
 check:'M4 13l5 5L20 6',go:'M6 18L18 6M7 6h11v11',
 all:'M4 6h16M4 12h16M4 18h16'
 };
 const icon=k=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
 const nav=()=>`<nav aria-label="ניהול העסק">${Object.entries(tabs).map(([id,n])=>`<button data-view="${id}" aria-pressed="${id===view}">${icon(id)}${n}</button>`).join('')}</nav>
 <div class="dk-extra"><a href="${url()}">${icon('go')}לדף העסק</a><button data-reset>${icon('reset')}איפוס הדגמה</button></div>`;
 const refilter=(selector)=>{
   const pinned=app.querySelector('.dk-pin').getBoundingClientRect().top<=(innerWidth>760?parseFloat(getComputedStyle(app.querySelector('.dk-pin')).top):0)+2;
   render('',selector);
   if(pinned)app.querySelector('.dk-pin').scrollIntoView({block:'start',behavior:'instant'});
 };
 const filters=()=>{
   const sunday=shift(date,-weekday(date)), now=today();
   const full=new Intl.DateTimeFormat('he-IL',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date));
   return `<div class="dk-date"><button data-shift="-7" ${shift(date,-7)<'2020-01-01'?'disabled':''} aria-label="שבוע קודם">${icon('prev')}</button>
    <label>${icon('day')}<span>${full}</span><input type="date" min="2020-01-01" max="2099-12-31" aria-label="בחירת תאריך" value="${date}"></label>
    <button data-shift="7" ${shift(date,7)>'2099-12-31'?'disabled':''} aria-label="שבוע הבא">${icon('next')}</button>
    <button data-today ${date===now?'disabled aria-label="היום כבר נבחר"':'aria-label="חזרה להיום"'}>${date===now?icon('check'):''}היום</button></div>
    <div class="dk-week" role="group" aria-label="בחירת יום">${days.map((n,i)=>{const d=shift(sunday,i);return `<button data-date="${d}" aria-label="יום ${fmt(d)}" ${d<'2020-01-01'||d>'2099-12-31'?'disabled':d===now?'aria-current="date"':''} aria-pressed="${date===d}"><span>${n[0]}׳</span><strong>${+d.slice(-2)}</strong></button>`}).join('')}</div>
    <div class="dk-pin"><div class="dk-staff" role="group" aria-label="סינון לפי עובד"><button data-track="-1" aria-pressed="${filter===-1}">כל הצוות</button>${team.map((name,i)=>`<button data-track="${i}" aria-pressed="${filter===i}">${person(i)}</button>`).join('')}</div>${view==='book'?'</div>':''}`;
 };
 // Consecutive selectable starts, not a promise of continuous availability.
 const openings=(rows)=>{
   const groups=[];
   team.forEach((_,i)=>{
    if(!isShown({i}))return;
    const starts=[...new Set(assignments(i).flatMap(j=>slots(date,i,j,rows)))].sort((a,b)=>a-b);
    let group;
    starts.forEach(t=>{
      if(!group||group.times.at(-1)+15!==t){
        group={i,start:t,times:[]};groups.push(group);
      }
      group.times.push(t);
    })
   });
   return groups;
 };
 const journalTitle=r=>{
   const {paid,events}=ledgerState(r);
   if(r.status==='cancelled')return paid?'בוטל · התשלום נשאר':events.at(-1)?.refund?'בוטל · הוחזר':'בוטל';
   if(r.status==='completed')return paid?'בוצע ושולם':r.price?'טרם שולם':'ללא עלות';
   if(paid)return 'שולם מראש';
   return r.id===db.last?'תור חדש':'תור קבוע';
 };
 const audit=r=>{
   const {initial,events}=ledgerState(r);
   if(!initial&&!events.length)return '';
   const items=[...(initial?[{at:initial.paidAt,label:'תשלום לדוגמה',delta:initial.amount}]:[]),...events];
   return '<details class="pay-history"><summary>היסטוריית פעולות ('+items.length+')</summary>'+
    items.reverse().map(e=>'<div><span>'+esc(e.label)+(e.delta?' · <bdi>'+e.delta+' ₪</bdi>':'')+'</span><time dir="ltr">'+esc(e.at)+'</time></div>').join('')+'</details>';
 };
 function ticket(r,msg=''){
   const {paid,events}=ledgerState(r),done=r.status==='completed',cancelled=r.status==='cancelled';
   const btn=(kind,label,cls='')=>'<button class="'+cls+'" data-pay="'+kind+'" data-id="'+r.id+'">'+label+'</button>';
   const price='<bdi>'+r.price+' ₪</bdi>';
   let actions='';
   if(!cancelled){
     if(!done){
       if(!paid&&r.price)actions+=btn('both','בוצע ושולם · '+price,'dk-save');
       actions+=btn('finish',paid?'סיום טיפול · כבר שולם':r.price?'בוצע ולא שולם':'בוצע · ללא עלות',paid||!r.price?'dk-save':'');
       if(!paid&&r.price)actions+=btn('advance','רישום תשלום מראש · '+price);
     }else if(!paid&&r.price)actions+=btn('collect','רישום תשלום · '+price,'dk-save');
     if(paid)actions+=btn('void','ביטול רישום תשלום שגוי','pay-text');
     if(done)actions+=btn('reopen','תיקון · חזרה למצב מאושר','pay-text');
     else actions+=btn('cancel','ביטול תור','pay-danger');
   }else if(paid)actions+=btn('refund','סימון החזר מלא');
   else if(events.at(-1)?.refund)actions+=btn('restore','תיקון · ביטול סימון ההחזר');
   if(cancelled&&events.length)actions+=btn('undoCancel','תיקון · החזרת התור ליומן','pay-text');
   popup('<div class="pay-head"><h2>'+esc(r.client)+'</h2><b>'+journalTitle(r)+'</b></div>'+
     '<div class="pay-facts">'+esc(r.name)+' · '+team[r.i]+' · '+price+'<br>'+fmt(date)+' · '+span(r)+' · '+r.min+' דקות'+(r.notes?'<br>'+esc(r.notes):'')+'</div>'+
     '<p class="pay-notice" role="status">'+(msg?esc(msg):'הדגמת תשלומים בפיתוח · אין חיוב או החזר אמיתי')+'</p>'+
     '<div class="pay-actions">'+actions+'</div>'+audit(r)+
     '<div class="pay-links"><button data-view="income" data-receipts>לדוח ההכנסות</button>'+(view==='book'?'':'<button data-view="book">לכל ההזמנות</button>')+'</div>');
 }
 function paymentAction(r,kind){
   if(!r)return;
   const {initial,events,paid}=ledgerState(r),status=r.status,booked=status==='confirmed',cancelled=status==='cancelled',done=status==='completed';
   const confirm=(title,copy,options)=>popup('<h2>'+title+'</h2><p>'+esc(r.client)+' · '+esc(r.name)+' · <bdi>'+r.price+' ₪</bdi></p><p>'+copy+'</p>'+
      options.map(([key,label])=>'<button data-pay="'+key+'" data-id="'+r.id+'">'+label+'</button>').join('')+
      '<button data-record="'+r.id+'">חזרה ללא שינוי</button>');
   if(kind==='cancel'&&booked)return paid?
     confirm('מה קרה לתשלום מראש?','בחרו מה לתעד עם ביטול התור. אין כאן החזר כספי אמיתי.',[['keep','ביטול התור · הכסף נשאר בעסק'],['return','ביטול התור · הכסף הוחזר במלואו']]):
     confirm('לבטל את התור בדמו?','השעה תתפנה בהתאם לשעות העבודה. התור לא ייספר בדוח.',[['drop','אישור ביטול']]);
   if(kind==='void'&&paid&&!cancelled)return confirm('לבטל רישום שגוי?','הסכום יופחת מהדוח בלבד. מצב הטיפול יישמר והתיקון יתועד.',[['reverse','ביטול רישום התשלום']]);
   if(kind==='refund'&&paid&&cancelled)return confirm('לסמן שהכסף הוחזר?','רישום ידני בדמו בלבד. הסכום יופחת מהדוח.',[['return','כן, הוחזר במלואו']]);
   const ops={
     both:[booked&&!paid&&r.price,'completed',true,'בוצע ושולם'],
     finish:[booked,'completed',paid,paid?'בוצע · שולם מראש':r.price?'בוצע ולא שולם':'בוצע ללא עלות'],
     advance:[booked&&!paid&&r.price,status,true,'שולם מראש'],
     collect:[done&&!paid&&r.price,status,true,'נרשם תשלום מלא'],
     reverse:[paid&&!cancelled,status,false,'בוטל רישום תשלום שגוי'],
     reopen:[done,'confirmed',paid,'התור חזר למצב מאושר'],
     drop:[booked&&!paid,'cancelled',false,'התור בוטל ללא תשלום'],
     keep:[booked&&paid,'cancelled',true,'התור בוטל · התשלום נשאר'],
     return:[!done&&paid,'cancelled',false,'התור בוטל · נרשם החזר מלא'],
     restore:[cancelled&&!paid&&events.at(-1)?.refund,status,true,'תיקון · בוטל סימון ההחזר'],
     undoCancel:[cancelled&&events.length,'confirmed',paid,'התור הוחזר ליומן']
   };
   const change=ops[kind];
   if(!change?.[0])return ticket(r,'המצב השתנה. בדקו את הרישום לפני פעולה נוספת.');
   if(kind==='undoCancel'&&records(date).some(x=>x.i===r.i&&x.status!=='cancelled'&&x.start<r.start+r.min&&r.start<x.start+x.min))return ticket(r,'השעה כבר תפוסה. התור נשאר מבוטל.');
   const [,next,settled,label]=change;
   const delta=(Number(settled)-Number(paid))*r.price;
   const log=db.journal[r.id]??={initial:initial||null,events:[],d:r.d,i:r.i,start:r.start,price:r.price,name:r.name};
   log.events.push({at:Kav.local(),label,delta,paid:settled,refund:kind==='return'});
   db.statuses[r.id]=next;
   if(!save()){
     Object.assign(db,JSON.parse(snapshot));
     return ticket(r,'השמירה חסומה בדפדפן. לא בוצע שינוי.');
   }
   snapshot=JSON.stringify(db);
   const prev=app.querySelector('[data-record="'+r.id+'"]');
   const top=prev?.getBoundingClientRect().top;
   app.querySelector('dialog').close();
   render();
   const nextRow=app.querySelector('[data-record="'+r.id+'"]');
   if(nextRow&&top!==undefined)window.scrollBy({top:nextRow.getBoundingClientRect().top-top,behavior:'instant'});
   (nextRow||app.querySelector('[data-cancelled]')||app.querySelector('h1')).focus({preventScroll:true});
   ticket({...r,status:next},label+(delta?' · הדוח עודכן ב־'+(delta<0?'מינוס ':'')+Math.abs(delta)+' ₪':'')+' · הדגמה בלבד');
 }
 const badge=journalTitle;
 const row=r=>{
   const open=!!r.times;
   const last=r.id&&r.id===db.last&&r.status==='confirmed';
   return `<li><button class="dk-item ${open?'vacant':last?'fresh':r.status}" ${open?`data-open="${r.i},${r.start}"`:`data-record="${r.id}"`}>
    <span class="dk-hour"><bdi>${hm(r.start)}</bdi>${open?icon('clock'):`<small>עד <bdi>${hm(r.start+r.min)}</bdi></small>`}</span>
    <span class="dk-main">${open?'שעה פנויה':esc(r.client)}</span>
    <span class="dk-job">${open?(r.times.length>1?'התחלה עד <bdi>'+hm(r.times.at(-1))+'</bdi>':'לבדיקת שירותים'):esc(r.name)}</span>
    <span class="dk-by">${person(r.i)}</span>
    <span class="dk-price">${open?'':r.price+' ₪'}</span>
    <span class="dk-state">${open?'לפרטים':badge(r)}</span>${icon('next')}
   </button></li>`;
 };
 const calendar=()=>{
   const rows=sumRows(), busy=rows.filter(r=>r.status!=='cancelled'), free=openings(rows);
   const latest=mode!=='free'&&busy.find(r=>r.id===db.last&&r.status==='confirmed');
   const feed=[...(mode==='free'?[]:busy),...(mode==='busy'?[]:free)].sort((a,b)=>a.start-b.start||a.i-b.i);
   const cancelled=rows.filter(r=>r.status==='cancelled').length;
   const count=free.reduce((n,g)=>n+g.times.length,0);
   return `<div class="dk-sort" role="group" aria-label="סינון היומן">
    ${[['all','הכול'],['busy','תורים',busy.length],['free','פנוי',count]].map(([id,s,n])=>`<button data-mode="${id}" aria-pressed="${mode===id}">${s} ${n==null?'':'<bdi>'+n+'</bdi>'}</button>`).join('')}
    <button data-refresh aria-label="רענון היומן" title="רענון">${icon('reset')}</button></div></div>
    ${latest?`<button class="dk-last" data-record="${latest.id}">התור האחרון בדמו · ${hm(latest.start)} אצל ${team[latest.i]}${icon('next')}</button>`:''}
    <div class="dk-cols" aria-hidden="true"><span>שעה</span><span>לקוח</span><span>שירות</span><span>עובד</span><span>מחיר</span><span>מצב</span></div>
    <ul class="dk-feed" aria-label="יום ${fmt(date)}">${feed.map(row).join('')||`<li class="dk-none">${mode==='free'?'אין שעות פנויות':mode==='busy'?'אין תורים':'אין תורים או שעות פנויות'} ביום ${fmt(date)}${date<'2099-12-31'?`<button data-shift="1">ליום הבא ${icon('next')}</button>`:''}</li>`}</ul>
    ${cancelled?`<button data-view="book" data-cancelled class="dk-text">תורים שבוטלו ב־${fmt(date).split(' ')[1]} (${cancelled}) ←</button>`:''}
    <p class="dk-note">השעות לפי שעון ישראל. כל שעת התחלה פנויה נספרת פעם אחת לכל עובד.</p>`;
 };
 const appointments=()=>{
   const all=sumRows(), cancelled=all.filter(r=>r.status==='cancelled');
   const rows=cancelledOnly?cancelled:all;
   const tools=`<div class="dk-sort dk-status" role="group" aria-label="סינון הזמנות">
     <button data-scope="all" aria-pressed="${!cancelledOnly}">הכול (${all.length})</button>
     <button data-scope="cancelled" aria-pressed="${cancelledOnly}">בוטלו (${cancelled.length})</button>
     <button data-view="day">חזרה ליומן</button></div>`;
   return tools+(rows.map(r=>`<article class="dk-line"><div><strong>${span(r)} · ${esc(r.client)}</strong><p>${team[r.i]} · ${esc(r.name)} · ${journalTitle(r)}</p></div><button data-record="${r.id}">פרטים ${icon('next')}</button></article>`).join('')||`<p role="status" class="dk-note">${cancelledOnly?'אין תורים שבוטלו':'אין הזמנות'} ${filter<0?'בצוות':'אצל '+team[filter]} ביום ${fmt(date)}.</p>`);
 };
 const services=()=>{
   const s=db.services[sid]||{name:'',min:30,price:0,staff:[0],desc:''};
   return `<div class="dk-list">${db.services.map((x,j)=>`<button data-edit="${j}" aria-pressed="${j===sid}">${esc(x.name)}</button>`).join('')}<button data-edit="${db.services.length}">+ שירות חדש</button></div>
   <form class="dk-form" data-form="services">
    <label>שם השירות<input name="name" required minlength="2" maxlength="55" value="${esc(s.name)}"></label>
    <div class="dk-pair"><label>מחיר בשקלים<input name="price" type="number" min="0" max="10000" required value="${s.price}"></label>
    <label>משך בדקות<input name="min" type="number" min="15" max="360" required value="${s.min}"></label></div>
    <label>תיאור<input name="desc" maxlength="180" value="${esc(s.desc)}"></label>
    <fieldset><legend>מי מציע את השירות?</legend>${team.map((n,i)=>`<label class="dk-check"><input type="checkbox" name="providers" value="${i}" ${s.staff.includes(i)?'checked':''}>${n}</label>`).join('')}</fieldset>
    <button class="dk-save">שמירת שירות</button></form>`;
 };
 const hours=()=>`<div class="dk-list">${team.map((n,i)=>`<button data-worker="${i}" aria-pressed="${worker===i}">${person(i)}</button>`).join('')}</div>
    <p>שעות שבועיות של ${team[worker]}. תורים קיימים נשארים ביומן.</p>
    <form class="dk-form" data-form="hours">${days.map((day,j)=>{const a=db.hours[worker][j];return `<div class="dk-hours"><label class="dk-check"><input type="checkbox" name="on${j}" ${a?'checked':''}>${day}</label><input type="time" name="from${j}" aria-label="תחילת יום ${day}" value="${hm(a?.[0]??540)}" required><input type="time" name="to${j}" aria-label="סוף יום ${day}" value="${hm(a?.[1]??1080)}" required></div>`}).join('')}
    <button class="dk-save">שמירת שעות שבועיות</button></form>`;
 const profile=()=>`<form class="dk-form" data-form="profile">
    <div class="dk-mark"><img width="54" height="54" src="${db.icon}" alt=""><b>${esc(db.name)}</b></div>
    <label>שם העסק<input name="name" value="${esc(db.name)}" minlength="2" maxlength="45" required></label>
    <label>כותרת דף התורים<input name="title" value="${esc(db.title)}" minlength="4" maxlength="75" required></label>
    <label>גוון העמוד<select name="tone">${Object.entries({'':'צבעי המספרה',teal:'טורקיז',rose:'ורוד',blue:'כחול'}).map(([v,n])=>`<option value="${v}" ${v===db.tone?'selected':''}>${n}</option>`).join('')}</select></label>
    <fieldset><legend>סמל העסק</legend>${[logo,'/bookeasy/v4/scissors.svg','/bookeasy/v4/calendar.svg'].map((src,j)=>`<label class="dk-check"><input type="radio" name="icon" value="${src}" ${db.icon===src?'checked':''}><img src="${src}" width="42" height="42" alt="${['קו','מספריים','יומן'][j]}"></label>`).join('')}</fieldset>
    <p>אפשר לבחור אייקון. שילוב לוגו משלכם נעשה בהתאמת האתר, מחוץ ללוח הזה.</p>
    <button class="dk-save">שמירת פרופיל</button></form>`;
 const summary=()=>`<h3>יום ${fmt(date)}</h3>${team.map((n,i)=>`<article class="dk-line">${person(i)}<span>${records(date).filter(r=>r.i===i&&r.status!=='cancelled').length} תורים</span><button data-track="${i}">ליומן</button></article>`).join('')}
 <h3>רשימת המתנה בדמו</h3>${db.wait.map(r=>`<p>${fmt(r.d)} · ${team[r.i]} · ${esc(db.services[r.s].name)}</p>`).join('')||'<p>אין בקשות המתנה</p>'}`;
 const render=(msg='',focus='')=>{
  const timed=view==='day'||view==='book';
  app.innerHTML=`<main class="desk">
   <div class="dk-rail"><header class="dk-brand"><img src="${db.icon}" alt="" width="38" height="38"><div><b>${esc(db.name)}</b><p>דמו בלבד · תשלומים ודוחות להמחשה</p></div><button data-menu aria-haspopup="dialog" aria-label="תפריט ניהול">${icon('menu')}ניהול</button></header>
    <div class="dk-desktop">${nav()}</div></div>
   <section class="dk-body"><div class="dk-title"><h1 tabindex="-1">${view==='day'?'יומן הצוות':view==='book'&&cancelledOnly?'תורים שבוטלו':tabs[view]}</h1>
    ${timed?`<span>יום ${days[weekday(date)]} · ${date===today()?'היום':date===shift(today(),1)?'מחר':fmt(date).split(' ')[1]}</span>`:''}</div>
    <p role="status">${esc(msg)}</p>
    ${timed?filters():''}
    ${({day:calendar,book:appointments,income,summary,services,hours,profile})[view]()}</section>
    <dialog class="dk-modal" aria-labelledby="dk-heading"><div class="dk-inside"></div></dialog></main>`;
  if(view==='income')showIncome();
  if(focus)app.querySelector(focus)?.focus({preventScroll:true});
 };
 const popup=html=>{
   const m=app.querySelector('.dk-modal'),inside=m.querySelector('.dk-inside');
   inside.innerHTML=html+'<button data-close>סגירה</button>';
   const head=inside.querySelector('h2');
   head.id='dk-heading';head.tabIndex=-1;
   if(!m.open)m.showModal();
   head.focus({preventScroll:true});m.scrollTop=0;
 };
 const freeInfo=(i,t)=>{
   const g=openings(sumRows()).find(x=>x.i===i&&x.times.includes(t));
   if(!g)return popup('<h2>השעה כבר אינה פנויה</h2><p>רעננו את היומן כדי לראות שעות עדכניות.</p>');
   popup(`<h2>זמינות אצל ${team[i]}</h2><p>יום ${fmt(date)} · שעות התחלה פנויות</p>
   <div class="dk-choices">${g.times.map(x=>`<button data-free="${i},${x}" aria-pressed="${x===t}">${hm(x)}</button>`).join('')}</div>
   <h3>שירותים ב־${hm(t)}</h3>${assignments(i).filter(j=>slots(date,i,j).includes(t)).map(j=>`<div class="dk-service">${esc(db.services[j].name)}<span>${tariff(db.services[j])}</span></div>`).join('')}`);
 };
 let snapshot=JSON.stringify(db);
 function persist(msg){
   const ok=save();
   if(ok)snapshot=JSON.stringify(db);else Object.assign(db,JSON.parse(snapshot));
   render(ok?msg:'השמירה חסומה בדפדפן. השינוי לא נשמר.','h1');
   app.querySelector('h1').scrollIntoView({block:'nearest'});
 }
 app.onchange=e=>{
   if(e.target.type!=='date')return;
   if(!e.target.value||!e.target.validity.valid){e.target.value=date;return}
   date=e.target.value;render('','input[type=date]');
 };
 app.onclick=e=>{
   const b=e.target.closest('button');if(!b||b.disabled||b.closest('form'))return;
   const a=b.dataset;
   if('close' in a){b.closest('dialog').close();return}
   if('menu' in a)return popup('<h2>ניהול העסק</h2>'+nav()+'<p>השינויים נשמרים בלשונית הזו בלבד.</p>');
   if('reset' in a)return popup('<h2>לאפס את ההדגמה?</h2><p>כל השינויים והתורים שהוספת בלשונית הזו יימחקו.</p><button data-clear>כן, חזרה לדוגמה המקורית</button>');
   if('clear' in a){Object.assign(db,draft(),{journal:{}});if(save())location.reload();else{Object.assign(db,JSON.parse(snapshot));popup('<h2>לא ניתן לאפס</h2><p>השמירה חסומה בדפדפן.</p>')}return}
   if(a.record)return ticket(sumRows().find(r=>r.id===a.record));
   if(a.pay)return paymentAction(sumRows().find(r=>r.id===a.id),a.pay);
   if('receipts' in a)resetPeriod=true;
   if(a.open||a.free){
     freeInfo(...(a.open||a.free).split(',').map(Number));
     if(a.free)app.querySelector('[data-free][aria-pressed=true]')?.focus();
     return;
   }
   if(a.scope){cancelledOnly=a.scope==='cancelled';render('','[data-scope][aria-pressed=true]');return}
   if(a.view){app.querySelector('dialog').close();cancelledOnly='cancelled' in a;view=a.view;
     const nextURL=new URL(location.href);
     if(view==='income')nextURL.searchParams.set('view','income');else nextURL.searchParams.delete('view');
     if(nextURL.href!==location.href)history.replaceState(history.state,'',nextURL);
     if(view==='hours'&&filter!==-1)worker=filter;render('','h1');app.querySelector('h1').scrollIntoView({block:'nearest'});return}
   if(a.mode){mode=a.mode;refilter('[data-mode][aria-pressed=true]');return}
   if(a.track!==undefined){
     filter=+a.track;
     if(view==='summary'){view='day';mode='all';render('','h1');app.querySelector('h1').scrollIntoView({block:'nearest'});return}
     refilter('[data-track][aria-pressed=true]');return
   }
   if(a.date)date=a.date;
   else if('today' in a){
     date=today();
     render('','[data-date][aria-pressed=true]');
     app.querySelector('.dk-title').scrollIntoView({block:'nearest',behavior:'instant'});
     return;
   }
   else if(a.shift){const next=shift(date,+a.shift);if(next<'2020-01-01'||next>'2099-12-31')return;date=next}
   else if(a.edit!==undefined){sid=+a.edit;render('','[data-edit][aria-pressed=true]');return}
   else if(a.worker!==undefined){worker=+a.worker;render('','[data-worker][aria-pressed=true]');return}
   else if(!('refresh' in a))return;
   render('refresh' in a?'היומן עודכן':'','refresh' in a?'[data-refresh]':a.shift&&Math.abs(+a.shift)===7?'[data-shift="'+a.shift+'"]':'[data-date][aria-pressed=true]');
 };
 app.onsubmit=e=>{
   e.preventDefault();
   const f=new FormData(e.target),get=k=>String(f.get(k)||'').trim();
   function fail(text){const p=app.querySelector('[role=status]');p.textContent=text;p.scrollIntoView({block:'nearest'})}
   if(view==='services'){
    const staff=f.getAll('providers').map(Number);
    if(get('name').length<2||!staff.length)return fail('יש לבחור עובד ולכתוב שם שירות.');
    if(team.some((_,i)=>!staff.includes(i)&&!assignments(i).some(j=>j!==sid)))return fail('לכל עובד נדרש לפחות שירות אחד.');
    db.services[sid]={name:get('name'),min:+get('min'),price:+get('price'),staff,desc:get('desc')};
   }else if(view==='hours'){
    const next=days.map((_,j)=>get('on'+j)?[minutes(get('from'+j)),minutes(get('to'+j))]:null);
    if(next.some(h=>h&&h[0]>=h[1]))return fail('שעת הסיום צריכה להיות מאוחרת משעת ההתחלה.');
    db.hours[worker]=next;
   }else if(view==='profile'){
    if(get('name').length<2||get('title').length<4)return fail('יש להשלים שם וכותרת.');
    Object.assign(db,{name:get('name'),title:get('title'),icon:get('icon'),tone:get('tone')});
   }
   persist('נשמר בדמו. אפשר לראות את השינוי בדף העסק.');
 };
 // Re-evaluate the Jerusalem day after midnight or returning from a background tab.
 let lastDay=today();
 function syncDay(){
   if(lastDay===today()||app.querySelector('dialog[open]'))return;
   lastDay=today();
   if(view==='day'||view==='book')render();
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDay()});
 window.addEventListener('pageshow',syncDay);
 setInterval(syncDay,30000);
 render();
};
})();
