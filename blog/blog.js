const get = id => document.getElementById(id);
const photos = [];
let busy = false;
function setBusy(value) {
  busy = value;
  get('mosaic').disabled=value;
  get('copy').disabled=value;
  get('imageCopy').disabled=value;
  get('generate').disabled = value;
  get('files').disabled = value;
  get('photos').querySelectorAll('button').forEach(button => button.disabled = value);
}
async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 960 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL('image/jpeg', .74);
    if (src.length > 620000) throw new Error('사진 크기를 줄인 뒤 다시 추가해 주세요.');
    return {name:file.name, src};
  } finally { URL.revokeObjectURL(url); }
}
function renderPhotos() {
  get('photos').replaceChildren(...photos.map((photo, index) => {
    const figure = document.createElement('figure');
    const img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.name;
    const label = document.createElement('figcaption');
    label.textContent = (index + 1) + '. ' + photo.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '삭제';
    remove.onclick = () => { photos.splice(index, 1); renderPhotos(); };
    figure.append(img, label);
    if(get('mosaic').checked){
      const note=document.createElement('p'),edit=document.createElement('button');
      note.textContent=photo.maskNote||'사진을 확인해 주세요.';edit.type='button';edit.textContent='직접 가리기';
      edit.onclick=()=>editMask(photo).catch(()=>alert('사진을 열 수 없어요.'));
      figure.append(note,edit);
    }
    figure.append(remove);
    return figure;
  }));
  if(!get('result').hidden)preview();
}
get('mosaic').onchange=async()=>{
  setBusy(true);
  try{
    if(get('mosaic').checked){
      get('status').textContent='사진에서 얼굴을 찾고 있어요…';
      for(const photo of photos)await maskPhoto(photo);
    }else{
      for(const photo of photos){photo.src=photoOriginals.get(photo)||photo.src;delete photo.maskNote}
    }
    get('status').textContent='';renderPhotos();
  }catch{photos.splice(0);renderPhotos();get('status').textContent='사진을 처리할 수 없어 첨부에서 제외했어요. 다시 선택해 주세요.'}
  finally{setBusy(false)}
};
get('files').onchange = async event => {
  const files = Array.from(event.target.files);
  event.target.value = '';
  if (photos.length + files.length > 6) { get('status').textContent = '한 글에는 최대 6장을 넣을 수 있어요.'; return; }
  setBusy(true);
  try {
    const added = [];
    for (const file of files){const photo=await resizePhoto(file);if(get('mosaic').checked)await maskPhoto(photo);added.push(photo)}
    photos.push(...added);
    renderPhotos();
    get('status').textContent = '';
  } catch { get('status').textContent = '사진을 읽을 수 없어요. JPG·PNG 또는 더 작은 사진을 선택하세요.'; }
  finally { setBusy(false); }
};
get('compose').onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  if (!get('keywords').value.trim()) {get('status').textContent='키워드를 입력해 주세요.';return;}
  if (!get('result').hidden && !confirm('현재 초안을 새 글로 바꿀까요?')) return;
  setBusy(true);
  get('status').textContent = '키워드와 사진을 바탕으로 글을 쓰고 있어요…';
  try {
    const payload = {kind:'blog',topic:get('keywords').value.trim(),photos:photos.map(photo => photo.src.split(',')[1]),genre:get('genre').value,length:get('length').value,tone:get('voice').value,facts:[...eventRows().filter(([id])=>id!=='mapUrl').map(([,label,value])=>label+' '+value),get('facts').value].join('\n')};
    const response = await fetch('/api/generate', {method:'POST',headers:{'Content-Type':'application/json','x-access-code':get('code').value},body:JSON.stringify(payload)});
    const data = await response.json();
    if (data.code === 'BAD_CODE') {get('access').hidden=false;get('code').focus();}
    if (!response.ok || !data.article || !data.title) throw new Error(data.error || '초안이 올바르게 생성되지 않았어요.');
    get('headline').value = data.title;
    get('article').value = eventIntro(draftRows(payload.topic,data.event)) + data.article.trim();
    get('tags').value = Array.isArray(data.hashtags) ? data.hashtags.join(' ') : '';
    get('result').hidden = false; preview();
    get('status').textContent = '초안이 완성됐어요. [사진 번호] 자리에 해당 사진을 배치하세요.';
    get('result').scrollIntoView({behavior:'smooth'});
  } catch (error) {get('status').textContent = error.message || '잠시 후 다시 시도해 주세요.';}
  finally {setBusy(false);}
};
const eventFields={schedule:'날짜·시간',venue:'장소',booking:'예약 방법',mapUrl:'네이버 지도'};
function eventRows(){return Object.entries(eventFields).map(([id,label])=>[id,label,get(id).value.trim()]).filter(row=>row[2]);}
function draftRows(memo,event={}){
  const short=memo.trim().match(/^(\d{1,2})[./](\d{1,2})\.?\s*[~～–-]\s*(?:(\d{1,2})[./](?=\d))?(\d{1,2})\.?\s+([^,;\n]+)$/);
  const inferred={...(event||{})};
  if(short){
    inferred.schedule=Number(short[1])+'월 '+Number(short[2])+'일~'+(short[3]?Number(short[3])+'월 ':'')+Number(short[4])+'일';
    if(!inferred.venue)inferred.venue=short[5];
  }
  return Object.entries(eventFields).map(([id,label])=>[id,label,get(id).value.trim()||String(inferred[id]||'').trim()]).filter(row=>row[2]);
}
function eventIntro(rows){
  return rows.length?'## 행사 정보 안내\n'+rows.map(([,label,value])=>label+' | '+value).join('\n')+'\n\n':'';
}
function preview(){
  const box=get('preview'),size=Number(get('size').value);
  box.replaceChildren();
  box.style.cssText='background:white;color:#302a2c;padding:24px;overflow-wrap:anywhere';
  function line(text,tag,px){
    const node=document.createElement(tag);
    node.style.cssText='font-family:"'+get('font').value+'",sans-serif;font-size:'+px+'px;line-height:1.8;margin:0 0 12px';
    appendBlogText(node,text);box.append(node);
  }
  line(get('headline').value,'h1',size+10);
  let body=get('article').value;
  const rows=[];
  const lines=body.split('\n');
  if(lines[0]==='## 행사 정보 안내'){
    let index=1;
    for(;index<lines.length;index++){
      const field=Object.entries(eventFields).find(([,label])=>lines[index].startsWith(label+' | '));
      if(!field)break;
      rows.push([...field,lines[index].slice(field[1].length+3)]);
    }
    if(rows.length)body=lines.slice(index).join('\n').trimStart();
  }
  if(rows.length){
    const panel=document.createElement('div');panel.style.cssText='padding:16px;background:#fff4f6;border-left:4px solid #933958;margin-bottom:20px';
    const heading=document.createElement('strong');heading.textContent='행사 정보 안내';heading.style.cssText='font-size:'+(size+4)+'px;color:#802e4d';panel.append(heading);
    for(const [id,label,value] of rows){
      const row=document.createElement('p'),key=document.createElement('b');key.textContent=label+'　';row.append(key);row.style.cssText='margin:7px 0;font-size:'+size+'px';
      if((id==='mapUrl'||id==='booking')&&/^https?:\/\/[^\s]+$/i.test(value)){const a=document.createElement('a');a.href=value;a.textContent=value;row.append(a)}else appendBlogText(row,value);
      panel.append(row);
    }
    box.append(panel);
  }
  const bodyLines=body.split('\n');
  const isTableRow=text=>/^\s*\|.*\|\s*$/.test(text);
  for(let index=0;index<bodyLines.length;index++){
    const text=bodyLines[index];
    if(!text.trim())continue;
    if(/^\s*[-*•]\s+/.test(text)){
      const list=document.createElement('ul');
      list.style.cssText='list-style:none;padding-left:12px;margin:4px 0 16px;font-size:'+size+'px;font-family:"'+get('font').value+'",sans-serif;line-height:1.8';
      do{
        const item=document.createElement('li');
        item.style.cssText='padding-left:1em;text-indent:-1em;margin:5px 0';
        item.append('•　');appendBlogText(item,bodyLines[index].replace(/^\s*[-*•]\s+/,''));list.append(item);
        index++;
      }while(index<bodyLines.length&&/^\s*[-*•]\s+/.test(bodyLines[index]));
      index--;box.append(list);continue;
    }
    if(isTableRow(text)){
      const group=[text];
      while(index+1<bodyLines.length&&isTableRow(bodyLines[index+1]))group.push(bodyLines[++index]);
      appendBlogTable(box,group,size,get('font').value);continue;
    }
    if(/^##\s/.test(text)){line(text.slice(3),'h2',size+5);continue}
    for(const part of text.split(/(\[사진\s*\d+\])/g).filter(Boolean)){
      const match=part.match(/^\[사진\s*(\d+)\]$/),photo=match&&photos[Number(match[1])-1];
      if(photo){const img=document.createElement('img');img.src=photo.src;img.alt=photo.name;img.style.maxWidth='100%';box.append(img)}else line(part,'p',size);
    }
  }
  line(get('tags').value,'p',size-2);
}
get('eventInfo').addEventListener('input',preview);
get('result').addEventListener('input',preview);
get('copy').onclick=async()=>{
  preview();const box=get('preview');
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob(['<meta charset="utf-8">'+box.outerHTML],{type:'text/html'}),'text/plain':new Blob([box.innerText],{type:'text/plain'})})])}
  catch{const range=document.createRange();range.selectNodeContents(box);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);if(!document.execCommand('copy')){alert('미리보기를 선택했어요. Ctrl+C를 눌러 주세요.');return}selection.removeAllRanges()}
  get('copy').textContent='복사 완료';setTimeout(()=>get('copy').textContent='서식 포함 복사',1600);
};
get('plainCopy').onclick=async()=>{preview();try{await navigator.clipboard.writeText(get('preview').innerText);get('plainCopy').textContent='텍스트 복사 완료';setTimeout(()=>get('plainCopy').textContent='텍스트만 복사',1500)}catch{alert('미리보기에서 글을 선택해 복사해 주세요.')}};
const fields=[...Object.keys(eventFields),'keywords','genre','length','voice','facts','headline','article','tags','font','size'];
studioProjects.register({type:'blog',title:()=>get('headline').value||get('keywords').value,capture:()=>{if(busy)throw Error('사진 처리 중');return {bodyVersion:1,mosaic:get('mosaic').checked,values:Object.fromEntries(fields.map(id=>[id,get(id).value])),photos,visible:!get('result').hidden}},restore:data=>{get('mosaic').checked=Boolean(data.mosaic);if(data.mosaic)get('status').textContent='저장본에는 처리된 사진만 들어 있어요. 원본이 필요하면 다시 첨부하세요.';for(const id of fields)get(id).value=data.values[id]??get(id).value;if(data.visible&&!data.bodyVersion)get('article').value=eventIntro(eventRows())+get('article').value;photos.splice(0,photos.length,...data.photos);renderPhotos();get('result').hidden=!data.visible;preview()}});
