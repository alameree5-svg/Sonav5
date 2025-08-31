
function SigPad(id, inputName){
  const c=document.getElementById(id), ctx=c.getContext('2d');
  let drawing=false, last=null;
  c.addEventListener('mousedown',e=>{drawing=true; last=[e.offsetX,e.offsetY]});
  c.addEventListener('mouseup',()=>drawing=false);
  c.addEventListener('mouseleave',()=>drawing=false);
  c.addEventListener('mousemove',e=>{
    if(!drawing) return;
    ctx.strokeStyle='#22c55e'; ctx.lineWidth=2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(last[0],last[1]); ctx.lineTo(e.offsetX,e.offsetY); ctx.stroke();
    last=[e.offsetX,e.offsetY];
  });
  document.getElementById(id+'-clear').onclick=()=>{ ctx.clearRect(0,0,c.width,c.height); };
  document.getElementById(id+'-save').onclick=()=>{
    const data=c.toDataURL('image/png');
    document.querySelector('input[name="'+inputName+'"]').value=data;
    alert('تم حفظ التوقيع');
  };
}
