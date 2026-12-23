/* Bài 19: phòng tập gõ đệm. Không lưu và không gửi dữ liệu. */
(()=>{'use strict';
const $=id=>document.getElementById(id),st=document.createElement('style');
st.textContent='.gd-beats{display:flex;gap:12px;margin:18px 0}.gd-beats span{flex:1;max-width:110px;height:70px;display:grid;place-items:center;border-radius:14px;border:2px solid #a5b19c;background:#fff;font-weight:800;font-size:1.3rem}.gd-beats span.on{background:#cfe0c8;border-color:#204d40}.gd-beats span.on:first-child{background:#d2a046}.gd-tap{width:100%;padding:22px;font-size:1.3rem;touch-action:manipulation}';
document.head.append(st);
let timer=null,t0=0,step=750,n=2,beat=-1,taps=[],sound=false,ctx;
const draw=()=>{n=+$('gdMeter').value;$('gdBeats').innerHTML=Array.from({length:n},(_,i)=>'<span>'+(i+1)+'</span>').join('')};
function click(strong){if(!sound)return;try{ctx??=new(window.AudioContext||window.webkitAudioContext)();ctx.resume();const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=strong?990:660;g.gain.setValueAtTime(.12,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.08);o.start();o.stop(ctx.currentTime+.09)}catch(_){}}
function tick(){const b=Math.floor((performance.now()-t0)/step);if(b===beat)return;beat=b;const i=b%n;[...$('gdBeats').children].forEach((e,j)=>e.classList.toggle('on',j===i));click(i===0)}
function stop(){clearInterval(timer);timer=null;$('gdStart').textContent='Bắt đầu';$('gdTap').disabled=true;[...$('gdBeats').children].forEach(e=>e.classList.remove('on'));
 if(taps.length<4){$('gdResult').textContent='Hãy gõ ít nhất 4 lần để nhận nhận xét.';return}
 const ok=taps.filter(d=>Math.abs(d)<=.2).length,p=Math.round(ok/taps.length*100),avg=taps.reduce((a,b)=>a+b,0)/taps.length;
 $('gdResult').textContent='Gõ đúng phách '+ok+'/'+taps.length+' lần ('+p+'%). '+(p>=80?'Rất đều! Thử tăng tốc độ hoặc đổi loại nhịp.':avg<0?'Em thường gõ sớm. Hãy nghe trọn một ô nhịp rồi vào.':'Em thường gõ trễ. Hãy đếm thầm trước mỗi phách.')}
$('gdStart').onclick=()=>{if(timer){stop();return}draw();step=60000/+$('gdBpm').value;taps=[];beat=-1;t0=performance.now();timer=setInterval(tick,15);tick();$('gdStart').textContent='Dừng và nhận xét';$('gdTap').disabled=false;$('gdResult').textContent='Đang giữ nhịp. Gõ đều theo từng phách.'};
$('gdTap').onclick=()=>{if(!timer)return;const x=(performance.now()-t0)/step;taps.push(x-Math.round(x));$('gdResult').textContent='Đã gõ '+taps.length+' lần. Bấm “Dừng và nhận xét” khi muốn xem kết quả.'};
$('gdSound').onclick=()=>{sound=!sound;$('gdSound').textContent='Tiếng gõ: '+(sound?'Bật':'Tắt');$('gdSound').setAttribute('aria-pressed',String(sound));click(true)};
$('gdMeter').onchange=$('gdBpm').onchange=()=>{if(timer)stop();draw()};draw();
})();
