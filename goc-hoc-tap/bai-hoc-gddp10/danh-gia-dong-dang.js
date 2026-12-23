/* Bài 21: phiếu đánh giá đồng đẳng. Dữ liệu chỉ nằm trên trang đang mở. */
(()=>{'use strict';
const $=id=>document.getElementById(id),rows=[],labels=['Nội dung','Sáng tạo','Hợp tác','Nguồn'],st=document.createElement('style');
st.textContent='#reading .worksheet select{display:block;width:100%;padding:11px;margin-top:5px;border:1px solid #a5b19c;border-radius:9px;background:#fffefa}.dd-scroll{overflow-x:auto}.layout>*{min-width:0}';document.head.append(st);
const sel=[0,1,2,3].map(i=>$('dd'+i)),f=x=>x.toFixed(1).replace('.',',').replace(',0','');
sel.forEach(s=>{let h='<option value="">Chọn điểm…</option>';for(let v=0;v<=+s.dataset.max;v+=.5)h+='<option value="'+v+'">'+f(v)+'</option>';s.innerHTML=h});
const td=(tr,t,tag='td')=>{const c=document.createElement(tag);c.textContent=t;tr.append(c)};
function draw(){const box=$('ddTable');box.textContent='';if(!rows.length)return;const t=document.createElement('table');t.className='rubric';const h=t.createTHead().insertRow();['Nhóm',...labels,'Tổng /10'].forEach(x=>td(h,x,'th'));const b=t.createTBody();
 rows.forEach(r=>{const tr=b.insertRow();td(tr,r.name);r.v.forEach(x=>td(tr,f(x)));td(tr,f(r.v.reduce((a,c)=>a+c,0)))});box.append(t)}
function say(name){const g=rows.filter(r=>r.name===name),avg=labels.map((_,i)=>g.reduce((a,r)=>a+r.v[i],0)/g.length),rate=avg.map((a,i)=>a/+sel[i].dataset.max),lo=Math.min(...rate),total=avg.reduce((a,c)=>a+c,0);
 $('ddMsg').textContent=name+': trung bình '+f(total)+'/10 từ '+g.length+' phiếu. '+(lo===1?'Đạt tối đa ở mọi tiêu chí.':'Nên cải thiện trước: '+labels.filter((_,i)=>rate[i]===lo).join(', ')+'.')}
$('ddAdd').onclick=()=>{const name=$('ddName').value.trim();if(!name||sel.some(s=>s.value==='')){$('ddMsg').textContent='Hãy ghi tên nhóm và chọn đủ bốn mức điểm.';return}rows.push({name,v:sel.map(s=>+s.value)});sel.forEach(s=>s.value='');draw();say(name)};
$('ddUndo').onclick=()=>{rows.pop();draw();rows.length?say(rows[rows.length-1].name):$('ddMsg').textContent='Chưa có phiếu nào.'};
})();
