(() => {
const {db,team,faces,days,hm,today,weekday,shift,fmt,esc,url,save,assignments,slots,tariff,person}=Kav;
const motion=window.bookEasyFullMotion||matchMedia('(prefers-reduced-motion:no-preference)');
Kav.booking=(node,hint,notes,dialog)=>{
 let i=null,s=null,d='',start=null,offset=0,receipt=null,error='';
 let suggested=hint?Number(hint.split('_s').pop()):null;
 if(Kav.intent!=null){suggested=Kav.intent;Kav.intent=null}
 if(Kav.personPick!=null){i=Kav.personPick;Kav.personPick=null}
 if(!db.services[suggested])suggested=null;
 const style=notes||'';
 const nextDay=()=>Array.from({length:28},(_,j)=>shift(today(),j)).find(day=>slots(day,i,s).length);
 const btn=(attr,label,on=false)=>`<button type="button" ${attr} aria-pressed="${on}">${label}</button>`;
 function show(target){
  const service=db.services[s],available=d?slots(d,i,s):[];
  const week=Array.from({length:7},(_,j)=>shift(today(),j+offset));
  const fit=suggested===null?null:db.services[suggested];
  const head=`<div class="k-note">הדגמה בלבד · לא נקבע תור אמיתי. בהזמנה אמיתית יש למלא קודם שם וטלפון.</div>`;
  const teamHTML=`<section class="k-step"><h2 tabindex="-1" id="people"><em>01</em> מי יטפל בך?</h2>
  ${fit?`<div class="intent">${esc(fit.name)} ${style?' · '+esc(style):''} <button data-all>כל השירותים</button></div>`:''}
  <div class="k-team">${team.map((name,j)=>btn(`data-person="${j}" ${fit&&!fit.staff.includes(j)?'disabled':''}`,
  `<img src="${faces[j]}" alt="" width="68" height="68"><strong>${name}</strong><span>${fit&&!fit.staff.includes(j)?'לא מציע שירות זה':assignments(j).map(id=>esc(db.services[id].name)).join(' · ')}</span>`,i===j)).join('')}</div></section>`;
  const services=i===null?'':`<section class="k-step"><h2 tabindex="-1" id="services-for"><em>02</em> השירותים של ${team[i]}</h2>
   <div class="k-options">${assignments(i).map(j=>{const a=db.services[j];return btn(`data-offer="${j}"`,`<span><strong>${esc(a.name)}</strong>${suggested===j?'<small>מהבחירה באתר</small>':''}</span><span>${tariff(a)}</span>`,s===j)}).join('')}</div></section>`;
  const dates=!service?'':`<section class="k-step"><h2 tabindex="-1" id="choose-day"><em>03</em> מתי נוח לך?</h2>
    <div class="k-week"><button data-move="-7" aria-label="השבוע הקודם" ${offset<=0?'disabled':''}>→</button><strong>${fmt(week[0])} – ${fmt(week[6])}</strong><button data-move="7" aria-label="השבוע הבא" ${offset>=49?'disabled':''}>←</button></div>
    <div class="k-days">${week.map(day=>btn(`data-daypick="${day}" aria-label="${fmt(day)}" ${db.hours[i][weekday(day)]?'':'disabled'}`,`${days[weekday(day)].slice(0,1)}׳<b>${+day.slice(-2)}</b>`,day===d)).join('')}</div>
    <h3 tabindex="-1" id="choose-time">${d?'יום '+fmt(d)+' · '+team[i]:'בחרו יום להצגת השעות'}</h3>
    <div class="k-times">${available.map(t=>btn(`data-hour="${t}"`,hm(t),t===start)).join('')}</div>
    ${d&&!available.length?`<p>אין שעות פנויות ביום הזה.</p>${d+' '+hm(db.hours[i][weekday(d)][1])>Kav.local()?(db.wait.some(r=>r.d===d&&r.i===i&&r.s===s)?'<p role="status">נוספת לרשימת ההמתנה בהדגמה</p>':'<button data-wait>הצטרפות לרשימת ההמתנה בדמו</button>'):''}`:''}</section>`;
  const review=start===null?'':`<section class="k-step"><h2 tabindex="-1" id="review"><em>04</em> סיכום ואישור</h2>
    <h3>${esc(service.name)} אצל ${team[i]}</h3><p>יום ${fmt(d)} · <bdi>${hm(start)} – ${hm(start+service.min)}</bdi> · <bdi>${service.price} ₪</bdi></p>
    <button class="k-go" data-confirm>אישור הזמנה בדמו</button></section>`;
  node.innerHTML=receipt?`<div class="k-done"><h2 tabindex="-1" id="done">התור נשמר בהדגמה</h2><strong>${esc(receipt.name)} אצל ${team[i]}</strong><p>יום ${fmt(d)} · ${hm(start)}</p><p>התור מופיע ביומן הדוגמה של ${team[i]}. לא נשלחה הודעה ולא נקבע תור אמיתי.</p><a class="k-go" href="${url(true)}">לצפייה בתור ביומן</a><button data-again>קביעת תור נוסף</button></div>`:
   head+teamHTML+services+dates+review+(error?`<p role="alert">${esc(error)}</p>`:'')+`<a class="k-admin" href="${url(true)}">לוח הניהול לדוגמה ←</a>`;
  if(target)requestAnimationFrame(()=>{
   const el=node.querySelector(target);if(!el)return;
   el.focus({preventScroll:true});
   // Keep the previous choice in view so it can be changed with one tap.
   const anchor=target==='#services-for'?'#people':target==='#review'?'#choose-time':target;
   const point=node.querySelector(anchor)||el;
   const prev=point!==el&&el.getBoundingClientRect().top-point.getBoundingClientRect().top>innerHeight-355;
   (prev?el:point).scrollIntoView({block:target==='#done'?'center':'start',behavior:motion.matches?'smooth':'instant'});
  });
 }
 node.onclick=e=>{
   const button=e.target.closest('button');if(!button||button.disabled)return;
   const a=button.dataset;
   error='';
   if('all' in a||'again' in a){i=s=start=suggested=receipt=null;d='';offset=0;show('#people')}
   else if('person' in a){
     i=+a.person;s=start=null;d='';offset=0;show('#services-for');
   } else if('offer' in a&&assignments(i).includes(+a.offer)){
     s=+a.offer;start=null;d=nextDay()||'';offset=0;
     if(d)while(shift(today(),offset+6)<d)offset+=7;
     show('#choose-day');
   } else if('move' in a){
     offset=Math.max(0,Math.min(49,offset+Number(a.move)));start=null;d='';show('#choose-day');
   } else if('daypick' in a){d=a.daypick;start=null;show('#choose-time')}
   else if('hour' in a&&slots(d,i,s).includes(+a.hour)){start=+a.hour;show('#review')}
   else if('wait' in a){db.wait.push({d,i,s});if(!save()){db.wait.pop();error='שמירה בלשונית חסומה. לא נוספה בקשה להמתנה.'}show('#choose-time')}
   else if('confirm' in a&&!receipt){
     if(!slots(d,i,s).includes(start)){start=null;error='השעה אינה זמינה עוד. בחרו שעה אחרת.';show('#choose-time');return}
     const service=db.services[s];
     receipt={id:'sample-'+Date.now(),d,i,s,start,price:service.price,min:service.min,name:service.name,client:'לקוח לדוגמה',status:'confirmed',notes:s===suggested?style:''};
     const previous=db.last;db.last=receipt.id;db.added.push(receipt);
     if(!save()){db.added.pop();db.last=previous;receipt=null;error='שמירה בלשונית חסומה בדפדפן הזה.';show('#review');return}
     show('#done');
   }
 };
 show(!dialog&&location.hash==='#booking'?'#people':null);
 return ()=>{node.onclick=null};
};
})();
