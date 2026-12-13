// Measure the browser's wrapped lines so Korean text and mixed scripts retain their layout.
async function blogImage(){
  preview();
  const page=get('preview').cloneNode(true);
  page.removeAttribute('id');
  Object.assign(page.style,{position:'absolute',left:'-10000px',top:'0',width:'720px',boxSizing:'border-box',fontFamily:'"'+get('font').value+'",sans-serif'});
  document.body.append(page);
  try{
    const images=Array.from(page.querySelectorAll('img'));
    await Promise.all(images.map(img=>img.decode()));
    await document.fonts.ready;
    const bounds=page.getBoundingClientRect(),height=Math.ceil(bounds.height);
    const scale=Math.min(2,16000/height);
    if(scale<1)throw Error('한 장으로 복사하기에는 글이 너무 길어요. 사진이나 본문을 줄여 주세요.');
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(bounds.width*scale);canvas.height=Math.ceil(height*scale);
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,bounds.width,height);
    function paint(node){
      if(node.nodeType===Node.TEXT_NODE){
        const style=getComputedStyle(node.parentElement),range=document.createRange();
        ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
        ctx.fillStyle=style.color;ctx.textBaseline='middle';
        let row='',x=0,y=0;
        function flush(){if(row)ctx.fillText(row,x,y)}
        for(let i=0;i<node.length;){
          const start=i;i+=node.textContent.codePointAt(i)>65535?2:1;
          range.setStart(node,start);range.setEnd(node,i);
          const rect=range.getBoundingClientRect();if(!rect.width)continue;
          const center=rect.top-bounds.top+rect.height/2;
          if(!row||Math.abs(center-y)>1){flush();row='';x=rect.left-bounds.left;y=center}
          row+=node.textContent.slice(start,i);
        }
        flush();return;
      }
      if(node.nodeType!==Node.ELEMENT_NODE)return;
      const rect=node.getBoundingClientRect(),x=rect.left-bounds.left,y=rect.top-bounds.top;
      if(node.tagName==='IMG'){ctx.drawImage(node,x,y,rect.width,rect.height);return}
      const style=getComputedStyle(node);
      ctx.fillStyle=style.backgroundColor;
      for(const fragment of node.getClientRects())ctx.fillRect(fragment.left-bounds.left,fragment.top-bounds.top,fragment.width,fragment.height);
      if(node.matches('td,th')){ctx.strokeStyle=style.borderColor;ctx.lineWidth=1;ctx.strokeRect(x,y,rect.width,rect.height)}
      if(parseFloat(style.borderLeftWidth)){ctx.fillStyle=style.borderLeftColor;ctx.fillRect(x,y,parseFloat(style.borderLeftWidth),rect.height)}
      node.childNodes.forEach(paint);
    }
    paint(page);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('이미지 변환에 실패했어요.')),'image/png'));
  }finally{page.remove()}
}
get('imageCopy').onclick=async()=>{
  const button=get('imageCopy'),status=get('imageStatus');button.disabled=true;
  status.textContent='사진과 글을 복사하는 중…';
  try{
    const file=blogImage();
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);
      status.textContent='복사했어요. 네이버 블로그 본문을 클릭하고 Ctrl+V를 누르세요.';
    }catch{
      const url=URL.createObjectURL(await file),link=document.createElement('a');
      link.href=url;link.download='블로그-본문.png';link.textContent='본문 이미지 다운로드';
      status.replaceChildren('이미지 복사가 제한되어 있어요. 파일을 받아 블로그의 사진 버튼으로 첨부하세요. ',link);
      setTimeout(()=>URL.revokeObjectURL(url),300000);
    }
  }catch(error){status.textContent=error.message}finally{button.disabled=false}
};
