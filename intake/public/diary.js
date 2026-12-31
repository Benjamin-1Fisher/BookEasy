/* Read-only daily availability calculated only from the intake fields. */
(() => {
  const $=id=>document.getElementById(id);
  const all=(sel,root=document)=>Array.from(root.querySelectorAll(sel));
  const text=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value;};
  const business=$('business'),people=$('people'),view=$('diary-results');
  const worker=$('diary-worker'),day=$('diary-day'),service=$('diary-service');
  const details=$('preview'),compact=matchMedia('(max-width:960px)');
  function size(){details.open=!compact.matches;}
  size();compact.addEventListener('change',size);
  const colors={'כחול':'#194cda','תכלת':'#2598db','ירוק':'#28704e','סגול':'#7650a0','ורוד':'#a04469','אדום':'#a43443','כתום':'#d26627','שחור':'#101d2a','אפור':'#506074','blue':'#194cda','green':'#28704e','purple':'#7650a0','pink':'#a04469','black':'#101d2a'};
  const names=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
  const currency=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
  const amountWithAgorot=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const money=cents=>(cents%100?amountWithAgorot:currency).format(cents/100)+' ₪';
  const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const minutes=s=>/^\d\d:\d\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN;
  function entries(hours,selected){
    if(!hours?.valid||!selected||!Number.isInteger(selected.duration)||selected.duration<15||selected.duration>360)return [];
    const starts=[];
    for(let t=hours.from;t+selected.duration<=hours.to;t+=selected.duration)starts.push(clock(t));
    return starts;
  }
  function options(el,items,index){
    const signature=JSON.stringify(items);
    if(signature!==el.dataset.options){
      el.replaceChildren(...items.map((label,i)=>new Option(label,String(i))));
      el.dataset.options=signature;
    }
    el.value=String(index);
  }
  function availability(person){
    return all('.week .day',person).map(row=>{
      const [on,start,end]=all('input',row);
      if(!on.checked)return null;
      const from=minutes(start.value),to=minutes(end.value);
      return {from,to,valid:from<to};
    });
  }
  function offerings(person){
    return all('.service',person).map(box=>{
      const [title,price,duration]=all('input',box);
      return {box,title:title.value.trim(),duration:Number(duration.value),
        cents:price.value!==''&&price.validity.valid?Math.round(Number(price.value)*100):null};
    }).filter(s=>s.title.length>=2&&s.duration>=15&&s.duration<=360&&Number.isInteger(s.duration));
  }
  let chosen=null,preferred=null,selectedDay=null,previous='';
  function choose(p){if(p!==chosen){chosen=p;preferred=null;selectedDay=null;}}
  function table(starts,selected,warning){
    const key=JSON.stringify([starts,selected?.title,selected?.duration,selected?.cents,warning]);
    if(key===previous)return;
    previous=key;
    if(!starts.length){
      const p=document.createElement('p');p.className='empty';p.textContent=warning;
      view.replaceChildren(p);return;
    }
    const table=document.createElement('table');
    table.setAttribute('aria-label','זמני התחלה אפשריים לפי השירות ושעות העבודה');
    const row=table.createTHead().insertRow();
    for(const label of ['שעה','שירות','משך','מחיר']){
      const th=document.createElement('th');th.scope='col';th.textContent=label;row.append(th);
    }
    const body=table.createTBody();
    for(const start of starts){
      const line=body.insertRow();
      for(const val of [start,selected.title,selected.duration+' דק׳',selected.cents===null?'—':money(selected.cents)]){
        line.insertCell().textContent=val;
      }
    }
    view.replaceChildren(table);view.scrollTop=0;
  }
  function render(){
    const title=business.elements.title.value.trim();
    const raw=business.elements.color.value.trim().toLowerCase();
    const tint=Object.hasOwn(colors,raw)?colors[raw]:/^#[0-9a-f]{6}$/.test(raw)?raw:'#194cda';
    document.documentElement.style.setProperty('--tint',tint);
    const team=Array.from(people.children);
    if(!team.length)return;
    if(!team.includes(chosen))choose(team[0]);
    const week=availability(chosen),services=offerings(chosen),first=week.findIndex(h=>h?.valid);
    const selected=services.find(s=>s.box===preferred)||services[0];
    const ready=first>=0&&!!selected;
    const dow=selectedDay??first;
    const hours=week[dow],starts=entries(hours,selected);
    const priced=starts.length>0&&selected.cents!==null;
    const full=priced?money(starts.length*selected.cents):'';
    const staff=team.map((p,i)=>p.querySelector('.name').value.trim()||'עובד '+(i+1));
    options(worker,staff,team.indexOf(chosen));
    options(day,names.map((n,i)=>(i===6?n:'יום '+n)+(week[i]?.valid?'':' · סגור')),dow);
    options(service,services.map(s=>s.title+' · '+s.duration+' דק׳'),services.indexOf(selected));
    $('choose-service').hidden=services.length<2;
    $('worker-field').hidden=team.length<2;
    text('diary-business',title||'העסק שלכם');
    text('diary-heading',staff[team.indexOf(chosen)]);
    text('hours',hours?.valid?clock(hours.from)+'–'+clock(hours.to):'');
    text('mobile-value',full);
    text('expand-text',priced?'שווי יום בתפוסה מלאה':'שעות ושירותים');
    details.hidden=!ready;
    $('show-day').hidden=!priced;
    if(!priced||$('team').hidden)$('back-team').hidden=true;
    if(priced)text('show-day','שווי יום מלא · '+full+' · לצפייה ביומן');
    document.querySelector('.showcase').classList.toggle('has-hours',ready);
    const isStart=!$('business').hidden;
    const lead=priced?'שווי יום מלא':ready?'שעות הפעילות':isStart?'כמה שווה':'היומן';
    const accent=priced?full:ready?'שלכם':isStart?'יום עבודה מלא?':'שלכם';
    text('lead',lead);text('accent',accent);
    text('tip',priced?(starts.length===1?'תור אחד':starts.length+' תורים')+' של '+selected.duration+' דקות במחיר '+money(selected.cents)+' לתור, בתפוסה מלאה.':
      ready?'לפי שעות העבודה והשירות שבחרתם.':
      isStart?'בשלב הבא נחשב כמה תורים נכנסים ביום ומה השווי שלהם לפי שעות העבודה והמחירים שלכם.':
      first<0?'סמנו ימי עבודה והגדירו שעות כדי לחשב את שווי התורים ביום.':
      'הוסיפו שם שירות, משך ומחיר כדי לראות את הזמנים האפשריים ואת שווי היום.');
    text('explain',priced?'החישוב מניח שכל הזמן הזמין מוקדש לשירות שנבחר, ללא הפסקות.':'');
    const warning=!hours?'אין שעות עבודה ביום שנבחר.':!hours.valid?'שעת הסיום צריכה להיות אחרי שעת ההתחלה.':'משך השירות ארוך משעות העבודה ביום הזה.';
    table(starts,selected,warning);
  }
  $('show-day').onclick=()=>{
    details.open=true;
    details.querySelector('summary').focus({preventScroll:true});
    details.parentElement.scrollIntoView({block:'start'});
    $('back-team').hidden=false;
  };
  $('back-team').onclick=()=>{details.open=false;$('show-day').focus();$('back-team').hidden=true;};
  details.addEventListener('toggle',()=>{if(!details.open)$('back-team').hidden=true;});
  day.onchange=()=>{selectedDay=Number(day.value);render();};
  worker.onchange=()=>{choose(people.children[Number(worker.value)]);render();};
  service.onchange=()=>{preferred=offerings(chosen)[Number(service.value)]?.box;render();};
  let pending=false;
  function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;render();});}
  for(const type of ['input','change','click','submit','focusin']){
    document.addEventListener(type,event=>{
      if(!event.target.closest('#business,#team,[data-back]'))return;
      const p=event.target.closest('#people>section');
      if(p){
        choose(p);
        const box=event.target.closest('.service');if(box)preferred=box;
        const row=event.target.closest('.week .day');
        if(row&&type==='change')selectedDay=row.querySelector('input').checked?all('.week .day',p).indexOf(row):null;
      }
      schedule();
    });
  }
  new MutationObserver(schedule).observe(people,{childList:true,subtree:true});
  new MutationObserver(schedule).observe(document.querySelector('nav'),{attributes:true,attributeFilter:['class'],subtree:true});
  render();
})();
