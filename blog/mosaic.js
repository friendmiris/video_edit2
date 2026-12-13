const photoOriginals=new WeakMap();
let faceModel;
async function getFaceModel(){
  if(!faceModel){
    faceModel=(async()=>{
      const root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
      const {FaceDetector,FilesetResolver}=await import(root+'/vision_bundle.mjs');
      const files=await FilesetResolver.forVisionTasks(root+'/wasm');
      return FaceDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'},runningMode:'IMAGE',minDetectionConfidence:0.35});
    })().catch(error=>{faceModel=null;throw error});
  }
  return faceModel;
}
async function photoCanvas(src){
  const image=new Image();image.src=src;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  canvas.getContext('2d').drawImage(image,0,0);return canvas;
}
function maskArea(canvas,x,y,w,h){
  const ctx=canvas.getContext('2d'),tiny=document.createElement('canvas');
  tiny.width=Math.min(5,Math.max(1,Math.round(w/8)));tiny.height=Math.min(5,Math.max(1,Math.round(h/8)));
  tiny.getContext('2d').drawImage(canvas,x,y,w,h,0,0,tiny.width,tiny.height);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(tiny,0,0,tiny.width,tiny.height,x,y,w,h);
}
async function maskPhoto(photo){
  if(!photoOriginals.has(photo))photoOriginals.set(photo,photo.src);
  const canvas=await photoCanvas(photo.src);
  try{
    const model=await getFaceModel();
    const boxes=model.detect(canvas).detections.map(d=>d.boundingBox);
    for(const box of boxes){
      const x=Math.max(0,Math.floor(box.originX-box.width*.23)),y=Math.max(0,Math.floor(box.originY-box.height*.35));
      const right=Math.min(canvas.width,Math.ceil(box.originX+box.width*1.23)),bottom=Math.min(canvas.height,Math.ceil(box.originY+box.height*1.25));
      if(right>x&&bottom>y)maskArea(canvas,x,y,right-x,bottom-y);
    }
    photo.maskNote='자동 감지 '+boxes.length+'개 · 얼굴 위치를 확인하세요.';
  }catch{
    maskArea(canvas,0,0,canvas.width,canvas.height);photo.maskNote='자동 감지를 사용할 수 없어 사진 전체를 가렸어요.';
  }
  photo.src=canvas.toDataURL('image/jpeg',.74);
}
async function editMask(photo){
  const canvas=await photoCanvas(photo.src),dialog=document.createElement('dialog');
  dialog.innerHTML='<p>가릴 얼굴의 한쪽 모서리부터 반대쪽까지 드래그하세요.</p><div></div><button type="button">적용</button> <button type="button">취소</button>';
  canvas.style.cssText='display:block;width:auto;height:auto;max-width:min(78vw,850px);max-height:65vh;touch-action:none;cursor:crosshair';
  dialog.querySelector('div').append(canvas);
  function point(e){const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*canvas.width),Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*canvas.height)]}
  let start;
  canvas.onpointerdown=e=>{start=point(e);canvas.setPointerCapture(e.pointerId)};
  canvas.onpointercancel=()=>start=null;
  canvas.onpointerup=e=>{if(!start)return;const [x,y]=point(e),[a,b]=start;start=null;if(a!==x&&b!==y)maskArea(canvas,Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b))};
  const [apply,cancel]=dialog.querySelectorAll('button');
  apply.onclick=()=>{photo.src=canvas.toDataURL('image/jpeg',.74);photo.maskNote='직접 가림 적용 · 얼굴 위치를 확인하세요.';renderPhotos();dialog.close()};
  cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
