// Demo-only. Keep the original two examples and expose each quote just once.
(() => {
  const app = document.querySelector('#app');
  const observer = new MutationObserver(mount);
  observer.observe(app, {childList:true, subtree:true});
  mount();

  function mount() {
    const panel = app.querySelector('section[class*="premium_quotes__"] > div');
    if (!panel || !panel.querySelector('blockquote')) return;
    observer.disconnect();
    const heading = panel.querySelector('h2');
    heading.id = 'k-examples';
    heading.textContent = 'המלצות להמחשה בלבד';
    const originals = Array.from(panel.querySelectorAll('blockquote'), node => {
      const copy = node.cloneNode(true);
      copy.hidden = false;
      return copy;
    });
    const examples = [
      ['יובל', 'באתי עם תמונה ישנה שלי. נועם הבין מה אהבתי בה ואיפה רציתי לשנות.'],
      ['רוני', 'פעם ראשונה שצבעתי את השיער. בחרנו גוון עדין שנראה טבעי גם בשמש.'],
      ['איתי', 'דניאל הראה לי איך לסדר את השיער בבוקר בלי מייבש. זה עובד גם בבית.'],
      ['גיא', 'נתתי לשיער לגדול חצי שנה. הפעם סידרנו את הקצוות ושמרנו על האורך.']
    ];
    for (const [name, text] of examples) {
      const quote = document.createElement('blockquote');
      const cite = document.createElement('cite');
      cite.textContent = name;
      quote.append('״' + text + '״', cite);
      originals.push(quote);
    }
    panel.classList.add('k-examples');
    const bar = document.createElement('div');
    bar.className = 'k-examples-bar';
    bar.append(heading);
    const viewport = document.createElement('div');
    viewport.id = 'k-quotes';
    viewport.setAttribute('role','group');
    viewport.setAttribute('aria-labelledby',heading.id);
    const track = document.createElement('div');
    track.className = 'k-track';
    const group = document.createElement('div');
    group.dir = 'rtl';
    group.append(...originals);
    track.style.setProperty('--quote-count', originals.length);
    const twin = group.cloneNode(true);
    twin.setAttribute('aria-hidden','true');
    twin.inert = true;
    track.append(group,twin);
    viewport.append(track);
    panel.replaceChildren(bar,viewport);

    // Physical X coordinates avoid browser-specific RTL scrollLeft conventions.
    // Each cycle has the exact rendered width of one set, including its gutters.
    const motion = window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion:no-preference)');
    let frame = 0, last = 0;
    let cycle = 0, x = 0;
    function paint() {
      if (!cycle) return;
      x = ((x % cycle) + cycle) % cycle;
      track.style.transform = 'translate3d('+(x-cycle)+'px,0,0)';
    }
    function measure() {
      const width = group.getBoundingClientRect().width;
      if (!width) return;
      x = cycle ? x * width / cycle : width / originals.length * (motion.matches ? .96 : 1);
      cycle = width;
      paint();
    }
    function tick(now) {
      if (last) x += Math.min(100, now-last) * .011;
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    }
    function sync(play) {
      cancelAnimationFrame(frame);
      last=0;
      if(play) frame=requestAnimationFrame(tick);
    }
    function advance(direction) {
      const step=cycle/originals.length;
      if(!step) return;
      x=(direction>0 ? Math.floor(x/step+.001)+1 : Math.ceil(x/step-.001)-1)*step;
      paint();
    }
    new ResizeObserver(measure).observe(group);
    measure();
    window.kavMotionSurface(viewport, 'המלצות להמחשה', sync, advance, delta=>{x+=delta;paint()});
  }
})();
