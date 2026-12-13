const get = id => document.getElementById(id);
const photos = [];
let busy = false;
function setBusy(value) {
  busy = value;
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
    figure.append(img, label, remove);
    return figure;
  }));
}
get('files').onchange = async event => {
  const files = Array.from(event.target.files);
  event.target.value = '';
  if (photos.length + files.length > 6) { get('status').textContent = '한 글에는 최대 6장을 넣을 수 있어요.'; return; }
  setBusy(true);
  try {
    const added = [];
    for (const file of files) added.push(await resizePhoto(file));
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
    const payload = {kind:'blog',topic:get('keywords').value.trim(),photos:photos.map(photo => photo.src.split(',')[1]),genre:get('genre').value,length:get('length').value,tone:get('voice').value,facts:get('facts').value};
    const response = await fetch('/api/generate', {method:'POST',headers:{'Content-Type':'application/json','x-access-code':get('code').value},body:JSON.stringify(payload)});
    const data = await response.json();
    if (!response.ok || !data.article || !data.title) throw new Error(data.error || '초안이 올바르게 생성되지 않았어요.');
    get('headline').value = data.title;
    get('article').value = data.article;
    get('tags').value = Array.isArray(data.hashtags) ? data.hashtags.join(' ') : '';
    get('result').hidden = false; preview();
    get('status').textContent = '초안이 완성됐어요. [사진 번호] 자리에 해당 사진을 배치하세요.';
    get('result').scrollIntoView({behavior:'smooth'});
  } catch (error) {get('status').textContent = error.message || '잠시 후 다시 시도해 주세요.';}
  finally {setBusy(false);}
};
function preview(){
  const box=get('preview'),size=Number(get('size').value);
  box.replaceChildren();
  box.style.cssText='background:white;color:#302a2c;padding:24px;overflow-wrap:anywhere';
  function line(text,tag,px){
    const node=document.createElement(tag);
    node.style.cssText='font-family:"'+get('font').value+'",sans-serif;font-size:'+px+'px;line-height:1.8;margin:0 0 12px';
    node.textContent=text;box.append(node);
  }
  line(get('headline').value,'h1',size+10);
  for(const text of get('article').value.split(/\n+/).filter(Boolean)){
    if(/^##\s/.test(text)){line(text.slice(3),'h2',size+5);continue}
    for(const part of text.split(/(\[사진\s*\d+\])/g).filter(Boolean)){
      const match=part.match(/^\[사진\s*(\d+)\]$/),photo=match&&photos[Number(match[1])-1];
      if(photo){const img=document.createElement('img');img.src=photo.src;img.alt=photo.name;img.style.maxWidth='100%';box.append(img)}else line(part,'p',size);
    }
  }
  line(get('tags').value,'p',size-2);
}
get('result').addEventListener('input',preview);
get('copy').onclick=async()=>{
  preview();const box=get('preview');
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([box.outerHTML],{type:'text/html'}),'text/plain':new Blob([box.innerText],{type:'text/plain'})})])}
  catch{const range=document.createRange();range.selectNodeContents(box);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);if(!document.execCommand('copy')){alert('미리보기를 선택했어요. Ctrl+C를 눌러 주세요.');return}selection.removeAllRanges()}
  get('copy').textContent='복사 완료';setTimeout(()=>get('copy').textContent='서식 포함 복사',1600);
};
const fields=['keywords','genre','length','voice','facts','headline','article','tags','font','size'];
studioProjects.register({type:'blog',title:()=>get('headline').value||get('keywords').value,capture:()=>({values:Object.fromEntries(fields.map(id=>[id,get(id).value])),photos,visible:!get('result').hidden}),restore:data=>{for(const id of fields)get(id).value=data.values[id];photos.splice(0,photos.length,...data.photos);renderPhotos();get('result').hidden=!data.visible;preview()}});
