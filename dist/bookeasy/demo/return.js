// Preserve real links and browser history, including when storage is disabled.
(() => {
  const params = new URLSearchParams(location.search);
  const valid = id => ['basic','plus','premium'].includes(id);
  const ribbon = document.querySelector('.be-join[data-tier]');
  if (!ribbon) {
    const id = params.get('demo');
    if (!valid(id) || location.hash !== '#plans') return;
    const plan = document.getElementById(id);
    if (!plan) return;
    addEventListener('pageshow', event => {
      if (event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (location.hash !== '#plans') return;
        plan.querySelector('h3').tabIndex = -1;
        plan.querySelector('h3').focus({preventScroll:true});
        plan.scrollIntoView({block:'start',behavior:'instant'});
      }));
    }, {once:true});
    return;
  }
  const staff = params.get('staff');
  const context = new URLSearchParams();
  if (/^[1-9]\d*$/.test(staff) && Number.isSafeInteger(+staff) && +staff>1) context.set('staff',staff);
  context.set('demo', valid(params.get('demo')) ? params.get('demo') : ribbon.dataset.tier);
  ribbon.querySelector('.be-return').href = '/bookeasy/?'+context+'#plans';
  // Carry the source plan through the React demo's cross-links and manager.
  function decorate(link) {
    const url = new URL(link.href);
    if (url.origin !== location.origin || !/^\/b\/(basic|plus|premium)(\/|$)/.test(url.pathname)) return;
    context.forEach((v,k) => url.searchParams.set(k,v));
    link.href = url.href;
  }
  const app = document.getElementById('app');
  const barLink=ribbon.querySelector('.be-return');
  function applyExit(){
    app.querySelectorAll('a[href="/bookeasy/#plans"]').forEach(el=>{
      if(el.closest('aside'))el.hidden=true;
      else el.href=barLink.href;
    });
  }
  function update() { applyExit(); app.querySelectorAll('a[href^="/b/"]').forEach(decorate); }
  new MutationObserver(update).observe(app,{childList:true,subtree:true});
  update();
})();
