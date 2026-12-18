'use strict';
const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
const html = document.documentElement;
const save = (k,v) => {try{localStorage.setItem('yarlxz.'+k,v)}catch{}};
const load = k => {try{return localStorage.getItem('yarlxz.'+k)}catch{return null}};
const mobile = $('.menu');
let lang;
function menu(open=false) {
  mobile.setAttribute('aria-expanded',String(open));
  $('.head').classList.toggle('open',open);
  mobile.textContent = open ? (lang==='en'?'Close':'Закрыть') : (lang==='en'?'Menu':'Меню');
}
mobile.onclick = () => menu(mobile.getAttribute('aria-expanded')!=='true');
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.head'))menu()});
$('nav').addEventListener('click',()=>menu());
document.addEventListener('keydown', e=>{
  if (e.key==='Escape'&&$('.head.open')) {menu(); mobile.focus()}
});
function language(l) {
  lang = l==='en'?'en':'ru';
  html.lang=lang;
  const en=lang==='en';
  if ($('.home')) document.title=en?'YARLXZ — Visual identity and 3D design':'YARLXZ — Графический дизайн';
  all('[data-en]').forEach(el=>{
    el.dataset.ru??=el.textContent;
    el.textContent=en ? el.dataset.en:el.dataset.ru;
  });
  all('[data-en-src]').forEach(el=>{
    el.dataset.ruSrc??=el.getAttribute('src');
    const src=en?el.dataset.enSrc:el.dataset.ruSrc;
    if(el.getAttribute('src')!==src)el.src=src;
  });
  all('[data-l]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.l===lang)));
  if(location.protocol==='file:'){
    all('a[href*="index.html"]').forEach(a=>{
      const u=new URL(a.href);u.searchParams.set('lang',lang);a.href=u.href;
    });
  }
  menu();
}
all('[data-l]').forEach(btn=>btn.onclick=()=>{
  const l=btn.dataset.l;
  save('lang',l);language(l);
  if(location.protocol!=='file:'){
    const u=new URL(location.href);u.searchParams.delete('lang');
    history.replaceState(null,'',u);
  }
});
const requested = new URLSearchParams(location.search).get('lang');
if(['ru','en'].includes(requested)) save('lang', requested);
language(requested || load('lang'));
window.addEventListener('pageshow', e=>{if(e.persisted)language(load('lang'))});
const stage=$('.hero');
if(stage){
  let running=true,frame=0,x=0,y=0,tx=0,ty=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const draw=()=>{
    frame=0;
    if (!running||document.hidden) return;
    x+=(tx-x)*.065; y+=(ty-y)*.065;
    stage.style.setProperty('--wx',x.toFixed(2)+'px');
    stage.style.setProperty('--wy',y.toFixed(2)+'px');
    if(Math.abs(tx-x)+Math.abs(ty-y)>.045) frame=requestAnimationFrame(draw);
  };
  const move=(xx,yy)=>{tx=xx;ty=yy;if(running&&!frame)frame=requestAnimationFrame(draw)};
  const enable=()=>{running=!reduced.matches;html.classList.toggle('paused',!running);if(!running){stage.style.removeProperty('--wx');stage.style.removeProperty('--wy')}};
  enable();reduced.addEventListener('change',enable);
  // Touch drives the same layers as a mouse, without taking over page scrolling.
  let release=0;
  const easeHome=()=>{
    clearTimeout(release);
    release=setTimeout(()=>move(0,0),245);
  };
  function follow(x,y,touch){
    if(!running)return;
    const r=stage.getBoundingClientRect();
    const u=Math.min(.5,Math.max(-.5,(x-r.left)/r.width-.5));
    const v=Math.min(.5,Math.max(-.5,(y-r.top)/r.height-.5));
    move(u*(touch?17:20),v*(touch?15:14));
  }
  stage.onpointermove=e=>{if(e.pointerType!=='touch')follow(e.clientX,e.clientY,false)};
  stage.onpointerleave=e=>{if(e.pointerType!=='touch')move(0,0)};
  const touchMove=e=>{
    if(e.touches.length===1){
      clearTimeout(release);
      follow(e.touches[0].clientX,e.touches[0].clientY,true);
    }
  };
  stage.addEventListener('touchstart',touchMove,{passive:true});
  stage.addEventListener('touchmove',touchMove,{passive:true});
  stage.addEventListener('touchend',easeHome,{passive:true});
  stage.addEventListener('touchcancel',easeHome,{passive:true});
  const thumbs=all('.thumb'),viewer=$('.viewer'),focus=$('.focus'),current=$('.selected');
  let volume=()=>{};
  try{if(window.mountAtlas)volume=window.mountAtlas(focus,reduced)}catch{}
  volume('01-Crescent',true);
  let selected=0,mode='metal',touch;
  function atlas(i){
    selected=(i+thumbs.length)%thumbs.length;
    const id=thumbs[selected].dataset.key;
    const path=mode==='ink'?'silhouettes/':'shapes/';
    const file=key=>'assets/'+path+key+(mode==='ink'?'.svg':'.webp');
    if(viewer.classList.contains('ink')!==(mode==='ink')){
      thumbs.forEach(b=>{b.querySelector('img').src=file(b.dataset.key)});
    }
    const name=id.split('-')[1];
    viewer.classList.toggle('ink',mode==='ink');
    current.src=file(id);
    current.alt=name;
    volume(id,mode==='metal');
    $('.gallery-nav h3').textContent=name;
    $('.count').textContent=id.slice(0,2)+' · '+thumbs.length;
    all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)));
    thumbs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===selected)));
    if(running&&current.animate)current.animate([{opacity:.32,transform:'scale(.97)'},{opacity:1,transform:'scale(1)'}],{duration:370,easing:'ease-out'});
  }
  thumbs.forEach((el,i)=>el.onclick=()=>{
    atlas(i);
    const bounds=focus.getBoundingClientRect();
    if(bounds.top<-bounds.height*.21) viewer.scrollIntoView({block:'start'});
  });
  all('[data-mode]').forEach(el=>el.onclick=()=>{if(mode!==el.dataset.mode){mode=el.dataset.mode;atlas(selected)}});
  all('[data-move]').forEach(el=>el.onclick=()=>atlas(selected+Number(el.dataset.move)));
  $('.forms').addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();atlas(selected+(e.key==='ArrowLeft'?-1:1));
      if(e.target.closest('.thumb'))thumbs[selected].focus();
    }
  });
  focus.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  focus.addEventListener('touchend',e=>{
    if(!touch||focus.classList.contains('live')){touch=null;return}
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(dx)>Math.max(35,Math.abs(dy)*1.4))atlas(selected+(dx>0?-1:1));
    touch=null;
  },{passive:true});
}
const modal=$('#poster');
if(modal){
  const close=()=>modal.close();
  all('.posters button').forEach(btn=>btn.onclick=()=>{
    const source=btn.querySelector('img'),target=modal.querySelector('img');
    target.src=source.src;target.alt=source.alt;modal.showModal();
  });
  modal.addEventListener('click',close);
}

const motionPref=matchMedia('(prefers-reduced-motion: reduce)');
const films=all('.hero,.feature-head,.screen,.bio,.contacts,.air,.chapter,.fragrance,.pack');
let tick=0;
function advance(){
  tick=0;
  const screen=innerHeight;
  for (const el of films){
    if(motionPref.matches){el.style.removeProperty('--progress');continue}
    const r=el.getBoundingClientRect();
    if(r.top>screen+80||r.bottom<-80)continue;
    let p=Math.max(-1,Math.min(1,(screen-(2*r.top+r.height))/(r.height+screen)));
    if(el===stage)p=Math.max(0,Math.min(1,-r.top/r.height));
    el.style.setProperty('--progress',p.toFixed(4));
  }
}
function queue(){if(!tick)tick=requestAnimationFrame(advance)}
addEventListener('scroll',queue,{passive:true});
addEventListener('resize',queue);motionPref.addEventListener('change',queue);advance();
if('IntersectionObserver' in window&&'animate' in Element.prototype&&!motionPref.matches){
 const appear=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(!e.isIntersecting||motionPref.matches)continue;
    appear.unobserve(e.target);
    // The mobile grid flattens .note. Reveal its three text lines together.
    const group=e.target.matches('.note h2') ? e.target.parentElement.querySelectorAll('h2,h3,p:not(.notes)') : [e.target];
    for(const item of group){
      item.animate([{opacity:.1,transform:'translateY('+ (group.length>1?14:30) +'px)'},{opacity:1,transform:'none'}],{duration:850,easing:'cubic-bezier(.16,.8,.16,1)'});
    }
  }
 },{threshold:.12});
 all('.feature-head h2,.intro h2,.author,.contact-copy,.text h2,.note,.paper h2,.copy h2,.credits img').forEach(n=>{
   if(n.matches('.note')&&matchMedia('(max-width:680px)').matches){
     appear.observe(n.querySelector('h2'));
   } else appear.observe(n);
 });
}
