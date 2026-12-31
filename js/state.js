'use strict';
/* ═══════════ СОСТОЯНИЕ (SSOT) ═══════════ */
var DEFAULT_CATS=[
{id:'ТО',name:'ТО',color:'#5b8cff'},{id:'Ремонт',name:'Ремонт',color:'#ff5c5c'},
{id:'Шины/Диски',name:'Шины / Диски',color:'#3ddc97'},{id:'Топливо',name:'Топливо',color:'#22d3ee'},
{id:'Страховка/Налог',name:'Страховка / Налог',color:'#a78bfa'},{id:'Тюнинг',name:'Тюнинг',color:'#f471b5'},
{id:'Мойка',name:'Мойка',color:'#2dd4bf'},{id:'Штрафы',name:'Штрафы',color:'#fb7185'},
{id:'Прочее',name:'Прочее',color:'#8a97a8'}
];
var OLD_DEFAULT_COLORS={'ТО':'#4f46e5','Ремонт':'#ef4444','Шины/Диски':'#10b981','Топливо':'#f59e0b','Страховка/Налог':'#8b5cf6','Тюнинг':'#ec4899','Мойка':'#06b6d4','Штрафы':'#dc2626','Прочее':'#64748b'};
var STRUCT=[{k:'parts',label:'Запчасти',color:'#5b8cff',icon:'wrench'},{k:'work',label:'Работа',color:'#22d3ee',icon:'hammer'},{k:'other',label:'Прочее',color:'#a78bfa',icon:'package'}];
var PLAN_KINDS={once:'Разовый',interval:'Регламент',season:'Сезон'};
var TIRE_SEASONS={summer:'Лето',winter:'Зима',all:'Всесезон'};
var appData={currentCarId:null,cars:[],driverDocs:[],meta:{updatedAt:0}};
var ui={tab:'dashboard',addTab:'expense',timelineMode:'month',stationMode:'count',sort:'date_desc',
filters:{category:'all',q:'',dateFrom:'',dateTo:'',amtMin:'',amtMax:'',odoMin:'',odoMax:''},
selection:new Set(),selectMode:false,expanded:new Set(),editReturn:null,drawerId:null,composing:false,filtersOpen:false,sparkMonth:null,completePlanId:null};
var UIStore={
save:function(){try{sessionStorage.setItem(KEYS.UI,JSON.stringify({tab:ui.tab,filters:ui.filters,sort:ui.sort,timelineMode:ui.timelineMode,stationMode:ui.stationMode}));}catch(e){}},
restore:function(){try{var raw=sessionStorage.getItem(KEYS.UI);if(!raw)return;var s=JSON.parse(raw);if(['dashboard','journal','fuel','mileage','add','settings'].indexOf(s.tab)>=0)ui.tab=s.tab;if(s.filters)Object.keys(ui.filters).forEach(function(k){if(typeof s.filters[k]==='string')ui.filters[k]=s.filters[k];});if(typeof s.sort==='string')ui.sort=s.sort;if(s.timelineMode)ui.timelineMode=s.timelineMode;if(s.stationMode)ui.stationMode=s.stationMode;}catch(e){}}
};
var ViewsStore={list:[],
load:function(){try{var raw=StorageManager.get(KEYS.VIEWS);var a=raw?JSON.parse(raw):[];this.list=Array.isArray(a)?a.filter(function(v){return v&&typeof v.name==='string'&&v.filters&&typeof v.filters==='object';}):[];}catch(e){this.list=[];}},
persist:function(){StorageManager.set(KEYS.VIEWS,JSON.stringify(this.list));},
add:function(name){this.list.push({id:uid(),name:name,filters:JSON.parse(JSON.stringify(ui.filters)),sort:ui.sort});this.persist();},
remove:function(id){this.list=this.list.filter(function(v){return v.id!==id;});this.persist();},
apply:function(id){var v=this.list.find(function(x){return x.id===id;});if(!v)return;Object.keys(ui.filters).forEach(function(k){if(typeof v.filters[k]==='string')ui.filters[k]=v.filters[k];});if(typeof v.sort==='string')ui.sort=v.sort;syncFilterInputs();Render.view('journal');UIStore.save();Toast.show('Вид «'+v.name+'» применён',{type:'ok'});}
};
/* ═══════════ ДАННЫЕ ═══════════ */
function addMileageLog(car,date,mileage){if(!Array.isArray(car.mileageLogs))car.mileageLogs=[];if(mileage==null)return;mileage=num(mileage);if(!isISO(date)||mileage<=0)return;if(!car.mileageLogs.some(function(l){return l.date===date&&l.mileage===mileage;}))car.mileageLogs.push({id:uid(),date:date,mileage:mileage});}
function dropMileageLog(car,old){if(!old||old.mileage==null)return;
var used=car.expenses.some(function(e){return e.date===old.date&&e.mileage!=null&&num(e.mileage)===num(old.mileage);});
if(!used)car.mileageLogs=car.mileageLogs.filter(function(l){return!(l.date===old.date&&num(l.mileage)===num(old.mileage));});}
/* Топливо: метод «от полного до полного».
Частичные заправки копят литры в следующий полный сегмент.
fuelGap / fuelVerdict==='gap' обрывают цепочку.
Выбросы (отношение к медиане вне 0.6–1.6) помечаются fuelSuspect
и исключаются из среднего, пока пользователь не оценит сегмент. */
function recalcFuel(car){
var logs=(car.expenses||[]).filter(function(e){return e&&e.isFuel;}).sort(function(a,b){return num(a.mileage)-num(b.mileage)||(a.date||'').localeCompare(b.date||'');});
logs.forEach(function(l){l.fuelConsumption=null;l.fuelSegKm=0;l.fuelSegLiters=0;l.fuelSuspect=false;});
var anchor=null,pending=0;
logs.forEach(function(l){
var full=l.fuelFull!==false;
var gap=!!l.fuelGap||l.fuelVerdict==='gap';
if(gap){anchor=null;pending=0;}
else if(anchor&&full){
var d=num(l.mileage)-num(anchor.mileage);
var liters=pending+num(l.fuelLiters);
if(d>0&&liters>0){l.fuelConsumption=liters/d*100;l.fuelSegKm=d;l.fuelSegLiters=liters;}
}
if(full){anchor=l;pending=0;}else{pending+=num(l.fuelLiters);}
});
var vals=logs.filter(function(l){return l.fuelConsumption!=null;}).map(function(l){return num(l.fuelConsumption);});
var med=median(vals);
if(med>0)logs.forEach(function(l){
if(l.fuelConsumption==null)return;
if(l.fuelVerdict==='ok'){l.fuelSuspect=false;return;}
var r=num(l.fuelConsumption)/med;
l.fuelSuspect=r>1.6||r<0.6;
});
}
function migrateCar(car){
if(!Array.isArray(car.expenses))car.expenses=[];if(!Array.isArray(car.units))car.units=[];
if(!Array.isArray(car.plans))car.plans=[];if(!Array.isArray(car.mileageLogs))car.mileageLogs=[];
if(!Array.isArray(car.documents))car.documents=[];
if(!Array.isArray(car.tireSets))car.tireSets=[];
if(!Array.isArray(car.tireSwaps))car.tireSwaps=[];
if(!Array.isArray(car.categories)||!car.categories.length)car.categories=JSON.parse(JSON.stringify(DEFAULT_CATS));
if(!car.profile)car.profile={model:'',year:'',vin:'',initialMileage:0,initialCost:0};
car.categories.forEach(function(c){var old=OLD_DEFAULT_COLORS[c.id];if(old&&c.color&&String(c.color).toLowerCase()===old){var def=DEFAULT_CATS.find(function(d){return d.id===c.id;});if(def)c.color=def.color;}});
if(Array.isArray(car.fuelLogs)&&car.fuelLogs.length){car.fuelLogs.forEach(function(l){if(!l||!isISO(l.date))return;car.expenses.push({id:l.id||uid(),date:l.date,mileage:num(l.mileage),category:'Топливо',description:'Заправка '+num(l.liters)+' л',totalCost:num(l.totalCost),isFuel:true,fuelLiters:num(l.liters),fuelPrice:num(l.price),fuelConsumption:null,fuelStation:'',fuelFull:true,fuelGap:false,fuelVerdict:'',items:[{type:'parts',name:'Топливо',cost:num(l.totalCost)}]});});delete car.fuelLogs;}
car.expenses.forEach(function(e){
if(e.mileage===undefined)e.mileage=0;
if(e.isFuel){
if(e.fuelStation===undefined)e.fuelStation='';
if(e.fuelFull===undefined)e.fuelFull=true;
if(e.fuelGap===undefined)e.fuelGap=false;
if(e.fuelVerdict===undefined)e.fuelVerdict='';
}});
car.plans.forEach(function(p){
if(!p.kind||!PLAN_KINDS[p.kind])p.kind='once';
if(typeof p.category!=='string'||!p.category)p.category='Прочее';
p.intervalKm=num(p.intervalKm);p.intervalMonths=num(p.intervalMonths);
if(!Array.isArray(p.seasonMonths))p.seasonMonths=[];
if(!isISO(p.lastDoneDate))p.lastDoneDate='';
p.lastDoneMileage=num(p.lastDoneMileage);
if(!isISO(p.snoozeUntil))p.snoozeUntil='';
if(p.enabled===undefined)p.enabled=true;
});
car.tireSets.forEach(function(s){if(!TIRE_SEASONS[s.season])s.season='summer';if(s.onRims===undefined)s.onRims=false;if(typeof s.storage!=='string')s.storage='';});
var base=num(car.updatedAt)||num(appData.meta&&appData.meta.updatedAt)||Date.now();
if(typeof car.updatedAt!=='number')car.updatedAt=base;
if(typeof car.profileUpdatedAt!=='number')car.profileUpdatedAt=base;
RECORD_COLLECTIONS.forEach(function(coll){car[coll].forEach(function(r){if(r&&typeof r.updatedAt!=='number')r.updatedAt=base;});});
recalcFuel(car);
}
/* Документы водителя — одни на весь гараж (корневая коллекция) */
function migrateRoot(st){
if(!Array.isArray(st.driverDocs))st.driverDocs=[];
var base=num(st.meta&&st.meta.updatedAt)||Date.now();
st.driverDocs.forEach(function(d){if(d&&typeof d.updatedAt!=='number')d.updatedAt=base;});
}
function freshState(){var id=uid(),now=Date.now();
var cats=JSON.parse(JSON.stringify(DEFAULT_CATS));cats.forEach(function(c){c.updatedAt=now;});
return{currentCarId:id,driverDocs:[],cars:[{id:id,updatedAt:now,profileUpdatedAt:now,profile:{model:'',year:'',vin:'',initialMileage:0,initialCost:0},expenses:[],units:[],plans:[],mileageLogs:[],documents:[],tireSets:[],tireSwaps:[],categories:cats}],meta:{updatedAt:now,dirtyAt:0,deleted:{},schema:5}};}
function loadState(){
var raw=StorageManager.get(KEYS.MAIN);
if(!raw){try{var old=Object.keys(localStorage).find(function(k){return k.indexOf('autotracker_data_v')===0&&k!==KEYS.MAIN;});if(old)raw=localStorage.getItem(old);}catch(e){}}
if(raw){try{var p=StateSerializer.deserialize(raw);if(p&&Array.isArray(p.cars)&&p.cars.length){appData=p;appData.cars.forEach(migrateCar);migrateRoot(appData);if(!appData.currentCarId||!appData.cars.some(function(c){return c.id===appData.currentCarId;}))appData.currentCarId=appData.cars[0].id;if(!appData.meta||typeof appData.meta.updatedAt!=='number')appData.meta={updatedAt:Date.now()};tombstones();rebuildStamps();persistState();return;}}catch(e){console.error('Повреждённые данные:',e);}}
appData=freshState();tombstones();rebuildStamps();persistState();
}
function isEmptyState(st){var cars=(st&&st.cars)||[];return!cars.length||cars.every(function(c){return!(c.expenses||[]).length&&!(c.plans||[]).length&&!(c.units||[]).length&&!(c.profile&&c.profile.model);});}
function countRecords(st){var n=0;((st&&st.cars)||[]).forEach(function(c){n+=(c.expenses||[]).length;});return n;}
/* persistState — запись без изменения метки времени и без облака (загрузка, миграции, переключение авто) */
function persistState(){appData.meta=appData.meta||{};if(typeof appData.meta.updatedAt!=='number')appData.meta.updatedAt=Date.now();if(typeof appData.meta.dirtyAt!=='number')appData.meta.dirtyAt=0;return StorageManager.set(KEYS.MAIN,StateSerializer.serialize(appData));}
/* saveState — только реальные мутации: версии записей, tombstones, метка времени, флаг «не отправлено».
Перед первой мутацией дня фиксируется дневной снимок (состояние «до»). */
function saveState(triggerSync){StorageManager.dailySnapshot();appData.meta=appData.meta||{};var now=Date.now();stampChanges(now);appData.meta.updatedAt=now;appData.meta.dirtyAt=now;appData.meta.schema=5;Sync.pending=true;Undo.rev++;persistState();if(triggerSync!==false)Sync.queue();}
function curCar(){return appData.cars.find(function(c){return c.id===appData.currentCarId;})||appData.cars[0];}
function carOdo(car){var m=num(car.profile.initialMileage);car.expenses.forEach(function(e){var v=num(e&&e.mileage);if(v>m)m=v;});car.mileageLogs.forEach(function(l){var v=num(l&&l.mileage);if(v>m)m=v;});return m;}
function fuelOf(car){return car.expenses.filter(function(e){return e&&e.isFuel;});}
function catOf(car,id){return car.categories.find(function(c){return c.id===id;})||{id:id,name:id||'Прочее',color:'#8a97a8'};}
function avgMonth(exp){var ds=exp.map(function(e){return parseISO(e&&e.date);}).filter(function(d){return !isNaN(d.getTime());});
if(!ds.length)return{avg:0,months:0};
var mn=new Date(Math.min.apply(null,ds)),mx=new Date(Math.max.apply(null,ds));
var m=(mx.getFullYear()-mn.getFullYear())*12+(mx.getMonth()-mn.getMonth())+1;m=Math.max(1,m);
var total=exp.reduce(function(s,e){return s+num(e&&e.totalCost);},0);
return{avg:total/m,months:m};}
function groupPeriod(exp,mode){var g={};exp.forEach(function(e){if(!e||!isISO(e.date))return;var k=mode==='year'?e.date.slice(0,4):monthKey(e.date);g[k]=(g[k]||0)+num(e.totalCost);});return g;}
var MONTHS=['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
var MONTHS_FULL=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
function periodLabel(k,mode){if(mode==='year')return k;var p=k.split('-');return MONTHS[+p[1]-1]+' '+p[0].slice(2);}
function guessType(name){var l=(name||'').toLowerCase();return['работа','услуг','установк','замен','ремонт','диагностик','мойка','тонировк','монтаж','балансировк'].some(function(k){return l.indexOf(k)>=0;})?'work':'parts';}
function structureOf(exp){var s={parts:0,work:0,other:0};exp.forEach(function(e){((e&&e.items)||[]).forEach(function(i){if(!i)return;var c=num(i.cost);if(c<=0)return;var t=i.type||guessType(i.name);s[s.hasOwnProperty(t)?t:'other']+=c;});});return s;}
function stationStats(car){var m={};fuelOf(car).forEach(function(l){var n=(l.fuelStation||'').trim()||'Без названия';if(!m[n])m[n]={name:n,count:0,liters:0,sum:0,prices:[]};m[n].count++;m[n].liters+=num(l.fuelLiters);m[n].sum+=num(l.totalCost);if(num(l.fuelPrice))m[n].prices.push(num(l.fuelPrice));});return Object.keys(m).map(function(k){return m[k];});}
/* ═══════════ РЕГЛАМЕНТ / СЕЗОН (производные статусы, не хранятся) ═══════════ */
function seasonLabel(months){var ms=(months||[]).slice().sort(function(a,b){return a-b;});
if(ms.join(',')==='3,4')return'март–апрель';
if(ms.join(',')==='10,11')return'октябрь–ноябрь';
return ms.map(function(m){return MONTHS_FULL[m-1]||'';}).filter(Boolean).join(', ');}
function planStatus(car,p,now){
now=now||new Date();
if(p.enabled===false)return{code:'disabled',text:'Не отслеживается',urgency:9e9,kmLeft:null,daysLeft:null};
if(p.snoozeUntil&&isISO(p.snoozeUntil)&&p.snoozeUntil>isoOf(now))return{code:'snoozed',text:'Отложено до '+fmtDs(p.snoozeUntil),urgency:9e8,kmLeft:null,daysLeft:null};
if(p.kind==='interval'){
var kmLeft=null,daysLeft=null;
var ik=num(p.intervalKm),im=num(p.intervalMonths);
if(ik>0&&num(p.lastDoneMileage)>0)kmLeft=Math.round(num(p.lastDoneMileage)+ik-carOdo(car));
if(im>0&&isISO(p.lastDoneDate))daysLeft=daysBetween(isoOf(now),addMonthsISO(p.lastDoneDate,im));
if(kmLeft==null&&daysLeft==null)return{code:'unknown',text:'Нет отметки выполнения',urgency:5e5,kmLeft:null,daysLeft:null};
var parts=[];
if(kmLeft!=null)parts.push((kmLeft<0?'просрочено '+fmtN(-kmLeft):'осталось '+fmtN(kmLeft))+' км');
if(daysLeft!=null)parts.push((daysLeft<0?'просрочено '+(-daysLeft):'осталось '+daysLeft)+' '+plural(Math.abs(daysLeft),'день','дня','дней'));
var over=(kmLeft!=null&&kmLeft<0)||(daysLeft!=null&&daysLeft<0);
var soon=(kmLeft!=null&&kmLeft<=Math.max(300,ik*0.1))||(daysLeft!=null&&daysLeft<=14);
var urgency=Math.min(kmLeft!=null?(kmLeft/Math.max(1,ik))*30:1e9,daysLeft!=null?daysLeft:1e9);
return{code:over?'due':soon?'soon':'ok',text:parts.join(' · '),urgency:over?urgency-1e4:urgency,kmLeft:kmLeft,daysLeft:daysLeft};
}
if(p.kind==='season'){
var months=(Array.isArray(p.seasonMonths)&&p.seasonMonths.length)?p.seasonMonths:[3,4];
var m=now.getMonth()+1,inWin=months.indexOf(m)>=0;
var doneThis=false;
if(isISO(p.lastDoneDate)){var ld=parseISO(p.lastDoneDate);doneThis=ld.getFullYear()===now.getFullYear()&&months.indexOf(ld.getMonth()+1)>=0;}
if(inWin&&doneThis)return{code:'season-done',text:'Выполнено в этом сезоне · '+fmtDs(p.lastDoneDate),urgency:8e8,kmLeft:null,daysLeft:null};
if(inWin)return{code:'season',text:'Сезонное окно открыто · '+seasonLabel(months),urgency:-50,kmLeft:null,daysLeft:null};
return{code:'off',text:'Окно: '+seasonLabel(months),urgency:6e7,kmLeft:null,daysLeft:null};
}
return{code:'once',text:'Разовая работа',urgency:6e8,kmLeft:null,daysLeft:null};
}
function docStatus(d,now){
if(!isISO(d.expires))return{code:'ok',text:'Срок не задан',daysLeft:null};
var days=daysBetween(isoOf(now||new Date()),d.expires);
var code=days<0?'due':days<=14?'soon':'ok';
var text=days<0?('Истёк '+(-days)+' '+plural(-days,'день','дня','дней')+' назад'):('Осталось '+days+' '+plural(days,'день','дня','дней'));
return{code:code,text:text,daysLeft:days};
}
/* Шины: активный комплект — функция от истории, не поле состояния */
function sortedSwaps(car){return(car.tireSwaps||[]).slice().sort(function(a,b){return(a.date||'').localeCompare(b.date||'')||num(a.mileage)-num(b.mileage);});}
function activeTireSet(car){var sw=sortedSwaps(car);if(!sw.length)return null;var last=sw[sw.length-1];return car.tireSets.find(function(s){return s.id===last.setId;})||null;}
function tireStats(car,set){var sw=sortedSwaps(car),km=0,installs=0;
for(var i=0;i<sw.length;i++){if(sw[i].setId!==set.id)continue;installs++;
var start=num(sw[i].mileage);var end=(i+1<sw.length)?num(sw[i+1].mileage):carOdo(car);
if(end>start)km+=end-start;}
return{km:Math.round(km),installs:installs};}
function tireSuggestion(car,now){
if(!car.tireSets||!car.tireSets.length)return null;
var m=(now||new Date()).getMonth()+1,want=null;
if(m===3||m===4)want='summer';
if(m===10||m===11)want='winter';
if(!want)return null;
var act=activeTireSet(car);
if(act&&(act.season===want||act.season==='all'))return null;
var candidate=car.tireSets.find(function(s){return s.season===want;});
if(!candidate)return null;
return{type:'tires',id:candidate.id,title:'Переобувка на '+(want==='summer'?'лето':'зиму'),detail:'Сейчас: '+(act?act.name+' · '+TIRE_SEASONS[act.season]:'комплект не выбран'),urgency:-40,overdue:false,code:'season'};
}
/* Единая лента «Сейчас в сезоне»: регламент + документы + шины.
Только назначенное пользователем, только due/soon/season/unknown. */
function seasonItems(car){
var now=new Date(),items=[];
(car.plans||[]).forEach(function(p){
var s=planStatus(car,p,now);
if(s.code==='due'||s.code==='soon'||s.code==='season'||s.code==='unknown')
items.push({type:'plan',id:p.id,title:p.title,detail:s.text,urgency:s.urgency,overdue:s.code==='due',code:s.code});
});
(car.documents||[]).forEach(function(d){
var s=docStatus(d,now);
if(s.code==='ok')return;
items.push({type:'doc',id:d.id,title:(d.title||d.type||'Документ'),detail:(d.type?d.type+' · ':'')+fmtDs(d.expires)+' · '+s.text,urgency:s.daysLeft,overdue:s.code==='due',code:s.code});
});
(appData.driverDocs||[]).forEach(function(d){
var s=docStatus(d,now);
if(s.code==='ok')return;
items.push({type:'driverDoc',id:d.id,title:(d.title||d.type||'Документ водителя'),detail:(d.type?d.type+' · ':'')+fmtDs(d.expires)+' · '+s.text,urgency:s.daysLeft,overdue:s.code==='due',code:s.code});
});
var ts=tireSuggestion(car,now);if(ts)items.push(ts);
items.sort(function(a,b){return a.urgency-b.urgency;});
return items;
}
function filtered(){
var f=ui.filters,car=curCar();if(!car)return[];var list=car.expenses.slice();
if(f.category!=='all')list=list.filter(function(e){return e.category===f.category;});
if(f.q){var q=f.q.toLowerCase();list=list.filter(function(e){return((e.description||'')+' '+(e.category||'')+' '+(e.items||[]).map(function(i){return i&&i.name;}).join(' ')+' '+(e.fuelStation||'')).toLowerCase().indexOf(q)>=0;});}
if(f.dateFrom)list=list.filter(function(e){return(e.date||'')>=f.dateFrom;});
if(f.dateTo)list=list.filter(function(e){return(e.date||'')<=f.dateTo;});
var aMin=parseFloat(f.amtMin)||0,aMax=parseFloat(f.amtMax)||Infinity,oMin=parseFloat(f.odoMin)||0,oMax=parseFloat(f.odoMax)||Infinity;
var hasOdoFilter=f.odoMin!==''||f.odoMax!=='';
list=list.filter(function(e){
if(!(num(e.totalCost)>=aMin&&num(e.totalCost)<=aMax))return false;
if(e.mileage==null)return!hasOdoFilter;
return num(e.mileage)>=oMin&&num(e.mileage)<=oMax;});
var s=ui.sort;
function mv(e,dir){if(e.mileage==null)return dir==='desc'?-1:Infinity;return num(e.mileage);}
list.sort(function(a,b){var ad=a.date||'',bd=b.date||'';
if(s==='date_asc')return ad.localeCompare(bd)||mv(a,'asc')-mv(b,'asc');
if(s==='sum_desc')return num(b.totalCost)-num(a.totalCost);
if(s==='sum_asc')return num(a.totalCost)-num(b.totalCost);
if(s==='odo_desc')return mv(b,'desc')-mv(a,'desc');
if(s==='odo_asc')return mv(a,'asc')-mv(b,'asc');
return bd.localeCompare(ad)||mv(b,'desc')-mv(a,'desc');});
return list;
}
function filterCount(){var f=ui.filters,n=0;if(f.category!=='all')n++;if(f.q)n++;if(f.dateFrom||f.dateTo)n++;if(f.amtMin||f.amtMax)n++;if(f.odoMin||f.odoMax)n++;return n;}
function visibleIdSet(){var s=Object.create(null);filtered().forEach(function(e){s[e.id]=true;});return s;}
function selectedVisible(){var vis=visibleIdSet();return Array.from(ui.selection).filter(function(id){return vis[id];});}
function selectedHiddenCount(){return ui.selection.size-selectedVisible().length;}
/* ═══════════ ВЕРСИИ ЗАПИСЕЙ / TOMBSTONES / СЛИЯНИЕ ═══════════ */
var RECORD_COLLECTIONS=['expenses','plans','units','mileageLogs','categories','documents','tireSets','tireSwaps'];
var ROOT_COLLECTIONS=['driverDocs'];
var TOMB_LIMIT=800,TOMB_TTL=180*864e5;
var stampBase=Object.create(null);
function recKey(carId,coll,id){return carId+'|'+coll+'|'+id;}
function recSig(r){var c={};Object.keys(r).forEach(function(k){if(k!=='updatedAt')c[k]=r[k];});return StateSerializer.serialize(c);}
function tombstones(){appData.meta=appData.meta||{};if(!appData.meta.deleted||typeof appData.meta.deleted!=='object')appData.meta.deleted={};return appData.meta.deleted;}
function pruneTombstones(){var d=tombstones(),now=Date.now();
Object.keys(d).forEach(function(k){if(now-num(d[k])>TOMB_TTL)delete d[k];});
var keys=Object.keys(d);
if(keys.length>TOMB_LIMIT){keys.sort(function(a,b){return num(d[a])-num(d[b]);});keys.slice(0,keys.length-TOMB_LIMIT).forEach(function(k){delete d[k];});}}
function rebuildStamps(){stampBase=Object.create(null);
(appData.cars||[]).forEach(function(car){
RECORD_COLLECTIONS.forEach(function(coll){(car[coll]||[]).forEach(function(r){if(r&&r.id)stampBase[recKey(car.id,coll,r.id)]=recSig(r);});});
stampBase[recKey(car.id,'profile','profile')]=StateSerializer.serialize(car.profile||{});
stampBase[recKey(car.id,'car',car.id)]=car.id;});
ROOT_COLLECTIONS.forEach(function(coll){(appData[coll]||[]).forEach(function(r){if(r&&r.id)stampBase[recKey('_root',coll,r.id)]=recSig(r);});});}
function stampChanges(now){var seen=Object.create(null),del=tombstones();
(appData.cars||[]).forEach(function(car){
var ck=recKey(car.id,'car',car.id);seen[ck]=true;delete del['car:'+car.id];
if(stampBase[ck]!==car.id){car.updatedAt=now;stampBase[ck]=car.id;}
if(typeof car.updatedAt!=='number')car.updatedAt=now;
var pk=recKey(car.id,'profile','profile');seen[pk]=true;
var ps=StateSerializer.serialize(car.profile||{});
if(stampBase[pk]!==ps){car.profileUpdatedAt=now;car.updatedAt=now;stampBase[pk]=ps;}
if(typeof car.profileUpdatedAt!=='number')car.profileUpdatedAt=num(car.updatedAt)||now;
RECORD_COLLECTIONS.forEach(function(coll){(car[coll]||[]).forEach(function(r){
if(!r||!r.id)return;
var k=recKey(car.id,coll,r.id);seen[k]=true;delete del[k];delete del[r.id];
var sig=recSig(r);
if(stampBase[k]!==sig||typeof r.updatedAt!=='number'){r.updatedAt=now;car.updatedAt=now;stampBase[k]=sig;}
});});});
ROOT_COLLECTIONS.forEach(function(coll){(appData[coll]||[]).forEach(function(r){
if(!r||!r.id)return;
var k=recKey('_root',coll,r.id);seen[k]=true;delete del[k];delete del[r.id];
var sig=recSig(r);
if(stampBase[k]!==sig||typeof r.updatedAt!=='number'){r.updatedAt=now;stampBase[k]=sig;}
});});
Object.keys(stampBase).forEach(function(k){if(seen[k])return;
var i1=k.indexOf('|'),i2=k.indexOf('|',i1+1);
var coll=k.slice(i1+1,i2),rid=k.slice(i2+1);
var cid=k.slice(0,i1);
if(coll==='car')del['car:'+rid]=now;
else if(cid==='_root'){del[k]=now;}
else if(coll!=='profile'&&seen[recKey(cid,'car',cid)]){del[k]=now;(appData.cars||[]).forEach(function(c){if(c.id===cid)c.updatedAt=now;});}
delete stampBase[k];});
pruneTombstones();}
function mergeStates(local,remote){
var out=StateSerializer.deserialize(StateSerializer.serialize(local));
var rem=StateSerializer.deserialize(StateSerializer.serialize(remote||{cars:[]}));
var del={};
[local.meta&&local.meta.deleted,rem.meta&&rem.meta.deleted].forEach(function(d){if(!d||typeof d!=='object')return;Object.keys(d).forEach(function(id){del[id]=Math.max(num(del[id]),num(d[id]));});});
function ts(r){return num(r&&r.updatedAt);}
function alive(key,id,coll,r){var t=num(del[key]);if(coll!=='categories')t=Math.max(t,num(del[id]));return!t||t<=ts(r);}
function mergeColl(dst,src,carId,coll){var index={};
function ok(r){return alive(recKey(carId,coll,r.id),r.id,coll,r);}
dst.forEach(function(r,i){if(r&&r.id)index[r.id]=i;});
(src||[]).forEach(function(r){if(!r||!r.id||!ok(r))return;
var i=index[r.id];
if(i==null){dst.push(r);index[r.id]=dst.length-1;return;}
if(ts(r)>ts(dst[i]))dst[i]=r;});
for(var i=dst.length-1;i>=0;i--){var r=dst[i];if(!r||!r.id||!ok(r))dst.splice(i,1);}}
out.cars=out.cars||[];
var ci={};out.cars.forEach(function(c,i){if(c&&c.id)ci[c.id]=i;});
(rem.cars||[]).forEach(function(rc){if(!rc||!rc.id)return;
var i=ci[rc.id];
if(i==null){out.cars.push(rc);ci[rc.id]=out.cars.length-1;return;}
var lc=out.cars[i];
RECORD_COLLECTIONS.forEach(function(coll){lc[coll]=lc[coll]||[];mergeColl(lc[coll],rc[coll],rc.id,coll);});
if(num(rc.profileUpdatedAt)>num(lc.profileUpdatedAt)){lc.profile=rc.profile;lc.profileUpdatedAt=num(rc.profileUpdatedAt);}
if(ts(rc)>ts(lc))lc.updatedAt=ts(rc);});
ROOT_COLLECTIONS.forEach(function(coll){out[coll]=out[coll]||[];mergeColl(out[coll],rem[coll]||[],'_root',coll);});
for(var i=out.cars.length-1;i>=0;i--){var c=out.cars[i],t=num(del['car:'+c.id]);if(t&&t>ts(c))out.cars.splice(i,1);}
if(!out.cars.length)out.cars=freshState().cars;
out.meta=out.meta||{};
out.meta.updatedAt=Math.max(num(local.meta&&local.meta.updatedAt),num(rem.meta&&rem.meta.updatedAt));
out.meta.deleted=del;
out.meta.dirtyAt=out.meta.updatedAt;
out.meta.schema=5;
return out;}
function mergePreview(local,remote){var l={},r={},onlyL=0,onlyR=0,shared=0,conf=0;
function index(st,map){((st&&st.cars)||[]).forEach(function(c){RECORD_COLLECTIONS.forEach(function(coll){if(coll==='categories')return;(c[coll]||[]).forEach(function(e){if(e&&e.id)map[e.id]=num(e.updatedAt);});});});
ROOT_COLLECTIONS.forEach(function(coll){((st&&st[coll])||[]).forEach(function(e){if(e&&e.id)map[e.id]=num(e.updatedAt);});});}
index(local,l);index(remote,r);
Object.keys(l).forEach(function(id){if(r[id]==null)onlyL++;else{shared++;if(l[id]!==r[id])conf++;}});
Object.keys(r).forEach(function(id){if(l[id]==null)onlyR++;});
return{onlyLocal:onlyL,onlyRemote:onlyR,shared:shared,conflicts:conf};}
