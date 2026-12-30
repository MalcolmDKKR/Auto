'use strict';
/* ═══════════ ФИЛЬТРЫ / ВИДЫ / ВЫДЕЛЕНИЕ ═══════════ */
function catSig(car){return car.categories.map(function(c){return c.id+':'+c.name+':'+c.color;}).join('|');}
function fillFilterCats(){var sel=$('fCategory');var car=curCar();var sig=catSig(car);
if(sel.getAttribute('data-sig')!==sig){sel.setAttribute('data-sig',sig);fill(sel,h('option',{value:'all',text:'Все категории'}),car.categories.map(function(c){return h('option',{value:c.id,text:c.name});}));}
if(!car.categories.some(function(c){return c.id===ui.filters.category;})&&ui.filters.category!=='all')ui.filters.category='all';
sel.value=ui.filters.category;}
function fillExpCats(){var sel=$('expCategory');var car=curCar();var sig=catSig(car);var prev=sel.value;
if(sel.getAttribute('data-sig')!==sig){sel.setAttribute('data-sig',sig);fill(sel,car.categories.map(function(c){return h('option',{value:c.id,text:c.name});}));}
if(prev&&car.categories.some(function(c){return c.id===prev;}))sel.value=prev;}
function syncFilterInputs(){$('fSearch').value=ui.filters.q;$('fSearchClear').hidden=!ui.filters.q;$('fCategory').value=ui.filters.category;$('fSort').value=ui.sort;
$('fDateFrom').value=ui.filters.dateFrom;$('fDateTo').value=ui.filters.dateTo;$('fAmtMin').value=ui.filters.amtMin;$('fAmtMax').value=ui.filters.amtMax;$('fOdoMin').value=ui.filters.odoMin;$('fOdoMax').value=ui.filters.odoMax;}
function renderChips(){var f=ui.filters;var chips=[];var car=curCar();
if(f.category!=='all')chips.push(['category',catOf(car,f.category).name]);
if(f.q)chips.push(['q','«'+f.q+'»']);
if(f.dateFrom||f.dateTo)chips.push(['date',(f.dateFrom?fmtDs(f.dateFrom):'…')+' — '+(f.dateTo?fmtDs(f.dateTo):'…')]);
if(f.amtMin||f.amtMax)chips.push(['amt',(f.amtMin||'0')+' — '+(f.amtMax||'∞')+' ₽']);
if(f.odoMin||f.odoMax)chips.push(['odo',(f.odoMin||'0')+' — '+(f.odoMax||'∞')+' км']);
fill($('filterChips'),chips.map(function(c){return h('span',{'class':'fchip'},document.createTextNode(c[1]),h('button',{'data-action':'fchip','data-key':c[0],'aria-label':'Убрать фильтр'},ic('x')));}));}
function clearFilterKey(k){var f=ui.filters;if(k==='category')f.category='all';else if(k==='q')f.q='';else if(k==='date'){f.dateFrom='';f.dateTo='';}else if(k==='amt'){f.amtMin='';f.amtMax='';}else if(k==='odo'){f.odoMin='';f.odoMax='';}}
function resetFilters(){ui.filters={category:'all',q:'',dateFrom:'',dateTo:'',amtMin:'',amtMax:'',odoMin:'',odoMax:''};syncFilterInputs();Render.journal();UIStore.save();}
function openViews(){
var box=h('div',{'class':'stack',style:'gap:12px'});
function paint(){
var nameRow=h('div',{'class':'frow',style:'flex-wrap:nowrap'},h('input',{'class':'field grow',type:'text',placeholder:'Название вида, например «Ремонт за год»',id:'viewName','aria-label':'Название вида'}),h('button',{'class':'btn btn-soft btn-sm',type:'button',style:'flex:none'},ic('save'),'Сохранить'));
nameRow.querySelector('button').addEventListener('click',function(){var inp=$('viewName');var n=inp.value.trim();if(!n){Toast.show('Введите название вида',{type:'err'});return;}
if(ViewsStore.list.some(function(v){return v.name.toLowerCase()===n.toLowerCase();})){Toast.show('Вид с таким названием уже есть',{type:'err'});return;}
ViewsStore.add(n);Toast.show('Вид «'+n+'» сохранён',{type:'ok'});paint();});
var list=ViewsStore.list.length?h('div',{'class':'pick-list'},ViewsStore.list.map(function(v){
var row=h('div',{'class':'pick-row',style:'cursor:default'},ic('bookmark'),h('span',{'class':'grow trunc',text:v.name}),
h('button',{'class':'btn btn-soft btn-sm','data-modal':'view:'+v.id,text:'Применить'}),
h('button',{'class':'btn-icon danger',type:'button','aria-label':'Удалить вид'},ic('trash-2')));
row.querySelector('.btn-icon').addEventListener('click',function(){ViewsStore.remove(v.id);paint();});
return row;})):h('p',{'class':'dim',style:'font-size:12.5px;text-align:center;padding:8px',text:'Сохранённых видов пока нет'});
fill(box,h('p',{'class':'modal-text',text:'Сохраните текущие фильтры и сортировку как вид, чтобы возвращаться к ним в один клик.'}),nameRow,list);
icons();}
paint();
return Modal.open({title:'Сохранённые виды',iconName:'bookmark',body:box,actions:[{label:'Закрыть',key:'cancel'}]}).then(function(v){if(v&&v.indexOf('view:')===0)ViewsStore.apply(v.slice(5));});
}
/* ═══════════ ВЫДЕЛЕНИЕ / BULK ═══════════ */
function updateBulk(){var vis=selectedVisible(),hidden=ui.selection.size-vis.length;
$('bulkBar').hidden=!(ui.tab==='journal'&&ui.selection.size>0);
updateSpecificNode('bulkCount',String(vis.length));
$('bulkHidden').hidden=hidden===0;updateSpecificNode('bulkHidden',hidden+' скрыто фильтром');
['bulkCat','bulkDup','bulkDel'].forEach(function(id){$(id).disabled=vis.length===0;});
document.body.classList.toggle('selecting',ui.selectMode);
var list=filtered();var head=$('selHead');if(head){var all=list.length>0&&list.every(function(e){return ui.selection.has(e.id);});head.checked=all;head.indeterminate=!all&&list.some(function(e){return ui.selection.has(e.id);});}}
function clearSelection(){ui.selection.clear();ui.selectMode=false;Render.journal();}
function bulkCategory(){var ids=selectedVisible();if(!ids.length)return;
Modal.pickCategory({title:'Категория для '+ids.length+' '+plural(ids.length,'записи','записей','записей')}).then(function(id){if(!id)return;var car=curCar();
Undo.commit('Категория изменена у '+ids.length+' '+plural(ids.length,'записи','записей','записей'));
var set=new Set(ids);car.expenses.forEach(function(e){if(set.has(e.id))e.category=id;});
ids.forEach(function(i){ui.selection.delete(i);});ui.selectMode=false;saveState();Render.journal();});}
function bulkDuplicate(){var ids=selectedVisible();if(!ids.length)return;var car=curCar();
Undo.commit('Дублировано '+ids.length+' '+plural(ids.length,'запись','записи','записей'));
var set=new Set(ids);car.expenses.filter(function(e){return set.has(e.id);}).forEach(function(e){var c=StateSerializer.deserialize(StateSerializer.serialize(e));c.id=uid();if(c.isFuel)c.fuelConsumption=null;car.expenses.push(c);});
recalcFuel(car);ui.selection.clear();ui.selectMode=false;saveState();Render.journal();}
function bulkDelete(){var ids=selectedVisible();if(!ids.length)return;var hidden=selectedHiddenCount();
Modal.confirm('Удалить '+ids.length+' '+plural(ids.length,'запись','записи','записей')+' из видимых?'+(hidden?' Скрытые фильтром ('+hidden+') останутся нетронутыми.':'')+' Действие можно отменить сразу после удаления.',{title:'Удалить выбранные',ok:'Удалить '+ids.length,danger:true}).then(function(ok){if(!ok)return;
var car=curCar();Undo.commit('Удалено '+ids.length+' '+plural(ids.length,'запись','записи','записей'));
var set=new Set(ids);var gone=car.expenses.filter(function(e){return set.has(e.id);});car.expenses=car.expenses.filter(function(e){return!set.has(e.id);});gone.forEach(function(e){dropMileageLog(car,e);});recalcFuel(car);
ids.forEach(function(i){ui.selection.delete(i);});ui.selectMode=false;saveState();Render.journal();});}
