(() => {
 const q=new URLSearchParams(location.search), el=s=>document.querySelector(s);
 const options={plus:['Plus','דף נחיתה עם תורים'],premium:['Premium','אתר בעיצוב אישי']};
 if(!Object.hasOwn(options,q.get('plan'))){
   const url=new URL('https://bookeasy-intake.workspace-559234.chatgpt.site/');
   const n=q.get('staff');
   if(/^[1-9][0-9]*$/.test(n)&&Number.isSafeInteger(+n)&&+n>1)url.searchParams.set('staff',n);
   location.replace(url.href);return;
 }
 let id=q.get('plan');
 el('#be-main').hidden=false;
 const form=el('form'), phone=form.elements.phone;
 function update(){
   const price=BookEasyTeam.cost(id), premium=id==='premium';
   document.body.dataset.plan=id;
   document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.plan===id)));
   document.title='פנייה ל־BookEasy '+options[id][0];
   if(el('#mail-status').dataset.state!=='pending')el('.cta').textContent=premium?'בקשת הצעת מחיר ←':'בקשת הצטרפות ←';
   el('#kind').textContent=options[id][1];
   el('#limit').hidden=!premium;
   el('#prompt').textContent=premium?'נחזור אליכם לשיחה קצרה לקראת הצעת מחיר אישית.':'נחזור אליכם לשיחה קצרה לפני הקמת הדף.';
   el('#price').textContent=price?'אם ממשיכים מהחודש השני · '+price.amount+' ₪ לחודש':'';
   el('#fee').hidden=!price;
   el('#offer').textContent=price?.setup||'';
   el('#regular').textContent=price?.regular||'';
   const fields=form.elements;
   fields.plan.value=id;
   fields.staff_count.value=price?.n||'';
   fields.subject.value=premium?'בקשת הצעת מחיר ל־Premium':'בקשת הצטרפות ל־Plus';
   fields.setup_price.value=price?.setup||'';
   fields.monthly_price.value=price?.amount||'';
   fields.message.value=price?[fields.subject.value,'מספר עובדים כולל — '+price.n,price.label,'ללא התחייבות. אין הפעלה או חיוב אוטומטי.'].join('\n'):'';
   el('#staff-count').setAttribute('aria-valuetext',price?.staff||'');
   el('#error').textContent=price?'':BookEasyTeam.error;
   el('.cta').dataset.label=premium?'בקשת הצעת מחיר ←':'בקשת הצטרפות ←';
   el('.cta').disabled=!price||el('#mail-status').dataset.state==='pending';
   if(!price)return;
   const params=new URLSearchParams(q);params.set('plan',id);params.set('staff',price.n);
   history.replaceState(null,'','?'+params);
   el('#back').href='/bookeasy/?demo='+id+'&staff='+price.n+'#plans';

 }
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{id=b.dataset.plan;update()};
 BookEasyTeam.bind(update);
 function flag(msg){el('#bad').textContent=msg;phone.setAttribute('aria-invalid',String(!!msg))}
 phone.oninput=()=>flag('');

 form.addEventListener('reset',()=>{
   const staff=el('#staff-count').value;
   queueMicrotask(()=>{el('#staff-count').value=staff;update()});
 });
 form.addEventListener('submit',e=>{
   const fields=form.elements;
   if(!BookEasyTeam.cost(id)||!/^\+?[\d ()-]+$/.test(phone.value.trim())||!/^\d{9,15}$/.test(phone.value.replace(/\D/g,''))){
     e.preventDefault();e.stopImmediatePropagation();flag('יש להזין מספר טלפון תקין כולל קידומת');phone.focus();return;
   }
   update();
   fields.message.value+='\nשם העסק — '+fields.business_name.value.trim()+'\nאיש קשר — '+fields.name.value.trim()+'\nטלפון — '+phone.value.trim();
 },true);
})();
