// Natural document scroll drives the two scenes. The static layout is complete without JS.
(() => {
 'use strict';
 const root=document.documentElement;
 const desk=document.querySelector('#desk'), how=document.querySelector('#how');
 const stage=desk.querySelector('.stage'), reel=how.querySelector('.showroom');
 const steps=[...desk.querySelectorAll('.steps div')];
 const brands=[...how.querySelectorAll('figure')];
 const titles=[...document.querySelectorAll('.owner h3')];
 const screens=[...document.querySelectorAll('.screen')];
 const media=matchMedia('(min-height:610px)');
 const motion=window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion:no-preference)');
 const clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>x*x*(3-2*x);
 const between=(x,a,b)=>ease(clamp((x-a)/(b-a)));
 const set=(el,key,v)=>el.style.setProperty('--'+key,v.toFixed(4));
 function progress(section,scene){
   const rect=section.getBoundingClientRect();
   const inset=parseFloat(getComputedStyle(scene).top);
   return clamp((inset-rect.top)/Math.max(1,rect.height-scene.offsetHeight));
 }
 let frame=0;
 function draw(){
   frame=0;
   if(!root.classList.contains('moving'))return;
   const height=innerHeight;
   const top=desk.getBoundingClientRect().top;
   const a=progress(desk,stage),b=progress(how,reel);
   const focus=titles.map(el=>el.getBoundingClientRect().top/height);
   const reveal=screens.map(el=>el.getBoundingClientRect().top/height);
   const fly=between(a,.46,.77);
   set(stage,'settle',between(top/height,.8,.1));
   set(stage,'choose',between(a,.035,.22));
   set(stage,'confirm',between(a,.51,.68));
   set(stage,'fly',fly);
   set(stage,'show',between(a,.34,.46)*(1-between(a,.73,.82)));
   set(stage,'arc',Math.sin(Math.PI*fly));
   set(stage,'arrive',between(a,.72,.84));
   const step=between(a,.08,.23)+between(a,.64,.8);
   steps.forEach((el,i)=>{
     set(el,'visible',clamp(1-Math.abs(step-i)));
     el.style.setProperty('--shift',((i-step)*65).toFixed(2)+'%');
   });
   const index=between(b,.04,.42)+between(b,.56,.94);
   set(reel,'index',index);
   brands.forEach((el,i)=>set(el,'offset',Math.min(1,Math.max(-1,index-i))));
   titles.forEach((el,i)=>set(el,'focus',clamp(1-Math.abs(focus[i]-.45)*3.7)));
   screens.forEach((el,i)=>set(el,'zoom',1+.22*between(reveal[i],.44,.99)));
 }
 function update(){if(!frame)frame=requestAnimationFrame(draw)}
 function preference(){
   const enabled=motion.matches&&media.matches&&!root.matches('[data-be-still],[data-be-sized],[data-be-spacing]');
   root.classList.toggle('moving',enabled);
   if(!enabled)for(const el of [stage,reel,...steps,...brands,...titles,...screens])el.removeAttribute('style');
   else draw();
 }
 new MutationObserver(preference).observe(root,{attributes:true,attributeFilter:['data-be-still','data-be-sized','data-be-spacing']});
 media.addEventListener('change',preference);
 motion.addEventListener('change',preference);
 addEventListener('resize',update);
 addEventListener('scroll',update,{passive:true});
 addEventListener('pageshow',update);
 preference();
 const staff=document.querySelector('#staff-count');
 function refresh(){
   const cost=window.BookEasyTeam.cost('basic');
   const query=cost&&cost.n>1?'?staff='+cost.n:'';
   document.querySelectorAll('.plan').forEach(plan=>{
     plan.querySelectorAll('.screen,.primary').forEach(a=>a.href='/b/'+plan.id+query);
   });
   document.querySelectorAll('.full-demo').forEach(a=>a.href='/b/basic'+query);
   document.querySelector('#team-desk').href='/b/basic/?manage=1'+(query?'&'+query.slice(1):'');
   document.querySelector('#open-hub').href='/bookeasy/demo/'+query;
 }
 staff.addEventListener('input',refresh);
 addEventListener('pageshow',refresh);
 refresh();
})();
