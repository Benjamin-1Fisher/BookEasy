/* Keep files in this browser until explicit upload from review. */
(() => {
  const $=id=>document.getElementById(id);
  const panels=[...document.querySelectorAll('.asset')];
  const review=$('review-files'), list=$('files-list'), note=$('file-info');
  const metadata=new Map();
  const allowed=new Set(['image/jpeg','image/png','image/webp']);
  let connection;
  function database(){
    return connection ||= new Promise((resolve,reject)=>{
      const request=indexedDB.open('bookeasy.intake.assets',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('pictures');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('storage blocked'));
    });
  }
  async function storage(key,op,value){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pictures',op==='get'?'readonly':'readwrite');
      const store=tx.objectStore('pictures');
      const req=op==='put'?store.put(value,key):store[op](key);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  }
  window.pictureStates=metadata;
  const files=()=>Array.from(metadata.values()).filter(a=>a.file).map(a=>a.file);
  function reviewFiles(){
    const selected=files();
    list.replaceChildren();
    review.hidden=selected.length===0;
    if(!selected.length)return;
    note.textContent='בלחיצה על העלאה התמונות יישמרו בענן. כל מי שיקבל את הקישורים יוכל לצפות בהן במשך 30 יום.';
    for(const state of metadata.values()){
      if(!state.file)continue;
      const a=document.createElement('a');
      a.href=state.url;a.download=state.file.name;
      const img=new Image();img.alt='';img.src=state.url;
      const label=document.createElement('span');label.textContent=state.title+' · '+state.file.name;
      a.append(img,label);a.title='שמירת עותק במכשיר';list.append(a);
    }
  }
  function release(state){
    if(state.url)URL.revokeObjectURL(state.url);
    state.url='';state.file=null;state.link=null;
  }
  function paint(state){
    const {file,panel,title,choice,url}=state;
    const img=panel.querySelector('img'),label=panel.querySelector('.filename');
    const select=panel.querySelector('select');
    const picked=file!==null;
    if(picked)img.src=url;else img.removeAttribute('src');
    img.hidden=!picked;label.hidden=!picked;label.textContent=file?.name||'';
    panel.querySelector('.remove-image').hidden=!picked;
    panel.querySelector('.alternative').hidden=picked;
    select.value=picked?'':choice.value;
    panel.querySelector('.pick-label').textContent=picked?'החלפה':select.selectedIndex>0?select.selectedOptions[0].textContent:'העלאת '+title;
    panel.querySelector('.pick').setAttribute('aria-label',(picked?'החלפת ':'העלאת ')+title);
    reviewFiles();
  }
  function save(state){
    state.choice.dispatchEvent(new Event('input',{bubbles:true}));
  }
  async function validate(file){
    if(file.size>10*1024*1024)throw new Error('בחרו תמונה עד 10 מגה־בייט.');
    if(!allowed.has(file.type)||!file.size)throw new Error('בחרו קובץ JPG, PNG או WebP.');
    const url=URL.createObjectURL(file);
    const image=new Image();image.src=url;
    try{
      await image.decode();
      if(!image.naturalWidth||!image.naturalHeight)throw new Error();
    }catch{
      URL.revokeObjectURL(url);throw new Error('לא ניתן לפתוח את התמונה. נסו קובץ אחר.');
    }
    return url;
  }
  for(const panel of panels){
    const key=panel.dataset.key;
    const input=panel.querySelector('input[type=file]');
    const state={key,panel,choice:$(key),title:panel.dataset.title,file:null,url:'',version:0};
    const feedback=panel.querySelector('.asset-status');
    metadata.set(key,state);
    const pick=panel.querySelector('.pick');
    pick.onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files[0];input.value='';if(!file)return;
      const version=++state.version;
      feedback.textContent='בודקים את התמונה…';
      let url;
      try{url=await validate(file);}catch(error){if(version===state.version)feedback.textContent=error.message;return;}
      if(version!==state.version){URL.revokeObjectURL(url);return;}
      release(state);state.url=url;state.file=file;
      state.choice.value='נבחר קובץ — '+file.name.replace(/[\r\n]/g,' ');
      paint(state);save(state);feedback.textContent='';
      try{await storage(key,'put',file);}
      catch{if(version===state.version)feedback.textContent='התמונה זמינה עד סגירת הדף או רענון בלבד.';}
    };
    function clear(value=''){
      state.version++;
      release(state);state.choice.value=value;feedback.textContent='';
      paint(state);save(state);storage(key,'delete').catch(()=>{});
    }
    panel.querySelector('.remove-image').onclick=()=>{clear();pick.focus();};
    panel.querySelector('select').onchange=e=>{clear(e.target.value);};
    paint(state);
    if(state.choice.value.startsWith('נבחר קובץ')){
      const version=state.version;
      feedback.textContent='שחזור תמונה…';
      storage(key,'get').then(async file=>{
        if(version!==state.version)return;
        if(!file||!state.choice.value.endsWith(' — '+file.name.replace(/[\r\n]/g,' ')))throw new Error();
        const url=await validate(file);
        if(version!==state.version){URL.revokeObjectURL(url);return;}
        state.url=url;state.file=file;feedback.textContent='';paint(state);
        if(!$('review').hidden)buildReview();
      }).catch(()=>{
        if(version!==state.version)return;
        state.choice.value='';save(state);paint(state);
        feedback.textContent='יש לבחור שוב את התמונה במכשיר הזה.';
        if(!$('review').hidden){
          buildReview();
          $('problem').textContent='תמונה לא שוחזרה. חזרו לפרטי העסק כדי לבחור אותה מחדש.';
        }
      });
    }
  }
  if(!$('review').hidden)buildReview();
  window.clearIntakePictures=async()=>{
    for(const state of metadata.values()){state.version++;release(state);}
    if(!connection&&!window.indexedDB)return;
    await Promise.allSettled(panels.map(panel=>storage(panel.dataset.key,'delete')));
  };
})();

