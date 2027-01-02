// Reuse the three KAV photos and existing slide state.
(() => {
  const app = document.getElementById('app');
  const mount = new MutationObserver(start);
  mount.observe(app,{childList:true,subtree:true});
  start();
  function start() {
    const lead = app.querySelector('[class*="premium_lead__"]');
    const photo = lead?.querySelector('[class*="premium_photo__"]');
    const image = photo?.querySelector('img');
    const controls = photo?.querySelector('[class*="premium_carousel__"]');
    const next = controls?.querySelector('button:last-child');
    if (!image || !next) return;
    mount.disconnect();
    lead.classList.add('kav-cover');
    const motion = window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion:no-preference)');
    const previous = controls.querySelector('button');
    controls.hidden = true;
    const label = document.createElement('div');
    label.className = 'kav-print';
    label.setAttribute('aria-hidden','true');
    photo.append(label);
    const reel = ['בתוך המספרה','בין הכיסאות','עיצוב זקן'];
    const descriptions = ['תספורת במספרת קו','עמדות התספורת מול המראות','תקריב של זקן מעוצב'];
    let timer, oldFrame, fade;
    function updateCaption() {
      const index = Number.parseInt(controls.querySelector('span').textContent,10)-1;
      image.alt = descriptions[index];
      label.textContent = reel[index];
    }
    function schedule(play) {
      clearInterval(timer);
      if (!play) {clearFrame();return}
      timer = setInterval(() => { if(image.complete) next.click(); },4600);
    }
    function clearFrame() {
      fade?.cancel();
      oldFrame?.remove();
      oldFrame = null;
    }
    controls.addEventListener('click',() => {
      clearFrame();
      if (!motion.matches || !image.naturalWidth) return;
      oldFrame = image.cloneNode();
      oldFrame.className = 'kav-last';
      oldFrame.alt = '';
      oldFrame.setAttribute('aria-hidden','true');
      photo.append(oldFrame);
    },true);
    image.addEventListener('load',() => {
      updateCaption();
      if (!oldFrame) return;
      fade = oldFrame.animate([{opacity:1},{opacity:0}],{duration:750,easing:'ease-in-out'});
      fade.onfinish = clearFrame;
    });
    updateCaption();
    window.kavMotionSurface(photo,'תמונות המספרה',schedule,dir=>(dir>0?previous:next).click());
  }
})();
