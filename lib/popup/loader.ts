// The only pop-up code that runs with every page: about 2 KB, after the page has
// finished loading. Everything else (public/popup/priserka.js and the pictures)
// is fetched a few seconds before the pop-up shows, and only for people who will see it.
// Used by app/layout.tsx and by app/t27/[slug]/route.ts (plain HTML camp pages).
import {
  BOOKED_STORAGE_KEY, CLOSED_STORAGE_KEY, CODE_STORAGE_KEY, POPUP_ENDS_AT, POPUP_LIVE, PREVIEW_STORAGE_KEY,
} from './config'

const cfg = JSON.stringify({
  live: POPUP_LIVE, end: POPUP_ENDS_AT, kod: CODE_STORAGE_KEY, closed: CLOSED_STORAGE_KEY, booked: BOOKED_STORAGE_KEY, prev: PREVIEW_STORAGE_KEY,
})

export const POPUP_LOADER_JS = `(function(C){
if(window.__bvPop)return;window.__bvPop=1;
var L,S;try{L=localStorage;S=sessionStorage}catch(e){return}
var q=new URLSearchParams(location.search),kod=(q.get('kod')||'').trim().toUpperCase(),key=q.get('ukazka');
if(/^BOMBO-[A-HJKMNP-Z2-9]{6}$/.test(kod))L.setItem(C.kod,kod);
function forget(){[C.kod,C.closed,C.booked].forEach(function(k){L.removeItem(k)});S.removeItem('bombovo_popup_s')}
if(key==='0'){L.removeItem(C.prev);forget()}
else if(key){fetch('/api/popup/ukazka',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key})}).then(function(r){if(r.ok){L.setItem(C.prev,'1');forget();start()}})}
if(key!=='0')start();
function start(){
if(window.__bvPopT)return;
if(!(C.live&&Date.now()<C.end)&&!L.getItem(C.prev))return;
var WAIT=12,LOAD=6,DAY=864e5,mod=null,late=0;
function off(){return L.getItem(C.kod)||Date.now()-(+L.getItem(C.closed)||0)<7*DAY||Date.now()-(+L.getItem(C.booked)||0)<60*DAY}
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
window.__bvPopT=setInterval(function(){
if(document.hidden||!here())return;
if(off()){clearInterval(window.__bvPopT);return}
var s=(+S.getItem('bombovo_popup_s')||0)+1;S.setItem('bombovo_popup_s',s);
if(s>=LOAD&&!mod){mod=1;var e=document.createElement('script');e.src='/popup/priserka.js';e.async=true;e.onload=function(){mod=window.BombovoPriserka;mod.load()};e.onerror=function(){clearInterval(window.__bvPopT)};document.head.appendChild(e)}
if(s<WAIT||!mod||!mod.load)return;
if(!mod.ready()){if(++late===5)mod.simple();return}
if(busy())return;
clearInterval(window.__bvPopT);
mod.open({onClose:function(){L.setItem(C.closed,String(Date.now()))},onCode:function(k){L.setItem(C.kod,k)}});
},1000)}
})(${cfg});`
