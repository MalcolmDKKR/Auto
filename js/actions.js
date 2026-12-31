'use strict';
/* ═══════════ ДЕЙСТВИЯ ═══════════ */
function delExpense(id){Modal.confirm('Удалить эту запись расхода? Сразу после удаления можно нажать «Отменить».',{title:'Удалить запись',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Запись удалена');Drawer.close();var old=car.expenses.find(function(e){return e.id===id;});car.expenses=car.expenses.filter(function(e){return e.id!==id;});dropMileageLog(car,old);ui.selection.delete(id);ui.expanded.delete(id);recalcFuel(car);saveState();Render.view(ui.tab);});}
function delFuel(id){Modal.confirm('Удалить эту заправку? Расход пересчитается автоматически.',{title:'Удалить заправку',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Заправка удалена');Drawer.close();var old=car.expenses.find(function(e){return e.id===id;});car.expenses=car.expenses.filter(function(e){return e.id!==id;});dropMileageLog(car,old);ui.selection.delete(id);ui.expanded.delete(id);recalcFuel(car);saveState();Render.view(ui.tab);});}
function dupExpense(id){var car=curCar();var e=car.expenses.find(function(x){return x.id===id;});if(!e)return;Undo.commit('Запись дублирована');
var c=StateSerializer.deserialize(StateSerializer.serialize(e));c.id=uid();if(c.isFuel)c.fuelConsumption=null;car.expenses.push(c);recalcFuel(car);Drawer.close();saveState();Render.view(ui.tab);}
function delMileage(id){Modal.confirm('Удалить запись о пробеге?',{title:'Удалить запись',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Запись пробега удалена');car.mileageLogs=car.mileageLogs.filter(function(l){return l.id!==id;});saveState();Render.mileage();});}
function delPlan(id){Modal.confirm('Удалить пункт пит-стопа? Регламент и его интервалы тоже удалятся. Сразу после удаления можно нажать «Отменить».',{title:'Удалить пункт',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Пункт удалён');car.plans=car.plans.filter(function(p){return p.id!==id;});if(ui.completePlanId===id)ui.completePlanId=null;saveState();Render.view(ui.tab);});}
function movePlan(id,dir){var car=curCar();var i=car.plans.findIndex(function(p){return p.id===id;});var j=i+dir;if(i<0||j<0||j>=car.plans.length)return;
var p=car.plans.splice(i,1)[0];car.plans.splice(j,0,p);saveState();Render.dashboard();
requestAnimationFrame(function(){var b=document.querySelector('#plansList [data-id="'+p.id+'"][data-dir="'+dir+'"]');if(b&&!b.disabled)b.focus();});}
function unitIcon(type){var t=String(type||'').toLowerCase();
var map=[[/двиг|мотор|engine/,'cog'],[/короб|кпп|трансмис|автомат|механик|привод/,'settings-2'],[/шин|резин|диск|колес/,'circle-dot'],[/акб|аккум|батар|генератор|стартер/,'battery-charging'],[/тормоз|колодк/,'disc'],[/масл|жидкост|антифриз|омыва/,'droplet'],[/фильтр/,'filter'],[/свет|фар|ламп|подсвет/,'lightbulb'],[/датчик|блок|электрон|ecu|чип/,'cpu'],[/охлажд|радиатор|термостат|помп/,'thermometer'],[/кондиц|климат|печк|отопит/,'snowflake'],[/выхлоп|глушит|катализ/,'wind'],[/салон|сиден|ковр|обшив/,'armchair'],[/подвес|амортиз|стойк|пружин|рычаг/,'activity'],[/кузов|защит|бампер|крыл/,'shield'],[/топлив|бак|насос|форсун/,'fuel']];
for(var i=0;i<map.length;i++)if(map[i][0].test(t))return map[i][1];
return'wrench';}
function unitRowNode(u){var editingId=$('uId')?$('uId').value:'';
return h('div',{'class':'unit-row'+(u.id===editingId?' editing':''),'data-id':u.id},
h('span',{'class':'unit-ic'},ic(unitIcon(u.type))),
h('div',{'class':'grow'},u.type?h('div',{'class':'unit-type',text:u.type}):null,h('div',{style:'font-weight:600;font-size:13px',text:u.name||'—'}),u.specs?h('div',{'class':'mini-det',text:u.specs}):null),
h('div',{'class':'acts'},
h('button',{'class':'btn-icon accent','data-action':'edit-unit','data-id':u.id,title:'Изменить','aria-label':'Изменить агрегат'},ic('pencil')),
h('button',{'class':'btn-icon danger','data-action':'del-unit','data-id':u.id,title:'Удалить','aria-label':'Удалить агрегат'},ic('trash-2'))));}
function updateUnitRow(id){var car=curCar();var u=car.units.find(function(x){return x.id===id;});
var rows=document.querySelectorAll('#unitsList .unit-row'),row=null;
for(var i=0;i<rows.length;i++){if(rows[i].getAttribute('data-id')===id){row=rows[i];break;}}
if(!row||!u){Render.settings();return null;}
var fresh=unitRowNode(u);row.parentNode.replaceChild(fresh,row);icons();return fresh;}
function setUnitFormMode(id){var editing=!!id;
$('uId').value=id||'';
$('unitEditBadge').hidden=!editing;
$('unitCancel').hidden=!editing;
$('unitSubmit').className='btn grow '+(editing?'btn-primary':'btn-ghost');
fill($('unitSubmit'),ic(editing?'save':'plus'),h('span',{text:editing?'Сохранить изменения':'Добавить агрегат'}));
document.querySelectorAll('#unitsList .unit-row').forEach(function(r){r.classList.toggle('editing',editing&&r.getAttribute('data-id')===id);});
icons();}
function resetUnitForm(){$('uType').value='';$('uName').value='';$('uSpecs').value='';setUnitFormMode('');}
function editUnit(id){var u=curCar().units.find(function(x){return x.id===id;});if(!u)return;
$('uType').value=u.type||'';$('uName').value=u.name||'';$('uSpecs').value=u.specs||'';
setUnitFormMode(id);
$('unitForm').scrollIntoView({behavior:reducedMotion()?'auto':'smooth',block:'center'});
$('uType').focus();}
function delUnit(id){Modal.confirm('Удалить этот агрегат?',{title:'Удалить агрегат',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Агрегат удалён');car.units=car.units.filter(function(u){return u.id!==id;});
if($('uId').value===id)resetUnitForm();
saveState();Render.settings();});}
function addCategory(){Modal.prompt('Название новой категории',{title:'Новая категория',ok:'Добавить',placeholder:'Например: Детейлинг'}).then(function(name){if(!name)return;
var car=curCar();if(car.categories.some(function(c){return c.id===name||c.name.toLowerCase()===name.toLowerCase();})){Toast.show('Такая категория уже есть',{type:'err'});return;}
var palette=['#5b8cff','#ff5c5c','#3ddc97','#22d3ee','#a78bfa','#f471b5','#2dd4bf','#fb7185'];
car.categories.push({id:name,name:name,color:palette[car.categories.length%palette.length]});saveState();Render.settings();Toast.show('Категория добавлена',{type:'ok'});});}
function delCategory(id){if(id==='Прочее')return;var car=curCar();var n=car.expenses.filter(function(e){return e.category===id;}).length;
Modal.confirm(n?('Удалить категорию? '+n+' '+plural(n,'запись','записи','записей')+' будут перенесены в «Прочее». Пункты пит-стопа с этой категорией тоже.'):'Удалить эту категорию?',{title:'Удалить категорию',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Категория удалена');car.expenses.forEach(function(e){if(e.category===id)e.category='Прочее';});car.plans.forEach(function(p){if(p.category===id)p.category='Прочее';});car.categories=car.categories.filter(function(c){return c.id!==id;});
if(ui.filters.category===id)ui.filters.category='all';saveState();Render.settings();});}
function addCar(){Modal.prompt('Марка и модель нового автомобиля',{title:'Новый автомобиль',ok:'Добавить',placeholder:'Например: Kia Rio'}).then(function(name){if(!name)return;
var id=uid();appData.cars.push({id:id,profile:{model:name,year:'',vin:'',initialMileage:0,initialCost:0},expenses:[],units:[],plans:[],mileageLogs:[],documents:[],tireSets:[],tireSwaps:[],categories:JSON.parse(JSON.stringify(DEFAULT_CATS))});
appData.currentCarId=id;ui.selection.clear();ui.expanded.clear();saveState();Render.all();Toast.show('Автомобиль добавлен в гараж',{type:'ok'});});}
function delCar(id){if(appData.cars.length<=1){Toast.show('Нельзя удалить последний автомобиль',{type:'err'});return;}
var c=appData.cars.find(function(x){return x.id===id;});if(!c)return;
Modal.confirm('Удалить «'+(c.profile.model||'Без названия')+'» и ВСЕ его записи?',{title:'Удалить автомобиль',ok:'Удалить авто',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Автомобиль удалён');appData.cars=appData.cars.filter(function(x){return x.id!==id;});if(appData.currentCarId===id)appData.currentCarId=appData.cars[0].id;
ui.selection.clear();ui.expanded.clear();saveState();Render.all();});}
function switchCar(id){if(appData.currentCarId===id)return;
guardLeaveAdd().then(function(ok){if(!ok)return;
appData.currentCarId=id;ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
persistState();Render.all();});}
function clearAll(){Modal.confirm('Очистить данные на ЭТОМ устройстве? Облачная копия останется нетронутой — её можно вернуть кнопкой «Из облака». Сразу после очистки доступна отмена.',{title:'Очистить локальные данные',ok:'Очистить локально',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Локальные данные очищены');appData=freshState();ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
clearTimeout(Sync.timer);Sync.setBase(0);Sync.pending=false;Sync.conflict=false;rebuildStamps();persistState();Render.all();Toast.show('Облако не изменено. Нажмите «Из облака», чтобы вернуть данные.',{type:'info',duration:7000});});}
function clearCloud(){Modal.confirm('Это удалит данные и в облаке: в Supabase будет отправлена пустая база. Действие необратимо для облачной копии.',{title:'Стереть облачную копию',ok:'Стереть облако',danger:true}).then(function(ok){if(!ok)return;
if(!Sync.creds()){Toast.show('Облако не подключено или нет входа — стирать нечего',{type:'info'});return;}
Undo.commit('Облачная копия перезаписана пустой базой');appData=freshState();ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
saveState(false);Render.all();Sync.up(false,true);});}
function exportJSON(){var blob=new Blob([StateSerializer.serialize(appData)],{type:'application/json'});var url=URL.createObjectURL(blob);
var a=h('a',{href:url,download:'autotracker_backup_'+todayISO()+'.json'});document.body.append(a);a.click();document.body.removeChild(a);setTimeout(function(){URL.revokeObjectURL(url);},2000);Toast.show('Резервная копия скачана',{type:'ok'});}
/* Санитайзинг импорта: битые записи пропускаются по одной, отчёт в importErrors */
function sanitizeImportCar(raw,ci,errors){
var car=(raw&&typeof raw==='object')?raw:{};
if(typeof car.id!=='string'||!car.id)car.id=uid();
var p=(car.profile&&typeof car.profile==='object')?car.profile:{};
car.profile={model:typeof p.model==='string'?p.model:'',year:p.year==null?'':String(p.year),vin:typeof p.vin==='string'?p.vin:'',initialMileage:num(p.initialMileage),initialCost:num(p.initialCost)};
var rawExp=Array.isArray(car.expenses)?car.expenses:[];var cleanExp=[];
rawExp.forEach(function(e,ei){
if(!e||typeof e!=='object'){errors.push({car:ci,index:ei,reason:'запись не объект'});return;}
if(!isISO(e.date)){errors.push({car:ci,index:ei,reason:'некорректная дата'});return;}
var total=Number(e.totalCost);if(!isFinite(total)||total<0){errors.push({car:ci,index:ei,reason:'некорректная сумма'});return;}
var items=Array.isArray(e.items)?e.items.filter(function(i){return i&&typeof i==='object'&&isFinite(Number(i.cost))&&Number(i.cost)>0;}).map(function(i){
var t=i.type||guessType(i.name);return{type:STRUCT.some(function(s){return s.k===t;})?t:'other',name:typeof i.name==='string'&&i.name.trim()?i.name.trim():'Позиция',cost:Number(i.cost)};}):[];
if(!items.length)items=[{type:'other',name:typeof e.description==='string'&&e.description.trim()?e.description.trim():'Запись',cost:total}];
var rec={id:typeof e.id==='string'&&e.id?e.id:uid(),date:e.date,mileage:e.mileage==null?null:(parseInt(e.mileage)||0),
category:typeof e.category==='string'&&e.category?e.category:'Прочее',
description:typeof e.description==='string'?e.description:'Запись',items:items,totalCost:total};
if(e.isFuel){rec.isFuel=true;rec.fuelLiters=num(e.fuelLiters);rec.fuelPrice=num(e.fuelPrice);rec.fuelStation=typeof e.fuelStation==='string'?e.fuelStation:'';rec.fuelConsumption=null;
rec.fuelFull=e.fuelFull!==false;rec.fuelGap=!!e.fuelGap;rec.fuelVerdict=(e.fuelVerdict==='ok'||e.fuelVerdict==='gap')?e.fuelVerdict:'';
if(rec.fuelLiters<=0||rec.fuelPrice<=0){errors.push({car:ci,index:ei,reason:'заправка без литров или цены'});return;}
if(rec.mileage==null){errors.push({car:ci,index:ei,reason:'заправка без пробега'});return;}}
cleanExp.push(rec);});
car.expenses=cleanExp;
car.plans=(Array.isArray(car.plans)?car.plans:[]).filter(function(pl){return pl&&typeof pl==='object'&&typeof pl.title==='string'&&pl.title.trim();}).map(function(pl){return{
id:typeof pl.id==='string'&&pl.id?pl.id:uid(),title:pl.title.trim(),cost:num(pl.cost),description:typeof pl.description==='string'?pl.description:'',
kind:PLAN_KINDS[pl.kind]?pl.kind:'once',
category:typeof pl.category==='string'&&pl.category?pl.category:'Прочее',
intervalKm:num(pl.intervalKm),intervalMonths:num(pl.intervalMonths),
seasonMonths:Array.isArray(pl.seasonMonths)?pl.seasonMonths.filter(function(m){return Number.isInteger(m)&&m>=1&&m<=12;}):[],
lastDoneDate:isISO(pl.lastDoneDate)?pl.lastDoneDate:'',lastDoneMileage:num(pl.lastDoneMileage),
snoozeUntil:isISO(pl.snoozeUntil)?pl.snoozeUntil:'',enabled:pl.enabled!==false};});
car.units=(Array.isArray(car.units)?car.units:[]).filter(function(u){return u&&typeof u==='object';}).map(function(u){return{id:typeof u.id==='string'&&u.id?u.id:uid(),type:typeof u.type==='string'?u.type:'',name:typeof u.name==='string'?u.name:'',specs:typeof u.specs==='string'?u.specs:''};});
car.mileageLogs=(Array.isArray(car.mileageLogs)?car.mileageLogs:[]).filter(function(l){return l&&isISO(l.date)&&num(l.mileage)>0;}).map(function(l){return{id:typeof l.id==='string'&&l.id?l.id:uid(),date:l.date,mileage:num(l.mileage)};});
car.documents=(Array.isArray(car.documents)?car.documents:[]).filter(function(d){if(!(d&&typeof d==='object'&&isISO(d.expires))){if(d)errors.push({car:ci,index:'doc',reason:'документ без срока'});return false;}return true;}).map(function(d){return{id:typeof d.id==='string'&&d.id?d.id:uid(),type:typeof d.type==='string'?d.type:'Другое',title:typeof d.title==='string'?d.title:'',number:typeof d.number==='string'?d.number:'',expires:d.expires,notes:typeof d.notes==='string'?d.notes:''};});
car.tireSets=(Array.isArray(car.tireSets)?car.tireSets:[]).filter(function(s){return s&&typeof s==='object'&&typeof s.name==='string'&&s.name.trim();}).map(function(s){return{id:typeof s.id==='string'&&s.id?s.id:uid(),name:s.name.trim(),size:typeof s.size==='string'?s.size:'',season:TIRE_SEASONS[s.season]?s.season:'summer',onRims:!!s.onRims,storage:typeof s.storage==='string'?s.storage:'',notes:typeof s.notes==='string'?s.notes:''};});
car.tireSwaps=(Array.isArray(car.tireSwaps)?car.tireSwaps:[]).filter(function(w){return w&&isISO(w.date)&&typeof w.setId==='string'&&w.setId;}).map(function(w){return{id:typeof w.id==='string'&&w.id?w.id:uid(),date:w.date,mileage:num(w.mileage),setId:w.setId,cost:num(w.cost),notes:typeof w.notes==='string'?w.notes:''};});
var cats=(Array.isArray(car.categories)?car.categories:[]).filter(function(c){return c&&typeof c.id==='string'&&c.id;}).map(function(c){return{id:c.id,name:typeof c.name==='string'&&c.name?c.name:c.id,color:/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#8a97a8'};});
car.categories=cats.length?cats:JSON.parse(JSON.stringify(DEFAULT_CATS));
if(!car.categories.some(function(c){return c.id==='Прочее';}))car.categories.push({id:'Прочее',name:'Прочее',color:'#8a97a8'});
delete car.fuelLogs;
return car;
}
/* Анти-галлюцинация времени: записи из файла без меток считаются
заведомо старыми (meta файла или 0) — импорт не затрёт свежие правки */
function stampImportAges(data){
var base=num(data.meta&&data.meta.updatedAt)||0;
(data.cars||[]).forEach(function(c){
if(typeof c.updatedAt!=='number')c.updatedAt=base;
if(typeof c.profileUpdatedAt!=='number')c.profileUpdatedAt=base;
RECORD_COLLECTIONS.forEach(function(coll){(c[coll]||[]).forEach(function(r){if(r&&typeof r.updatedAt!=='number')r.updatedAt=base;});});
});
(data.driverDocs||[]).forEach(function(r){if(r&&typeof r.updatedAt!=='number')r.updatedAt=base;});
}
function importJSON(input){var file=input.files&&input.files[0];if(!file)return;var reader=new FileReader();
reader.onload=function(ev){try{var data=StateSerializer.deserialize(ev.target.result);
if(!data||!Array.isArray(data.cars)||!data.cars.length){Toast.show('Неверный формат файла',{type:'err'});return;}
var importErrors=[];
data.cars=data.cars.map(function(car,ci){return sanitizeImportCar(car,ci,importErrors);});
data.driverDocs=(Array.isArray(data.driverDocs)?data.driverDocs:[]).filter(function(d){return d&&typeof d==='object'&&isISO(d.expires);}).map(function(d){return{id:typeof d.id==='string'&&d.id?d.id:uid(),type:typeof d.type==='string'?d.type:'Другое',title:typeof d.title==='string'?d.title:'',number:typeof d.number==='string'?d.number:'',expires:d.expires,notes:typeof d.notes==='string'?d.notes:''};});
stampImportAges(data);
data.cars.forEach(migrateCar);
if(importErrors.length)console.table(importErrors);
var pv=mergePreview(appData,data);
var fN=countRecords(data);
var body=h('div',{'class':'stack',style:'gap:10px'},
h('p',{'class':'modal-text',text:'В файле '+data.cars.length+' '+plural(data.cars.length,'автомобиль','автомобиля','автомобилей')+' и '+fN+' '+plural(fN,'запись','записи','записей')+'. Объединение сохранит записи с обеих сторон; замена перезапишет текущие данные.'}),
h('div',{'class':'breakdown'},
h('div',{'class':'bd-row'},ic('smartphone'),h('span',{'class':'grow',text:'Только на этом устройстве'}),h('b',{text:'+'+pv.onlyLocal})),
h('div',{'class':'bd-row'},ic('file-json'),h('span',{'class':'grow',text:'Только в файле'}),h('b',{text:'+'+pv.onlyRemote})),
h('div',{'class':'bd-row'},ic('alert-triangle'),h('span',{'class':'grow',text:'Совпадающие записи с разным временем'}),h('b',{text:String(pv.conflicts)}))),
h('p',{'class':'mini-det',text:'При объединении побеждает более свежая правка каждой записи; записи файла без меток времени считаются старыми. Перед любым выбором сохраняется снимок.'+(importErrors.length?' Пропущено битых записей: '+importErrors.length+' (см. консоль).':'')}));
Modal.open({title:'Импорт данных',iconName:'upload',body:body,
actions:[{label:'Отмена',key:'cancel'},{label:'Объединить',key:'merge',kind:'btn-primary'},{label:'Заменить всё',key:'replace',kind:'btn-solid-danger'}]}).then(function(v){
if(!v)return;
if(v==='merge'){
Undo.commit('Данные объединены с файлом');
appData=mergeStates(appData,data);
appData.cars.forEach(migrateCar);migrateRoot(appData);
}else if(v==='replace'){
Undo.commit('Данные заменены файлом');
appData=data;migrateRoot(appData);
}
if(!appData.currentCarId||!appData.cars.some(function(c){return c.id===appData.currentCarId;}))appData.currentCarId=appData.cars[0].id;
ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
saveState();Render.all();
Toast.show(importErrors.length?('Импорт завершён, пропущено битых записей: '+importErrors.length+' (см. консоль)'):(v==='merge'?'Данные объединены':'Данные восстановлены из копии'),{type:importErrors.length?'info':'ok',duration:7000});});
}catch(err){Toast.show('Ошибка чтения файла: '+err.message,{type:'err'});}finally{input.value='';}};
reader.readAsText(file);}
/* Демо-гараж: реальные по виду записи, только локально */
function addDemoCar(){Modal.confirm('Добавить демонстрационный автомобиль с готовыми записями: регламент, документы, комплекты шин и честная топливная история? Он появится в гараже отдельной машиной и не отправится в облако автоматически.',{title:'Демо-гараж',ok:'Добавить демо',iconName:'sparkles'}).then(function(ok){if(!ok)return;
var id=uid();
var car={id:id,profile:{model:'Toyota Camry',year:'2021',vin:'XW7BF4FK10S123456',initialMileage:41200,initialCost:2450000},
expenses:[],units:[
{id:uid(),type:'Двигатель',name:'2GR-FKS',specs:'3.5 V6 · 249 л.с. · бензин'},
{id:uid(),type:'Коробка',name:'UA80E',specs:'8-ступенчатый автомат'},
{id:uid(),type:'АКБ',name:'Varta Silver 70Ah',specs:'заменена в марте'}],
plans:[],documents:[],tireSets:[],tireSwaps:[],
mileageLogs:[],categories:JSON.parse(JSON.stringify(DEFAULT_CATS))};
var stations=['Лукойл','Газпромнефть','Роснефть','Teboil'];
var start=new Date();start=new Date(start.getFullYear(),start.getMonth()-7,3);
var odo=41200;
for(var i=0;i<15;i++){
var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i*14);
odo+=380+((i*37)%150);
var liters=+(38+((i*13)%11)+0.4).toFixed(2),price=+(52.4+((i*7)%9)*0.65).toFixed(2);
var isPartial=(i===5||i===9);
if(isPartial)liters=+(liters*0.45).toFixed(2);
var isGap=(i===12);
var sum=Math.round(liters*price*100)/100;
car.expenses.push({id:uid(),date:isoOf(d),mileage:odo,category:'Топливо',description:'Заправка '+liters+' л'+(isPartial?' · частично':''),totalCost:sum,isFuel:true,fuelLiters:liters,fuelPrice:price,fuelConsumption:null,fuelStation:stations[i%stations.length],fuelFull:!isPartial,fuelGap:isGap,fuelVerdict:'',items:[{type:'parts',name:'АИ-95',cost:sum}]});}
var lastOdo=odo;
function svc(monthsAgo,day,mileage,cat,desc,items){var n=new Date();var d=new Date(n.getFullYear(),n.getMonth()-monthsAgo,day);
var total=items.reduce(function(s,x){return s+x[2];},0);
car.expenses.push({id:uid(),date:isoOf(d),mileage:mileage,category:cat,description:desc,totalCost:total,
items:items.map(function(x){return{type:x[0],name:x[1],cost:x[2]};})});
return isoOf(d);}
var oilDate=svc(6,12,42100,'ТО','ТО-60: масло, фильтров диагностика'.replace(' фильтров',' фильтры,'),[['parts','Масло Toyota 5W-30, 5 л',4380],['parts','Фильтр масляный',940],['parts','Фильтр салонный',1260],['work','Работа по регламенту ТО',2800]]);
svc(5,4,43650,'Шины/Диски','Сезонная переобувка и балансировка',[['work','Шиномонтаж 4 колеса',2400],['work','Балансировка',1200],['parts','Вентили и грузики',450]]);
svc(4,18,45120,'Ремонт','Замена передних колодок и дисков',[['parts','Колодки Akebono передние',6900],['parts','Диски Brembo, пара',11800],['work','Замена колодок и дисков',4200]]);
var insDate=svc(3,9,46480,'Страховка/Налог','ОСАГО на год',[['other','Полис ОСАГО',11240]]);
svc(3,22,46900,'Мойка','Комплексная мойка с химчисткой',[['work','Мойка комплекс',1500],['work','Химчистка салона',4500]]);
svc(2,14,48210,'Ремонт','Замена стоек стабилизатора',[['parts','Стойки стабилизатора, пара',3100],['work','Замена стоек',1800]]);
svc(1,7,49640,'Тюнинг','Тонировка задней полусферы',[['parts','Плёнка Llumar 35%',5200],['work','Оклейка стёкол',4000]]);
svc(1,26,50120,'ТО','Замена воздушного фильтра и свечей',[['parts','Фильтр воздушный',1380],['parts','Свечи Denso, 6 шт',7200],['work','Замена свечей',2600]]);
svc(0,Math.min(new Date().getDate(),28),50980,'Прочее','Парковка и мойка самообслуживания',[['other','Парковка аэропорт',2300],['other','Мойка самообслуживания',600]]);
svc(0,Math.min(new Date().getDate(),28),50980,'Мойка','Мойка кузова',[['work','Мойка комплекс',600]]);
svc(1,3,49500,'Мойка','Мойка кузова',[['work','Мойка комплекс',600]]);
/* Регламент: масло почти выработано — «осталось ~700 км» в любой месяц */
car.plans.push({id:uid(),title:'Замена масла и фильтра',cost:8500,description:'Toyota 5W-30 · каждые 10 000 км или раз в год',kind:'interval',category:'ТО',intervalKm:10000,intervalMonths:12,seasonMonths:[],lastDoneDate:oilDate,lastDoneMileage:lastOdo-9300,snoozeUntil:'',enabled:true});
car.plans.push({id:uid(),title:'Замена салонного фильтра',cost:1600,description:'Раз в 15 000 км',kind:'interval',category:'ТО',intervalKm:15000,intervalMonths:0,seasonMonths:[],lastDoneDate:oilDate,lastDoneMileage:42100,snoozeUntil:'',enabled:true});
car.plans.push({id:uid(),title:'Сезонная переобувка',cost:3600,description:'Шиномонтаж + балансировка',kind:'season',category:'Шины/Диски',intervalKm:0,intervalMonths:0,seasonMonths:[3,4,10,11],lastDoneDate:'',lastDoneMileage:0,snoozeUntil:'',enabled:true});
car.plans.push({id:uid(),title:'Замена ремня навесного оборудования',cost:8600,description:'Ремень + ролик, работа 2 часа',kind:'once',category:'Ремонт',intervalKm:0,intervalMonths:0,seasonMonths:[],lastDoneDate:'',lastDoneMileage:0,snoozeUntil:'',enabled:true});
car.plans.push({id:uid(),title:'Чистка дросселя и адаптация',cost:3200,description:'Плавают обороты на холодную',kind:'once',category:'Ремонт',intervalKm:0,intervalMonths:0,seasonMonths:[],lastDoneDate:'',lastDoneMileage:0,snoozeUntil:'',enabled:true});
/* Документы: ОСАГО истекает через 9 дней — всегда видно в сезоне */
car.documents.push({id:uid(),type:'ОСАГО',title:'ОСАГО на год',number:'ХХХ 0123456789',expires:todayPlusISO(9),notes:'Продление онлайн'});
car.documents.push({id:uid(),type:'Техосмотр',title:'Диагностическая карта',number:'',expires:todayPlusISO(210),notes:''});
/* Шины: лето на машине, зима в запасе */
var summerId=uid(),winterId=uid();
car.tireSets.push({id:summerId,name:'Michelin Primacy 4',size:'215/55 R17',season:'summer',onRims:true,storage:'Гараж',notes:''});
car.tireSets.push({id:winterId,name:'Nokian Hakkapeliitta R5',size:'215/55 R17',season:'winter',onRims:false,storage:'Шинный отель,Paid'.replace(',Paid',', оплачено'),notes:'До апреля'});
function monthsAgoISO(n,day){var t=new Date();return isoOf(new Date(t.getFullYear(),t.getMonth()-n,day));}
car.tireSwaps.push({id:uid(),date:monthsAgoISO(7,10),mileage:41800,setId:winterId,cost:3200,notes:''});
car.tireSwaps.push({id:uid(),date:monthsAgoISO(3,14),mileage:46300,setId:summerId,cost:3600,notes:''});
migrateCar(car);
appData.cars.push(car);appData.currentCarId=id;ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
saveState(false);Render.all();
Toast.show('Демо-гараж добавлен локально: '+car.expenses.length+' записей, регламент, документы и два комплекта шин',{type:'ok',duration:7000});});}
/* ═══════════ ТЕМА ═══════════ */
function applyThemeBtn(){var dark=document.documentElement.getAttribute('data-theme')==='dark';fill($('themeBtn'),ic(dark?'sun':'moon'));icons();
$('metaTheme').setAttribute('content',cssVar('--bg0')||'#060a12');}
function toggleTheme(){var next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',next);
StorageManager.set(KEYS.THEME,next);applyThemeBtn();requestAnimationFrame(function(){Charts.restyle();Render.view(ui.tab);});}
