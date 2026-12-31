async function uploadPicture(item){
  if(item.link?.expires>Date.now()+60000)return;
  const kind=item.key==='logoChoice'?'logo':'background';
  const file=item.file;
  const response=await fetch('/api/images/'+kind,{
    method:'POST',headers:{'X-BookEasy':'basic','Content-Type':file.type},
    body:file,signal:AbortSignal.timeout(90000),redirect:'error'
  });
  if(!response.ok)throw Error(response.status===429?'limit':response.status===415?'type':'upload');
  const {path,expires}=await response.json();
  if(!/^\/images\/\d{13}\/[a-f0-9-]{36}\/(logo|background)\.(png|jpg|webp)$/.test(path)
    ||!path.endsWith('/'+kind+'.'+path.split('.').pop())||!Number.isSafeInteger(expires)||expires<=Date.now()||item.file!==file)throw Error('link');
  item.link={url:new URL(path,location.origin).href,expires};
}
$('#prepare').onclick=async()=>{
  const button=$('#prepare');
  if(button.disabled)return;
  const edit=$('#review [data-back]');
  button.disabled=edit.disabled=$('#clear').disabled=true;
  $('#problem').textContent='';
  try{
    for(const item of window.pictureStates.values()){
      if(!item.file)continue;
      button.textContent=$('#file-info').textContent='מעלים '+item.title+'…';
      await uploadPicture(item);
    }
    buildReview();
    $('#send').focus();
  }catch(error){
    $('#file-info').textContent=error.message==='limit'?'בוצעו העלאות רבות. נסו שוב בעוד 15 דקות.':
      error.message==='type'?'התמונה לא התקבלה. חזרו לעריכה ובחרו תמונה אחרת.':
      'ההעלאה לא הושלמה. בדקו את החיבור ונסו שוב. התמונות עדיין בטופס.';
    button.textContent='ניסיון חוזר להעלאה';
  }finally{
    button.disabled=edit.disabled=$('#clear').disabled=false;
  }
};
