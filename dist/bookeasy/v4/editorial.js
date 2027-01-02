// Native scrolling drives the service photo sequence. Content is legible without motion.
(() => {
 const {db,team,faces,tariff,esc,assignments}=Kav;
 const app=document.getElementById('app');
 function mount(){
  if(!app.querySelector('main'))return;
  observer.disconnect();
  const cover=app.querySelector('[class*="premium_lead__"]');
  if(!cover)return;
  const gallery=cover.nextElementSibling;
  const reel=document.createElement('section');
  reel.className='folio';
  reel.setAttribute('aria-label','שירותי המספרה');
  const photos=['0','2','3'];
  const menu=db.services.slice(0,3);
  const shot=j=>`/bookeasy/kav/${photos[j]}.webp`;
  reel.innerHTML=`<div class="printline"><span>העבודה שלנו</span><span lang="en" dir="ltr">KAV / TEL AVIV</span></div>
   <div class="cuts"><div class="negatives" aria-hidden="true">${menu.map((_,j)=>`<img src="${shot(j)}" alt="" loading="lazy">`).join('')}<div class="cut-brand" dir="ltr">KAV</div><span class="cut-count"></span></div>
    <div class="cut-index">${menu.map((s,j)=>`<article><header><bdi>0${j+1}</bdi> <span>${tariff(s)}</span></header>
      <h2>${esc(s.name)}</h2><p>${esc(s.desc)}</p><span>אצל ${s.staff.map(i=>team[i]).join(' או ')}</span>
      <button data-cut="${j}">לבחירת ספר <span aria-hidden="true">←</span></button></article>`).join('')}</div>
   </div><a class="folio-link" href="/b/premium/services/">לכל השירותים והמחירים ←</a>`;
  gallery.after(reel);
  const crew=document.createElement('section');
  crew.className='k-crew';
  crew.innerHTML=`<div class="shopprint"><img src="/bookeasy/kav/1.webp" loading="lazy" alt="מכונת התספורת והמברשת על שולחן העץ"><h2>מאחורי הכיסא</h2></div>
   <div class="crewline">${team.map((name,i)=>`<button data-barber="${i}"><img src="${faces[i]}" alt=""><span><strong>${name}</strong><span>${assignments(i).map(j=>esc(db.services[j].name)).join(' · ')}</span></span><b>לתור עם ${name} ←</b></button>`).join('')}</div>`;
  reel.after(crew);
  const book=app.querySelector('[class*="premium_mast__"] button');
  reel.addEventListener('click',e=>{
    const b=e.target.closest('[data-cut]');
    if(b){Kav.intent=+b.dataset.cut;book.click()}
  });
  crew.addEventListener('click',e=>{
    const b=e.target.closest('[data-barber]');
    if(b){Kav.personPick=+b.dataset.barber;book.click()}
  });
  const motion=window.bookEasyFullMotion||matchMedia('(prefers-reduced-motion:no-preference)');
  const rows=[...reel.querySelectorAll('article')],slides=[...reel.querySelectorAll('.negatives img')];
  const figures=[...gallery.querySelectorAll('button span img')];
  const current=reel.querySelector('.cut-count');
  const clamp=n=>Math.max(0,Math.min(1,n));
  let frame;
  const paint=()=>{
    frame=null;
    if(!motion.matches)return;
    const h=innerHeight, mobile=innerWidth<=760;
    const rect=cover.getBoundingClientRect();
    const fold=clamp(-rect.top/rect.height);
    cover.style.setProperty('--fold',fold);
    for(const [j,img] of figures.entries()){
      const r=img.parentElement.getBoundingClientRect();
      const fraction=clamp((h-r.top)/(h+r.height));
      img.style.setProperty('--drift',(fraction-.5)*(j===1?-12:12)+'%');
    }
    let selected=0;
    rows.forEach((row,j)=>{
      const r=row.getBoundingClientRect();
      const t=clamp(((mobile?.78:.67)*h-r.top)/Math.max(80,r.height*.5));
      if(j&&t>.45)selected=j;
      slides[j].style.clipPath='inset('+((1-(j?t:1))*100)+'% 0 0)';
      slides[j].style.scale=1+.08*(1-t);
    });
    const label='0'+(selected+1)+' / 03'; if(current.textContent!==label)current.textContent=label;
    rows.forEach((r,j)=>r.classList.toggle('in-print',selected===j));
    const shop=crew.getBoundingClientRect();
    crew.style.setProperty('--crop',clamp((shop.top/h-.28)*1.6));
  };
  const schedule=()=>{if(!frame&&motion.matches)frame=requestAnimationFrame(paint)};
  const configure=()=>{
    app.classList.toggle('k-still',!motion.matches);
    if(!motion.matches){slides.forEach(img=>img.removeAttribute('style'));current.textContent='';figures.forEach(img=>img.style.removeProperty('--drift'));cover.style.removeProperty('--fold');crew.style.removeProperty('--crop')}
    schedule();
  };
  motion.addEventListener('change',configure);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  configure();
 }
 const observer=new MutationObserver(mount);
 observer.observe(app,{childList:true,subtree:true});mount();
})();
