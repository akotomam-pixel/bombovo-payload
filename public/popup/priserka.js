// Príšerka pop-up. Built from the approved design Canvas/project/PopupPriserka.dc.html.
// Plain JavaScript in its own shadow root, so the site's styles and the pop-up's
// styles can't touch each other; the same file runs on the Next.js pages and on the
// plain HTML camp pages. Loaded by lib/popup/loader.ts a few seconds before it shows.
// Pictures come in one file (scripts/popup/build-pack.mjs).
(function(){
'use strict';
if(window.BombovoPriserka)return;
const CSS=`/* One scene across the whole screen: chest on the left, text on the right.
   --cx/--cy = where the chest stands (feet), --F = size of the rendered chest frame */
:host{--ink:#0B1547;--sun:#FFC93A;--sun-d:#C98A06;--red:#DF2935;all:initial;position:fixed;inset:0;z-index:2147483640;display:block;font-family:Poppins,system-ui,sans-serif;color:#fff;overscroll-behavior:contain}
*{box-sizing:border-box}
button,input{font:inherit}
.pop{--cx:29vw;--cy:calc(var(--vh,1vh)*72);--F:min(56vw,calc(var(--vh,1vh)*98));position:fixed;inset:0;z-index:10;overflow:hidden;--edge:#3772FF;background-color:var(--edge);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.pop[hidden]{display:none}
.edge{display:none;position:fixed;left:0;right:0;height:14px;z-index:11;pointer-events:none}.edge.t{top:0}.edge.b{bottom:0}
.scene{position:absolute;inset:0;cursor:pointer;touch-action:manipulation}
.scene:focus-visible{outline:4px solid var(--sun);outline-offset:-10px}
.done .scene{cursor:default}
.sky{position:absolute;inset:0;opacity:0;transition:opacity .35s}
.sky.on{opacity:1}
.sky{background:radial-gradient(75vmax 62vmax at var(--cx) calc(var(--cy) - .30*var(--F)),var(--a),var(--b) 48%,var(--c))}
.s0{background:#3772FF}
.s1{--a:#4FE0C4;--b:#0C9A93;--c:#064A58}
.s2{--a:#E07BFF;--b:#7A22C9;--c:#2C0A66}
.shadow{position:absolute;left:var(--cx);top:var(--cy);width:calc(.50*var(--F));height:calc(.085*var(--F));transform:translate(-50%,-62%);border-radius:50%;background:radial-gradient(closest-side,rgba(5,5,40,.62),transparent)}
#fxb,#fxf{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#chest{position:absolute;left:var(--cx);top:var(--cy);width:var(--F);height:var(--F);margin:calc(-.79*var(--F)) 0 0 calc(-.5*var(--F));pointer-events:none;will-change:transform,filter;transform-origin:50% 79%}
.scene::after{content:"";position:absolute;inset:0;pointer-events:none;display:none}   /* phones: the scene melts into the browser's bars */
.flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}

.stars{position:absolute;left:var(--cx);top:calc(var(--vh,1vh)*9);transform:translateX(-50%);display:flex;gap:14px;transition:opacity .3s}
.star{width:44px;height:44px;overflow:visible}
.star path{fill:rgba(5,8,50,.34);stroke:rgba(255,255,255,.28);stroke-width:1.2;stroke-linejoin:round}
.star.on path{fill:var(--sun);stroke:#FFF1B8}
.star.on{filter:drop-shadow(0 0 12px rgba(255,200,60,.9));animation:star .5s cubic-bezier(.2,1.7,.4,1)}
@keyframes star{0%{transform:scale(2.6) rotate(-50deg);opacity:0}100%{transform:none;opacity:1}}
.hint{position:absolute;left:var(--cx);top:calc(var(--cy) + calc(var(--vh,1vh)*7));transform:translateX(-50%);margin:0;display:flex;align-items:center;gap:10px;font-weight:600;font-size:22px;white-space:nowrap;text-shadow:0 2px 10px rgba(5,8,50,.45);transition:opacity .2s;pointer-events:none}
.finger{transform-origin:8px 22px;animation:press 1.3s ease-in-out infinite}
.spark{animation:spark 1.3s ease-out infinite}
@keyframes press{0%,55%,100%{transform:none}25%{transform:translateY(2px) scale(.9)}}
@keyframes spark{0%,18%{opacity:0;transform:translateY(3px)}28%{opacity:1;transform:none}60%,100%{opacity:0}}
.busy .hint,.done .hint{opacity:0}
.done .stars{opacity:0}
.guard .side,.guard .side *{pointer-events:none!important}

/* the 3D ticket the monster spits out, in front of its teeth (pictures from Blender) */
#num,#nsh{--t:.74;position:absolute;left:var(--cx);top:calc(var(--cy) - .35*var(--F));width:calc(var(--t)*var(--F));height:calc(var(--t)*.5*var(--F));margin:calc(var(--t)*-.25*var(--F)) 0 0 calc(var(--t)*-.5*var(--F));pointer-events:none;opacity:0;will-change:transform}
.done #num,.done #nsh{opacity:1}
/* its shadow is a separate still layer: a drop-shadow filter would be recalculated on every frame */
#nsh::before{content:"";position:absolute;inset:16% 9% 8%;border-radius:calc(.04*var(--F));transform:rotate(-4deg);background:rgba(20,5,60,.5);filter:blur(calc(.018*var(--F)))}

/* text side */
.side{position:absolute;right:0;top:0;bottom:0;width:44vw;display:flex;align-items:center;justify-content:center;padding:40px 5vw 40px 0;pointer-events:none}
.step{width:100%;max-width:520px;text-align:center;display:flex;flex-direction:column;align-items:center;pointer-events:auto}
#s1{pointer-events:none}
.tag{position:relative;z-index:0;margin:0 0 .95em;padding:0 1.1em;color:#fff;font-size:clamp(17px,1.85vw,29px);font-weight:800;line-height:1.2;white-space:nowrap}   /* red ribbon with folded ends */
.tag span{position:relative;display:block;padding:.45em 1em;background:var(--red)}
.tag::before,.tag::after{content:"";position:absolute;z-index:-1;top:.36em;bottom:-.36em;width:2em;background:#A81520}
.tag::before{left:0;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,.55em 50%)}
.tag::after{right:0;clip-path:polygon(0 0,100% 0,calc(100% - .55em) 50%,100% 100%,0 100%)}
.tag span::before,.tag span::after{content:"";position:absolute;top:100%;border:solid transparent}
.tag span::before{left:0;border-width:0 .9em .36em 0;border-right-color:#6E0A12}
.tag span::after{right:0;border-width:0 0 .36em .9em;border-left-color:#6E0A12}
#s1 .lead,#s2 .lead{max-width:none}
.step[hidden]{display:none}
.in{animation:in .45s ease-out}
@keyframes in{from{opacity:0;transform:translateY(14px)}}
h1{font-weight:700;font-size:clamp(34px,4.1vw,64px);line-height:1.08;letter-spacing:-.02em;margin:0 0 16px;white-space:nowrap}
#s1 h1,#s2 h1,#s3 h1{font-size:clamp(33px,3.7vw,58px)}
.lead{font-size:18px;line-height:1.55;margin:0 0 24px;max-width:34ch}
form{display:flex;flex-direction:column;gap:10px;width:min(360px,100%)}
input[type=email]{height:56px;border-radius:10px;border:0;padding:0 18px;font-size:17px;background:#fff;color:var(--ink);user-select:text;-webkit-user-select:text}
input[type=email]:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.btn{height:56px;border:0;border-radius:10px;background:var(--sun);color:var(--ink);font-weight:700;font-size:17px;cursor:pointer;text-decoration:none;display:grid;place-items:center;padding:0 28px;box-shadow:0 4px 0 var(--sun-d);transition:background-color .15s,transform .1s,box-shadow .1s}
.btn:hover{background:#FFD767}.btn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--sun-d)}.btn:focus-visible{outline:3px solid #fff;outline-offset:3px}
.err{min-height:20px;font-size:14px;font-weight:600;color:#FFE48A;margin:0}
.code{display:flex;align-items:center;gap:12px;background:#fff;color:var(--ink);border-radius:12px;padding:10px 10px 10px 20px;margin:4px 0 18px}
.code b{font-size:28px;letter-spacing:1.5px;white-space:nowrap;user-select:text;-webkit-user-select:text}
.code b i{font-style:normal;display:inline-block;width:.86em;text-align:center;letter-spacing:0;opacity:.35}
.code b i.ok{opacity:1;animation:lock .22s ease-out}
@keyframes lock{0%{transform:scale(1.45)}100%{transform:none}}
.code.new{animation:codepop .4s ease-out}
@keyframes codepop{0%{box-shadow:0 0 0 0 rgba(255,201,58,.9)}100%{box-shadow:0 0 0 18px rgba(255,201,58,0)}}
#s3 .lead{min-height:3.1em;max-width:46ch;text-wrap:balance}
#s3 h1{font-size:clamp(27px,3.2vw,52px)}
.copy:disabled{opacity:.35;cursor:default}
.copy.ok{background:#2F8A3E}
.copy{min-width:122px;height:44px;padding:0 16px;border-radius:8px;border:0;background:var(--ink);color:#fff;font-weight:600;cursor:pointer;transition:background-color .15s,transform .1s}
.copy:hover{background:#1E2C78}.copy:active{transform:scale(.96)}.copy:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.close{position:absolute;top:18px;right:18px;width:48px;height:48px;border-radius:50%;border:0;background:var(--sun);color:#fff;box-shadow:0 3px 0 var(--sun-d);cursor:pointer;display:grid;place-items:center;z-index:5;transition:background-color .15s,transform .15s}
.close:hover{background:#FFD767}.close:active{transform:scale(.93)}.close:focus-visible{outline:3px solid #fff;outline-offset:3px}

@media (max-width:820px){
  .edge{display:block}
  .scene::after{display:block;background:linear-gradient(var(--edge),transparent 90px,transparent calc(100% - 90px),var(--edge))}
  .pop{--cx:50vw;--cy:calc(var(--vh,1vh)*68);--F:min(142vw,calc(var(--vh,1vh)*72))}
  .side{left:0;width:auto;padding:0 20px;align-items:flex-start;top:calc(var(--vh,1vh)*5);bottom:auto}
  .stars{top:calc(var(--vh,1vh)*27);gap:10px}.star{width:36px;height:36px}
  h1{margin-bottom:8px}
  .tag{margin-bottom:18px}
  .lead{font-size:16px;margin-bottom:16px}
  #s3 .lead{min-height:4.65em}
  .hint{top:calc(var(--cy) + calc(var(--vh,1vh)*6));font-size:19px}
  .done{--cy:calc(var(--vh,1vh)*44);--F:min(112vw,calc(var(--vh,1vh)*54))}
  #num,#nsh{--t:.88}
  .done .side{top:auto;bottom:0;padding-bottom:max(56px,calc(var(--vh,1vh)*6))}
  .code{padding:8px 8px 8px 14px;gap:8px}.code b{font-size:clamp(16px,5vw,22px);letter-spacing:.5px}.copy{min-width:112px;padding:0 10px;font-size:15px}
}
@media (prefers-reduced-motion:reduce){.star.on,.in,.finger,.spark{animation:none}}`;
const HTML=`<div class="pop" id="pop"role="dialog" aria-modal="true" aria-labelledby="t1">
  <div class="scene" id="scene" tabindex="0" role="button" aria-label="Kliknite trikrát na truhlicu">
    <div class="sky s0 on"></div><div class="sky s1"></div><div class="sky s2"></div>
    <canvas id="fxb"></canvas>
    <div class="shadow" id="shadow"></div>
    <canvas id="chest" width="1000" height="1000"></canvas>
    <canvas id="fxf"></canvas>
    <div class="stars" aria-hidden="true">
      <svg class="star" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z"/></svg>
      <svg class="star" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z"/></svg>
      <svg class="star" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z"/></svg>
    </div>
    <p class="hint"><svg width="38" height="42" viewBox="-1 -7 26 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="spark"><path d="M8-3v-3M2.4-.6L.4-2.8M13.6-.6l2-2.2"/></g><g class="finger"><path d="M18 11v-1a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.5V4a2 2 0 0 0-4 0v10M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></g></svg><span id="hint">Kliknite 3× na truhlicu ↑</span></p>
    <div id="nsh"></div>
    <canvas id="num" width="1100" height="550" role="img" aria-label="Zľava 30 €"></canvas>
  </div>

  <div class="side">
    <div class="step" id="s1">
      <p class="tag"><span>Novoročná zľava</span></p>
      <h1 id="t1">Dnes máte šťastie!</h1>
      <p class="lead">Otvorte truhlicu a zistite, čo ste vyhrali. 👀</p>
    </div>
    <div class="step" id="s2" hidden>
      <p class="tag"><span>Novoročná zľava</span></p>
      <h1>Vyhrali ste 30 €!</h1>
      <p class="lead">Zadajte e-mail a zľavu na letný tábor vám pošleme. 🎉</p>
      <form id="f" novalidate>
        <label for="em" style="position:absolute;left:-9999px">E-mail</label>
        <input type="email" id="em" placeholder="Váš e-mail" autocomplete="email" required>
        <p class="err" id="err" role="alert"></p>
        <button class="btn" type="submit">Získať zľavu 30 €</button>
      </form>
    </div>
    <div class="step" id="s3" hidden>
      <p class="tag"><span>Novoročná zľava</span></p>
      <h1>Váš kód na 30 € zľavu</h1>
      <div class="code" id="box"><b id="code" aria-live="polite"></b><button class="copy" id="copy" type="button">Kopírovať</button></div>
      <p class="lead" id="cl"></p>
      <a class="btn" id="go" href="/letne-tabory">Vybrať tábor</a>
    </div>
  </div>
  <div class="flash" id="flash"></div>
  <button class="close" id="close" aria-label="Zavrieť">
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>
  </button>
</div>`;

// ---------- pictures ----------
const pics={}, net=navigator.connection||{}, small=innerWidth<821;
const pic=n=>pics[n]||(pics[n]={bmp:null});
const drop=test=>{for(const n in pics)if(test(n)&&pics[n].bmp){if(pics[n].bmp.close)pics[n].bmp.close();pics[n].bmp=null}};
// '3g' is often a wrong guess of the browser: those try the full version, and simple() steps in if it is late
const still0=matchMedia('(prefers-reduced-motion: reduce)').matches; let calm=still0, lite=calm||!!net.saveData||/2g$/.test(net.effectiveType||'')||(navigator.deviceMemory||8)<=2;
let done=false, ctl=null, gone=false;

const decode=blob=>window.createImageBitmap?createImageBitmap(blob).catch(()=>viaImg(blob)):viaImg(blob);
const viaImg=blob=>new Promise((ok,no)=>{const i=new Image(),u=URL.createObjectURL(blob);i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=no;i.src=u});
// The pack arrives as a stream. Its first pictures (FIRST) are enough to open the pop-up;
// the rest is unpacked while the parent looks at the first screen.
const FIRST=['a00','z00','z01','a15','b18','c43','tn09']; let want=[];
const has=n=>!!(pics[n]&&pics[n].bmp), hasAll=re=>want.length>0&&want.every(n=>!re.test(n)||has(n));
async function fetchPack(name){
  const mine=ctl=new AbortController(), ok=()=>!mine.signal.aborted&&!gone; want=[];
  const r=await fetch('/popup/priserka-'+name+'.bin',{signal:mine.signal,priority:'low'}); if(!r.ok)throw new Error('pack '+r.status);
  const reader=r.body.getReader(), going=new Set(); let buf=new Uint8Array(1<<20), got=0, at=0, i=0, list=null;
  const put=async(k,blob)=>{const b=await decode(blob); if(!ok()){if(b.close)b.close();return} pic(k).bmp=b; if(name!=='lite'&&!done&&FIRST.every(has))done=true};
  for(;;){
    const {done:end,value}=await reader.read(); if(!ok())return; if(end)break;
    if(got+value.length>buf.length){const more=new Uint8Array(Math.max(buf.length*2,got+value.length));more.set(buf.subarray(0,got));buf=more}
    buf.set(value,got); got+=value.length;
    if(!list){ if(got<4)continue; const n=new DataView(buf.buffer).getUint32(0,true); if(got<4+n)continue;
      list=JSON.parse(new TextDecoder().decode(buf.subarray(4,4+n))); at=4+n; want=list.map(x=>x[0]) }
    while(i<list.length&&at+list[i][1]<=got){
      // three at a time, so unpacking doesn't disturb the page
      while(going.size>2)await Promise.race(going); if(!ok())return;
      const [k,len]=list[i++], job=put(k,new Blob([buf.slice(at,at+len)],{type:'image/webp'})).finally(()=>going.delete(job)); going.add(job); at+=len;
    }
  }
  await Promise.all(going); if(!list||i<list.length)throw new Error('pack cut');
  if(ok())done=true;
}
const load=()=>{fetchPack(lite?'lite':small?'m':'d').catch(e=>{if(!lite&&e.name!=='AbortError')simple()})};
/** The pictures are not here in time: the version without animation (5 pictures). */
function simple(){ if(done||lite)return; lite=true; ctl&&ctl.abort(); drop(()=>true); fetchPack('lite').catch(()=>{}) }

const track=(name,props)=>{try{const f=window.__bvCapture||(window.posthog&&window.posthog.capture&&((n,p)=>window.posthog.capture(n,p)));f&&f(name,Object.assign({popup:'priserka'},props))}catch(_){}};

function open(opts){
  if(gone||document.getElementById('bv-priserka'))return;
  calm=still0||lite;
  const host=document.createElement('div'); host.id='bv-priserka';
  const root=host.attachShadow({mode:'open'}); root.innerHTML='<style>'+CSS+'</style>'+HTML; document.body.appendChild(host);
  const $=id=>root.getElementById(id), pop=$('pop'), two=i=>String(i).padStart(2,'0');
  const LEN={a:16,b:19,c:44}, FPS=30, BURST=27;
  const F={};for(const k in LEN)F[k]=Array.from({length:LEN[k]},(_,i)=>pic(k+two(i)));
  const coinImg=Array.from({length:12},(_,i)=>pic('m'+two(i)));
  const BL=[0,1,2].map(n=>[0,1].map(j=>pic('z'+n+j)));   // blink pictures for the three waiting poses
  const chest=$('chest'), cc=chest.getContext('2d'); let shown=null;
  function draw(img){ if(img===shown||!img.bmp)return; cc.clearRect(0,0,1000,1000); cc.imageSmoothingQuality='high'; cc.drawImage(img.bmp,0,0,1000,1000); shown=img; }

  // ticket: pictures at known angles; the nearest one is drawn and CSS turns it the last bit, so it moves on every screen frame
  const TK=[]; for(let i=0;i<25;i++)TK.push({deg:-13+26*i/24,img:pic('tn'+two(i))});
  for(let i=1;i<16;i++)TK.push({deg:-360+22.5*i,img:pic('tr'+two(i))});
  [276,281,287,298,304,309,321,326,332,343].forEach((d,i)=>TK.push({deg:d-360,img:pic('tk'+two(i))}));
  const num=$('num'), nsh=$('nsh'), nc=num.getContext('2d'), SPIN=.95; let nShown=null, openedAt=0, nW=0;
  function drawNum(now){
    const t=calm?9:Math.max(0,(now-openedAt)/1000), u=Math.min(1,t/SPIN), v=Math.min(1,t/.6)-1;
    const sway=Math.max(0,t-SPIN), deg=calm?-3:u<1?-360*Math.pow(1-u,3):11*Math.min(1,sway/1.5)*Math.sin(sway*1.5);
    let best=null,bd=1e9; for(const k of TK){if(!k.img.bmp)continue;const d=Math.abs(k.deg-deg);if(d<bd){bd=d;best=k}}
    if(!best)return;
    if(best!==nShown){nc.clearRect(0,0,1100,550);nc.drawImage(best.img.bmp,0,0,1100,550);nShown=best}
    const s=Math.max(.05,1+2.2*v*v*v+1.2*v*v), up=nW*.08*v*v, turn=Math.max(.12,Math.abs(Math.cos(deg*Math.PI/180)));
    num.style.transform=`translateY(${up.toFixed(1)}px) scale(${s.toFixed(4)}) perspective(${nW*5}px) rotateY(${(deg-best.deg).toFixed(2)}deg)`;
    nsh.style.transform=`translateY(${(up+nW*.02).toFixed(1)}px) scale(${(s*turn).toFixed(4)},${s.toFixed(4)})`;
  }


  // the page colour behind the pop-up and the bar colour of older browsers follow too
  const under=document.createElement('style'), metas=[...document.querySelectorAll('meta[name=theme-color]')], theme=document.createElement('meta');
  theme.name='theme-color'; metas.forEach(m=>m.remove()); document.head.append(under,theme);
  // iPhone Safari keeps the first colour it saw on anything that fills the screen, but reads a
  // narrow strip at the edge again. So each screen gets two brand-new strips in its own colour.
  let strips=[];
  const bars=c=>{under.textContent='html,body{background:'+c+'!important}';theme.content=c;
    strips.forEach(x=>x.remove());
    strips=['t','b'].map(k=>{const e=document.createElement('div');e.className='edge '+k;e.setAttribute('aria-hidden','true');e.style.backgroundColor=c;root.appendChild(e);return e})};
  // after a tap Safari holds on to the colour of the page's own sticky header until that header is gone for a moment
  const heads=[...document.querySelectorAll('header')].filter(h=>/fixed|sticky/.test(getComputedStyle(h).position)).map(h=>[h,h.style.display]);
  const at=scrollY; let headT=0;
  const headsBack=()=>{if(!headT)return;clearTimeout(headT);headT=0;heads.forEach(([h,d])=>{h.style.display=d});if(scrollY!==at)scrollTo({top:at,behavior:'instant'})};
  if(heads.length&&innerWidth<=820){heads.forEach(([h])=>{h.style.display='none'});headT=setTimeout(headsBack,400)}
  const barsBack=()=>{headsBack();under.remove();theme.remove();metas.forEach(m=>document.head.appendChild(m))};

  // ---------- state ----------
  const skies=[...root.querySelectorAll('.sky')], stars=[...root.querySelectorAll('.star')];
  const hints=['Kliknite 3× na truhlicu ↑','Ešte 2× ↑','Ešte raz! ↑'];
  let waiting=0, lit=0, taps, clip, t0, burstDone, opened, asked, glow, shake, parts, rings, coins, timers=[];
  const show=id=>['s1','s2','s3'].forEach(s=>{$(s).hidden=s!==id;$(s).classList.toggle('in',s===id&&id!=='s1')});
  // Safari colours its top and bottom bars by the pop-up's own background colour
  const EDGE=['#3772FF','#064A58','#2C0A66'];
  const sky=n=>{skies.forEach((s,i)=>s.classList.toggle('on',i<=n));pop.style.setProperty('--edge',EDGE[n]);bars(EDGE[n])};
  function reset(){
    timers.forEach(clearTimeout); timers=[]; taps=0; waiting=0; clip=null; burstDone=opened=asked=false; glow=0; lit=0; shake=0; parts=[]; rings=[]; coins=[];
    pop.className='pop'; pop.hidden=false; sky(0); stars.forEach(s=>s.classList.remove('on')); $('hint').textContent=hints[0]; $('em').value=''; $('err').textContent=''; $('flash').style.opacity=0; show('s1');
  }
  function tap(){
    // a fast tap cuts the running animation and goes straight to the next hit
    if(taps<3){
      // the pictures of this jump are still on their way: answer the tap, and jump the moment they are here
      if(!calm&&!hasAll(NEED[taps])){if(!waiting){waiting=performance.now();shake=5;spray(geo(),14,.5)}return}
      start();return}
    // still tapping during the last jump: skip to just before it opens
    if(clip==='c'&&!burstDone){const skip=performance.now()-(BURST-4)*1000/FPS; if(t0>skip)t0=skip;return}
    // tapping while the ticket flies out: ticket in place and the e-mail form at once
    if(burstDone&&!asked)land();
  }
  const NEED=[/^a/,/^[bz]/,/^[ct]/];
  // called on every frame while a tap waits; after 3 seconds it goes on without the animation
  function waited(now){
    const late=now-waiting>3000; if(!late&&!hasAll(NEED[taps]))return;
    if(late&&taps===2&&!hasAll(NEED[2]))calm=true;
    start();
  }
  function start(){
    waiting=0; taps++; const k='abc'[taps-1];
    stars[taps-1].classList.remove('on'); void stars[taps-1].getBoundingClientRect(); stars[taps-1].classList.add('on');
    if(taps<3){ sky(taps); $('hint').textContent=hints[taps]; }
    if(navigator.vibrate)navigator.vibrate(taps<3?25:[20,60,20,60,90]);
    const g=geo(); rings.push({t:0,life:.55,r:g.F*(.45+.12*taps)}); spray(g,18+taps*12,.5+.25*taps); shake=4+taps*3; glow=Math.max(glow,.5+taps*.25);
    if(calm&&taps===3){burst();finish();return}
    clip=k; t0=performance.now(); pop.classList.add('busy'); track('popup_tap',{tap:taps});
    if(k==='c')drop(n=>/^[abz]\d/.test(n));
  }
  function burst(){
    burstDone=true; const g=geo(); shake=26; glow=2.2;
    if(!calm)$('flash').animate([{opacity:0},{opacity:1,offset:.12},{opacity:.9,offset:.3},{opacity:0}],{duration:620,easing:'ease-out'});
    for(let i=0;i<3;i++)rings.push({t:-i*.09,life:.9,r:g.F*(.9+.35*i)});
    spray(g,130,1.7);
    if(!calm)for(let i=0;i<34;i++){const a=-Math.PI/2+(Math.random()-.5)*1.9,v=g.F*(1.0+Math.random()*1.15);coins.push({x:g.x+(Math.random()-.5)*g.F*.25,y:g.y-g.F*.34,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:g.F*(.05+Math.random()*.045),p:Math.random()*12,w:14+Math.random()*16,r:Math.random()*6.3,vr:(Math.random()-.5)*8})}
    timers.push(setTimeout(finish,190));
  }
  function finish(){ opened=true; openedAt=performance.now(); nShown=null; pop.classList.add('done'); nW=num.offsetWidth; timers.push(setTimeout(ask,calm?0:900)); }
  function ask(){ if(asked)return; asked=true; show('s2'); track('popup_opened_chest'); if(innerWidth>820)$('em').focus({preventScroll:true}); }
  function land(){
    timers.forEach(clearTimeout); timers=[]; if(!opened)finish(); timers.forEach(clearTimeout); timers=[];
    openedAt=performance.now()-SPIN*1000; t0=0; $('flash').getAnimations().forEach(a=>a.finish());
    pop.classList.add('guard'); timers.push(setTimeout(()=>pop.classList.remove('guard'),350)); ask(); // a fast tap must not hit the form that just appeared
  }

  // ---------- light, sparks, coins ----------
  const B=$('fxb'),bx=B.getContext('2d'),T=$('fxf'),tx=T.getContext('2d'); let vw=0,vh=0,dpr=1;
  function size(){const r=pop.getBoundingClientRect();if(!r.width)return;
    // the phone keyboard shrinks the window: keep the layout as it was
    if(root.activeElement===$('em')&&r.width===vw&&r.height<vh)return;
    pop.style.setProperty('--vh',r.height/100+'px');dpr=Math.min(1.5,devicePixelRatio||1);vw=r.width;vh=r.height;nW=num.offsetWidth;B.width=vw;B.height=vh;T.width=vw*dpr;T.height=vh*dpr}
  function geo(){const F=chest.offsetWidth;return{F,x:chest.offsetLeft+F/2,y:chest.offsetTop+F*.79}}
  function spray(g,n,p){for(let i=0;i<n;i++){const a=Math.random()*6.283,v=g.F*(.25+Math.random()*.9)*p;parts.push({x:g.x,y:g.y-g.F*.24,vx:Math.cos(a)*v,vy:Math.sin(a)*v-g.F*.15,t:0,life:.45+Math.random()*.8,s:g.F*(.004+Math.random()*.008)})}}
  const sprite=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.22,'rgba(255,240,170,.95)');g.addColorStop(.5,'rgba(255,190,60,.35)');g.addColorStop(1,'rgba(255,170,30,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return c})();
  const dust=Array.from({length:26},()=>({x:Math.random(),y:Math.random(),s:.5+Math.random(),v:.01+Math.random()*.025,p:Math.random()*6}));

  let prev=performance.now(), raf=0;
  function frame(now){
    raf=requestAnimationFrame(frame); const dt=Math.min(.05,(now-prev)/1000); prev=now; if(document.hidden)return;
    const time=now/1000; let bright=1; if(waiting&&!clip)waited(now);
    // chest frame
    if(clip){
      const f=Math.max(0,Math.floor((now-t0)/1000*FPS)), n=LEN[clip];
      draw(F[clip][Math.min(f,n-1)]);
      if(clip==='c'){
        const u=Math.min(1,f/BURST); if(f<BURST){glow=.9+u*1.5;bright=1+Math.pow(u,3)*1.5;shake=Math.max(shake,u*u*9); if(f>5&&Math.random()<.7)spray(geo(),3,.7+u); if(f>14)sky(2)}
        else bright=1+Math.max(0,1-(f-BURST)/9)*1.2;
        if(f>=BURST&&!burstDone)burst();
      }
      if(f>=n){ clip=null; pop.classList.remove('busy'); if(taps<3)$('hint').textContent=hints[taps]; }
    }
    if(!clip){
      const b=(now%3100)/1000, pose=taps===0?F.a[0]:taps===1?F.a[15]:taps===2?F.b[18]:F.c[43];
      const bl=BL[taps]&&BL[taps][b>.045&&b<.125?1:0]; draw(taps<3&&!calm&&b<.17&&bl.bmp?bl:pose);
    }
    if(opened)drawNum(now);
    // idle: breathe, and wiggle now and then to ask for a tap
    let ty=0,rot=0; if(!clip&&!opened&&!calm){ty=-Math.abs(Math.sin(time*1.7))*geo().F*.012; const w=time%2.6; if(w<.55)rot=Math.sin(w*34)*(1.1+taps*.5)*(1-w/.55)}
    shake*=Math.pow(.0025,dt); const sx=calm?0:(Math.random()-.5)*shake, sy=calm?0:(Math.random()-.5)*shake;
    chest.style.transform=`translate(${sx}px,${ty+sy}px) rotate(${rot}deg)`; chest.style.filter=bright>1.01?`brightness(${bright.toFixed(2)})`:'';
    // back light
    const g=geo(), rest=opened?1:taps*.28; if(!clip)glow+=(rest-glow)*Math.min(1,dt*3);
    bx.setTransform(1,0,0,1,0,0); bx.clearRect(0,0,vw,vh); bx.globalCompositeOperation='lighter';
    lit+=((taps?1:0)-lit)*Math.min(1,dt*5); // dust only after the first tap
    const oy=g.y-g.F*(opened?.36:.27);
    if(glow>.03){
      const R=g.F*(.42+.2*Math.min(glow,2.2)), rg=bx.createRadialGradient(g.x,oy,0,g.x,oy,R); rg.addColorStop(0,`rgba(255,225,140,${Math.min(.85,.5*glow)})`); rg.addColorStop(1,'rgba(255,190,70,0)'); bx.fillStyle=rg; bx.fillRect(g.x-R,oy-R,2*R,2*R);
      const n=14,L=g.F*(.55+.5*Math.min(glow,2.4)), lg=bx.createRadialGradient(g.x,oy,g.F*.08,g.x,oy,L); lg.addColorStop(0,`rgba(255,240,180,${Math.min(.6,.34*glow)})`); lg.addColorStop(1,'rgba(255,230,150,0)'); bx.fillStyle=lg;
      for(let i=0;i<n;i++){const a=i/n*6.283+time*.22, w=.085+.05*Math.sin(i*2.3+time*1.3); bx.beginPath();bx.moveTo(g.x,oy);bx.arc(g.x,oy,L,a-w,a+w);bx.fill()}
    }
    dust.forEach(d=>{d.y-=d.v*dt;if(d.y<-.02){d.y=1.02;d.x=Math.random()}const s=9*d.s;bx.globalAlpha=lit*(.35+.3*Math.sin(time*2+d.p));bx.drawImage(sprite,d.x*vw-s/2,d.y*vh-s/2,s,s)}); bx.globalAlpha=1;
    // front: rings, sparks, coins
    tx.setTransform(dpr,0,0,dpr,0,0); tx.clearRect(0,0,vw,vh); tx.globalCompositeOperation='lighter';
    rings=rings.filter(r=>(r.t+=dt)<r.life); rings.forEach(r=>{if(r.t<0)return;const u=r.t/r.life,e=1-Math.pow(1-u,3);tx.globalAlpha=(1-u)*.8;tx.strokeStyle='#FFF3C4';tx.lineWidth=(1-u)*g.F*.03+1;tx.beginPath();tx.ellipse(g.x,g.y-g.F*.22,r.r*e,r.r*e*.86,0,0,6.283);tx.stroke()});
    parts=parts.filter(p=>(p.t+=dt)<p.life); parts.forEach(p=>{p.vy+=g.F*.7*dt;const k=Math.pow(.25,dt);p.vx*=k;p.vy*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;const s=p.s*7*(1-p.t/p.life*.6);tx.globalAlpha=1-p.t/p.life;tx.drawImage(sprite,p.x-s/2,p.y-s/2,s,s)});
    tx.globalAlpha=1; tx.globalCompositeOperation='source-over';
    coins=coins.filter(c=>c.y<vh+80); coins.forEach(c=>{c.vy+=g.F*2.5*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.p+=c.w*dt;c.r+=c.vr*dt;const im=coinImg[Math.floor(c.p)%12];if(!im.bmp)return;tx.save();tx.translate(c.x,c.y);tx.rotate(c.r);tx.drawImage(im.bmp,-c.s/2,-c.s/2,c.s,c.s);tx.restore()});
  }


  // ---------- controls ----------
  $('scene').addEventListener('pointerdown',e=>{if(e.button)return;tap()});
  $('scene').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)tap()}});
  $('f').addEventListener('submit',e=>{e.preventDefault(); if(sending)return;
    const mail=$('em').value.trim();
    if(!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(mail)){$('err').textContent='Napíšte e-mail v tvare meno@email.sk.';return}
    $('err').textContent=''; $('em').blur(); sending=true; show('s3'); getCode(mail)});

  // ---------- personal code from the server (/api/popup/kod) ----------
  const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789', rnd=()=>ABC[Math.floor(Math.random()*ABC.length)], N=6;
  let code='', sending=false;
  function getCode(mail){
    let got='', failed='';
    const ctl=new AbortController(), limit=setTimeout(()=>ctl.abort(),12000);
    fetch('/api/popup/kod',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:mail}),signal:ctl.signal})
      .then(r=>r.json().then(d=>{if(r.ok&&d.kod){got=d.kod;opts.onCode(got);track('popup_code_created')}else failed=d.error||'server'}))
      .catch(()=>{failed='server'}).finally(()=>clearTimeout(limit));
    const el=$('code'), box=$('box'), copy=$('copy');
    box.classList.remove('new'); copy.disabled=true; copy.classList.remove('ok'); copy.textContent='Kopírovať';
    $('cl').textContent='Vytvárame váš osobný kód…';
    el.innerHTML='BOMBO-'+'<i></i>'.repeat(N); const L=[...el.querySelectorAll('i')]; let n=0;
    const back=()=>{sending=false;show('s2');$('err').textContent=failed==='email'?'Napíšte e-mail v tvare meno@email.sk.':'Kód sa nepodarilo vytvoriť. Skúste to, prosím, znova.';track('popup_code_failed',{reason:failed})};
    const done=()=>{code=got;el.textContent=got;box.classList.add('new');copy.disabled=false;
      $('cl').textContent='Využite kód pri vyplnení prihlášky na ktorýkoľvek tábor a zľava vám bude automaticky odpočítaná.'};
    // the letters keep turning until the server answers, then lock one by one
    const step=()=>{ if(failed)return back();
      if(calm){if(got)done();else timers.push(setTimeout(step,50));return}
      const end=got.slice(6);
      L.forEach((x,i)=>{const at=6+i*2; if(!got||n<at)x.textContent=rnd(); else if(!x.classList.contains('ok')){x.textContent=end[i];x.classList.add('ok')}});
      if(n<6||got)n++; if(n<=6+N*2)timers.push(setTimeout(step,50)); else done()};
    step();
  }
  let copyT; $('copy').addEventListener('click',async()=>{const b=$('copy');
    try{await navigator.clipboard.writeText(code)}catch(_){const t=document.createElement('textarea');t.value=code;t.style.cssText='position:fixed;top:0;opacity:0';root.appendChild(t);t.select();const ok=document.execCommand('copy');t.remove();if(!ok)return}
    track('popup_code_copied');
    b.textContent='Skopírované';b.classList.add('ok');clearTimeout(copyT);copyT=setTimeout(()=>{b.textContent='Kopírovať';b.classList.remove('ok')},1800)});
  $('go').addEventListener('click',()=>track('popup_choose_camp'));

  // ---------- the page behind stands still while the pop-up covers it ----------
  const paused=[...document.querySelectorAll('video')].filter(v=>!v.paused); paused.forEach(v=>v.pause());
  const still=document.createElement('style');
  still.textContent='body>*:not(#bv-priserka),body>*:not(#bv-priserka) *{visibility:hidden!important;animation-play-state:paused!important}';
  document.head.appendChild(still);
  // a carousel or autoplay script may start a video again: stop it again
  const onPlay=e=>{if(e.target.pause){e.target.pause();if(!paused.includes(e.target))paused.push(e.target)}}; document.addEventListener('play',onPlay,true);
  const others=[...document.body.children].filter(x=>x!==host&&!x.inert); others.forEach(x=>x.inert=true);
  const hold=e=>e.preventDefault(); host.addEventListener('wheel',hold,{passive:false}); host.addEventListener('touchmove',hold,{passive:false});
  const before=document.activeElement;

  let closed=false;
  function close(){ if(closed)return; closed=true;
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); clearTimeout(copyT);
    removeEventListener('resize',size); document.removeEventListener('keydown',onKey,true); document.removeEventListener('play',onPlay,true);
    barsBack(); still.remove(); others.forEach(x=>x.inert=false); host.remove(); paused.forEach(v=>{const p=v.play();if(p)p.catch(()=>{})});
    drop(()=>true); if(before&&before.focus&&before!==document.body)before.focus({preventScroll:true});
    track('popup_closed',{step:code?'code':asked?'email':'chest',taps}); opts.onClose();
  }
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};
  $('close').addEventListener('click',close);
  document.addEventListener('keydown',onKey,true);
  addEventListener('resize',size);
  reset();size();draw(F.a[0]);raf=requestAnimationFrame(frame);
  $('scene').focus({preventScroll:true});
  track('popup_shown',{version:lite?'simple':'full'});
}
window.BombovoPriserka={load,simple,again(){if(ctl)ctl.abort();gone=done=false;load()},ready:()=>done,open(o){open({onClose(){gone=true;o.onClose()},onCode:o.onCode})}};
})();
