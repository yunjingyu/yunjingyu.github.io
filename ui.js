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
const showcase=document.querySelector('.showcase');
if(showcase){
  const tabs=[...showcase.querySelectorAll('[data-vs]')];
  let pair=[], visible=false, paused=false, pending=false;
  const play=()=>{
    if(!visible || document.hidden || paused || !pair.length)return;
    if(pair.some(v=>!v.ended && v.readyState<3)){pending=true;return}
    pending=false;
    for(const v of pair)if(v.paused && !v.ended)v.play().catch(()=>{});
  };
  const suspend=()=>pair.forEach(v=>v.pause());
  function restart(){
    paused=false;
    for(const v of pair)v.currentTime=0;
    play();
  }
  function choose(tab,manual){
    suspend();
    for(const button of tabs){
      const active=tab===button;
      button.setAttribute('aria-pressed',String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
    }
    const pane=document.getElementById(tab.getAttribute('aria-controls'));
    pair=[...pane.querySelectorAll('video')];
    paused=!manual && reduced.matches;
    pending=false;
    for(const v of pair){
      if(!v.hasAttribute('src'))v.src=v.dataset.src;
      v.muted=true;
      if(v.currentTime>0)v.currentTime=0;
      if(!paused)v.preload='auto';
    }
    if(manual){
      search.set('vs',tab.dataset.vs);
      history.replaceState(null,'','?'+search.toString()+location.hash);
      syncLanguage();
    }
    play();
  }
  for(const tab of tabs)tab.onclick=()=>choose(tab,true);
  for(const v of showcase.querySelectorAll('video')){
    const other=()=>pair.find(x=>x!==v);
    v.oncanplay=()=>{if(pending && pair.includes(v))play()};
    v.onplay=()=>{
      if(!pair.includes(v))return;
      paused=false;
      const peer=other();
      if(v.currentTime<.1 && (peer.ended||peer.currentTime>.5))peer.currentTime=0;
      if(peer.paused && !peer.ended && v.currentTime<peer.duration)peer.play().catch(()=>{});
    };
    v.onpause=()=>{
      if(!pair.includes(v)||!visible||document.hidden||v.ended||v.seeking||v.currentTime>=v.duration-.05||!v.paused)return;
      if(!other().paused){paused=true;other().pause()}
    };
    v.onseeking=()=>{
      if(!pair.includes(v)||v.currentTime>=v.duration-.02)return;
      const peer=other();
      if(!Number.isFinite(peer.duration))return;
      const t=Math.min(peer.duration,v.currentTime);
      if(Math.abs(t-peer.currentTime)>.12)peer.currentTime=t;
    };
    v.onseeked=()=>{if(pair.includes(v)&&!v.ended&&!other().paused)play()};
    v.onratechange=()=>{if(pair.includes(v)&&other().playbackRate!==v.playbackRate)other().playbackRate=v.playbackRate};
  }
  showcase.querySelector('.vs-restart').onclick=restart;
  choose(tabs.find(b=>b.dataset.vs===search.get('vs'))||tabs[0],false);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)play();else suspend();
  },{threshold:0}).observe(showcase);
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():play());
}
for(const run of document.querySelectorAll('.run, .truth-film')){
  const clips=JSON.parse(run.dataset.clips||'[]');
  const v=run.querySelector('video'), box=run.querySelector('.player');
  const buttons=run.querySelectorAll('[data-clip]');
  const expand=box.querySelector('.expand');
  let index=0, visible=false, auto=!reduced.matches;
  function play(){v.play().catch(()=>{});}
  function setClip(i,start){
    index=i;
    const item=clips[i];
    if(!v.getAttribute('src').split('?')[0].endsWith(item.file+'.mp4')){
      v.poster='/media/'+item.file+'.jpg?v=peak7-'+i;
      v.src='/media/'+item.file+'.mp4?v=peak7-'+i;
      v.load();
    } else v.currentTime=0;
    run.querySelector('.value').textContent=item.speed;
    for(const key of ['engine','mode','build'])run.querySelector('.clip-'+key).textContent=item[key];
    v.setAttribute('aria-label',run.querySelector('h2').textContent+' · '+item.label);
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    if(buttons.length){
      search.set('clip',item.id);
      history.replaceState(null,'','?'+search.toString()+location.hash);
      syncLanguage();
    }
    if(start)play();
  }
  const requested=clips.findIndex(item=>item.id===search.get('clip'));
  if(buttons.length && requested>0)setClip(requested,false);
  buttons.forEach((b,i)=>b.onclick=()=>{auto=true;setClip(i,true)});
  v.muted=true;
  v.addEventListener('ended',()=>{
    if(!reduced.matches && clips.length)setClip(index,visible);
  });
  v.addEventListener('pause',()=>{
    if(visible && !v.ended && !document.hidden && v.readyState>=2 && v.paused)auto=false;
  });
  v.addEventListener('play',()=>{auto=true;});
  const check=()=>{
    if(visible && !document.hidden){if(auto && !v.ended)play()}
    else if(!v.paused)v.pause();
  };
  document.addEventListener('visibilitychange',check);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting && e.intersectionRatio>0;check()},{threshold:[0,.05]}).observe(box);
  if(!expand)continue;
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
  task.value=Object.hasOwn(tasks,search.get('task'))?search.get('task'):'mix';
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
    const combined=['mix','struct','conv','prose'].includes(k) && rows[0].tokens===rows[1].tokens && keys.includes('stock') && keys.includes('r8rit');
    const mistral=['mshort','mlong'].includes(k) && keys.includes('mport') && keys.includes('mplanar') && rows[0].input===rows[1].input;
    const matched=mistral || combined || [['hc','wave'],['base','patch'],['stock','stockrit'],['r8','r8rit'],['stock','r8'],['stockrit','r8rit']].some(pair=>keys.every(id=>pair.includes(id))) && keys[0]!==keys[1] && rows[0].input===rows[1].input;
    const diff=(rows[1].speed/rows[0].speed-1)*100;
    const panels=rows.map((r,i)=>{
      const test=records[keys[i]],label=test.name;
      const stats=k==='c8'?tr('8 streams · peak sum','8개 요청 합산 최고'):prefill?fmt(r.input)+tr(' input tokens',' 입력 토큰'):tasks[k];
      const val=mistral?r.speed.toFixed(2):keys[i]==='m'&&k==='chat'?Math.round(r.speed).toString():r.speed.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
      return '<div class="result"><div><strong>'+label+'</strong><b>'+val+' <small>tok/s</small></b></div><div class="bench-details">'+test.group+' · '+stats+'</div><div class="track"><div style="width:'+100*r.speed/high+'%"></div></div></div>';
    }).join('');
    const note=matched?'<b>'+(diff>0?'+':'')+diff.toFixed(mistral?1:2)+'%</b>'+(mistral?tr('Initial port vs Ogre','초기 이식판과 Ogre 비교'):combined?tr('Pack and engine options combined','모델 팩과 엔진 옵션을 함께 변경'):tr('Change from baseline','기준 대비 변화')):tr('Different runs · rates shown side by side','조건이 다른 기록 · 속도만 비교');
    $('comparison').innerHTML=panels+'<div class="delta">'+note+'</div>';
    $('conditions').innerHTML=rows.map((r,i)=>{
      const id=keys[i],test=records[id],fields=[];
      if(id==='q'||id==='m')fields.push('Ogre Bench · 2026.12.18');
      if(id==='capture')fields.push(tr('Single replay capture','영상용 단일 측정')+' · 2026.12.19');
      if(r.runs)fields.push(tr('Runs','측정값')+' · '+r.runs.map(n=>n.toFixed(1)).join(' / ')+' tok/s');
      if(r.median)fields.push(tr('Median ','중앙값 ')+r.median.toFixed(1)+' tok/s');
      if(r.input)fields.push(fmt(r.input)+tr(' input tokens',' 입력 토큰'));
      if(r.tokens)fields.push(fmt(r.tokens)+tr(' generated tokens',' 생성 토큰'));
      if(r.ms)fields.push((r.ms/1000).toFixed(2)+' s');
      if(r.windows)fields.push((r.ms/r.windows).toFixed(2)+tr(' ms/window',' ms/회'));
      if(r.offered)fields.push(tr('Draft acceptance ','초안 수락률 ')+(100*r.accepted/r.offered).toFixed(1)+'%');
      if(mistral)fields.push(tr('Greedy · Nsight Systems · one run · context ','그리디 · Nsight Systems · 1회 · 문맥 ')+fmt(r.context),tr('Decode excludes the first token. The initial port includes custom pack support.','첫 토큰을 제외한 생성 속도. 초기 이식판에도 커스텀 팩 지원이 포함됨.'));
      else if(k==='c8')fields.push(tr('sparkDash · 8 structured requests · summed decode rates · greedy · MTP 8','sparkDash · 구조화 입력 8건 · 생성 속도 합산 · 그리디 · MTP 8'),tr('Token sequences matching solo runs, including warm-up ','준비 포함 단독 토큰열 일치 ')+r.matches+'/32');
      else if(prefill)fields.push(tr('Engine prefill','엔진 프리필'));
      else if(k==='chat')fields.push(id==='q'||id==='studio'?'High · T 1 · P 0.95 · K 20':'T 1 · P 1 · Min P 0.005');
      else if(id==='q'||id==='m'||id==='capture')fields.push(tr('Greedy','그리디')+' · T 0');
      else fields.push('Basalt · '+tr('Standard suite','기본 벤치')+' · 2026.12.16');
      if(['stock','stockrit','r8','r8rit'].includes(id))fields.push(tr('One run · seed 1512 · 1 slot','1회 측정 · 시드 1512 · 슬롯 1개'));
      if(k==='mix')fields.push(tr('Conversation, structured output and prose · total tokens / total decode time','대화·구조화 출력·산문 합산 토큰 ÷ 총 디코딩 시간'));
      if(id==='base'||id==='patch')fields.push(tr('Mean of two runs · no prompt reuse','2회 평균 · 프롬프트 재사용 없음'));
      return '<div><h3>'+test.name+'</h3><p>'+fields.join(' · ')+'</p></div>';
    }).join('');
    for(const sel of [a,b,task])search.set(sel.id,sel.value);
    history.replaceState(null,'','?'+search.toString()+location.hash);
    syncLanguage();
  }
  task.onchange=()=>{
    if(['mshort','mlong'].includes(task.value))fill('mport','mplanar');
    else if(task.value==='mix' && ['mport','mplanar'].includes(a.value))fill('stock','r8rit');
    else fill(a.value,b.value);
  };
  for(const s of [a,b])s.onchange=()=>{
    if(a.value===b.value){
      const other=s===a?b:a;
      other.value=search.get(s.id);
    }
    draw();
  };
  const initialPair=task.value==='mix'&&!search.has('a')&&!search.has('b');
  fill(initialPair?'stock':search.get('a'),initialPair?'r8rit':search.get('b'));
}

const gallery=document.querySelector('.field-gallery');
if(gallery){
  const list=gallery.querySelector('.field-tabs');
  const tabs=[...list.querySelectorAll('a')];
  const panels=tabs.map(t=>document.getElementById(t.hash.slice(1)));
  list.setAttribute('role','tablist');
  function activate(i,keyboard=false){
    tabs.forEach((tab,j)=>{
      tab.tabIndex=i===j?0:-1;
      tab.setAttribute('aria-selected',String(i===j));
      panels[j].hidden=i!==j;
    });
    if(keyboard)tabs[i].focus();
  }
  tabs.forEach((tab,i)=>{
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panels[i].id);
    panels[i].setAttribute('role','tabpanel');
    panels[i].setAttribute('aria-labelledby',tab.id);
    tab.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();activate(i);
    });
    tab.addEventListener('keydown',e=>{
      const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[e.key];
      if(next===undefined)return;
      e.preventDefault();activate((next+tabs.length)%tabs.length,true);
    });
  });
  function restoreTab(){activate(Math.max(0,tabs.findIndex(t=>t.hash===location.hash)))}
  restoreTab();
  window.addEventListener('hashchange',restoreTab);
  lang.addEventListener('click',()=>{
    const target=new URL(lang.href);
    if(list.getBoundingClientRect().top<innerHeight&&gallery.getBoundingClientRect().bottom>0){
      const active=tabs.find(tab=>tab.tabIndex===0);
      if(active!==tabs[0]||location.hash.startsWith('#arch-'))target.hash=active.hash;
    }
    lang.href=target.href;
  });
}
