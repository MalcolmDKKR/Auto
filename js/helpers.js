'use strict';
/* ═══════════ ХЕЛПЕРЫ ═══════════ */
function $(id){return document.getElementById(id);}
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
var mqDesktop=window.matchMedia('(min-width:900px)');
function isDesktop(){return mqDesktop.matches;}
function reducedMotion(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches;}
function onMQ(mq,fn){if(mq.addEventListener)mq.addEventListener('change',fn);else if(mq.addListener)mq.addListener(fn);}
function pushKid(n,kid){if(kid==null||kid===false)return;if(Array.isArray(kid)){for(var i=0;i<kid.length;i++)pushKid(n,kid[i]);return;}n.append(kid.nodeType?kid:document.createTextNode(String(kid)));}
function h(tag,attrs){var n=document.createElement(tag);attrs=attrs||{};Object.keys(attrs).forEach(function(k){var v=attrs[k];if(v==null||v===false)return;if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k==='style')n.style.cssText=v;else if(v===true)n.setAttribute(k,'');else n.setAttribute(k,v);});for(var i=2;i<arguments.length;i++)pushKid(n,arguments[i]);return n;}
function fill(node){while(node.firstChild)node.removeChild(node.firstChild);for(var i=1;i<arguments.length;i++)pushKid(node,arguments[i]);}
function ic(name,cls){return h('i',{'data-lucide':name,'class':cls||'ic'});}
var iconsQueued=false;
function icons(){if(iconsQueued)return;iconsQueued=true;requestAnimationFrame(function(){iconsQueued=false;try{if(window.lucide){lucide.createIcons();
/* lucide переносит data-lucide на готовый SVG и пересоздаёт его
при каждом вызове createIcons. Снимаем атрибут: следующий вызов
трогает только свежие <i>-плейсхолдеры, а не весь документ. */
document.querySelectorAll('svg[data-lucide]').forEach(function(s){s.removeAttribute('data-lucide');});}}catch(e){console.warn('icons:',e.message);}});}
function uid(){return Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);}
function num(v){var n=typeof v==='number'?v:parseFloat(v);return isFinite(n)?n:0;}
function pad2(n){return String(n).padStart(2,'0');}
function isoOf(d){return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());}
function todayISO(){return isoOf(new Date());}
function parseISO(s){if(typeof s!=='string')return new Date(NaN);var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return new Date(NaN);var d=new Date(+m[1],+m[2]-1,+m[3]);return isNaN(d.getTime())?new Date(NaN):d;}
function isISO(s){return !isNaN(parseISO(s).getTime());}
function monthKey(d){return typeof d==='string'?d.slice(0,7):'';}
/* Дата + N месяцев с прижатием конца месяца (31 янв + 1 мес → 28/29 фев) */
function addMonthsISO(s,n){var d=parseISO(s);if(isNaN(d.getTime()))return'';var day=d.getDate();d.setMonth(d.getMonth()+Math.round(num(n)));if(d.getDate()<day)d.setDate(0);return isoOf(d);}
function daysBetween(a,b){var x=parseISO(a),y=parseISO(b);if(isNaN(x.getTime())||isNaN(y.getTime()))return 0;return Math.round((y.getTime()-x.getTime())/864e5);}
function todayPlusISO(n){var d=new Date();d.setDate(d.getDate()+Math.round(num(n)));return isoOf(d);}
function median(arr){if(!arr.length)return 0;var a=arr.slice().sort(function(x,y){return x-y;});var m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;}
function fmtBytes(n){n=num(n);if(n<1024)return n+' Б';if(n<1048576)return (n/1024).toFixed(1)+' КБ';return (n/1048576).toFixed(2)+' МБ';}
function fmtStamp(ts){var d=new Date(num(ts));if(!isFinite(d.getTime()))return'—';return fmtD(isoOf(d))+' '+pad2(d.getHours())+':'+pad2(d.getMinutes());}
var THIN='\u202F';
function moneyStr(n,dec){var v=num(n),neg=v<0;v=Math.abs(v);
var parts=v.toFixed(dec).split('.');
var int=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,THIN);
return(neg?'−':'')+int+(parts[1]?','+parts[1]:'')+THIN+'₽';}
function fmtM(n){return moneyStr(n,2);}
function fmtM0(n){return moneyStr(n,0);}
function fmtN(n){return new Intl.NumberFormat('ru-RU').format(Math.round(num(n))).replace(/\u00A0/g,THIN);}
function fmtD(s){if(!isISO(s))return'—';var p=s.split('-');return p[2]+'.'+p[1]+'.'+p[0];}
function fmtDs(s){if(!isISO(s))return'—';var p=s.split('-');return p[2]+'.'+p[1]+'.'+p[0].slice(2);}
function plural(n,a,b,c){n=Math.abs(n)%100;var d=n%10;if(n>10&&n<20)return c;if(d>1&&d<5)return b;if(d===1)return a;return c;}
function hexRgb(hex){var m=/^#?([0-9a-f]{6})$/i.exec(hex||'');if(!m){m=/^#?([0-9a-f]{3})$/i.exec(hex||'');if(m){var s=m[1];m=[null,s[0]+s[0],s[1]+s[1],s[2]+s[2]];}else return{r:138,g:151,b:168};}var v=parseInt(m[1],16);return{r:(v>>16)&255,g:(v>>8)&255,b:v&255};}
function rgba(hex,a){var c=hexRgb(hex);return'rgba('+c.r+','+c.g+','+c.b+','+a+')';}
function mixHex(hex,target,t){var a=hexRgb(hex),b=hexRgb(target);function l(x,y){return Math.round(x+(y-x)*t);}return'rgb('+l(a.r,b.r)+','+l(a.g,b.g)+','+l(a.b,b.b)+')';}
function chipEl(cat){var dark=document.documentElement.getAttribute('data-theme')==='dark';var color=cat.color||'#8a97a8';
return h('span',{'class':'chip',style:'background:'+rgba(color,.15)+';color:'+mixHex(color,dark?'#ffffff':'#000000',dark?.4:.32)+';border:1px solid '+rgba(color,.36),text:cat.name});}
function dotEl(color){return h('span',{'class':'dot',style:'background:'+color+';box-shadow:0 0 8px '+rgba(color,.55)});}
/* Блокировка скролла по владельцам — повторное открытие не «залипает» */
var lockOwners=Object.create(null);
function setLock(owner,on){if(on)lockOwners[owner]=true;else delete lockOwners[owner];document.body.classList.toggle('locked',Object.keys(lockOwners).length>0);}
function syncInert(){var on=Modal.isOpen()||!!ui.drawerId||!$('authGate').hidden;
[$('appHeader'),$('main'),$('bottomNav'),$('bulkBar')].forEach(function(n){if(!n)return;if(on){n.setAttribute('inert','');n.setAttribute('aria-hidden','true');}else{n.removeAttribute('inert');n.removeAttribute('aria-hidden');}});}
function updateSpecificNode(id,text){var el=$(id);if(el)el.textContent=text;}
var countVals=new WeakMap();
function countUp(el,to,fmt){if(!el)return;to=num(to);var prev=countVals.get(el);var from=prev==null?0:prev;countVals.set(el,to);
if(reducedMotion()||from===to){el.textContent=fmt(to);return;}
var t0=performance.now(),dur=560;
function step(t){var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=fmt(from+(to-from)*e);if(p<1&&countVals.get(el)===to)requestAnimationFrame(step);}
requestAnimationFrame(step);}
