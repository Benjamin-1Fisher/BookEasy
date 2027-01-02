(() => {
  const query = new URLSearchParams(location.search);
  const tiers = {
    basic: ['Basic','דף תורים ממותג','הלקוחות עוברים ישר לבחירת עובד, שירות ושעה.'],
    plus: ['Plus','דף נחיתה עם תורים','תמונות, שעות פעילות והזמנת תור בדף אחד.'],
    premium: ['Premium','אתר בעיצוב אישי','עברו לגלריה ובחרו מראה שממנו אפשר לקבוע תור.']
  };
  let id = 'basic';
  const get = key => document.getElementById('tier-'+key);
  if (Object.hasOwn(tiers,query.get('plan'))) {
    const plan = query.get('plan');
    query.delete('plan');
    location.replace('/b/'+plan+(query.has('staff') ? '?staff='+encodeURIComponent(query.get('staff')) : ''));
    return;
  }
  function update() {
    const [title,caption,feature] = tiers[id];
    const cost = window.BookEasyTeam.cost(id);
    const staff = cost?.n > 1 ? '?staff='+cost.n : '';
    get('cost').textContent = cost ? cost.label + (id==='premium'?'\nב־Premium ההתאמה האישית בניסיון מוגבלת. התאמות מורכבות יתחילו רק אחרי סיכום ותשלום.':'') : window.BookEasyTeam.error;
    get('caption').textContent = caption;
    get('feature').textContent = feature;
    get('open').href = '/b/'+id+staff;
    get('open').textContent = 'לניסיון של '+title+' ←';
    get('all').href = '/bookeasy/'+staff+'#plans';
    document.querySelector('.be-action').href = get('all').href;
    get('image').src = '/bookeasy/v4/'+id+'.webp';
    get('image').alt = 'מספרת קו במסלול '+title;
  }
  const options = document.querySelectorAll('.offers button');
  for (const option of options) option.addEventListener('click', () => {
    id = option.dataset.plan;
    for (const other of options) other.setAttribute('aria-pressed',option===other);
    update();
  });
  window.BookEasyTeam.bind(update);
})();
