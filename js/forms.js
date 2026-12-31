'use strict';
/* ═══════════ ФОРМЫ + ОТСЛЕЖИВАНИЕ НЕСОХРАНЁННОГО ═══════════ */
var formBase={};
function formValues(kind){
if(kind==='expense')return JSON.stringify({d:$('expDate').value,o:$('expOdo').value,c:$('expCategory').value,x:$('expDesc').value,id:$('expId').value,
i:Array.prototype.map.call(document.querySelectorAll('#itemsBox .item-row'),function(r){return[r.querySelector('.item-type').value,r.querySelector('.item-name').value,r.querySelector('.item-cost').value];})});
if(kind==='fuel')return JSON.stringify([$('fuelDate').value,$('fuelOdo').value,$('fuelStation').value,$('fuelLiters').value,$('fuelPrice').value,$('fuelId').value,$('fuelFull').checked,$('fuelGap').checked]);
return JSON.stringify([$('planTitle').value,$('planCost').value,$('planNotes').value,$('planId').value,$('planKind').value,$('planCategory').value,$('planIntKm').value,$('planIntMonths').value,$('planSeasonPreset').value,$('planSeasonFrom').value,$('planSeasonTo').value,$('planLastDate').value,$('planLastOdo').value,$('planSnooze').value,$('planEnabled').checked]);}
function markFormClean(kind){formBase[kind]=formValues(kind);}
function isFormDirty(){var k=ui.addTab;return formBase[k]!=null&&formValues(k)!==formBase[k];}
function updateDirtyBadge(){var b=$('dirtyBadge');if(b)b.hidden=!(ui.tab==='add'&&isFormDirty());}
function resetCurrentForm(){ui.completePlanId=null;if(ui.addTab==='expense')resetExpense();else if(ui.addTab==='fuel')resetFuel();else resetPlan();updateDirtyBadge();}
function guardLeaveAdd(){if(ui.tab!=='add'||!isFormDirty())return Promise.resolve(true);
return Modal.confirm('В форме остались несохранённые изменения. Уйти без сохранения?',{title:'Несохранённые изменения',ok:'Уйти без сохранения',danger:true}).then(function(ok){if(ok)resetCurrentForm();return ok;});}
function go(tab){return guardLeaveAdd().then(function(ok){if(ok)Render.view(tab);return ok;});}
function resetExpense(){$('expenseForm').reset();$('expId').value='';$('expDate').value=todayISO();$('expOdo').value=carOdo(curCar())||'';fillExpCats();
fill($('itemsBox'));addItemRow('','parts');calcExpTotal();markFormClean('expense');}
function addItemRow(name,type,cost){name=name||'';type=type||'parts';cost=cost==null?'':cost;
var row=h('div',{'class':'item-row'},
h('select',{'class':'field item-type','aria-label':'Тип строки'},STRUCT.map(function(s){return h('option',{value:s.k,selected:s.k===type,text:s.label});})),
h('input',{type:'text','class':'field item-name',placeholder:'Название',value:name,required:true,'aria-label':'Название'}),
h('input',{type:'number','class':'field item-cost',placeholder:'0',value:cost,min:'0',step:'0.01',required:true,inputmode:'decimal','aria-label':'Сумма'}),
h('button',{type:'button','class':'btn-icon danger','data-action':'item-del','aria-label':'Убрать строку'},ic('x')));
$('itemsBox').append(row);icons();calcExpTotal();updateDirtyBadge();}
function calcExpTotal(){var t=0;document.querySelectorAll('#itemsBox .item-cost').forEach(function(i){t+=num(i.value);});updateSpecificNode('expTotal',fmtM(t));}
function editExpense(id){var e=curCar().expenses.find(function(x){return x.id===id&&!x.isFuel;});if(!e)return;Drawer.close();ui.completePlanId=null;ui.editReturn=ui.tab==='add'?'journal':ui.tab;
$('expId').value=e.id;$('expDate').value=e.date;$('expOdo').value=e.mileage==null?'':num(e.mileage);fillExpCats();$('expCategory').value=e.category;$('expDesc').value=e.description;
fill($('itemsBox'));(e.items||[]).forEach(function(i){addItemRow(i.name,i.type||guessType(i.name),i.cost);});calcExpTotal();markFormClean('expense');setAddTab('expense');Render.view('add');}
function onExpenseSubmit(ev){ev.preventDefault();var car=curCar();var id=$('expId').value||uid();
var items=[];var total=0;document.querySelectorAll('#itemsBox .item-row').forEach(function(r){var name=r.querySelector('.item-name').value.trim();var cost=num(r.querySelector('.item-cost').value);var type=r.querySelector('.item-type').value;if(name&&cost>0){items.push({type:type,name:name,cost:cost});total+=cost;}});
if(!items.length){Toast.show('Добавьте хотя бы одну строку с суммой больше нуля',{type:'err'});return;}
if(!isISO($('expDate').value)){Toast.show('Укажите корректную дату',{type:'err'});return;}
var rawOdo=$('expOdo').value.trim();
var mileage=null;
if(rawOdo!==''){mileage=parseInt(rawOdo);if(!isFinite(mileage)||mileage<0){Toast.show('Пробег: число от нуля, либо оставьте поле пустым',{type:'err'});return;}}
confirmOdo(car,$('expDate').value,mileage,id).then(function(ok){
if(!ok){$('expOdo').focus();return;}
var obj={id:id,date:$('expDate').value,mileage:mileage,category:$('expCategory').value,description:$('expDesc').value.trim(),items:items,totalCost:total};
/* Транзакция «Выполнено → в журнал»: запись + закрытие/сброс пункта одним пакетом под Undo */
var plan=ui.completePlanId?car.plans.find(function(p){return p.id===ui.completePlanId;}):null;
if(plan)Undo.commit('Работа выполнена → журнал');
var ix=car.expenses.findIndex(function(e){return e.id===id&&!e.isFuel;});var old=ix>=0?car.expenses[ix]:null;if(ix>=0)car.expenses[ix]=obj;else car.expenses.push(obj);dropMileageLog(car,old);
addMileageLog(car,obj.date,obj.mileage);
if(plan){
if(plan.kind==='once')car.plans=car.plans.filter(function(p){return p.id!==plan.id;});
else{plan.lastDoneDate=obj.date;plan.lastDoneMileage=obj.mileage!=null?obj.mileage:carOdo(car);plan.snoozeUntil='';}
}
var wasPlan=!!plan;ui.completePlanId=null;
saveState();var ret=wasPlan?'dashboard':(ui.editReturn||'journal');ui.editReturn=null;resetExpense();Render.view(ret);
Toast.show(wasPlan?'Работа закрыта, расход в журнале':(ix>=0?'Запись обновлена':'Расход сохранён'),{type:'ok'});});}
function resetFuel(){$('fuelForm').reset();$('fuelId').value='';$('fuelDate').value=todayISO();var car=curCar();var fl=fuelOf(car);
$('fuelOdo').value=carOdo(car)+(fl.length?300:0);
$('fuelFull').checked=true;$('fuelGap').checked=false;
var lastSt=fl.slice().sort(function(a,b){return(b.date||'').localeCompare(a.date||'');}).find(function(e){return e.fuelStation;});if(lastSt)$('fuelStation').value=lastSt.fuelStation;
calcFuelTotal();closeSug();markFormClean('fuel');}
function calcFuelTotal(){var l=num($('fuelLiters').value),p=num($('fuelPrice').value);$('fuelSum').value=(l*p).toFixed(2);}
function editFuel(id){var e=curCar().expenses.find(function(x){return x.id===id&&x.isFuel;});if(!e)return;Drawer.close();ui.completePlanId=null;ui.editReturn=ui.tab==='add'?'fuel':ui.tab;
$('fuelId').value=e.id;$('fuelDate').value=e.date;$('fuelOdo').value=num(e.mileage);$('fuelLiters').value=num(e.fuelLiters);$('fuelPrice').value=num(e.fuelPrice);$('fuelSum').value=num(e.totalCost).toFixed(2);$('fuelStation').value=e.fuelStation||'';
$('fuelFull').checked=e.fuelFull!==false;$('fuelGap').checked=!!e.fuelGap;
markFormClean('fuel');setAddTab('fuel');Render.view('add');}
function onFuelSubmit(ev){ev.preventDefault();var car=curCar();var id=$('fuelId').value||uid();
var liters=num($('fuelLiters').value),price=num($('fuelPrice').value),total=Math.round(liters*price*100)/100;
if(liters<=0||price<=0){Toast.show('Проверьте литры и цену',{type:'err'});return;}
if(!isISO($('fuelDate').value)){Toast.show('Укажите корректную дату',{type:'err'});return;}
var mileage=parseInt($('fuelOdo').value)||0;
confirmOdo(car,$('fuelDate').value,mileage,id).then(function(ok){
if(!ok){$('fuelOdo').focus();return;}
var ix=car.expenses.findIndex(function(e){return e.id===id&&e.isFuel;});var old=ix>=0?car.expenses[ix]:null;
var obj={id:id,date:$('fuelDate').value,mileage:mileage,category:'Топливо',description:'Заправка '+liters+' л',totalCost:total,isFuel:true,fuelLiters:liters,fuelPrice:price,fuelConsumption:null,fuelStation:$('fuelStation').value.trim(),
fuelFull:$('fuelFull').checked,fuelGap:$('fuelGap').checked,fuelVerdict:old?(old.fuelVerdict||''):'',
items:[{type:'parts',name:'Топливо',cost:total}]};
if(ix>=0)car.expenses[ix]=obj;else car.expenses.push(obj);dropMileageLog(car,old);
addMileageLog(car,obj.date,obj.mileage);recalcFuel(car);saveState();var ret=ui.editReturn||'fuel';ui.editReturn=null;resetFuel();Render.view(ret);Toast.show(ix>=0?'Заправка обновлена':'Заправка сохранена',{type:'ok'});});}
/* ═══════════ ПИТ-СТОП: разовые / регламент / сезон ═══════════ */
function fillPlanCats(){var sel=$('planCategory');if(!sel)return;var car=curCar();var sig=catSig(car);var prev=sel.value;
if(sel.getAttribute('data-sig')!==sig){sel.setAttribute('data-sig',sig);fill(sel,car.categories.map(function(c){return h('option',{value:c.id,text:c.name});}));}
if(prev&&car.categories.some(function(c){return c.id===prev;}))sel.value=prev;}
function fillMonthSelects(){[['planSeasonFrom','3'],['planSeasonTo','4']].forEach(function(pair){var sel=$(pair[0]);if(sel.options.length)return;
for(var m=1;m<=12;m++)sel.append(h('option',{value:String(m),text:MONTHS_FULL[m-1]}));
sel.value=pair[1];});}
function syncPlanForm(){var kind=$('planKind').value;
$('planIntervalWrap').hidden=kind!=='interval';
$('planSeasonWrap').hidden=kind!=='season';
$('planLastWrap').hidden=kind==='once';
fillMonthSelects();
$('planSeasonCustom').hidden=!(kind==='season'&&$('planSeasonPreset').value==='custom');}
function planSeasonMonths(){var preset=$('planSeasonPreset').value;
if(preset==='spring')return[3,4];
if(preset==='autumn')return[10,11];
var a=parseInt($('planSeasonFrom').value)||3,b=parseInt($('planSeasonTo').value)||4;
var out=[];var m=a;for(var i=0;i<12;i++){out.push(m);if(m===b)break;m=m%12+1;}return out;}
function seasonPresetOf(months){var j=(months||[]).slice().sort(function(a,b){return a-b;}).join(',');
if(j==='3,4')return'spring';if(j==='10,11')return'autumn';return'custom';}
function resetPlan(){$('planForm').reset();$('planId').value='';
$('planKind').value='once';fillPlanCats();$('planCategory').value='Прочее';
$('planIntKm').value='';$('planIntMonths').value='';
fillMonthSelects();$('planSeasonPreset').value='spring';$('planSeasonFrom').value='3';$('planSeasonTo').value='4';
$('planLastDate').value='';$('planLastOdo').value='';$('planSnooze').value='';$('planEnabled').checked=true;
syncPlanForm();markFormClean('plan');}
function editPlan(id){var p=curCar().plans.find(function(x){return x.id===id;});if(!p)return;Drawer.close();ui.completePlanId=null;ui.editReturn=ui.tab==='add'?'dashboard':ui.tab;
$('planId').value=p.id;$('planTitle').value=p.title;$('planCost').value=num(p.cost)||'';$('planNotes').value=p.description||'';
$('planKind').value=p.kind||'once';fillPlanCats();$('planCategory').value=p.category||'Прочее';
$('planIntKm').value=num(p.intervalKm)||'';$('planIntMonths').value=num(p.intervalMonths)||'';
fillMonthSelects();
var preset=seasonPresetOf(p.seasonMonths);$('planSeasonPreset').value=preset;
if(preset==='custom'&&p.seasonMonths.length){$('planSeasonFrom').value=String(p.seasonMonths[0]);$('planSeasonTo').value=String(p.seasonMonths[p.seasonMonths.length-1]);}
$('planLastDate').value=isISO(p.lastDoneDate)?p.lastDoneDate:'';$('planLastOdo').value=num(p.lastDoneMileage)||'';
$('planSnooze').value=isISO(p.snoozeUntil)?p.snoozeUntil:'';$('planEnabled').checked=p.enabled!==false;
syncPlanForm();markFormClean('plan');setAddTab('plan');Render.view('add');}
function onPlanSubmit(ev){ev.preventDefault();var car=curCar();var id=$('planId').value||uid();
var kind=$('planKind').value;
var obj={id:id,title:$('planTitle').value.trim(),cost:num($('planCost').value),description:$('planNotes').value.trim(),
kind:kind,category:$('planCategory').value||'Прочее',intervalKm:0,intervalMonths:0,seasonMonths:[],
lastDoneDate:'',lastDoneMileage:0,snoozeUntil:'',enabled:$('planEnabled').checked};
if(!obj.title){Toast.show('Введите название работы',{type:'err'});return;}
if(kind==='interval'){
obj.intervalKm=num($('planIntKm').value);obj.intervalMonths=num($('planIntMonths').value);
if(!(obj.intervalKm>0||obj.intervalMonths>0)){Toast.show('Задайте интервал в км или месяцах',{type:'err'});return;}
}
if(kind==='season')obj.seasonMonths=planSeasonMonths();
if(kind!=='once'){
obj.lastDoneDate=isISO($('planLastDate').value)?$('planLastDate').value:'';
obj.lastDoneMileage=num($('planLastOdo').value);
}
obj.snoozeUntil=isISO($('planSnooze').value)?$('planSnooze').value:'';
var ix=car.plans.findIndex(function(p){return p.id===id;});if(ix>=0)car.plans[ix]=obj;else car.plans.push(obj);
saveState();var ret=ui.editReturn||'dashboard';ui.editReturn=null;resetPlan();Render.view(ret);Toast.show(ix>=0?'Пункт обновлён':'Пункт добавлен в пит-стоп',{type:'ok'});}
function setAddTab(kind){ui.addTab=kind;Render.add();}
function openAdd(kind){ui.editReturn=null;ui.completePlanId=null;if(kind==='expense')resetExpense();else if(kind==='fuel')resetFuel();else resetPlan();setAddTab(kind);Render.view('add');}
function cancelEdit(){var kind=ui.addTab;var ret=ui.editReturn||(kind==='fuel'?'fuel':kind==='plan'?'dashboard':'journal');
guardLeaveAdd().then(function(ok){if(!ok)return;
ui.completePlanId=null;
if(kind==='expense')resetExpense();else if(kind==='fuel')resetFuel();else resetPlan();
ui.editReturn=null;Render.view(ret);});}
/* ═══════════ АВТОКОМПЛИТ АЗС ═══════════ */
var sugIndex=-1;
function stationNames(){var s=new Set();fuelOf(curCar()).forEach(function(e){if(e.fuelStation&&e.fuelStation.trim())s.add(e.fuelStation.trim());});return Array.from(s).sort();}
function renderSug(){var inp=$('fuelStation');var q=inp.value.trim().toLowerCase();var box=$('stationSug');sugIndex=-1;
if(!q){closeSug();return;}var names=stationNames().filter(function(n){return n.toLowerCase().indexOf(q)>=0&&n.toLowerCase()!==q;}).slice(0,6);
if(!names.length){closeSug();return;}
fill(box,names.map(function(n){return h('button',{type:'button','class':'sug-item','data-action':'station-pick','data-name':n},ic('map-pin'),h('span',{text:n}));}));
box.classList.add('open');icons();}
function closeSug(){var b=$('stationSug');if(b)b.classList.remove('open');sugIndex=-1;}
function moveSug(dir){var items=$('stationSug').querySelectorAll('.sug-item');if(!items.length)return;sugIndex=(sugIndex+dir+items.length)%items.length;items.forEach(function(it,i){it.classList.toggle('hot',i===sugIndex);});}
