'use strict';
const $=id=>document.getElementById(id);
const canvas=$('canvas'),ctx=canvas.getContext('2d'),board=$('board'),editor=$('editor');
const W=1600,H=900,KEY='green-chalkboard-v1',FONT='"GangwonEduAll", sans-serif';
let color='#f6f5e9',mode='text',anchor=null,erasing=false,lastPoint=null,changed=false,composing=false,restoring=false;
const history=[];
const fontReady=document.fonts.load('700 40px "GangwonEduAll"', '가나다라마바사').catch(()=>status('폰트를 불러오지 못했습니다'));
function status(message){$('status').textContent=message;}
function remember(){history.push(ctx.getImageData(0,0,W,H));if(history.length>12)history.shift();$('undo').disabled=false;}
function persist(){const data=canvas.toDataURL();try{localStorage.setItem(KEY,JSON.stringify({image:data,changed}));status('이 기기에 저장됨');}catch{status('자동 저장 불가 · PNG로 저장해 주세요');}}
function scale(){const r=board.getBoundingClientRect();return {x:r.width/W,y:r.height/H};}
function layoutEditor(){if(!anchor)return;const s=scale();editor.style.left=anchor.x*s.x+'px';editor.style.top=anchor.y*s.y+'px';editor.style.width=(W-anchor.x)+'px';editor.style.height=(H-anchor.y)+'px';editor.style.transform=`scale(${s.x},${s.y})`;}
function commit(){if(editor.hidden)return;const value=editor.value;editor.hidden=true;if(value.trim()){remember();ctx.globalCompositeOperation='source-over';ctx.fillStyle=anchor.color;ctx.font=`700 ${anchor.size}px ${FONT}`;ctx.textBaseline='top';value.split('\n').forEach((line,i)=>ctx.fillText(line,anchor.x,anchor.y+i*anchor.size*1.4));changed=true;persist();}editor.value='';anchor=null;}
function setMode(next){commit();mode=next;for(const [id,m] of [['textTool','text'],['eraser','eraser']]){$(id).classList.toggle('active',mode===m);$(id).setAttribute('aria-pressed',String(mode===m));}canvas.style.cursor=next==='text'?'text':'none';document.querySelector('.erase-size').hidden=next!=='eraser';$('cursor').hidden=true;}
function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};}
function erase(p){ctx.save();ctx.globalCompositeOperation='destination-out';ctx.lineWidth=Number($('radius').value)*2;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(lastPoint?lastPoint.x:p.x,lastPoint?lastPoint.y:p.y);ctx.lineTo(p.x+.01,p.y);ctx.stroke();ctx.restore();lastPoint=p;}
canvas.addEventListener('pointerdown',async e=>{e.preventDefault();await fontReady;if(restoring)return;const p=point(e);if(mode==='eraser'){commit();remember();erasing=true;lastPoint=null;canvas.setPointerCapture(e.pointerId);erase(p);}else{commit();const size=Number($('size').value);anchor={x:Math.min(p.x,W-size),y:Math.min(p.y,H-size*1.4),size,color};editor.value='';editor.style.color=color;editor.style.fontSize=size+'px';editor.style.fontFamily=FONT;editor.style.fontWeight='700';editor.hidden=false;layoutEditor();editor.focus();}});
canvas.addEventListener('pointermove',e=>{if(mode!=='eraser')return;const p=point(e),s=scale(),cursor=$('cursor');cursor.hidden=false;cursor.style.left=p.x*s.x+'px';cursor.style.top=p.y*s.y+'px';cursor.style.width=Number($('radius').value)*2*s.x+'px';cursor.style.height=Number($('radius').value)*2*s.y+'px';if(erasing)erase(p);});
function stopErase(){if(!erasing)return;erasing=false;lastPoint=null;persist();}
canvas.addEventListener('pointerup',stopErase);canvas.addEventListener('pointercancel',stopErase);canvas.addEventListener('lostpointercapture',stopErase);canvas.addEventListener('pointerleave',()=>{$('cursor').hidden=true;});
editor.addEventListener('blur',commit);editor.addEventListener('compositionstart',()=>composing=true);editor.addEventListener('compositionend',()=>composing=false);
editor.addEventListener('keydown',e=>{if(composing||e.isComposing)return;if(e.key==='Escape'||(e.key==='Enter'&&(e.ctrlKey||e.metaKey))){e.preventDefault();commit();canvas.focus();}});
document.querySelectorAll('.swatch').forEach(button=>button.addEventListener('click',()=>{commit();color=button.dataset.color;document.querySelectorAll('.swatch').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});setMode('text');}));
$('textTool').onclick=()=>setMode('text');$('eraser').onclick=()=>setMode('eraser');$('size').onchange=commit;
function undo(){commit();if(!history.length)return;ctx.putImageData(history.pop(),0,0);changed=ctx.getImageData(0,0,W,H).data.some((v,i)=>i%4===3&&v>0);$('undo').disabled=!history.length;persist();}
$('undo').onclick=undo;document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&editor.hidden&&!restoring){e.preventDefault();undo();}});
$('clear').onclick=()=>{commit();$('clearDialog').showModal();};$('cancelClear').onclick=()=>$('clearDialog').close();$('confirmClear').onclick=()=>{remember();ctx.clearRect(0,0,W,H);changed=false;persist();$('clearDialog').close();};
$('save').onclick=()=>{commit();const out=document.createElement('canvas');out.width=W;out.height=H;const c=out.getContext('2d');c.fillStyle='#1c4a3c';c.fillRect(0,0,W,H);c.drawImage(canvas,0,0);out.toBlob(blob=>{if(!blob){status('저장 실패 · 다시 시도해 주세요');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`초록칠판-${new Date().toISOString().slice(0,10)}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('PNG 이미지 저장 완료');},'image/png');};
window.addEventListener('resize',layoutEditor);window.addEventListener('pagehide',commit);document.addEventListener('visibilitychange',()=>{if(document.hidden)commit();});
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.image){restoring=true;const img=new Image();img.onload=()=>{ctx.drawImage(img,0,0);changed=!!saved.changed;restoring=false;status('이전 판서를 불러왔어요');};img.onerror=()=>{restoring=false;status('이전 판서를 불러오지 못했어요');};img.src=saved.image;}}catch{status('PNG 저장을 사용해 주세요');}


$('fullscreen').onclick=async()=>{commit();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status('전체화면을 사용할 수 없습니다');}};



