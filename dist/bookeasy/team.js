(() => {
  const additionalStaffMonthly = 19;
  // Prices are in agorot. Apply 40% off once, round to the nearest agora.
  function plan(monthly, regularAgorot, prefix=''){
    const format=(agorot,digits)=>prefix+(agorot/100).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:2})+' ₪';
    const discounted=Math.round(regularAgorot*60/100);
    return [monthly,format(discounted,0),format(regularAgorot,2)];
  }
  const plans = {
    basic: plan(49,90000), plus: plan(89,281667), premium: plan(99,331667,'החל מ־')
  };
  const error = 'יש להזין מספר עובדים שלם וחיובי.';
  const field = document.getElementById('staff-count');
  const valid = n => Number.isSafeInteger(n) && n >= 1 && Number.isSafeInteger((n - 1) * additionalStaffMonthly + 99);
  function cost(id) {
    const n = field.valueAsNumber;
    if (!valid(n)) return null;
    const [base, setup, regular] = plans[id];
    const first = 0;
    const extra = (n - 1) * additionalStaffMonthly;
    const amount = (base + extra).toLocaleString('he-IL');
    const staff = n === 1 ? 'עובד אחד' : n.toLocaleString('he-IL') + ' עובדים';
    const label = [
      '30 ימי ניסיון · ' + first + ' ₪ לכל הצוות',
      'מהחודש השני · ' + amount + ' ₪ לחודש עבור ' + staff,
      'רק אם ממשיכים · 40% הנחה על ההקמה',
      'מחיר בתקופת ההטבה · ' + setup.replace(' ₪',' ₪'),
      'מחיר רגיל לאחר ההטבה · ' + regular.replace(' ₪',' ₪')
    ].join('\n');
    return {n,first,amount,extra,staff,setup,regular,label};
  }
  function bind(update) {
    const initial = new URLSearchParams(location.search).get('staff');
    if (initial && /^\d+$/.test(initial) && valid(Number(initial))) {
      field.defaultValue = field.value = String(Number(initial));
    }
    const buttons = document.querySelectorAll('.team-counter [data-delta]');
    function refresh() {
      const n = field.valueAsNumber;
      field.setCustomValidity(valid(n) ? '' : error);
      buttons.forEach(btn=>{btn.disabled = (valid(n) && !valid(n+Number(btn.dataset.delta)))});
      update();
    }
    buttons.forEach(btn=>btn.addEventListener('click',()=>{
      const n = field.valueAsNumber;
      field.value = String(valid(n) ? n+Number(btn.dataset.delta) : 1);
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }));
    field.addEventListener('input',refresh);
    field.form?.addEventListener('reset',()=>queueMicrotask(refresh));
    window.addEventListener('pageshow',refresh);
    refresh();
  }
  window.BookEasyTeam = {cost,bind,error};
})();
