'use strict';
/* ═══════════ СЕЗОННЫЙ СЕРВИС ═══════════
Регламент «Выполнено», документы, шины, оценка сегментов,
быстрые траты, проверка одометра, Машина времени.
Все мутации — через saveState; статусы — производные функции. */

/* ── Проверка одометра: мягкий вопрос, не блокировка ── */
function odoSanity(car,date,val,excludeId){
if(val==null||num(val)<=0||!isISO(date))return null;
var prev=null;
function consider(rec){if(!rec||rec.id===excludeId||rec.mileage==null)return;
if((rec.date||'')>date)return;
if(!prev||num(rec.mileage)>num(prev.mileage)||(num(rec.mileage)===num(prev.mileage)&&(rec.date||'')>(prev.date||'')))prev=rec;}
car.expenses.forEach(consider);car.mileageLogs.forEach(consider);
if(!prev)return null;
var pm=num(prev.mileage),v=num(val);
if(v<pm)return{type:'back',prev:prev};
var days=Math.max(0,daysBetween(prev.date,date));
var diff=v-pm;
if(days<=1&&diff>4000)return{type:'jump',prev:prev,days:days,diff:diff};
if(days>1&&diff/days>3000)return{type:'jump',prev:prev,days:days,diff:diff};
return null;
}
function confirmOdo(car,date,val,excludeId){
var w=odoSanity(car,date,val,excludeId);
if(!w)return Promise.resolve(true);
var pm=fmtN(w.prev.mileage),pd=fmtD(w.prev.date);
var msg=w.type==='back'
?('Указано '+fmtN(val)+' км, но '+pd+' уже было '+pm+' км — пробег меньше предыдущего. Похоже на опечатку (пропущена цифра?). Если это правда — подтвердите.')
:('Скачок +'+fmtN(w.diff)+' км за '+w.days+' '+plural(w.days,'день','дня','дней')+' (предыдущий: '+pm+' км, '+pd+'). Похоже на опечатку. Если это реальный перегон — подтвердите.');
return Modal.confirm(msg,{title:'Проверьте пробег',ok:'Всё верно',iconName:'alert-triangle'});
}

/* ── «Выполнено → в журнал»: предзаполнение формы расхода ── */
function completePlan(id){
var car=curCar();var p=car.plans.find(function(x){return x.id===id;});if(!p)return;
guardLeaveAdd().then(function(ok){if(!ok)return;
openAdd('expense');
ui.completePlanId=id;
$('expDesc').value=p.title;
fillExpCats();
if(car.categories.some(function(c){return c.id===p.category;}))$('expCategory').value=p.category;
fill($('itemsBox'));addItemRow(p.title,guessType(p.title),num(p.cost)||'');
$('expOdo').value=carOdo(car)||'';
calcExpTotal();Render.add();
Toast.show('Проверьте сумму и сохраните — «'+p.title+'» закроется автоматически',{type:'info',duration:7000});});
}
function snoozePlan(id){
var car=curCar();var p=car.plans.find(function(x){return x.id===id;});if(!p)return;
p.snoozeUntil=todayPlusISO(14);
saveState();Render.view(ui.tab);
Toast.show('«'+p.title+'» отложено на 2 недели',{type:'ok'});
}

/* ── Оценка подозрительных топливных сегментов ── */
function setFuelVerdict(id,v){
var car=curCar();var e=car.expenses.find(function(x){return x.id===id&&x.isFuel;});if(!e)return;
e.fuelVerdict=v;
recalcFuel(car);saveState();
if(ui.drawerId===id){Drawer.close();Drawer.open(id);}
Render.view(ui.tab);
Toast.show(v==='ok'?'Сегмент признан нормальным — вернулся в среднее':v==='gap'?'Отмечен пропуск — сегмент исключён, цепочка сброшена':'Оценка сброшена — снова автопроверка',{type:'ok'});
}

/* ── Строка ленты «Сейчас в сезоне» ── */
function seasonRowNode(it){
var icon=it.type==='plan'?'flag':it.type==='tires'?'circle-dot':'file-text';
var acts=[];
if(it.type==='plan'){
acts.push(h('button',{'class':'btn btn-soft btn-sm','data-action':'plan-complete','data-id':it.id},ic('check'),'Выполнено'));
acts.push(h('button',{'class':'btn-icon','data-action':'plan-snooze','data-id':it.id,title:'Отложить на 2 недели','aria-label':'Отложить на 2 недели'},ic('moon')));
}else if(it.type==='doc'||it.type==='driverDoc'){
acts.push(h('button',{'class':'btn btn-soft btn-sm','data-action':'doc-renew','data-id':it.id,'data-root':it.type==='driverDoc'?'1':''},ic('refresh-cw'),'Продлил'));
}else if(it.type==='tires'){
acts.push(h('button',{'class':'btn btn-soft btn-sm','data-action':'swap-add','data-set':it.id},ic('refresh-cw'),'Переобуться'));
}
return h('div',{'class':'plan-row season-row'+(it.overdue?' overdue':''),'data-id':it.id},
h('span',{'class':'season-ic'},ic(icon)),
h('div',{'class':'grow'},
h('div',{style:'font-weight:600;font-size:13.5px',text:it.title}),
h('div',{'class':'plan-meta'+(it.overdue?' status-due':' status-soon'),text:it.detail})),
h('div',{'class':'acts'},acts));
}

/* ── Быстрые траты: чипы «повторить» из частых расходов ── */
function quickTemplates(car){
var m={},order=[];
car.expenses.filter(function(e){return!e.isFuel;}).slice(-90).forEach(function(e){
var key=(e.description||'')+'|'+(e.category||'')+'|'+num(e.totalCost);
if(!e.description||num(e.totalCost)<=0)return;
if(!m[key]){m[key]={desc:e.description,cat:e.category,cost:num(e.totalCost),count:0};order.push(key);}
m[key].count++;});
return order.map(function(k){return m[k];}).filter(function(t){return t.count>=2;})
.sort(function(a,b){return b.count-a.count;}).slice(0,4);
}
function renderQuickChips(){
var box=$('quickChips');if(!box)return;
var ts=quickTemplates(curCar());
box.hidden=!ts.length||ui.addTab!=='expense'||!!$('expId').value;
if(box.hidden){fill(box);return;}
fill(box,h('span',{'class':'dim',style:'font-size:11px;font-weight:600;align-self:center',text:'Повторить:'}),
ts.map(function(t,i){return h('button',{type:'button','class':'fchip qchip','data-action':'quick-exp','data-idx':String(i),title:'Заполнить форму: '+t.desc},
ic('copy'),document.createTextNode(t.desc+' · '+fmtM0(t.cost)));}));
icons();
}
function applyQuickExpense(idx){
var t=quickTemplates(curCar())[idx];if(!t)return;
$('expDesc').value=t.desc;
fillExpCats();
if(curCar().categories.some(function(c){return c.id===t.cat;}))$('expCategory').value=t.cat;
fill($('itemsBox'));addItemRow(t.desc,guessType(t.desc),t.cost);
$('expDate').value=todayISO();$('expOdo').value=carOdo(curCar())||'';
calcExpTotal();updateDirtyBadge();
Toast.show('Форма заполнена — проверьте и сохраните',{type:'info',duration:4000});
}

/* ── Документы: авто (на машину) и водителя (на гараж) ── */
function docArr(root){if(root){appData.driverDocs=appData.driverDocs||[];return appData.driverDocs;}return curCar().documents;}
var DOC_TYPES_CAR=['ОСАГО','КАСКО','Техосмотр','СТС','Другое'];
var DOC_TYPES_ROOT=['Права','Паспорт','Медсправка','Другое'];
function openDocEditor(id,root){
var arr=docArr(root);var d=id?arr.find(function(x){return x.id===id;}):null;
if(id&&!d)return;
var types=root?DOC_TYPES_ROOT:DOC_TYPES_CAR;
var typeSel=h('select',{'class':'field'},types.map(function(t){return h('option',{value:t,selected:d&&d.type===t,text:t});}));
var titleInp=h('input',{'class':'field',type:'text',value:d?(d.title||''):'',placeholder:root?'Права категории B':'ОСАГО на год',autofocus:true});
var numInp=h('input',{'class':'field mono',type:'text',value:d?(d.number||''):'',placeholder:'Номер · необязательно'});
var expInp=h('input',{'class':'field',type:'date',value:d&&isISO(d.expires)?d.expires:''});
var noteInp=h('textarea',{'class':'field',rows:'2',placeholder:'Заметки · необязательно'},d?(d.notes||''):'');
var body=h('div',{'class':'stack',style:'gap:12px'},
h('div',{'class':'fgrid'},h('div',{},h('label',{'class':'lbl',text:'Тип'}),typeSel),h('div',{},h('label',{'class':'lbl',text:'Название'}),titleInp)),
h('div',{},h('label',{'class':'lbl',text:'Номер'}),numInp),
h('div',{},h('label',{'class':'lbl',text:'Действует до'}),expInp),
h('div',{},h('label',{'class':'lbl',text:'Заметки'}),noteInp));
Modal.open({title:(d?'Изменить документ':'Новый документ')+(root?' · водитель':''),iconName:'file-text',body:body,
actions:[{label:'Отмена',key:'cancel'},{label:'Сохранить',key:'ok',kind:'btn-primary'}]}).then(function(v){
if(v!=='ok')return;
if(!isISO(expInp.value)){Toast.show('Укажите дату «действует до»',{type:'err'});return;}
var obj={id:d?d.id:uid(),type:typeSel.value,title:titleInp.value.trim()||typeSel.value,number:numInp.value.trim(),expires:expInp.value,notes:noteInp.value.trim()};
if(d){var ix=arr.findIndex(function(x){return x.id===d.id;});arr[ix]=obj;}else arr.push(obj);
saveState();Render.view(ui.tab);Toast.show(d?'Документ обновлён':'Документ добавлен',{type:'ok'});});
}
function delDoc(id,root){
var arr=docArr(root);var d=arr.find(function(x){return x.id===id;});if(!d)return;
Modal.confirm('Удалить документ «'+(d.title||d.type)+'»? Сразу после удаления можно нажать «Отменить».',{title:'Удалить документ',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Документ удалён');
if(root)appData.driverDocs=appData.driverDocs.filter(function(x){return x.id!==id;});
else{var car=curCar();car.documents=car.documents.filter(function(x){return x.id!==id;});}
saveState();Render.view(ui.tab);});
}
function renewDoc(id,root){
var arr=docArr(root);var d=arr.find(function(x){return x.id===id;});if(!d)return;
var today=todayISO();
var base=(isISO(d.expires)&&d.expires>today)?d.expires:today;
var dateInp=h('input',{'class':'field',type:'date',value:addMonthsISO(base,12),autofocus:true});
var costInp=h('input',{'class':'field',type:'number',min:'0',step:'0.01',inputmode:'decimal',placeholder:'0 · необязательно'});
var body=h('div',{'class':'stack',style:'gap:12px'},
h('p',{'class':'modal-text',text:'«'+(d.title||d.type)+'» · текущий срок до '+fmtDs(d.expires)+'. Новый срок и сумма полиса — одной транзакцией: расход уйдёт в журнал, срок сдвинется.'}),
h('div',{},h('label',{'class':'lbl',text:'Новый срок · действует до'}),dateInp),
h('div',{},h('label',{'class':'lbl',text:'Стоимость, ₽'}),costInp));
Modal.open({title:'Продление документа',iconName:'refresh-cw',body:body,
actions:[{label:'Отмена',key:'cancel'},{label:'Продлить',key:'ok',kind:'btn-primary'}]}).then(function(v){
if(v!=='ok')return;
if(!isISO(dateInp.value)){Toast.show('Укажите корректную дату нового срока',{type:'err'});return;}
var cost=num(costInp.value);
Undo.commit('Документ продлён');
d.expires=dateInp.value;
if(cost>0&&!root){
var car=curCar();
car.expenses.push({id:uid(),date:today,mileage:null,category:'Страховка/Налог',description:'Продление: '+(d.title||d.type),items:[{type:'other',name:d.title||d.type,cost:cost}],totalCost:cost});
}
saveState();Render.view(ui.tab);
Toast.show(cost>0&&!root?'Срок продлён, расход в журнале':'Срок продлён',{type:'ok'});});
}
function renderDocs(root){
var box=$(root?'driverDocList':'docList');if(!box)return;
var arr=root?(appData.driverDocs||[]):curCar().documents;
if(!arr.length){fill(box,h('p',{'class':'dim',style:'font-size:12.5px;text-align:center;padding:10px',text:root?'Документы водителя не добавлены':'Документы не добавлены'}));return;}
var now=new Date();
fill(box,arr.map(function(d){var s=docStatus(d,now);
var badgeCls='badge'+(s.code==='due'?' danger':s.code==='soon'?' warn':' ok');
var rootAttr=root?'1':'';
return h('div',{'class':'garage-row','data-id':d.id},ic('file-text'),
h('div',{'class':'grow'},
h('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'},
h('span',{style:'font-weight:700;font-size:13.5px',text:d.title||d.type}),
h('span',{'class':'badge',text:d.type}),
h('span',{'class':badgeCls,text:s.text})),
h('div',{'class':'doc-exp',text:(d.number?d.number+' · ':'')+'до '+fmtDs(d.expires)}),
d.notes?h('div',{'class':'mini-det',text:d.notes}):null),
h('div',{'class':'acts'},
h('button',{'class':'btn-icon green','data-action':'doc-renew','data-id':d.id,'data-root':rootAttr,title:'Продлил','aria-label':'Продлил'},ic('refresh-cw')),
h('button',{'class':'btn-icon accent','data-action':'doc-edit','data-id':d.id,'data-root':rootAttr,title:'Изменить','aria-label':'Изменить'},ic('pencil')),
h('button',{'class':'btn-icon danger','data-action':'doc-del','data-id':d.id,'data-root':rootAttr,title:'Удалить','aria-label':'Удалить'},ic('trash-2'))));}));
}

/* ── Шины: комплекты + история переобувок ── */
function openTireEditor(id){
var car=curCar();var s=id?car.tireSets.find(function(x){return x.id===id;}):null;
if(id&&!s)return;
var nameInp=h('input',{'class':'field',type:'text',value:s?s.name:'',placeholder:'Michelin Primacy 4',autofocus:true});
var sizeInp=h('input',{'class':'field mono',type:'text',value:s?s.size:'',placeholder:'215/55 R17'});
var seasonSel=h('select',{'class':'field'},Object.keys(TIRE_SEASONS).map(function(k){return h('option',{value:k,selected:s&&s.season===k,text:TIRE_SEASONS[k]});}));
var rimsInp=h('input',{type:'checkbox',checked:s?!!s.onRims:false});
var storInp=h('input',{'class':'field',type:'text',value:s?(s.storage||''):'',placeholder:'Гараж, балкон, шинный отель…'});
var noteInp=h('textarea',{'class':'field',rows:'2',placeholder:'Заметки · необязательно'},s?(s.notes||''):'');
var body=h('div',{'class':'stack',style:'gap:12px'},
h('div',{},h('label',{'class':'lbl',text:'Модель'}),nameInp),
h('div',{'class':'fgrid'},h('div',{},h('label',{'class':'lbl',text:'Размер'}),sizeInp),h('div',{},h('label',{'class':'lbl',text:'Сезон'}),seasonSel)),
h('label',{'class':'check-row'},rimsInp,h('span',{text:'На своих дисках'})),
h('div',{},h('label',{'class':'lbl',text:'Где хранится'}),storInp),
h('div',{},h('label',{'class':'lbl',text:'Заметки'}),noteInp));
Modal.open({title:s?'Изменить комплект':'Новый комплект шин',iconName:'circle-dot',body:body,
actions:[{label:'Отмена',key:'cancel'},{label:'Сохранить',key:'ok',kind:'btn-primary'}]}).then(function(v){
if(v!=='ok')return;
var name=nameInp.value.trim();
if(!name){Toast.show('Укажите модель комплекта',{type:'err'});return;}
var obj={id:s?s.id:uid(),name:name,size:sizeInp.value.trim(),season:seasonSel.value,onRims:rimsInp.checked,storage:storInp.value.trim(),notes:noteInp.value.trim()};
if(s){var ix=car.tireSets.findIndex(function(x){return x.id===s.id;});car.tireSets[ix]=obj;}else car.tireSets.push(obj);
saveState();Render.view(ui.tab);Toast.show(s?'Комплект обновлён':'Комплект добавлен',{type:'ok'});});
}
function delTire(id){
var car=curCar();var s=car.tireSets.find(function(x){return x.id===id;});if(!s)return;
var n=car.tireSwaps.filter(function(w){return w.setId===id;}).length;
Modal.confirm('Удалить комплект «'+s.name+'»?'+(n?' Вместе с ним удалятся '+n+' '+plural(n,'запись','записи','записей')+' переобувки — активный комплект пересчитается из оставшейся истории.':'')+' Действие можно отменить.',{title:'Удалить комплект',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Комплект удалён');
car.tireSets=car.tireSets.filter(function(x){return x.id!==id;});
car.tireSwaps=car.tireSwaps.filter(function(w){return w.setId!==id;});
saveState();Render.view(ui.tab);});
}
function openSwapModal(presetSetId){
var car=curCar();
if(!car.tireSets.length){Toast.show('Сначала добавьте комплект шин в настройках',{type:'info'});go('settings');return;}
var act=activeTireSet(car);
var defSet=presetSetId&&car.tireSets.some(function(s){return s.id===presetSetId;})?presetSetId:(act?act.id:car.tireSets[0].id);
var dateInp=h('input',{'class':'field',type:'date',value:todayISO()});
var odoInp=h('input',{'class':'field',type:'number',min:'0',inputmode:'numeric',value:String(carOdo(car)||'')});
var setSel=h('select',{'class':'field'},car.tireSets.map(function(s){return h('option',{value:s.id,selected:s.id===defSet,text:s.name+' · '+s.size+' · '+TIRE_SEASONS[s.season]});}));
var costInp=h('input',{'class':'field',type:'number',min:'0',step:'0.01',inputmode:'decimal',placeholder:'0 · необязательно'});
var body=h('div',{'class':'stack',style:'gap:12px'},
h('div',{'class':'fgrid'},h('div',{},h('label',{'class':'lbl',text:'Дата'}),dateInp),h('div',{},h('label',{'class':'lbl',text:'Пробег, км'}),odoInp)),
h('div',{},h('label',{'class':'lbl',text:'Какой комплект ставим'}),setSel),
h('div',{},h('label',{'class':'lbl',text:'Шиномонтаж, ₽'}),costInp),
h('p',{'class':'mini-det',text:'Если сумма больше нуля — расход «Переобувка» уйдёт в журнал категории «Шины / Диски».'}));
Modal.open({title:'Переобувка',iconName:'refresh-cw',body:body,
actions:[{label:'Отмена',key:'cancel'},{label:'Записать',key:'ok',kind:'btn-primary'}]}).then(function(v){
if(v!=='ok')return;
if(!isISO(dateInp.value)){Toast.show('Укажите корректную дату',{type:'err'});return;}
var set=car.tireSets.find(function(s){return s.id===setSel.value;});
if(!set){Toast.show('Выберите комплект',{type:'err'});return;}
var mileage=num(odoInp.value)||carOdo(car);
var cost=num(costInp.value);
confirmOdo(car,dateInp.value,mileage,null).then(function(ok){
if(!ok)return;
Undo.commit('Переобувка записана');
car.tireSwaps.push({id:uid(),date:dateInp.value,mileage:mileage,setId:set.id,cost:cost,notes:''});
if(cost>0){
car.expenses.push({id:uid(),date:dateInp.value,mileage:mileage,category:'Шины/Диски',description:'Переобувка: '+set.name,items:[{type:'work',name:'Шиномонтаж · '+set.size,cost:cost}],totalCost:cost});
addMileageLog(car,dateInp.value,mileage);
}
saveState();Render.view(ui.tab);
Toast.show('Теперь на машине: '+set.name+(cost>0?' · расход в журнале':''),{type:'ok'});});});
}
function delSwap(id){
var car=curCar();var w=car.tireSwaps.find(function(x){return x.id===id;});if(!w)return;
Modal.confirm('Удалить запись переобувки от '+fmtD(w.date)+'? Активный комплект пересчитается из оставшейся истории.',{title:'Удалить переобувку',ok:'Удалить',danger:true}).then(function(ok){if(!ok)return;
Undo.commit('Переобувка удалена');
car.tireSwaps=car.tireSwaps.filter(function(x){return x.id!==id;});
saveState();Render.view(ui.tab);});
}
function renderTires(){
var box=$('tireList'),sBox=$('swapList');if(!box||!sBox)return;
var car=curCar();var act=activeTireSet(car);
if(!car.tireSets.length){fill(box,h('p',{'class':'dim',style:'font-size:12.5px;text-align:center;padding:10px',text:'Комплекты не добавлены'}));}
else fill(box,car.tireSets.map(function(s){var st=tireStats(car,s);var isAct=act&&act.id===s.id;
return h('div',{'class':'garage-row','data-id':s.id},ic('circle-dot'),
h('div',{'class':'grow'},
h('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'},
h('span',{style:'font-weight:700;font-size:13.5px',text:s.name}),
h('span',{'class':'badge',text:TIRE_SEASONS[s.season]}),
isAct?h('span',{'class':'badge ok',text:'На машине'}):null),
h('div',{'class':'doc-exp',text:s.size+(s.onRims?' · на своих дисках':'')+(s.storage?' · хранение: '+s.storage:'')}),
h('div',{'class':'plan-meta'+(isAct?' status-season':''),text:fmtN(st.km)+' км · '+st.installs+' '+plural(st.installs,'установка','установки','установок')})),
h('div',{'class':'acts'},
h('button',{'class':'btn-icon accent','data-action':'tire-edit','data-id':s.id,title:'Изменить','aria-label':'Изменить'},ic('pencil')),
h('button',{'class':'btn-icon danger','data-action':'tire-del','data-id':s.id,title:'Удалить','aria-label':'Удалить'},ic('trash-2'))));}));
var sw=sortedSwaps(car).reverse();
if(!sw.length){fill(sBox,h('p',{'class':'dim',style:'font-size:12px;text-align:center;padding:8px',text:'Переобувок пока не было'}));}
else fill(sBox,sw.map(function(w){var s=car.tireSets.find(function(x){return x.id===w.setId;});
return h('div',{'class':'swap-row','data-id':w.id},
h('time',{text:fmtD(w.date)}),
h('span',{'class':'grow',style:'font-weight:600',text:s?s.name:'Комплект удалён'}),
h('span',{'class':'mono',style:'color:var(--text3)',text:fmtN(w.mileage)+' км'}),
num(w.cost)>0?h('span',{'class':'mono',style:'color:var(--cyanInk)',text:fmtM0(w.cost)}):null,
h('button',{'class':'btn-icon danger','data-action':'swap-del','data-id':w.id,title:'Удалить запись','aria-label':'Удалить запись'},ic('trash-2')));}));
}

/* ── Машина времени ── */
function renderSnapshots(){
var box=$('snapList');if(!box)return;
var list=StorageManager.snapIndex();
if(!list.length){fill(box,h('p',{'class':'dim',style:'font-size:12.5px;text-align:center;padding:10px',text:'Снимков пока нет — они появятся перед удалениями, импортом и при первой правке дня'}));return;}
fill(box,list.map(function(s){
return h('div',{'class':'garage-row','data-key':s.key},ic(s.kind==='day'?'calendar':'camera'),
h('div',{'class':'grow'},
h('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'},
h('span',{style:'font-weight:700;font-size:13px',text:fmtStamp(s.ts)}),
h('span',{'class':'badge'+(s.kind==='day'?' accent':''),text:s.kind==='day'?'Дневной':'Авто'}),
!s.valid?h('span',{'class':'badge danger',text:'повреждён'}):null),
h('div',{'class':'snap-meta',text:s.cars+' '+plural(s.cars,'машина','машины','машин')+' · '+s.records+' '+plural(s.records,'запись','записи','записей')+' · '+fmtBytes(s.size)})),
h('div',{'class':'acts'},
h('button',{'class':'btn btn-soft btn-sm','data-action':'snap-restore','data-key':s.key,disabled:!s.valid},ic('history'),'Восстановить'),
h('button',{'class':'btn-icon','data-action':'snap-download','data-key':s.key,title:'Скачать JSON','aria-label':'Скачать JSON',disabled:!s.valid},ic('download'))));}));
}
function snapNow(){
var key=StorageManager.snapshot();
renderSnapshots();icons();
Toast.show(key?'Снимок создан':'Не удалось создать снимок — хранилище переполнено',{type:key?'ok':'err'});
}
function restoreSnap(key){
var data=StorageManager.readSnap(key);
if(!data||!Array.isArray(data.cars)||!data.cars.length){Toast.show('Снимок повреждён или пуст',{type:'err'});return;}
var rec=0;data.cars.forEach(function(c){rec+=((c&&c.expenses)||[]).length;});
var ts=key.indexOf(SNAP_PREFIX)===0?+key.slice(SNAP_PREFIX.length):parseISO(key.slice(DAY_PREFIX.length)).getTime();
Modal.confirm('Восстановить снимок от '+fmtStamp(ts)+' ('+data.cars.length+' '+plural(data.cars.length,'машина','машины','машин')+', '+rec+' '+plural(rec,'запись','записи','записей')+'){SNAP}'.replace('{SNAP}','?')+' Текущее состояние сначала уйдёт в снимок — восстановление можно отменить.',{title:'Машина времени',ok:'Восстановить',iconName:'history'}).then(function(ok){if(!ok)return;
Undo.commit('Восстановление снимка');
appData=data;
appData.cars.forEach(migrateCar);migrateRoot(appData);
if(!appData.currentCarId||!appData.cars.some(function(c){return c.id===appData.currentCarId;}))appData.currentCarId=appData.cars[0].id;
ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;
rebuildStamps();saveState();Render.all();
Toast.show('Состояние восстановлено из снимка',{type:'ok'});});
}
function downloadSnap(key){
var raw=StorageManager.get(key);
if(!raw){Toast.show('Снимок недоступен',{type:'err'});return;}
var suffix=key.indexOf(SNAP_PREFIX)===0?key.slice(SNAP_PREFIX.length):key.slice(DAY_PREFIX.length);
var blob=new Blob([raw],{type:'application/json'});var url=URL.createObjectURL(blob);
var a=h('a',{href:url,download:'autotracker_snap_'+suffix+'.json'});document.body.append(a);a.click();document.body.removeChild(a);
setTimeout(function(){URL.revokeObjectURL(url);},2000);
Toast.show('Снимок скачан',{type:'ok'});
}
