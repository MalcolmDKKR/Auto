'use strict';
/* ═══════════ РОУТЕР ═══════════ */
function inputFocused(){var a=document.activeElement;return!!a&&(['INPUT','TEXTAREA','SELECT'].indexOf(a.tagName)>=0||a.isContentEditable===true);}
var filterTimer=null;
function queueJournal(){clearTimeout(filterTimer);filterTimer=setTimeout(function(){if(ui.tab==='journal')Render.journal();UIStore.save();},150);}
function focusables(panel){var f=panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
return Array.prototype.filter.call(f,function(el){return el.offsetWidth>0||el.offsetHeight>0||el===document.activeElement;});}
function handleClick(e){
var target=e.target instanceof Element?e.target:null;if(!target)return;
if(!target.closest('#stationWrap'))closeSug();
var t=target.closest('[data-action]');if(!t||t.disabled)return;
var a=t.getAttribute('data-action'),id=t.getAttribute('data-id');
var isRoot=t.getAttribute('data-root')==='1';
switch(a){
case'nav':go(t.getAttribute('data-tab'));break;
case'add':{var kind=t.getAttribute('data-kind')||'expense';guardLeaveAdd().then(function(ok){if(ok)openAdd(kind);});break;}
case'addtab':setAddTab(t.getAttribute('data-kind'));break;
case'theme':toggleTheme();break;
case'views':openViews();break;
case'garage':Modal.open({title:'Гараж',iconName:'car',body:h('div',{'class':'pick-list'},
appData.cars.map(function(c){return h('button',{'class':'pick-row','data-modal':'car:'+c.id},ic('car'),h('span',{'class':'grow trunc',text:c.profile.model||'Без названия'}),c.id===appData.currentCarId?h('span',{'class':'badge accent',text:'текущий'}):h('span',{'class':'dim',style:'font-size:11px',text:c.expenses.length+' зап.'}));}),
h('button',{'class':'pick-row','data-modal':'car-new',style:'color:var(--cyanInk)'},ic('plus'),h('span',{text:'Добавить автомобиль'}))),
actions:[{label:'Закрыть',key:'cancel'}]}).then(function(v){if(!v)return;if(v==='car-new')addCar();else if(v.indexOf('car:')===0)switchCar(v.slice(4));});break;
case'sync':{
if(!SB.configured()){go('settings');Toast.show('Подключите Supabase: URL проекта и anon-ключ',{type:'info'});break;}
if(!Auth.user){Auth.showGate();break;}
Modal.open({title:'Облачная синхронизация',iconName:'cloud',body:h('div',{'class':'stack',style:'gap:12px'},
h('p',{'class':'modal-text',text:Sync.pending?'Есть неотправленные изменения — они уйдут автоматически или по кнопке «В облако».':'Аккаунт: '+Auth.user.email+'. Отправка происходит только после изменений данных.'}),
h('div',{'class':'frow'},h('button',{'class':'btn btn-primary grow','data-modal':'sync-up'},ic('upload-cloud'),'В облако'),h('button',{'class':'btn btn-ghost grow','data-modal':'sync-down'},ic('download-cloud'),'Из облака')),
h('button',{'class':'btn btn-ghost btn-sm','data-modal':'sync-settings',style:'width:100%'},ic('settings'),'Открыть настройки синхронизации')),
actions:[{label:'Закрыть',key:'cancel'}]}).then(function(v){if(v==='sync-up')Sync.up();else if(v==='sync-down')Sync.down();else if(v==='sync-settings')go('settings');});break;}
case'auth-open':Auth.showGate();break;
case'signout':Auth.signOut();break;
case'sb-connect':{var url=$('sbUrl').value.trim(),key=$('sbKey').value.trim();
if(!url||!key){Toast.show('Заполните URL проекта и anon-ключ',{type:'err'});break;}
if(!/^https:\/\/.+/.test(url)){Toast.show('URL должен начинаться с https://',{type:'err'});break;}
if(!window.supabase){Toast.show('Библиотека Supabase не загрузилась — проверьте сеть',{type:'err'});break;}
if(SB.setConfig(url,key)){Auth.rebind();Sync.init();Toast.show('Supabase подключён',{type:'ok'});Auth.showGate();}
else Toast.show('Не удалось создать клиент Supabase — проверьте URL и ключ',{type:'err'});
break;}
case'spark-tip':sparkSelect(t.getAttribute('data-key'));break;
case'tl-mode':ui.timelineMode=t.getAttribute('data-mode');UIStore.save();Render.dashboard();break;
case'st-mode':ui.stationMode=t.getAttribute('data-mode');UIStore.save();Render.fuel();break;
case'legend-cat':ui.filters.category=t.getAttribute('data-cat');UIStore.save();go('journal');break;
case'filters':ui.filtersOpen=!ui.filtersOpen;$('filtersPanel').classList.toggle('open',ui.filtersOpen);$('filtersBtn').setAttribute('aria-expanded',ui.filtersOpen?'true':'false');break;
case'freset':resetFilters();break;
case'fchip':clearFilterKey(t.getAttribute('data-key'));syncFilterInputs();Render.journal();UIStore.save();break;
case'search-x':ui.filters.q='';syncFilterInputs();Render.journal();UIStore.save();$('fSearch').focus();break;
case'selmode':ui.selectMode=!ui.selectMode;if(!ui.selectMode)ui.selection.clear();t.setAttribute('aria-pressed',ui.selectMode?'true':'false');Render.journal();break;
case'selall':filtered().forEach(function(x){ui.selection.add(x.id);});Render.journal();break;
case'selclear':clearSelection();break;
case'bulk-cat':bulkCategory();break;
case'bulk-dup':bulkDuplicate();break;
case'bulk-del':bulkDelete();break;
case'expand':toggleBreakdown(id);break;
case'open':Drawer.open(id);break;
case'edit-exp':editExpense(id);break;
case'edit-fuel':editFuel(id);break;
case'edit-plan':editPlan(id);break;
case'dup':dupExpense(id);break;
case'del-exp':delExpense(id);break;
case'del-fuel':delFuel(id);break;
case'del-mil':delMileage(id);break;
case'del-plan':delPlan(id);break;
case'plan-complete':completePlan(id);break;
case'plan-snooze':snoozePlan(id);break;
case'season-more':{var pc=$('plansCard');if(pc&&!pc.hidden)pc.scrollIntoView({behavior:reducedMotion()?'auto':'smooth',block:'start'});else go('settings');break;}
case'fuel-ok':setFuelVerdict(id,'ok');break;
case'fuel-gap':setFuelVerdict(id,'gap');break;
case'fuel-verdict-clear':setFuelVerdict(id,'');break;
case'quick-exp':applyQuickExpense(parseInt(t.getAttribute('data-idx')));break;
case'doc-add':openDocEditor('',isRoot);break;
case'doc-edit':openDocEditor(id,isRoot);break;
case'doc-del':delDoc(id,isRoot);break;
case'doc-renew':renewDoc(id,isRoot);break;
case'tire-add':openTireEditor('');break;
case'tire-edit':openTireEditor(id);break;
case'tire-del':delTire(id);break;
case'swap-add':openSwapModal(t.getAttribute('data-set')||'');break;
case'swap-del':delSwap(id);break;
case'snap-now':snapNow();break;
case'snap-restore':restoreSnap(t.getAttribute('data-key'));break;
case'snap-download':downloadSnap(t.getAttribute('data-key'));break;
case'edit-unit':editUnit(id);break;
case'unit-cancel':resetUnitForm();$('uType').focus();break;
case'del-unit':delUnit(id);break;
case'del-cat':delCategory(id);break;
case'plan-move':movePlan(id,parseInt(t.getAttribute('data-dir')));break;
case'item-add':addItemRow();break;
case'item-del':{var row=t.closest('.item-row');if(row&&row.parentNode)row.parentNode.removeChild(row);calcExpTotal();updateDirtyBadge();break;}
case'cancel-edit':cancelEdit();break;
case'car-add':addCar();break;
case'car-switch':switchCar(id);break;
case'car-del':delCar(id);break;
case'cat-add':addCategory();break;
case'export':exportJSON();break;
case'import':$('importFile').click();break;
case'demo-add':addDemoCar();break;
case'clear-all':clearAll();break;
case'clear-cloud':clearCloud();break;
case'sync-up':Sync.up();break;
case'sync-down':Sync.down();break;
case'sync-reset':Sync.reset();break;
case'station-pick':$('fuelStation').value=t.getAttribute('data-name');closeSug();updateDirtyBadge();break;
case'drawer-x':Drawer.close();break;
case'install':PWA.install();break;
case'pwa-update':PWA.applyUpdate();break;
case'pwa-check':PWA.checkUpdate();break;
case'pwa-diag':PWA.diagnose();break;
}}
function handleChange(e){var t=e.target.closest('[data-change]');if(!t)return;var c=t.getAttribute('data-change'),id=t.getAttribute('data-id');
switch(c){
case'f-cat':ui.filters.category=t.value;Render.journal();UIStore.save();break;
case'f-sort':ui.sort=t.value;Render.journal();UIStore.save();break;
case'f-date-from':ui.filters.dateFrom=t.value;Render.journal();UIStore.save();break;
case'f-date-to':ui.filters.dateTo=t.value;Render.journal();UIStore.save();break;
case'plan-kind':syncPlanForm();break;
case'plan-season-preset':syncPlanForm();break;
case'sel-row':if(t.checked)ui.selection.add(id);else ui.selection.delete(id);
{var row=t.closest('tr[data-id],.rowcard[data-id]');if(row)row.classList.toggle('selected',t.checked);}
updateBulk();break;
case'sel-head':if(t.checked)filtered().forEach(function(x){ui.selection.add(x.id);});
else filtered().forEach(function(x){ui.selection.delete(x.id);});
Render.journal();break;
case'cat-name':{var car=curCar();var cat=car.categories.find(function(x){return x.id===id;});if(!cat)break;
var v=t.value.trim();
if(!v){t.value=cat.name;Toast.show('Название категории не может быть пустым',{type:'err'});break;}
if(car.categories.some(function(x){return x.id!==id&&x.name.toLowerCase()===v.toLowerCase();})){t.value=cat.name;Toast.show('Категория «'+v+'» уже есть',{type:'err'});break;}
if(v!==cat.name){cat.name=v;saveState();Toast.show('Название категории обновлено',{type:'ok'});}
t.value=cat.name;break;}
case'cat-color':{var car2=curCar();var cat2=car2.categories.find(function(x){return x.id===id;});if(cat2){cat2.color=t.value;saveState();}break;}
case'import-file':importJSON(t);break;
}
updateDirtyBadge();}
function handleInput(e){if(ui.composing)return;var t=e.target;
if(t.classList&&t.classList.contains('item-cost')){calcExpTotal();updateDirtyBadge();return;}
if(t.classList&&(t.classList.contains('item-name')||t.classList.contains('item-type'))){updateDirtyBadge();return;}
var key=t.getAttribute?t.getAttribute('data-input'):null;
if(!key){if(t.closest&&t.closest('#expenseForm,#fuelForm,#planForm'))updateDirtyBadge();return;}
switch(key){
case'f-q':ui.filters.q=t.value;$('fSearchClear').hidden=!t.value;queueJournal();break;
case'f-amt-min':ui.filters.amtMin=t.value;queueJournal();break;
case'f-amt-max':ui.filters.amtMax=t.value;queueJournal();break;
case'f-odo-min':ui.filters.odoMin=t.value;queueJournal();break;
case'f-odo-max':ui.filters.odoMax=t.value;queueJournal();break;
case'fuel-liters':case'fuel-price':calcFuelTotal();updateDirtyBadge();break;
case'station':renderSug();updateDirtyBadge();break;
}}
function initRouter(){
document.addEventListener('compositionstart',function(){ui.composing=true;});
document.addEventListener('compositionend',function(e){ui.composing=false;try{handleInput(e);}catch(err){console.error(err);}});
document.addEventListener('click',function(e){try{handleClick(e);}catch(err){console.error(err);Toast.show('Сбой интерфейса: '+err.message,{type:'err'});}});
document.addEventListener('change',function(e){try{handleChange(e);}catch(err){console.error(err);Toast.show('Сбой интерфейса: '+err.message,{type:'err'});}});
document.addEventListener('input',function(e){try{handleInput(e);}catch(err){console.error(err);}});
document.addEventListener('keydown',function(e){
if(e.key==='Escape'){if(Modal.isOpen())Modal.close(null);else if(ui.drawerId)Drawer.close();else if($('stationSug').classList.contains('open'))closeSug();else if(!$('authGate').hidden){return;}else if(ui.tab==='settings'&&$('uId').value){resetUnitForm();$('uType').focus();}else if(ui.selectMode)clearSelection();return;}
if(e.key==='Tab'){var panel=Modal.isOpen()?$('modalPanel'):(ui.drawerId?$('drawerPanel'):(!$('authGate').hidden?$('authPanel'):null));
if(panel){var list=focusables(panel);
if(list.length){var first=list[0],last=list[list.length-1];
if(!panel.contains(document.activeElement)){e.preventDefault();first.focus();}
else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
return;}
if(e.ctrlKey||e.metaKey||e.altKey)return;
if(ui.composing||inputFocused())return;
if(!$('authGate').hidden)return;
if(e.key==='Enter'||e.key===' '){var el=document.activeElement;
if(el&&(el.tagName==='TD'||el.classList.contains('rc-main'))&&el.getAttribute('data-action')==='open'){e.preventDefault();Drawer.open(el.getAttribute('data-id'));return;}}
if(e.key==='/'){e.preventDefault();if(ui.tab!=='journal'){go('journal').then(function(ok){if(ok&&ui.tab==='journal')$('fSearch').focus();});}else $('fSearch').focus();}
else if(e.key==='n'||e.key==='т'){e.preventDefault();guardLeaveAdd().then(function(ok){if(ok)openAdd('expense');});}});
$('fuelStation').addEventListener('keydown',function(e){var open=$('stationSug').classList.contains('open');
if(e.key==='ArrowDown'&&open){e.preventDefault();moveSug(1);}
else if(e.key==='ArrowUp'&&open){e.preventDefault();moveSug(-1);}
else if(e.key==='Enter'&&open&&sugIndex>=0){e.preventDefault();var it=$('stationSug').querySelectorAll('.sug-item')[sugIndex];if(it){$('fuelStation').value=it.getAttribute('data-name');closeSug();updateDirtyBadge();}}});
$('expenseForm').addEventListener('submit',onExpenseSubmit);
$('fuelForm').addEventListener('submit',onFuelSubmit);
$('planForm').addEventListener('submit',onPlanSubmit);
$('mileageForm').addEventListener('submit',function(e){e.preventDefault();var date=$('mDate').value,val=parseInt($('mValue').value)||0;
if(!isISO(date)||val<=0){Toast.show('Укажите дату и пробег больше нуля',{type:'err'});return;}
var car=curCar();
confirmOdo(car,date,val,null).then(function(ok){
if(!ok){$('mValue').focus();return;}
addMileageLog(car,date,val);saveState();$('mValue').value='';$('mDate').value=todayISO();Render.mileage();Toast.show('Пробег зафиксирован',{type:'ok'});});});
$('profileForm').addEventListener('submit',function(e){e.preventDefault();var car=curCar();
car.profile={model:$('pModel').value.trim(),year:$('pYear').value.trim(),vin:$('pVin').value.trim().toUpperCase(),initialMileage:parseInt($('pOdo').value)||0,initialCost:parseInt($('pCost').value)||0};
saveState();Render.header();Toast.show('Профиль сохранён',{type:'ok'});});
$('unitForm').addEventListener('submit',function(e){e.preventDefault();var car=curCar();
var type=$('uType').value.trim(),name=$('uName').value.trim(),specs=$('uSpecs').value.trim();
if(!type&&!name&&!specs){Toast.show('Заполните хотя бы одно поле',{type:'err'});return;}
var id=$('uId').value;
if(id){
var u=car.units.find(function(x){return x.id===id;});
if(!u){resetUnitForm();Toast.show('Агрегат не найден — форма очищена',{type:'err'});return;}
if(u.type===type&&u.name===name&&u.specs===specs){resetUnitForm();Toast.show('Изменений нет',{type:'info'});return;}
Undo.commit('Агрегат «'+(name||type)+'» обновлён');
u.type=type;u.name=name;u.specs=specs;saveState();resetUnitForm();
var row=updateUnitRow(id);
if(row){var b=row.querySelector('[data-action="edit-unit"]');if(b)b.focus();}
return;}
car.units.push({id:uid(),type:type,name:name,specs:specs});saveState();resetUnitForm();Render.settings();Toast.show('Агрегат добавлен',{type:'ok'});$('uType').focus();});
var legend=$('catLegend');
legend.addEventListener('pointerover',function(e){var row=e.target.closest('[data-index]');var c=Charts.map.cat;if(!row||!c)return;var i=+row.getAttribute('data-index');
try{c.setActiveElements([{datasetIndex:0,index:i}]);c.tooltip.setActiveElements([{datasetIndex:0,index:i}],{x:0,y:0});c.update('none');}catch(err){}});
legend.addEventListener('pointerout',function(){var c=Charts.map.cat;if(!c)return;try{c.setActiveElements([]);c.tooltip.setActiveElements([],{x:0,y:0});c.update('none');}catch(err){}});
var spark=$('heroSpark');
spark.addEventListener('pointerover',function(e){var b=e.target.closest('.spark-bar');if(b)sparkSelect(b.getAttribute('data-key'));});
spark.addEventListener('focusin',function(e){var b=e.target.closest('.spark-bar');if(b)sparkSelect(b.getAttribute('data-key'));});
var dragId=null;var pl=$('plansList');
pl.addEventListener('dragstart',function(e){var row=e.target.closest('.plan-row');if(!row)return;dragId=row.getAttribute('data-id');row.classList.add('dragging');e.dataTransfer.effectAllowed='move';});
pl.addEventListener('dragover',function(e){e.preventDefault();var row=e.target.closest('.plan-row');pl.querySelectorAll('.drag-over').forEach(function(r){r.classList.remove('drag-over');});if(row&&row.getAttribute('data-id')!==dragId)row.classList.add('drag-over');});
pl.addEventListener('drop',function(e){e.preventDefault();var row=e.target.closest('.plan-row');if(!row||!dragId)return;var car=curCar();
var from=car.plans.findIndex(function(p){return p.id===dragId;}),to=car.plans.findIndex(function(p){return p.id===row.getAttribute('data-id');});
if(from>=0&&to>=0&&from!==to){var p=car.plans.splice(from,1)[0];car.plans.splice(to,0,p);saveState();Render.dashboard();}});
pl.addEventListener('dragend',function(){dragId=null;pl.querySelectorAll('.dragging,.drag-over').forEach(function(r){r.classList.remove('dragging');r.classList.remove('drag-over');});});
onMQ(mqDesktop,function(){Render.view(ui.tab);});
window.addEventListener('online',function(){Sync.refreshChip();Toast.show('Сеть восстановлена',{type:'info'});Sync.flush();});
window.addEventListener('offline',function(){Sync.chip('offline');});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')Sync.flush(true);});
window.addEventListener('pagehide',function(){Sync.flush(true);});
window.addEventListener('beforeunload',function(e){Sync.flush(true);
if(ui.tab==='add'&&isFormDirty()){e.preventDefault();e.returnValue='';return'';}});
}
