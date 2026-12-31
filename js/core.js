'use strict';
/* ═══════════ EventBus / СЕРИАЛИЗАЦИЯ / ХРАНИЛИЩЕ ═══════════ */
var EventBus={_m:{},on:function(e,f){(this._m[e]=this._m[e]||[]).push(f);},emit:function(e,p){(this._m[e]||[]).forEach(function(f){try{f(p);}catch(err){console.error(err);}});}};
var StateSerializer={
serialize:function(obj){return JSON.stringify(obj,function(k,v){if(v instanceof Date)return{__t:'Date',v:v.toISOString()};if(v instanceof Map)return{__t:'Map',v:Array.from(v.entries())};if(v instanceof Set)return{__t:'Set',v:Array.from(v.values())};return v;});},
deserialize:function(str){return JSON.parse(str,function(k,v){if(v&&v.__t==='Date')return new Date(v.v);if(v&&v.__t==='Map')return new Map(v.v);if(v&&v.__t==='Set')return new Set(v.v);return v;});},
/* Для jsonb-колонки Supabase: объект с теми же реплейсерами, без строки */
toPlain:function(obj){return JSON.parse(this.serialize(obj));},
fromPlain:function(obj){return this.deserialize(JSON.stringify(obj));}
};
var KEYS={MAIN:'autotracker_data_v4',THEME:'autotracker_theme',SB_URL:'autotracker_sb_url',SB_KEY:'autotracker_sb_key',HIST:'autotracker_sync_history',UI:'autotracker_ui_v1',BASE:'autotracker_sync_rev',OWNER:'autotracker_owner',VIEWS:'autotracker_views_v1'};
var SNAP_PREFIX='autotracker_snap_';
var DAY_PREFIX='autotracker_day_';
var StorageManager={
get:function(k){try{return localStorage.getItem(k);}catch(e){EventBus.emit('STORAGE_ERROR',e);return null;}},
set:function(k,v){for(var attempt=0;attempt<4;attempt++){try{localStorage.setItem(k,v);return true;}catch(e){if(e&&(e.name==='QuotaExceededError'||e.name==='NS_ERROR_DOM_QUOTA_REACHED'||e.code===22)&&this._evict())continue;EventBus.emit('STORAGE_ERROR',e);return false;}}EventBus.emit('STORAGE_ERROR',new Error('Хранилище переполнено'));return false;},
remove:function(k){try{localStorage.removeItem(k);}catch(e){EventBus.emit('STORAGE_ERROR',e);}},
snapKeys:function(){try{return Object.keys(localStorage).filter(function(k){return k.indexOf(SNAP_PREFIX)===0&&/^\d+$/.test(k.slice(SNAP_PREFIX.length));}).sort(function(a,b){return(+a.slice(SNAP_PREFIX.length))-(+b.slice(SNAP_PREFIX.length));});}catch(e){return[];}},
dayKeys:function(){try{return Object.keys(localStorage).filter(function(k){return k.indexOf(DAY_PREFIX)===0&&isISO(k.slice(DAY_PREFIX.length));}).sort();}catch(e){return[];}},
snapshot:function(){var key=SNAP_PREFIX+Date.now();try{localStorage.setItem(key,StateSerializer.serialize(appData));this._trimSnaps(8);return key;}catch(e){this._evict();try{localStorage.setItem(key,StateSerializer.serialize(appData));this._trimSnaps(8);return key;}catch(e2){return null;}}},
/* Дневной снимок: один на дату, вызывается ПЕРЕД первой мутацией дня —
внутри лежит состояние «на конец вчера». Хранится 7 дней. */
dailySnapshot:function(){var k=DAY_PREFIX+todayISO();if(this.get(k))return null;
try{localStorage.setItem(k,StateSerializer.serialize(appData));this._trimDays(7);return k;}catch(e){this._evict();try{localStorage.setItem(k,StateSerializer.serialize(appData));this._trimDays(7);return k;}catch(e2){return null;}}},
_trimSnaps:function(keep){var keys=this.snapKeys(),removed=false;while(keys.length>keep){try{localStorage.removeItem(keys.shift());removed=true;}catch(e){break;}}return removed;},
_trimDays:function(keep){var keys=this.dayKeys();while(keys.length>keep){try{localStorage.removeItem(keys.shift());}catch(e){break;}}},
/* Индекс всех снимков для «Машины времени»: свежие сверху */
snapIndex:function(){var out=[];
function make(key,ts,kind){var raw=null;try{raw=localStorage.getItem(key);}catch(e){}
var rec=0,cars=0,valid=false;
try{var p=JSON.parse(raw);if(p&&Array.isArray(p.cars)){valid=true;p.cars.forEach(function(c){cars++;rec+=((c&&c.expenses)||[]).length;});}}catch(e){}
return{key:key,ts:ts,kind:kind,size:raw?raw.length:0,records:rec,cars:cars,valid:valid};}
this.snapKeys().forEach(function(k){out.push(make(k,+k.slice(SNAP_PREFIX.length),'auto'));});
this.dayKeys().forEach(function(k){var t=parseISO(k.slice(DAY_PREFIX.length)).getTime();out.push(make(k,isFinite(t)?t:0,'day'));});
return out.sort(function(a,b){return b.ts-a.ts;});},
readSnap:function(key){var raw=this.get(key);if(!raw)return null;try{var p=StateSerializer.deserialize(raw);return(p&&Array.isArray(p.cars))?p:null;}catch(e){return null;}},
_evict:function(){try{var keys=this.snapKeys(),removed=false;
for(var i=0;i<Math.min(5,keys.length);i++){localStorage.removeItem(keys[i]);removed=true;}
var days=this.dayKeys();while(days.length>3){try{localStorage.removeItem(days.shift());removed=true;}catch(e){break;}}
var hist=this.get(KEYS.HIST);
if(hist){try{var arr=JSON.parse(hist);if(Array.isArray(arr)&&arr.length>15){localStorage.setItem(KEYS.HIST,JSON.stringify(arr.slice(0,15)));removed=true;}}catch(e){localStorage.removeItem(KEYS.HIST);removed=true;}}
return removed;}catch(e){return false;}}
};
EventBus.on('STORAGE_ERROR',function(){Toast.show('Хранилище браузера недоступно или переполнено. Сделайте экспорт JSON.',{type:'err',duration:8000});});
