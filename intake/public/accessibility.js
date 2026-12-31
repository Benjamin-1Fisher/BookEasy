(() => {
 const html=document.documentElement;
 const toggle=document.getElementById('access-toggle');
 const panel=document.getElementById('access-panel');
 const close=document.getElementById('access-close');
 const actions=[['access-text','large'],['access-contrast','contrast'],['access-motion','noMotion']];
 function set(key,value){html.dataset[key]=String(value);const row=actions.find(r=>r[1]===key);document.getElementById(row[0]).setAttribute('aria-pressed',String(value));}
 function show(open){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)document.getElementById('access-title').focus();else toggle.focus();}
 toggle.addEventListener('click',()=>show(panel.hidden));close.addEventListener('click',()=>show(false));
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();show(false);}});
 for(const [id,key] of actions)document.getElementById(id).addEventListener('click',()=>set(key,html.dataset[key]!=='true'));
 document.getElementById('access-reset').addEventListener('click',()=>actions.forEach(([,key])=>set(key,false)));
 const nav=document.querySelector('nav');
 let old=-1;
 function status(){
   const spans=[...nav.querySelectorAll('span')];
   const idx=spans.reduce((last,e,i)=>e.classList.contains('on')?i:last,-1);
   spans.forEach((span,i)=>{if(i===idx)span.setAttribute('aria-current','step');else span.removeAttribute('aria-current');});
   if(old>=0&&idx!==old){
     const head=document.querySelector('article :is(form, #review):not([hidden]) h1');
     if(head){head.tabIndex=-1;head.focus({preventScroll:true});}
   }
   old=idx;
 }
 status();new MutationObserver(status).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
})();
