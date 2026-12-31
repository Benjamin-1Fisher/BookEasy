const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const days = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
const sections = [$('#business'), $('#team'), $('#review')];
const people = $('#people');
const FIRST_WORKER_PRICE = 49;
const EXTRA_WORKER_PRICE = 20;
const workerPrice = index => index === 0 ? FIRST_WORKER_PRICE : EXTRA_WORKER_PRICE;
const price = () => Array.from(people.children).reduce((sum, _, index) => sum + workerPrice(index), 0);

let currentStep = 0;
function show(step) {
  currentStep = step;
  sections.forEach((section, i) => section.hidden = i !== step);
  all('nav span').forEach((span,i) => span.classList.toggle('on', i <= step));
  $('#problem').textContent = '';
  window.scrollTo(0,0);
  saveDraft();
}
function updateReceipt() {
  const list = $('#receipt-lines');
  const workers = Array.from(people.children);
  const previousLength = list.children.length;
  const rows = workers.map((person,index) => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'receipt-name';
    const name = $('.name',person)?.value.trim();
    label.textContent = 'עובד ' + (index+1) + (name ? ' · ' + name : '');
    const amount = document.createElement('bdi');
    amount.className = 'receipt-price';
    amount.textContent = workerPrice(index) + ' ₪';
    row.append(label,amount);
    return row;
  });
  list.replaceChildren(...rows);
  if (workers.length > previousLength) list.scrollTop = list.scrollHeight;
  $('#amount').textContent = price() + ' ₪';
  $('#worker-count').textContent = workers.length === 1 ? 'עובד אחד' : workers.length + ' עובדים';
}
function update() {
  updateReceipt();
  all('section',people).forEach((person,i) => {
    $('h2',person).textContent = 'עובד ' + (i+1);
    $('.delete',person).hidden = people.children.length === 1;
    const services = all('.service',person);
    services.forEach(service => $('.remove',service).hidden = services.length === 1);
  });
}
function service(person, values = []) {
  const box = document.createElement('div');
  box.className = 'service';
  box.innerHTML = `<label class="wide">שם השירות<input required maxlength="80" pattern=".*\\S.*" minlength="2"></label>
    <label>מחיר בש״ח<input type="number" inputmode="decimal" min="0" max="10000" step="0.01" required></label>
    <label>משך בדקות<input type="number" inputmode="numeric" min="15" max="360" required></label>
    <button class="remove wide" type="button">הסרת שירות</button>`;
  all('input',box).forEach((field,i) => field.value = values[i] ?? '');
  $('.remove',box).onclick = () => { box.remove(); update(); saveDraft(); };
  $('.services',person).append(box);
  update();
  return box;
}
function addPerson(source) {
  const person = document.createElement('section');
  person.innerHTML = `<div class="row"><h2></h2><button type="button" class="remove delete">הסרת עובד</button></div>
    <label>שם שיופיע ללקוחות<input class="name" required maxlength="80" pattern=".*\\S.*" autocomplete="off"></label>
    <div><strong>שעות עבודה</strong><br><small>סמנו את ימי העבודה והגדירו שעת התחלה וסיום.</small>
      <div class="day"><span>יום</span><span>התחלה</span><span>סיום</span></div>
      <div class="week"></div>
      <button type="button" class="copyday">העתקת שעות היום הראשון לכל הימים המסומנים</button>
    </div>
    <div><strong>שירותים</strong><p>כולל זמן התארגנות, בין 15 ל־360 דקות לכל שירות.</p>
      <div class="services"></div>
      <div class="tools"><button type="button" class="addService">+ הוספת שירות</button>
      <button type="button" class="duplicate">שכפול לעובד נוסף</button></div>
    </div>`;
  people.append(person);
  days.forEach((day,i) => {
    const row = document.createElement('div');
    row.className = 'day';
    row.innerHTML = '<label><input type="checkbox">' + day + '</label><input type="time" required><input type="time" required>';
    const [active,start,end] = all('input', row);
    const previous = source ? all('input', all('.week .day',source)[i]) : [];
    active.checked = previous[0]?.checked ?? false;
    start.value = previous[1]?.value ?? '09:00';
    end.value = previous[2]?.value ?? '17:00';
    start.setAttribute('aria-label','תחילת יום ' + day);
    end.setAttribute('aria-label','סוף יום ' + day);
    active.onchange = () => { start.disabled = end.disabled = !active.checked; };
    active.onchange();
    $('.week', person).append(row);
  });
  $('.copyday',person).onclick = () => {
    const rows = all('.week .day',person).filter(row => $('input',row).checked);
    if (rows.length < 2) return invalid($('.week input',person),'סמנו לפחות שני ימי עבודה');
    const [,from,to] = all('input',rows[0]);
    for (const row of rows.slice(1)) {
      const [,start,end] = all('input',row);
      start.value = from.value;
      end.value = to.value;
    }
  };
  if (source) {
    all('.service',source).forEach(box => service(person,all('input',box).map(field => field.value)));
  } else service(person);
  $('.duplicate',person).onclick = () => addPerson(person);
  $('.delete',person).onclick = () => {
    if (confirm('להסיר את העובד וכל הפרטים שלו?')) { person.remove(); update(); saveDraft(); }
  };
  $('.addService',person).onclick = () => $('input',service(person)).focus();
  update();
  if (!$('#team').hidden) $('.name',person).focus();
}
function invalid(field,message) {
  field.setCustomValidity(message);
  field.reportValidity();
  field.setCustomValidity('');
}
$('#business').onsubmit = event => {
  event.preventDefault();
  const desc = $('[name=description]');
  if (!desc.value.trim()) return invalid(desc,'נא להוסיף תיאור קצר');
  show(1);
};
$('#team').onsubmit = event => {
  event.preventDefault();
  buildReview();
};
function buildReview() {
  const info = new FormData($('#business'));
  const lines = ['*BookEasy Basic · פרטי העסק*'];
  let pending=false, waiting=false, hasImages=false;
  for (const [field,label] of Object.entries({title:'שם העסק',address:'כתובת',phone:'טלפון',whatsapp:'וואטסאפ',description:'תיאור',color:'צבע',slug:'שם לקישור',logoChoice:'לוגו',backgroundChoice:'תמונת רקע'})) {
    const value = (info.get(field) || '').trim() || (field === 'whatsapp' ? info.get('phone').trim() : '');
    if ((field==='logoChoice'||field==='backgroundChoice') && value.startsWith('נבחר קובץ')) {
      const item=window.pictureStates?.get(field);
      hasImages=true;
      if(!item?.file) waiting=true;
      if(!item?.link || item.link.expires<=Date.now()+60000) pending=true;
      else {lines.push(label+' — '+item.link.url);continue;}
    }
    if (value) lines.push(label + ' — ' + value);
  }
  const names = new Set();
  for (const person of people.children) {
    const name = $('.name',person).value.trim();
    if (names.has(name)) return invalid($('.name',person),'בחרו שם ייחודי לכל עובד');
    names.add(name);
    lines.push('', '*עובד ' + names.size + ' · ' + name + '*');
    const week = all('.week .day',person);
    if (!week.some(row => $('input',row).checked)) return invalid($('input',week[0]),'סמנו לפחות יום עבודה אחד');
    for (const row of week) {
      const [active,start,end] = all('input',row);
      if (active.checked && start.value >= end.value) return invalid(end,'שעת הסיום צריכה להיות אחרי שעת ההתחלה');
      lines.push(days[week.indexOf(row)] + ' — ' + (active.checked ? start.value + ' עד ' + end.value : 'סגור'));
    }
    lines.push('שירותים');
    for (const box of all('.service',person)) {
      const [title,cost,duration] = all('input',box);
      if (title.value.trim().length < 2) return invalid(title,'נא להזין שם שירות');
      lines.push('• ' + title.value.trim() + ' · ' + cost.value + ' ₪ · ' + duration.value + ' דקות');
    }
  }
  lines.push('', 'מספר עובדים — ' + names.size);
  lines.push('מנוי חודשי — '+price()+' ₪', 'הקמה — 570 ₪');
  const message = lines.join('\n');
  $('#summary').textContent = message;
  const recipient = 'https://wa.me/972526886132';
  const url = recipient + '?text=' + encodeURIComponent(message);
  const long = url.length > 7400;
  $('#prepare').hidden=!pending;
  $('#prepare').disabled=waiting;
  $('#prepare').textContent=waiting?'שחזור תמונות…':'העלאת תמונות והכנת קישורים';
  $('#copy').hidden=pending;
  $('#send').hidden=pending;
  $('#long').hidden=pending || !long;
  $('#send').removeAttribute('href');
  if(!pending) $('#send').href=long ? recipient : url;
  if(hasImages&&!pending) $('#file-info').textContent='הקישורים נוספו לסיכום ותקפים ל־30 יום ממועד ההעלאה. כל מי שמחזיק בקישור יכול לצפות בתמונה.';
  $('#copy').textContent = long ? 'העתקת ההודעה' : 'העתקה';
  show(2);
};
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('#summary').textContent);
    $('#problem').textContent = 'הפרטים הועתקו. אפשר להדביק אותם בשיחה.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('#summary'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('#problem').textContent = 'בחרו בהעתקה בתפריט הדפדפן.';
  }
};
all('[data-back]').forEach(button => button.onclick = () => show(Number(button.dataset.back)));
$('#add').onclick = () => addPerson();
const draftKey = 'bookeasy.intake.v1';
let restoring = true;
let lastSnapshot = '';
let blocked = false;

function saveDraft() {
  if (restoring || blocked) return;
  const draft = {
    step: currentStep,
    business: Object.fromEntries(new FormData($('#business'))),
    people: all('section',people).map(person => ({
      name: $('.name',person).value,
      week: all('.week .day',person).map(row => {
        const [active,start,end] = all('input',row);
        return [active.checked,start.value,end.value];
      }),
      services: all('.service',person).map(box => all('input',box).map(field => field.value))
    }))
  };
  const snapshot = JSON.stringify(draft);
  if (snapshot === lastSnapshot) return;
  try {
    localStorage.setItem(draftKey,snapshot);
    lastSnapshot = snapshot;
    $('#saved').textContent = '✓ הטיוטה נשמרה במכשיר הזה';
    $('#clear').hidden = false;
  } catch {
    $('#saved').textContent = 'השמירה חסומה בדפדפן. השאירו את הדף פתוח.';
  }
}
function restore() {
  show(0);
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) {
      const count=Number(new URLSearchParams(location.search).get('staff'));
      const initial=Number.isSafeInteger(count)&&count>0&&count<=30 ? count : 1;
      for(let i=0;i<initial;i++)addPerson();
      if(count>30)$('#saved').textContent='לצוות גדול הוסיפו את העובדים בשלב הבא.';
      return;
    }
    $('#clear').hidden = false;
    const draft = JSON.parse(raw);
    if (!draft.people.length) throw Error();
    for (const field of $('#business').elements) {
      if (field.name) field.value = draft.business[field.name] ?? '';
    }
    for (const item of draft.people) {
      addPerson();
      const person = people.lastElementChild;
      $('.name',person).value = item.name;
      all('.week .day',person).forEach((row,i) => {
        const [active,start,end] = all('input',row);
        [active.checked,start.value,end.value] = item.week[i];
        active.onchange();
      });
      $('.services',person).replaceChildren();
      for (const values of item.services) service(person,values);
    }
    if (draft.step > 0 && $('#business').checkValidity()) {
      show(1);
      if (draft.step === 2 && $('#team').checkValidity()) buildReview();
    }
    lastSnapshot = raw;
    $('#saved').textContent = '✓ הטיוטה שוחזרה';
  } catch {
    people.replaceChildren();
    addPerson();
    show(0);
    $('#saved').textContent = 'הטיוטה לא זמינה. כדאי להשאיר את הדף פתוח.';
  } finally {
    updateReceipt();
    restoring = false;
  }
}
$('#clear').onclick = async () => {
  if (!confirm('למחוק את כל הפרטים השמורים במכשיר הזה ולהתחיל מחדש?')) return;
  try {
    localStorage.removeItem(draftKey);
    blocked = true;
    await window.clearIntakePictures?.();
    $('#business').reset();
    location.reload();
  } catch {
    $('#saved').textContent = 'מחיקת הטיוטה נכשלה';
  }
};
window.addEventListener('storage',event => {
  if (event.key !== draftKey) return;
  blocked = true;
  $('#saved').textContent = 'הטיוטה השתנתה בכרטיסייה אחרת. רעננו כדי לטעון אותה.';
});
document.addEventListener('input',event => {
  if (event.target.matches('#people .name')) updateReceipt();
  saveDraft();
});
document.addEventListener('change',saveDraft);
document.addEventListener('click',event => {
  if (event.target.closest('#team button[type="button"]')) saveDraft();
});
restore();

