// A native button covers the moving surface. Only keyboard focus draws a hint.
// The content stays outside the button so quotes and image descriptions remain readable.
window.kavMotionSurface = function(host, name, sync, step, shift) {
  const motion = window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion:no-preference)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'k-motion-surface';
  button.dir = 'rtl';
  button.setAttribute('aria-label',name+' · תנועה אוטומטית');
  const help = document.createElement('span');
  help.hidden = true;
  help.id = host.id==='k-quotes' ? 'k-quote-help' : 'k-photo-help';
  help.textContent='רווח או Enter להפעלה ולהשהיה. לגרירה השתמשו באצבע, בעכבר או במקשי החצים.';
  button.setAttribute('aria-describedby',help.id);
  host.append(button,help);
  let running = motion.matches, onScreen = false, drag, blockClick=false, wasRunning;
  function update(){
    button.setAttribute('aria-pressed', String(running));
    button.dataset.hint = running ? 'רווח להשהיה' : 'רווח להמשך';
    sync(running && onScreen && !document.hidden && !document.querySelector('dialog[open]'));
  }
  function pause(){
    if (running) {running=false;update()}
  }
  button.addEventListener('focus',()=>{if (!drag) pause()});
  // Stop on actual hover, not when a page scrolls under a stationary cursor.
  button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse' && !e.buttons) pause()});
  // Pointer activation must not scroll a tall surface into keyboard focus.
  button.addEventListener('mousedown',e=>e.preventDefault());
  button.addEventListener('pointerdown', e=>{
    if(!e.isPrimary || e.button!==0) return;
    wasRunning = running;
    blockClick = false;
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, dx:0};
    button.setPointerCapture(e.pointerId);
    pause();
  });
  button.addEventListener('pointermove', e=>{
    if(!drag || drag.id!==e.pointerId) return;
    const dx = e.clientX-drag.x;
    if (!blockClick && (Math.abs(dx)<5 || Math.abs(dx)<Math.abs(e.clientY-drag.y))) return;
    blockClick=true;
    if (shift) shift(dx-drag.dx);
    drag.dx=dx;
  });
  button.addEventListener('pointerup',e=>{
    if(!drag || drag.id!==e.pointerId) return;
    if(!shift && Math.abs(drag.dx)>28) step(Math.sign(drag.dx));
    drag=null;
  });
  for(const type of ['pointercancel','lostpointercapture']){
    button.addEventListener(type,e=>{
      if(drag?.id===e.pointerId){drag=null;blockClick=true}
    });
  }
  button.addEventListener('click',e=>{
    if(e.detail && blockClick) return;
    running = e.detail ? !wasRunning : !running;
    update();
  });
  button.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    pause();
    step(e.key==='ArrowRight'?1:-1);
  });
  new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;update()},{threshold:.1}).observe(host);
  new MutationObserver(update).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',()=>{running=false;update()});
  update();
};
