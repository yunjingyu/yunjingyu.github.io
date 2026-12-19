'use strict';
const ko=document.documentElement.lang==='ko';
const tr=(en,kr)=>ko?kr:en;
const lang=document.querySelector('.lang');
const search=new URLSearchParams(location.search);
function syncLanguage(){
  const alt=new URL(lang.href);
  alt.search=search.toString();
  alt.hash=location.hash;
  lang.href=alt.href;
}
syncLanguage();
window.addEventListener('hashchange',syncLanguage);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
for(const run of document.querySelectorAll('.run')){
  const clips=JSON.parse(run.dataset.clips);
  const v=run.querySelector('video'), box=run.querySelector('.player');
  const buttons=run.querySelectorAll('[data-clip]');
  const expand=box.querySelector('.expand');
  let index=0, visible=false, auto=!reduced.matches;
  function play(){v.play().catch(()=>{});}
  function setClip(i,start){
    index=i;
    const item=clips[i];
    if(!v.getAttribute('src').endsWith(item.file+'.mp4')){
      v.poster='/media/'+item.file+'.jpg';
      v.src='/media/'+item.file+'.mp4';
      v.load();
    } else v.currentTime=0;
    run.querySelector('.value').textContent=item.speed;
    v.setAttribute('aria-label',run.querySelector('h2').textContent+' · '+item.label);
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    if(buttons.length){
      search.set('clip',i?'chat':'json');
      syncLanguage();
    }
    if(start)play();
  }
  if(buttons.length && search.get('clip')==='chat')setClip(1,false);
  buttons.forEach((b,i)=>b.onclick=()=>{auto=true;setClip(i,true)});
  v.muted=true;
  v.addEventListener('ended',()=>{
    if(!reduced.matches)setClip((index+1)%clips.length,visible);
  });
  v.addEventListener('pause',()=>{
    if(visible && !v.ended && !document.hidden && v.readyState>=2 && v.paused)auto=false;
  });
  v.addEventListener('play',()=>{auto=true;});
  const check=()=>{
    if(visible && !document.hidden){if(auto)play()}
    else if(!v.paused)v.pause();
  };
  document.addEventListener('visibilitychange',check);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting && e.intersectionRatio>0;check()},{threshold:[0,.05]}).observe(box);
  function fallback(){
    box.classList.toggle('enlarged');
    document.body.classList.toggle('expanded',box.classList.contains('enlarged'));
    expand.setAttribute('aria-label',box.classList.contains('enlarged')?tr('Close','닫기'):tr('Expand recording','영상 확대'));
  }
  expand.onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(box.requestFullscreen)try{await box.requestFullscreen();return;}catch{}
    if(v.webkitEnterFullscreen)try{v.webkitEnterFullscreen();return;}catch{}
    fallback();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && box.classList.contains('enlarged'))fallback()});
  document.addEventListener('fullscreenchange',()=>{expand.setAttribute('aria-label',document.fullscreenElement===box?tr('Exit fullscreen','전체 화면 종료'):tr('Expand recording','영상 확대'));});
}
const data=document.getElementById('results');
if(data){
  const {tasks,records}=JSON.parse(data.textContent);
  const $=id=>document.getElementById(id);
  const a=$('a'),b=$('b'),task=$('task');
  for(const [key,name] of Object.entries(tasks))task.add(new Option(name,key));
  task.value=Object.hasOwn(tasks,search.get('task'))?search.get('task'):'pp16';
  function fill(x,y){
    const eligible=Object.keys(records).filter(k=>records[k].results[task.value]);
    [a,b].forEach(sel=>sel.replaceChildren(...eligible.map(k=>new Option(records[k].name,k))));
    a.value=eligible.includes(x)?x:eligible[0];
    b.value=eligible.includes(y)&&a.value!==y?y:eligible.find(k=>k!==a.value);
    draw();
  }
  function fmt(n){return n.toLocaleString('en-US')}
  function draw(){
    const k=task.value,prefill=k.startsWith('pp');
    const keys=[a.value,b.value];
    const rows=keys.map(id=>records[id].results[k]);
    const high=Math.max(...rows.map(r=>r.speed));
    const matched=[['base','patch'],['stock','stockrit'],['r8','r8rit'],['stock','r8'],['stockrit','r8rit']].some(pair=>keys.every(id=>pair.includes(id))) && keys[0]!==keys[1] && rows[0].input===rows[1].input;
    const diff=(rows[1].speed/rows[0].speed-1)*100;
    const panels=rows.map((r,i)=>{
      const label=records[keys[i]].name;
      const val=keys[i]==='m'&&k==='chat'?Math.round(r.speed).toString():r.speed.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
      return '<div class="result"><div><strong>'+label+'</strong><b>'+val+' <small>tok/s</small></b></div><div class="track"><div style="width:'+100*r.speed/high+'%"></div></div></div>';
    }).join('');
    const note=matched?'<b>'+(diff>0?'+':'')+diff.toFixed(2)+'%</b>'+tr('Change from baseline','기준 대비 변화'):tr('Different runs · rates shown side by side','조건이 다른 기록 · 속도만 비교');
    $('comparison').innerHTML=panels+'<div class="delta">'+note+'</div>';
    $('conditions').innerHTML=rows.map((r,i)=>{
      const id=keys[i],test=records[id],fields=[test.group];
      if(id==='q'||id==='m')fields.push('Ogre Bench · 2026.12.18');
      if(id==='capture')fields.push(tr('Single replay capture','영상용 단일 측정')+' · 2026.12.19');
      if(r.input)fields.push(fmt(r.input)+tr(' input tokens',' 입력 토큰'));
      if(r.tokens)fields.push(fmt(r.tokens)+tr(' generated tokens',' 생성 토큰'));
      if(r.ms)fields.push((r.ms/1000).toFixed(2)+' s');
      if(r.windows)fields.push((r.ms/r.windows).toFixed(2)+tr(' ms/window',' ms/회'));
      if(r.offered)fields.push(tr('Draft acceptance ','초안 수락률 ')+(100*r.accepted/r.offered).toFixed(1)+'%');
      if(prefill)fields.push(tr('Engine prefill','엔진 프리필'));
      else if(k==='chat')fields.push(id==='q'?'High · T 1 · P 0.95 · K 20':'T 1 · P 1 · Min P 0.005');
      else if(id==='q'||id==='m'||id==='capture')fields.push(tr('Greedy','그리디')+' · T 0');
      else fields.push('Basalt · '+tr('Standard suite','기본 벤치')+' · 2026.12.16');
      if(k==='mix')fields.push(tr('Conversation, structured output and prose · total tokens / total decode time','대화·구조화 출력·산문 합산 토큰 ÷ 총 디코딩 시간'));
      if(id==='base'||id==='patch')fields.push(tr('Mean of two runs · no prompt reuse','2회 평균 · 프롬프트 재사용 없음'));
      return '<div><h3>'+test.name+'</h3><p>'+fields.join(' · ')+'</p></div>';
    }).join('');
    for(const sel of [a,b,task])search.set(sel.id,sel.value);
    history.replaceState(null,'','?'+search.toString()+location.hash);
    syncLanguage();
  }
  task.onchange=()=>fill(a.value,b.value);
  for(const s of [a,b])s.onchange=()=>{
    if(a.value===b.value){
      const other=s===a?b:a;
      other.value=search.get(s.id);
    }
    draw();
  };
  fill(search.get('a'),search.get('b'));
}
