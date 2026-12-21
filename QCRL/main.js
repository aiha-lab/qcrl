"use strict";
const $ = id => document.getElementById(id);
const all = s => [...document.querySelectorAll(s)];
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
function control(id, label, image) {
  const button = $(id);
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = icon(image);
}
function menu(open) {
  $("nav").classList.toggle("open",open);
  $("navBtn").setAttribute("aria-expanded",String(open));
  control('navBtn',open?'Close navigation':'Open navigation',open?'close':'menu');
}
$("navBtn").onclick=()=>menu(!$("nav").classList.contains("open"));
document.addEventListener("click",e=>{ if(!e.target.closest("#navBtn")) menu(false); });
const links=all('nav a');
function activeSection() {
  const current = window.scrollY+innerHeight>=document.documentElement.scrollHeight-4 ? links.at(-1) :
    links.filter(link=>$(link.hash.slice(1)).getBoundingClientRect().top <= 135).at(-1) || links[0];
  for (const link of links) {
    if (link===current) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
}
addEventListener('scroll',activeSection,{passive:true});
addEventListener('resize',activeSection);
activeSection();

const tasks = {
  fold:{start:41.35, instruction:"Fold the blue cloth in half twice.",fail:"misses the second fold",success:"completes both folds"},
  cups:{start:12.3, instruction:"Stack the pink cup inside the blue cup.",fail:"misses the release",success:"places the pink cup inside the blue one"},
  desk:{start:97.85, instruction:"Sort the desk items into the basket and trash box.",fail:"drops an item outside the box",ptq:"fails to pick up the tape roll",success:"puts each item in its container"},
  sensor:{start:177.75, instruction:"Pick up the corn and place it on the plate.",shift:"Sensor degradation",fail:"misses the corn in the blurred view",success:"moves the corn to the plate despite the blur"},
  objects:{start:203.45, instruction:"Pick up the corn and place it on the plate.",shift:"Distractor objects",fail:"misses the corn among the other objects",success:"places the corn on the plate"},
  moka:{start:235.4, instruction:"Move both moka pots to the stove."}
};
// Each clip includes the outcome captions from the exported supplementary film.
const stage=$('stage'), videos=all('.camera video'), selector=$('baseline'), scrub=$('scrub');
const movie=$('moviePlayer'), film=$('film');
const taskButtons=all('[data-task]');
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Blob URLs support seeking even on hosts that return the entire file for range requests.
const mediaCache=new Map();
async function playableFile(path) {
  if(location.protocol==='file:')return path;
  if(!mediaCache.has(path)){
    const request=fetch(path).then(async res=>{
      if(!res.ok)throw new Error('Video load failed');
      const bytes=await res.arrayBuffer();
      if(!bytes.byteLength||res.headers.get('Content-Type')?.includes('text/html'))throw new Error('Invalid video response');
      return URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
    }).catch(err=>{mediaCache.delete(path);throw err;});
    mediaCache.set(path,request);
  }
  return mediaCache.get(path);
}
let task="fold",sim=false,ready=false,playing=false,wantPlay=!reduced,visible=false;
let ends=[],duration=0,now=0,revision=0,animation,repeat,dragging=false;
const clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,'0');

function updateTime(t) {
  now=Math.max(0,Math.min(duration,t));
  const progress=duration?now/duration:0;
  scrub.value=Math.round(1000*progress);
  scrub.style.setProperty('--fill',progress*100+"%");
  scrub.setAttribute('aria-valuetext',clock(now)+' of '+clock(duration));
  $('time').textContent=clock(now);
  $('duration').textContent=clock(duration);
}
function pause() {
  playing=false; clearTimeout(repeat);cancelAnimationFrame(animation);
  videos.forEach(v=>v.pause());
  control('toggle','Play both','play');
}
function seek(t) {
  if (!ready) return;
  updateTime(t);
  videos.forEach((v,i)=>{ v.currentTime=Math.min(now,ends[i]-.025); });
}
function advance() {
  if(!playing) return;
  const leader=ends[0]>ends[1]?0:1;
  const t=videos[leader].currentTime;
  const other=1-leader;
  if (t>=ends[other]-.02) {
    if(!videos[other].paused) videos[other].pause();
  } else if(Math.abs(videos[other].currentTime-t)>.125&&!videos[other].seeking) {
    videos[other].currentTime=t;
  }
  updateTime(t);
  if(t>=duration-.018 || videos[leader].ended) {
    videos.forEach(v=>v.pause()); updateTime(duration);
    repeat=setTimeout(()=>{ if(playing){pause();seek(0);play();} },sim?4500:2400);
  } else animation=requestAnimationFrame(advance);
}
function play() {
  if(!wantPlay||!ready||playing||dragging||document.hidden||film.open||(!visible&&!stage.classList.contains('enlarged'))) return;
  if(now>=duration-.03)seek(0);
  playing=true;
  control('toggle','Pause both','pause');
  const rev=revision;
  Promise.all(videos.map((v,i)=>now>=ends[i]-.02 ? undefined:v.play())).then(()=>{
    if(rev!==revision||!playing)return;
    cancelAnimationFrame(animation);advance();
  }).catch(err=>{if(rev===revision&&err.name!=="AbortError"){pause();wantPlay=false;}});
}
function changeSpeed() {
  videos.forEach(v=>v.playbackRate=Number($('speed').value)/(sim?1:2));
}
function loadTask(name) {
  pause();ready=false;revision++;task=name;
  const wasSim=sim;
  sim=task==='moka';
  const data=tasks[name],base=sim?'recap':selector.value;
  const ok=base==='fp'||(name==='sensor'&&base==='qat');
  const policy=selector.selectedOptions[0].textContent;
  selector.title={fp:'Full precision',ptq:'Post-training quantization',qat:'Quantization-aware training'}[base]||'';
  taskButtons.forEach(btn=>btn.setAttribute("aria-pressed",btn.dataset.task===task));
  stage.classList.toggle('sim',sim);
  $('baseChoice').hidden=sim;$('recap').hidden=!sim;
  $('instruction').textContent='“'+data.instruction+'”';
  $('context').textContent=sim?'π₀.₅ · LIBERO-Long simulation':'π₀.₅ · Real world · '+(data.shift||'In-distribution');
  $('cameras').textContent=sim?'20 trials per policy':'Base camera (left) · Wrist camera (right)';
  $('outcome').textContent=sim?'Each tile shows one trial. The labels appear as individual runs finish.':
    ok?'In these clips, both '+policy+' and QCRL complete the task.':
    'In these clips, '+policy+' '+(data[base]||data.fail)+' while QCRL '+data.success+'.';
  $('counts').hidden=!sim;
  $('baseMeaning').textContent=({fp:'Full precision · Original BF16 model',ptq:'Post-training quantization · Rounded weights',qat:'Quantization-aware training · SQIL',recap:'RECAP with quantization-aware training'})[base];
  $('endBtn').disabled=true;
  if(sim!==wasSim) $('speed').value=sim?'1':'2';
  $('problem').hidden=true;
  duration=0;updateTime(0);
  const methods=[base,'qcrl'];
  const rev=revision;
  const loaded=new Set();
  videos.forEach((v,i)=>{
    const path='assets/clips/'+name+'-'+methods[i];
    v.onloadedmetadata=null;v.onerror=null;v.removeAttribute('src');v.load();
    v.parentElement.classList.add('loading');
    v.setAttribute("aria-label",(i?"QCRL W4":sim?"RECAP + QAT W4":policy)+". "+data.instruction);
    v.poster=path+'.jpg';v.muted=true;
    v.onloadedmetadata=()=>{
      if(revision!==rev||!Number.isFinite(v.duration))return;
      v.parentElement.classList.remove('loading');
      loaded.add(i);
      if(loaded.size===2){
        ends=videos.map(video=>video.duration);
        $('endBtn').disabled=false;
        duration=Math.max(...ends);
        ready=true;updateTime(0);changeSpeed();play();
      }
    };
    const fail=()=>{if(revision===rev){pause();v.parentElement.classList.remove('loading');$('problem').hidden=false;}};
    playableFile(path+'.mp4').then(url=>{
      if(revision!==rev)return;
      v.onerror=fail;
      v.src=url;
      v.load();
    }).catch(fail);
  });
}
taskButtons.forEach(btn=>btn.onclick=()=>{
  wantPlay=true;
  if(btn.dataset.task!==task)loadTask(btn.dataset.task);
  else {pause();seek(0);play();}
});
selector.onchange=()=>{wantPlay=true;loadTask(task);};
$('speed').onchange=changeSpeed;
$('retry').onclick=()=>loadTask(task);
$('watch').onclick=()=>{wantPlay=true;pause();seek(0);play();};
$('toggle').onclick=()=>{wantPlay=!playing;if(playing)pause();else play();};
all('.camera').forEach(cam=>cam.onclick=$('toggle').onclick);
$('reset').onclick=()=>{pause();seek(0);wantPlay=true;play();};
$('endBtn').onclick=()=>{
  wantPlay=false;pause();seek(duration);
  if(!stage.classList.contains('enlarged')&&stage.querySelector('.pair').getBoundingClientRect().bottom>innerHeight)
    stage.querySelector('.pair').scrollIntoView({block:'center'});
};
scrub.oninput=()=>{dragging=true;pause();seek(duration*scrub.value/1000);};
scrub.onchange=()=>{dragging=false;play();};
function enlarge(on) {
  stage.classList.toggle("enlarged",on);
  control('expandBtn',on?'Exit expanded view':'Expand videos',on?'shrink':'expand');
  for(const el of all('header, footer, main > section:not(#demos), #demos .wrap > :not(#stage)'))el.inert=on;
  if(on)play();
}
$('expandBtn').onclick=()=>enlarge(!stage.classList.contains("enlarged"));
addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    menu(false);
    if(stage.classList.contains('enlarged')) enlarge(false);
  }
  if(e.code==='Space'&&e.target===document.body&&visible&&!film.open){e.preventDefault();$('toggle').click();}
});
new IntersectionObserver(([e])=>{
  visible=e.isIntersecting;
  if(!visible) pause(); else play();
},{threshold:0}).observe(stage);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else play();});
const params=new URLSearchParams(location.search);
if(['fp','ptq','qat'].includes(params.get('compare')))selector.value=params.get('compare');
loadTask(Object.hasOwn(tasks,params.get('task'))?params.get('task'):'fold');
$('share').hidden=!['http:','https:'].includes(location.protocol);
let shareTimer;
$('share').onclick=async()=>{
  const link=new URL(location.pathname,location.origin);
  link.searchParams.set('task',task);
  if(!sim)link.searchParams.set('compare',selector.value);
  link.hash='demos';
  try{
    await navigator.clipboard.writeText(link.href);
    const status=$('shareStatus');
    status.textContent='Demo link copied';
    status.hidden=false;
    clearTimeout(shareTimer);shareTimer=setTimeout(()=>status.hidden=true,1900);
  }catch{window.prompt('Copy this demo link',link.href);}
};

const chapters=[['Intro',0],...taskButtons.map(b=>[b.textContent,tasks[b.dataset.task].start])].sort((a,b)=>a[1]-b[1]);
let filmReady=false,pendingTime=null,filmLoading=false;
function filmNotice(message){
  $('filmStatus').textContent=message;
  $('filmStatus').hidden=!message;
}
function goToChapter(t){
  pendingTime=t;
  if(!filmReady){
    filmNotice('Loading video at '+clock(t)+'…');
    if(!filmLoading)openMovie();
    return;
  }
  movie.currentTime=t;pendingTime=null;
  if(film.open)movie.play().catch(()=>{});
}
async function openMovie(){
  if(filmLoading)return;
  if(filmReady){movie.play().catch(()=>{});return;}
  filmLoading=true;
  filmNotice('Loading full video…');
  const path='assets/qcrl-film.mp4';
  const fail=()=>{
    filmLoading=false;filmReady=false;mediaCache.delete(path);
    filmNotice('Could not load the video. Select a chapter to retry or download the file below.');
  };
  try{
    const src=await playableFile(path);
    movie.onerror=fail;
    movie.onloadedmetadata=()=>{
      filmReady=true;filmLoading=false;filmNotice('');
      if(film.open)goToChapter(pendingTime??0);
    };
    movie.src=src;movie.preload="auto";movie.load();
  }catch{fail();}
}
const chapterButtons=chapters.map(([name,t])=>{
  const b=document.createElement('button');b.textContent=name;b.title=clock(t);
  b.onclick=()=>goToChapter(t);
  document.querySelector('.chapters').append(b);return b;
});
movie.ontimeupdate=()=>chapterButtons.forEach((b,i)=>b.setAttribute('aria-pressed',
  movie.currentTime>=chapters[i][1]&&movie.currentTime<(chapters[i+1]?.[1]??Infinity)));
$('full').onclick=()=>{
  pause();film.showModal();
  openMovie();
};
$('dismiss').onclick=()=>film.close();
film.onclick=e=>{
  const r=film.getBoundingClientRect();
  if(e.target===film&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))film.close();
};
film.onclose=()=>{pendingTime=null;movie.pause();play();};

const scores={
  int:{relative:99.3,qat:77.5,format:"INT4",device:"42.9% less model memory",detail:"INT4 reduces model memory from 6.46 to 3.69 GiB.",values:[[86.7,83.3,86.7],[73.3,53.3,73.3],[70,41.7,68.3]]},
  nv:{relative:100.7,qat:87.0,format:"NVFP4",device:"1.73× faster inference",detail:"NVFP4/FP8 cuts latency from 96.61 to 55.85 ms.",values:[[86.7,60,83.3],[73.3,70,73.3],[70,70,75]]}
};
function results(format) {
  const r=scores[format];
  all('[data-format]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.format===format));
  $('score').textContent=r.relative+"%";
  $('scoreText').textContent='Across three visual shifts, '+r.format+' π₀.₅ reaches '+r.relative+'% of the full-precision mean task score with QCRL, up from '+r.qat.toFixed(1)+'% with QAT. Adaptation uses only in-distribution data.';
  $('formatNote').textContent=(format==='int'?'W4A16 pairs 4-bit weights with 16-bit activations.':'W4A4 uses 4-bit weights and activations in the language model. The vision and action modules use FP8.');
  $('bars').innerHTML=r.values.map((row,i)=>'<div class="group"><strong>'+['Appearance','Illumination','Sensor degradation'][i]+'</strong>'+
    row.map((x,j)=>'<div class="bar" role="img" aria-label="'+['Full precision','QAT','QCRL'][j]+' '+x.toFixed(1)+'%"><i style="--size:'+x+'%"></i>'+x.toFixed(1)+'%</div>').join('')+'</div>').join('');
}
all('[data-format]').forEach(b=>b.onclick=()=>results(b.dataset.format));
results('int');
// Figure 3(b). Divide the QAT mean by the matching FP mean for the same model.
const profiles=[
  ['π₀',83.3/81.1,51.4/58.6],['π₀.₅',86.7/86.7,57.3/76.4],
  ['π₀-FAST',47.8/50,20.9/27.3],['SmolVLA',40/48.9,32.3/40.5],
  ['GR00T N1.5',50/56.7,34.1/43.6]
];
$('ratios').innerHTML=profiles.map(([model,familiar,shift])=>
 '<div class="ratio"><b>'+model+'</b><span aria-label="Visual OOD">'+(100*shift).toFixed(1)+'%</span>'+
 '<div aria-hidden="true"><i style="left:'+((shift-.6)*200)+'%;width:'+((familiar-shift)*200)+'%"></i></div>'+
 '<span aria-label="Familiar settings">'+(100*familiar).toFixed(1)+'%</span></div>').join('')+
 '<div class="scale"><span>60%</span><span>110%</span></div>';
function renderHardware(id){
  all('[data-device]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.device===id));
  const latency=id==='thor'?[96.61,55.85]:[17.68,14.16];
  const memory=[6.46,3.69,2.8];
  const graphic=(title,unit,labels,xs)=>'<div><h4>'+title+' <span>'+unit+'</span></h4>'+
    xs.map((x,i)=>'<div class="hrow"><span>'+labels[i]+'</span><div><i style="width:'+(100*x/xs[0])+'%"></i></div><b>'+x.toFixed(2)+'</b></div>').join('')+'</div>';
  $('devices').innerHTML=graphic('Model memory','GiB',['FP16','INT4 W4A16','NVFP4/FP8'],memory)+
    graphic('Inference latency','ms',['FP16','NVFP4/FP8'],latency);
}
all('[data-device]').forEach(b=>b.onclick=()=>renderHardware(b.dataset.device));
renderHardware('thor');
let copyTimer;
$('copyBtn').onclick=async()=>{
  let copied=false;
  try {await navigator.clipboard.writeText($('bib').textContent);copied=true;}
  catch{
    const selection=window.getSelection();
    selection.selectAllChildren($('bib'));
    copied=document.execCommand('copy');
    if(copied)selection.removeAllRanges();
  }
  const label=$('copyBtn').querySelector('span');
  label.textContent=copied?'Copied':'Select and copy';
  clearTimeout(copyTimer);copyTimer=setTimeout(()=>label.textContent='Copy BibTeX',2300);
};
