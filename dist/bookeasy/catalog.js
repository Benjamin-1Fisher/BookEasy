(() => {
 const team = window.BookEasyTeam;
 const note = document.getElementById('cost-note');
 const plans = document.querySelectorAll('.plan');
 const counter = document.getElementById('staff-count');
 team.bind(()=>{
   const cost = team.cost('basic');
   note.textContent = cost ? '' : team.error;
   note.classList.toggle('invalid',!cost);
   plans.forEach(plan=>{
     const total = team.cost(plan.id);
     plan.querySelector('[data-first]').textContent = total ? total.first : '—';
     plan.querySelector('[data-staff]').textContent = total ? 'כולל ' + total.staff : team.error;
     plan.querySelector('[data-monthly]').textContent = total ? total.amount : '—';
     plan.querySelector('[data-setup]').textContent=total?.setup||'—';
     plan.querySelector('[data-regular]').textContent=total?.regular||'—';
     const staff = total && total.n>1 ? String(total.n) : '';
     plan.querySelector('.apply').href = plan.id === 'basic'
       ? 'https://bookeasy-intake.workspace-559234.chatgpt.site/' + (staff ? '?staff='+staff : '')
       : '/bookeasy/join/?plan='+plan.id+(staff ? '&staff='+staff : '');
   });
 });
 document.querySelectorAll('.apply').forEach(a=>a.addEventListener('click',e=>{
   if(!counter.checkValidity()){e.preventDefault();counter.reportValidity();counter.focus()}
 }));
})();

// Reuse the desktop links so anchor navigation and Back work on every screen.
(() => {
  const toggle = document.querySelector('.menu-toggle');
  const header = toggle.closest('header');
  const mobile = matchMedia('(max-width: 800px)');
  const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
  function close() {
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!expanded())));
  header.querySelector('nav').addEventListener('click', close);
  document.addEventListener('pointerdown', e => { if (expanded() && !header.contains(e.target)) close(); });
  header.addEventListener('focusout', e => { if (expanded() && e.relatedTarget && !header.contains(e.relatedTarget)) close(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && expanded()) {
      close();
      toggle.focus();
    }
  });
  mobile.addEventListener('change', close);
})();
