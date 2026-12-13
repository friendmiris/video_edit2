(() => {
  const routes = {blog:'블로그', shorts:'쇼츠', cardnews2:'카드뉴스', lyric:'가사 영상'};
  let adapter, currentId = new URLSearchParams(location.search).get('project');
  const database = new Promise((resolve,reject) => {
    const request = indexedDB.open('contentStudioProjects',1);
    request.onupgradeneeded = () => {
      for (const name of ['items','details']) request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  async function transaction(mode, action) {
    const db = await database;
    return new Promise((resolve,reject) => {
      const tx = db.transaction(['items','details'],mode);
      const request = action(tx.objectStore('items'),tx.objectStore('details'));
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  }
  function button(label, action) {
    const node = document.createElement('button');
    node.type='button'; node.textContent=label; node.onclick=action;
    return node;
  }
  const bar=document.createElement('div'), dialog=document.createElement('dialog');
  bar.className='projectBar';dialog.className='projectDialog';
  document.head.insertAdjacentHTML('beforeend','<style>.projectBar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.projectBar button,.projectDialog button{font:600 14px system-ui;color:#69324c;background:#fff7f9;border:1px solid #dbc4ce;padding:8px 12px;border-radius:8px;cursor:pointer}.projectDialog{background:white;color:#30252b;border:0;border-radius:18px;padding:24px;width:min(540px,86vw);max-height:75vh}.projectDialog::backdrop{background:#23182288}.projectDialog article{display:flex;gap:8px;align-items:center;border-top:1px solid #eee;padding:12px 0}.projectDialog strong{flex:1;overflow-wrap:anywhere}.projectDialog small{display:block;color:#665961}</style>');
  (document.querySelector("header") || document.querySelector("main nav") || document.body).append(bar);
  document.body.append(dialog);
  dialog.innerHTML='<h2>내 콘텐츠</h2><p>이 브라우저에 저장한 작업입니다.</p><section></section>';
  dialog.append(button('닫기',()=>dialog.close()));
  const area=dialog.querySelector('section');
  async function list() {
    area.replaceChildren();
    if(!dialog.open)dialog.showModal();
    try {
      const rows=await transaction('readonly',items=>items.getAll());
      if(!rows.length)area.textContent='저장한 콘텐츠가 아직 없어요.';
      for(const row of rows.sort((a,b)=>b.time-a.time)){
        const line=document.createElement('article'), title=document.createElement('strong'), meta=document.createElement('small');
        title.textContent=row.title;meta.textContent=routes[row.type]+' · '+new Date(row.time).toLocaleString('ko-KR');title.append(meta);
        line.append(title,button('이어서 편집',()=>location.assign('/'+row.type+'/?project='+row.id)),button('삭제',async()=>{
          if(!confirm('이 저장본을 삭제할까요?'))return;
          try {await transaction('readwrite',(items,details)=>{items.delete(row.id);details.delete(row.id)});if(currentId===row.id)reset();await list()}catch{alert('삭제하지 못했어요. 다시 시도해 주세요.')}
        }));area.append(line);
      }
    } catch {area.textContent='이 브라우저에서 저장 목록을 열 수 없어요.'}
  }
  function reset(){currentId=null;history.replaceState(null,'',location.pathname)}
  bar.append(button('내 콘텐츠',list));
  window.studioProjects={list,reset,async register(config){
    adapter=config;
    const save=button('저장하기',async()=>{
      const title=prompt('저장할 콘텐츠 이름',config.title() || routes[config.type])?.trim();
      if(!title)return;
      save.disabled=true;
      try{
        const data=await config.capture(), id=currentId||crypto.randomUUID();
        await transaction('readwrite',(items,details)=>{items.put({id,title,type:config.type,time:Date.now()},id);details.put(data,id)});
        currentId=id;history.replaceState(null,'','?project='+id);save.textContent='저장 완료';
        setTimeout(()=>save.textContent='저장하기',1500);
      }catch{alert('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.')}finally{save.disabled=false}
    });bar.prepend(save);
    if(currentId){save.disabled=true;try{
      const row=await transaction('readonly',items=>items.get(currentId));
      if(row?.type!==adapter.type)throw Error();
      await config.restore(await transaction('readonly',(_,details)=>details.get(currentId)));
    }catch{alert('저장본을 열지 못했어요. 내 콘텐츠에서 다시 선택해 주세요.');reset()}finally{save.disabled=false}}
  }};
})();
