export const $=s=>document.querySelector(s);
export const $$=s=>[...document.querySelectorAll(s)];
export const coats={
  ginger:['橘白','#f6b25f','#ce713b'],
  mackerel:['狸花','#ad9377','#5e4335'],
  calico:['三花','#fff3dd','#fbad5e'],
  grey:['蓝猫','#a2aab5','#77828d'],
  tuxedo:['奶牛','#554842','#fff4e0'],
  classic:['经典斑','#c6a47f','#72503e'],
  black:['黑猫','#544b48','#392e29'],
  siamese:['暹罗猫','#f2d2ab','#62423b','海豹重点','#75c7fb'],
  british:['英短','#959fae','#778497','蓝灰色','#ffb945'],
  siameseBlue:['暹罗猫','#f6eada','#828b9d','蓝色重点','#75c7fb'],
  silver:['英短','#e2e6ec','#a8b1bf','银渐层','#7ecdb0'],
};
export const coatName=id=>[coats[id][0],coats[id][3]].filter(Boolean).join(' · ');

function portrait(id){
  const [,base,accent,,iris]=coats[id], dark=id==='black'||id==='tuxedo';
  const siam=id.startsWith('siamese'), brit=id==='british'||id==='silver';
  const shape=siam?'M8 22 5 5q0-2 3-1l13 9h6l13-9q3-1 3 1l-3 17C46 32 31 40 24 41 17 40 2 32 8 22Z':
    brit?'M7 21 10 11q1-3 4-1l5 3q5-1.4 10 0l5-3q3-2 4 1l3 10C56 50-8 50 7 21Z':
    'M7 22 8 8Q9 5 12 7l8 6h8l8-6q4-2 4 3l1 12C58 47-9 47 7 22Z';
  let pattern='';
  if(siam)pattern=`<path fill="${accent}" d="M8 22 5 5q0-2 3-1l13 9-6 7Q24 14 33 20l-6-7 13-9q3-1 3 1l-3 17-3 1C41 35 28 39 24 39 20 39 7 35 11 23Z"/>`;
  if(brit)pattern=`<path fill="${accent}" d="M7 21 10 11q1-3 4-1l5 3q5-1.4 10 0l5-3q3-2 4 1l3 10q-17-7-34 0Z"/>`;
  if(id==='calico')pattern='<path fill="#634d3f" d="M10 22 9 7l12 9q-1 11-11 6"/><path fill="#eda14e" d="M26 14 39 7l-1 17q-15 1-12-10"/>';
  if(['ginger','classic','mackerel'].includes(id))pattern=`<path d="M24 14v6m-6-4 1 3m11-3-1 3M7 28l4 1m26 0 4-1" stroke="${accent}" stroke-width="3"/>`;
  if(['ginger','tuxedo'].includes(id))pattern+=`<path d="M11 37Q22 23 24 19q5 9 13 18C30 42 19 42 11 37" fill="#fff4de"/>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="${base}" stroke="none" d="${shape}"/><g stroke="none">${pattern}</g>
    <path d="${shape}"/>
    <path fill="#ef9381" stroke="none" d="${brit?'M13 13l3 2-4 2Zm22 0-3 2 4 2Z':'M11 11 16 15l-5 3Zm26 0-5 4 5 3Z'}"/>
    ${iris?`<g fill="${iris}" stroke="#423432" stroke-width="1.2"><circle cx="15" cy="25" r="3.5"/><circle cx="33" cy="25" r="3.5"/></g>`:''}
    <path stroke="${dark?'#ffeaa7':'#362722'}" stroke-width="${iris?2.4:3.4}" d="M15 24.4v2m18-2v2"/>
    <g stroke="${id==='black'||siam?'#fff9df':'#533124'}" stroke-width="1.7"><path d="M22.8 28h2.4L24 29Z"/><path d="M24 29q-1 5-4 3m4-3q1 5 4 3"/></g>
    <path d="M10 32h3m22 0h3" stroke="#e98b78" stroke-width="2.4"/></svg>`;
}

export function profile(current,generate) {
  // Keep the name separate from pending mesh requests. Changing a coat or
  // installing a model that started loading before the rename cannot undo it.
  const nameKey='tangyuan-cat-name-v1',input=$('#nameInput'),error=$('#nameError');
  const clean=s=>s?.trim().replace(/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  const segmenter=Intl.Segmenter&&new Intl.Segmenter('zh',{granularity:'grapheme'});
  const valid=s=>s&&/[^\s\p{Cf}]/u.test(s)&&[...(segmenter?segmenter.segment(s):s)].length<=12;
  let name='汤圆';
  try{
    const stored=clean(localStorage.getItem(nameKey));
    if(valid(stored))name=stored;
  }catch{}
  $('#message').textContent=`${name}正在伸懒腰`;
  $('#loadingCat').innerHTML=portrait(current.variant);
  for(const [id,[name,,,colour]] of Object.entries(coats)){
    $(colour?'#breeds':'#coats').insertAdjacentHTML('beforeend',`<button data-coat="${id}" aria-label="${coatName(id)}">${portrait(id)}${name}${colour?`<small>${colour}</small>`:''}</button>`);
  }
  function show(open){
    $('#choose').hidden=!open;$('#profile').setAttribute('aria-expanded',String(open));
    if(open){
      input.value=name;error.hidden=true;input.removeAttribute('aria-invalid');
      $('#choose').scrollTop=0;
    }
  }
  input.oninput=()=>{error.hidden=true;input.removeAttribute('aria-invalid');};
  $('#rename').onsubmit=e=>{
    e.preventDefault();
    const next=clean(input.value);
    if(!valid(next)){
      error.textContent='请输入 1 到 12 个字符的名字';error.hidden=false;
      input.setAttribute('aria-invalid','true');input.focus();return;
    }
    name=next;refresh();show(false);$('#profile').focus({preventScroll:true});
    try{localStorage.setItem(nameKey,name);toast('名字已保存',1200);}
    catch{toast('已改名，浏览器仅允许本次使用');}
  };
  $('#profile').onclick=()=>show($('#choose').hidden);
  $('#close').onclick=()=>show(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!$('#choose').hidden){show(false);$('#profile').focus();}});
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#profile,#choose'))show(false);
  });
  const choices=$$('[data-coat],[data-age],[data-hair]');
  choices.forEach(b=>b.onclick=()=>{
    const {coat,age,hair}=b.dataset;
    show(false);
    generate({...(coat&&{variant:coat}),...(age&&{age}),...(hair&&{hair})});
  });
  function refresh(){
    document.title=`${name} · 我的猫咪`;
    $('#catName').textContent=name;
    $('#room').setAttribute('aria-label',`${name}的房间`);
    $('#actions').setAttribute('aria-label',`陪${name}玩`);
    $('#portrait').innerHTML=portrait(current.variant);
    $('#profile').setAttribute('aria-label',`${name}，${coatName(current.variant)}，改名或选择品种、毛色和年龄`);
    $('#hair').hidden=!!coats[current.variant][3];
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.coat===current.variant||b.dataset.age===current.age||b.dataset.hair===current.hair)));
  }
  refresh();
  return {refresh,get name(){return name;}};
}

let toastTimer;
export function toast(text,duration=1900){
  clearTimeout(toastTimer);const o=$('#toast');o.hidden=!text;o.textContent=text;
  if(duration)toastTimer=setTimeout(()=>o.hidden=true,duration);
}
export function hearts(p) {
  const layer=$('#sparkles');
  for(let i=0;i<4;i++){
    const heart=document.createElementNS('http://www.w3.org/2000/svg','svg');
    heart.setAttribute('viewBox','0 0 26 26');
    heart.innerHTML='<path d="M13 23C9 20 2 15 2 9.5 2 2 10 1 13 7 16 1 24 2 24 9.5 24 15 17 20 13 23Z"/>';
    const d=(i%2?1:-1)*(22+i*6);
    heart.style.cssText=`left:${(p.x+1)*innerWidth/2+d}px;top:${(1-p.y)*innerHeight/2}px;width:${31-i*3}px;animation-delay:${.14*i}s;--drift:${d}px`;
    heart.onanimationend=()=>heart.remove();layer.append(heart);
  }
}
