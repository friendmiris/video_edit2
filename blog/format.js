function appendBlogText(parent,text){
  const parts=text.split(/(\*\*[^\n]+?\*\*|==[^\n]+?==)/g);
  for(const part of parts){
    if(!part)continue;
    const bold=part.startsWith('**')&&part.endsWith('**'),highlight=part.startsWith('==')&&part.endsWith('==');
    if(part.length<=4||(!bold&&!highlight)){parent.append(part);continue}
    const span=document.createElement(bold?'strong':'mark');
    span.style.cssText=bold?'font-weight:700':'background-color:#ffea87;color:inherit';
    appendBlogText(span,part.slice(2,-2));parent.append(span);
  }
}
function tableCells(line){return line.trim().slice(1,-1).split('|').map(cell=>cell.trim())}
function appendBlogTable(parent,lines,size,font){
  const table=document.createElement('table');
  table.style.cssText='width:100%;table-layout:fixed;border-collapse:collapse;margin:16px 0;font-size:'+size+'px;font-family:"'+font+'",sans-serif;overflow-wrap:anywhere';
  const rows=lines.map(tableCells).filter((cells,i)=>i!==1||!cells.every(cell=>/^:?-{3,}:?$/.test(cell))),width=Math.max(...rows.map(row=>row.length));
  rows.forEach((row,index)=>{
    const tr=document.createElement('tr');
    for(let col=0;col<width;col++){
      const cell=document.createElement(index?'td':'th');
      cell.style.cssText='text-align:left;border:1px solid #cdadb9;padding:8px;background-color:'+(index?'#fff':'#f9eaf0');
      appendBlogText(cell,row[col]||'');tr.append(cell);
    }
    table.append(tr);
  });
  parent.append(table);
}
function formatBlogSelection(action){
  const field=document.getElementById('article'),start=field.selectionStart,end=field.selectionEnd;
  const selected=field.value.slice(start,end);
  let replacement;
  if(action==='table'){
    const rows=selected.trim()?selected.trim().split(/\r?\n/).map(row=>row.replace(/^\s*\||\|\s*$/g,'').split(/\t|\|/)):Array.from({length:Number(document.getElementById('tableRows').value)},(_,r)=>Array.from({length:Number(document.getElementById('tableCols').value)},(_,c)=>r?'내용':'항목 '+(c+1)));
    replacement=(start&&field.value[start-1]!=='\n'?'\n':'')+rows.map(cells=>'| '+cells.map(x=>x.trim()).join(' | ')+' |').join('\n')+'\n';
  }else{
    if(!selected){field.focus();document.getElementById('formatStatus').textContent='먼저 서식을 적용할 문구를 선택해 주세요.';return}
    const marker=action==='bold'?'**':'==';
    replacement=selected.split('\n').map(line=>!line?line:line.startsWith(marker)&&line.endsWith(marker)&&line.length>4?line.slice(2,-2):marker+line+marker).join('\n');
  }
  field.setRangeText(replacement,start,end,'select');field.focus();
  field.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('formatStatus').textContent='발행 미리보기에 반영했어요.';
}
document.getElementById('blogToolbar').addEventListener('click',event=>{
  const action=event.target.closest('[data-format]')?.dataset.format;
  if(action)formatBlogSelection(action);
});
