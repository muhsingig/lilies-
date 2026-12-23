'use strict';
(async function(){
  const {smooth,clamp}=Garden;
  const get=id=>document.getElementById(id);
  const root=get('garden'), sky=get('sky'),play=get('play'),seek=get('seek');
  let meadow=get('meadow');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loadImage=path=>new Promise((done,fail)=>{
    const img=new Image();
    img.onload=()=>done(img);img.onerror=fail;img.src=path;
  });
  const [oriental,jewels,greens,sprays]=await Promise.all([loadImage('assets/lily-oriental.png'),loadImage('assets/lily-jewels.png'),
    loadImage('assets/lily-greens.png'),loadImage('assets/lily-sprays.png'),
    document.fonts.load('220px Letter')]);
  const images=[oriental,jewels,greens,sprays];
  const plants=Garden.field(),lights=Garden.fireflies(sky);
  let draw,lite=false;
  function fallback(){
    if(lite)return;
    const next=document.createElement('canvas');
    next.id='meadow';next.setAttribute('aria-hidden','true');
    meadow.replaceWith(next);meadow=next;
    draw=Garden.makeFallback(meadow,images,plants);lite=true;
  }
  try{
    draw=Garden.makeRenderer(meadow,images,plants);
  }catch(error){
    console.warn(error);fallback();
  }
  let t=reduced?20:0,wind=t,paused=reduced,dirty=true,last=0;
  let mx=0,my=0,tx=0,ty=0,quality=1,lastDraw=0;
  let cycle=0,spans=0,announce=false,hideTimer;
  function resize(){
    const {clientWidth:w,clientHeight:h}=root;
    const dpr=Math.min(devicePixelRatio||1,2.25);
    for(const target of [sky,meadow]){
      const scale=target===sky?Math.min(dpr,Math.sqrt(2900000/(w*h))):Math.min(dpr,Math.sqrt((lite?760000:1900000)/(w*h)))*quality;
      target.width=Math.max(1,Math.round(w*scale));target.height=Math.max(1,Math.round(h*scale));
    }
    dirty=true;
  }
  meadow.addEventListener('webglcontextlost',()=>{fallback();resize()});
  addEventListener('resize',resize);resize();
  function active(){
    root.classList.add('active');
    clearTimeout(hideTimer); hideTimer=setTimeout(()=>root.classList.remove('active'),1750);
  }
  function setPaused(value){
    paused=value;dirty=true;last=0;
    root.classList.toggle('paused',value);
    play.title=value?'Play':'Pause';play.setAttribute('aria-label',play.title);
  }
  function restart(){
    t=0;wind=0;mx=my=tx=ty=0;lights.clear();setPaused(false);
  }
  function seekTo(value){
    t=clamp(value/20)*20;wind=t;dirty=true;lights.clear();
  }
  function toggle(){
    if(t===20 && paused && reduced)restart();
    else setPaused(!paused);
    active();
  }
  let lastSceneTime=-1;
  function drawFrame(force){
    const c=Garden.camera(t,wind,root.clientWidth/root.clientHeight,mx,my);
    if(force || t<20 || lastSceneTime!==20){
      draw(c,quality);lastSceneTime=t;
    }
    lights.render(c,paused);
    if(!force && t>=20 && seek.valueAsNumber===20)return;
    const clock=get('clock');
    clock.style.opacity=smooth(5.6,6.25,t)*(1-smooth(15.58,16.48,t));
    const minutes=Math.round(16*60+46+t*16.6);
    clock.firstElementChild.textContent=Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
    get('sun').style.display=t<9.5?'':'none';
    get('moon').style.display=t>=9.5?'':'none';
    if(announce!==(t>19.1)){
      announce=!announce;
      get('spoken').textContent=announce?'The fireflies spell “for you” under the moon.':'A flight over a field of colorful lilies at sunset.';
    }
    seek.value=t;seek.style.setProperty('--through',t*5+'%');
    seek.setAttribute('aria-valuetext',Math.floor(t)+' seconds of 20');
  }
  function run(now){
    requestAnimationFrame(run);
    if(document.hidden || (paused&&!dirty))return;
    if(!dirty && now-lastDraw<(t>=20?40:14))return;
    const elapsed=last?(now-last)/1000:0;
    if(!paused && !dirty){
      const dt=Math.min(.25,elapsed);
      t=Math.min(20,t+dt);wind+=dt;
      mx+=(tx-mx)*(1-Math.exp(-dt*4));my+=(ty-my)*(1-Math.exp(-dt*4));
      if(elapsed>0 && t<16 && quality>.62){
        cycle++;spans+=elapsed;
        if(cycle>=24){
          if(spans>1.05){quality=Math.max(.6,quality*.78);resize()}
          cycle=0;spans=0;
        }
      }
    }
    if(t>=20 && lastSceneTime!==20 && quality<1){quality=1;resize()}
    last=lastDraw=now;drawFrame(dirty);dirty=false;
  }
  root.addEventListener('pointermove',e=>{
    const rect=root.getBoundingClientRect();
    if(e.clientY>rect.bottom-94)active();
    if(e.pointerType==='mouse'&&!reduced){
      tx=clamp(e.clientX/rect.width)*2-1;ty=clamp(e.clientY/rect.height)*2-1;
    }
  });
  root.addEventListener('pointerleave',()=>{tx=ty=0});
  root.addEventListener('click',e=>{
    if(e.target!==root)return;
    if(!paused)lights.tap(e.clientX/root.clientWidth,e.clientY/root.clientHeight,wind);
    active();
  });
  play.addEventListener('click',toggle);
  get('restart').addEventListener('click',restart);
  seek.addEventListener('input',()=>{seekTo(+seek.value);active()});
  document.addEventListener('visibilitychange',()=>{last=0});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
    if(e.key.toLowerCase()==='r')restart();
    if(e.key==='Tab')active();
    if(e.target!==seek && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();active();
      seekTo(e.key==='Home'?0:e.key==='End'?20:t+(e.key==='ArrowLeft'?-2:2));
    }
  });
  setPaused(paused);
  requestAnimationFrame(run);
})();
