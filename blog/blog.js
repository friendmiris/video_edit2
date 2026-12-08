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
    get('result').hidden = false;
    get('status').textContent = '초안이 완성됐어요. [사진 번호] 자리에 해당 사진을 배치하세요.';
    get('result').scrollIntoView({behavior:'smooth'});
  } catch (error) {get('status').textContent = error.message || '잠시 후 다시 시도해 주세요.';}
  finally {setBusy(false);}
};
get('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(['headline','article','tags'].map(id=>get(id).value).join('\n\n')); get('status').textContent='전체 글을 복사했어요.';get('copy').textContent='복사 완료';setTimeout(()=>get('copy').textContent='글 전체 복사',1800); }
  catch {get('status').textContent='텍스트를 선택해 복사해 주세요.';}
};
