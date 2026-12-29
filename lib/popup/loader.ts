// The only pop-up code that runs with every page: about 2 KB, after the page has
// finished loading. Everything else (public/popup/priserka.js and the pictures)
// is fetched a few seconds before the pop-up shows, and only for people who will see it.
// With the preview link (Matej's testing) it shows at once on every page load, also
// after closing, and a small button replays it. Visitors never get that.
// Used by app/layout.tsx and by app/t27/[slug]/route.ts (plain HTML camp pages).
import {
  BOOKED_STORAGE_KEY, CLOSED_STORAGE_KEY, CODE_STORAGE_KEY, POPUP_ENDS_AT, POPUP_LIVE, PREVIEW_ON, PREVIEW_STORAGE_KEY,
} from './config'

const cfg = JSON.stringify({
  live: POPUP_LIVE, pv: PREVIEW_ON, end: POPUP_ENDS_AT, kod: CODE_STORAGE_KEY, closed: CLOSED_STORAGE_KEY, booked: BOOKED_STORAGE_KEY, prev: PREVIEW_STORAGE_KEY,
})

export const POPUP_LOADER_JS = `(function(C){
if(window.__bvPop)return;window.__bvPop=1;
var L,S;try{L=localStorage;S=sessionStorage}catch(e){return}
var q=new URLSearchParams(location.search),kod=(q.get('kod')||'').trim().toUpperCase(),key=q.get('ukazka');
if(/^BOMBO-[A-HJKMNP-Z2-9]{6}$/.test(kod))L.setItem(C.kod,kod);
function forget(){[C.kod,C.closed,C.booked].forEach(function(k){L.removeItem(k)});S.removeItem('bombovo_popup_s')}
if(key==='0'||(!C.pv&&L.getItem(C.prev))){L.removeItem(C.prev);forget()}
else if(key&&C.pv){fetch('/api/popup/ukazka',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key})}).then(function(r){if(r.ok){L.setItem(C.prev,'1');forget();start()}})}
if(key!=='0')start();
function start(){
if(window.__bvPopT)return;
if(!(C.live&&Date.now()<C.end)&&!L.getItem(C.prev))return;
var P=!!L.getItem(C.prev),WAIT=P?0:12,LOAD=P?0:6,DAY=864e5,mod=null,late=0;
function off(){return P?false:L.getItem(C.kod)||Date.now()-(+L.getItem(C.closed)||0)<14*DAY||Date.now()-(+L.getItem(C.booked)||0)<60*DAY}
function here(){return /^\\/($|letne-tabory(\\/|$)|recenzie(\\/|$)|hladacik-taboru|o-nas|nasa-misia|faq|kontakt|socialne-siete)/.test(location.pathname)}
function busy(){
if(document.hidden||document.fullscreenElement)return true;
var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(a.tagName))return true;
if(getComputedStyle(document.body).overflowY==='hidden'||getComputedStyle(document.documentElement).overflowY==='hidden')return true;
var i,v=document.querySelectorAll('video');for(i=0;i<v.length;i++)if(!v[i].paused&&!v[i].muted)return true;
var d=document.querySelectorAll('[role=dialog],[aria-modal=true],dialog[open]');
for(i=0;i<d.length;i++){if(d[i].closest('[class*=cky-]'))continue;var r=d[i].getBoundingClientRect(),s=getComputedStyle(d[i]);if(r.width&&r.height&&s.visibility!=='hidden'&&+s.opacity>.05&&r.bottom>0&&r.right>0&&r.left<innerWidth&&r.top<innerHeight)return true}
return false}
if(off())return;
function run(){window.__bvPopT=setInterval(tick,P?200:1000)}
function tick(){
if(document.hidden||!here())return;
if(off()){clearInterval(window.__bvPopT);return}
var s=(+S.getItem('bombovo_popup_s')||0)+1;S.setItem('bombovo_popup_s',s);
if(s>=LOAD&&!mod){mod=1;var e=document.createElement('script');e.src='/popup/priserka.js';e.async=true;e.onload=function(){mod=window.BombovoPriserka;mod.load()};e.onerror=function(){clearInterval(window.__bvPopT)};document.head.appendChild(e)}
if(s<WAIT||!mod||!mod.load)return;
if(!mod.ready()){if(++late===(P?60:5))mod.simple();return}
if(busy())return;
clearInterval(window.__bvPopT);
// once per device: counted from the moment it shows, so a reload does not bring it back
if(!P)L.setItem(C.closed,String(Date.now()));
mod.open({onClose:function(){if(P)again()},onCode:function(k){L.setItem(C.kod,k)}});
}
function again(){
var b=document.createElement('button');b.type='button';b.textContent='Ukázať pop-up znova';
b.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;padding:12px 18px;border:0;border-radius:10px;background:#080708;color:#fff;font:600 15px Poppins,sans-serif;cursor:pointer';
b.onclick=function(){b.remove();late=0;mod.again();run()};document.body.appendChild(b)}
run()}
})(${cfg});`
