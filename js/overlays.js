'use strict';
/* ═══════════ TOAST / UNDO ═══════════ */
var Toast={show:function(msg,opts){opts=opts||{};var type=opts.type||'ok',duration=opts.duration||5200,action=opts.action;
var root=$('toastRoot');
var t=h('div',{'class':'toast t-'+type},ic(type==='err'?'alert-triangle':type==='info'?'info':'check-circle'),h('div',{'class':'toast-msg',text:msg}),action?h('button',{'class':'toast-act',text:action.label}):null,h('button',{'class':'toast-x','aria-label':'Закрыть'},ic('x')),h('span',{'class':'toast-bar',style:'animation-duration:'+duration+'ms'}));
var dead=false;var tm=setTimeout(kill,duration);
function kill(){if(dead)return;dead=true;clearTimeout(tm);t.classList.add('out');setTimeout(function(){if(t.parentNode)t.parentNode.removeChild(t);},320);}
t.querySelector('.toast-x').addEventListener('click',kill);
if(action)t.querySelector('.toast-act').addEventListener('click',function(){action.fn();kill();});
root.append(t);while(root.children.length>4)root.removeChild(root.firstChild);icons();}};
var Undo={snap:null,rev:0,
commit:function(label){this.snap=StateSerializer.serialize(appData);StorageManager.snapshot();var self=this,snap=this.snap,mark=this.rev;
Toast.show(label,{type:'info',duration:8000,action:{label:'Отменить',fn:function(){if(!self.snap)return;
if(self.snap!==snap||self.rev>mark+1){Toast.show('Отменить уже нельзя: после этого были другие изменения',{type:'info'});return;}
appData=StateSerializer.deserialize(snap);self.snap=null;ui.selection.clear();ui.expanded.clear();ui.selectMode=false;ui.completePlanId=null;saveState();Render.all();Toast.show('Действие отменено',{type:'ok'});}}});}
};
/* ═══════════ MODAL ═══════════ */
var Modal={_res:null,_focus:null,
open:function(o){var self=this;
if(this._res){var prev=this._res;this._res=null;prev(null);}
return new Promise(function(res){self._res=res;if(!self._focus)self._focus=document.activeElement;
fill($('modalTitle'),o.iconName?ic(o.iconName):null,document.createTextNode(o.title));
fill($('modalBody'),o.body);
fill($('modalActions'),(o.actions||[]).map(function(a){return h('button',{'class':'btn '+(a.kind||'btn-ghost'),'data-modal':a.key,text:a.label});}));
$('modalPanel').classList.toggle('danger',!!o.danger);$('modalRoot').classList.add('open');setLock('modal',true);syncInert();icons();
requestAnimationFrame(function(){var f=$('modalBody').querySelector('[autofocus]')||$('modalActions').querySelector('button');if(f)f.focus();});});},
close:function(val){if(!this._res)return;var r=this._res;this._res=null;$('modalRoot').classList.remove('open');setLock('modal',false);syncInert();
var f=this._focus;this._focus=null;if(f&&f.focus&&document.contains(f))f.focus();r(val);},
isOpen:function(){return!!this._res;},
confirm:function(msg,o){o=o||{};return this.open({title:o.title||'Подтверждение',iconName:o.iconName||(o.danger?'alert-triangle':'info'),danger:!!o.danger,body:h('p',{'class':'modal-text',text:msg}),actions:[{label:'Отмена',key:'cancel'},{label:o.ok||'Подтвердить',key:'ok',kind:o.danger?'btn-solid-danger':'btn-primary'}]}).then(function(v){return v==='ok';});},
prompt:function(label,o){o=o||{};var inp=h('input',{'class':'field',type:'text',value:o.value||'',placeholder:o.placeholder||'',autofocus:true});
inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();Modal.close('ok');}});
return this.open({title:o.title||'Новая запись',body:h('div',{'class':'modal-field'},h('label',{'class':'lbl',text:label}),inp),actions:[{label:'Отмена',key:'cancel'},{label:o.ok||'Сохранить',key:'ok',kind:'btn-primary'}]}).then(function(v){return v==='ok'?(inp.value.trim()||null):null;});},
pickCategory:function(o){o=o||{};var car=curCar();var list=h('div',{'class':'pick-list'},car.categories.map(function(c){return h('button',{'class':'pick-row','data-modal':'cat:'+c.id},dotEl(c.color),h('span',{text:c.name}));}));
return this.open({title:o.title||'Выберите категорию',iconName:'tag',body:list,actions:[{label:'Отмена',key:'cancel'}]}).then(function(v){return v&&v.indexOf('cat:')===0?v.slice(4):null;});}
};
$('modalRoot').addEventListener('click',function(e){if(e.target===$('modalRoot')){Modal.close(null);return;}var b=e.target.closest('[data-modal]');if(!b)return;var k=b.getAttribute('data-modal');Modal.close(k==='cancel'?null:k);});
/* ═══════════ DRAWER ═══════════ */
var Drawer={_focus:null,
open:function(id){var car=curCar();var e=car.expenses.find(function(x){return x.id===id;});if(!e)return;
if(!ui.drawerId)this._focus=document.activeElement;
ui.drawerId=id;var cat=catOf(car,e.category);
var facts=h('div',{'class':'fgrid',style:'margin:14px 0'},
h('div',{},h('span',{'class':'lbl',text:'Дата'}),h('div',{'class':'mono',style:'font-weight:700',text:fmtD(e.date)})),
h('div',{},h('span',{'class':'lbl',text:'Пробег'}),h('div',{'class':'mono',style:'font-weight:700',text:e.mileage==null?'—':fmtN(e.mileage)+' км'})));
var rows=(e.items||[]).map(function(i){var meta=STRUCT.find(function(s){return s.k===(i.type||guessType(i.name));})||STRUCT[0];return h('div',{'class':'bd-row'},ic(meta.icon),h('span',{'class':'grow trunc',text:i.name}),h('b',{text:fmtM(i.cost)}));});
if(!rows.length)rows=[h('div',{'class':'bd-row'},ic('info'),h('span',{'class':'grow',text:'Разбивка не указана'}),h('b',{text:fmtM(e.totalCost)}))];
var fuelFacts=null;
if(e.isFuel){
var consText;
if(e.fuelGap||e.fuelVerdict==='gap')consText='пропуск — цепочка сброшена';
else if(e.fuelFull===false)consText='частичная — литры в следующем сегменте';
else if(e.fuelConsumption==null)consText='первая полная заправка';
else consText=num(e.fuelConsumption).toFixed(1)+' л/100км'+(e.fuelSuspect?' · выброс, вне среднего':'');
var fRows=[
h('div',{'class':'bd-row'},ic('map-pin'),h('span',{'class':'grow',text:'АЗС'}),h('b',{text:e.fuelStation||'—'})),
h('div',{'class':'bd-row'},ic('fuel'),h('span',{'class':'grow',text:'Объём'}),h('b',{text:num(e.fuelLiters).toFixed(2)+' л'})),
h('div',{'class':'bd-row'},ic('banknote'),h('span',{'class':'grow',text:'Цена за литр'}),h('b',{text:fmtM(e.fuelPrice)})),
h('div',{'class':'bd-row'},ic('droplet'),h('span',{'class':'grow',text:'Бак'}),h('b',{text:e.fuelFull===false?'частичный':'до полного'})),
h('div',{'class':'bd-row'},ic('activity'),h('span',{'class':'grow',text:'Расход'}),h('b',{text:consText}))];
if(num(e.fuelSegKm)>0)fRows.push(h('div',{'class':'bd-row'},ic('route'),h('span',{'class':'grow',text:'Сегмент'}),h('b',{text:fmtN(e.fuelSegKm)+' км · '+num(e.fuelSegLiters).toFixed(1)+' л'})));
var verdict=null;
if(e.fuelConsumption!=null&&e.fuelSuspect){
verdict=h('div',{'class':'verdict-row'},
h('button',{'class':'btn btn-soft btn-sm','data-action':'fuel-ok','data-id':e.id},ic('check'),'Это нормально'),
h('button',{'class':'btn btn-danger btn-sm','data-action':'fuel-gap','data-id':e.id},ic('circle-slash'),'Был пропуск'));
}else if(e.fuelVerdict==='ok'||e.fuelVerdict==='gap'){
verdict=h('div',{'class':'verdict-row'},
h('span',{'class':'badge '+(e.fuelVerdict==='ok'?'ok':'warn'),text:e.fuelVerdict==='ok'?'Оценено: норма':'Оценено: пропуск'}),
h('button',{'class':'btn btn-ghost btn-sm','data-action':'fuel-verdict-clear','data-id':e.id},ic('rotate-ccw'),'Сбросить оценку'));
}
fuelFacts=h('div',{},h('div',{'class':'breakdown',style:'margin-top:10px'},fRows),verdict);
}
fill($('drawerBody'),
h('div',{style:'display:flex;align-items:flex-start;gap:10px'},
h('div',{'class':'grow'},chipEl(cat),h('h2',{id:'drawerTitle',style:'font-family:var(--font-d);font-size:16px;font-weight:700;margin-top:9px;line-height:1.35',text:e.description||'Без описания'})),
h('button',{'class':'icon-btn','data-action':'drawer-x','aria-label':'Закрыть'},ic('x'))),
facts,
h('span',{'class':'lbl',text:'Разбивка'}),h('div',{'class':'breakdown'},rows),fuelFacts,
h('div',{style:'display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px dashed var(--line2)'},h('span',{'class':'lbl',style:'margin:0',text:'Итого'}),h('span',{'class':'mono',style:'font-size:24px;font-weight:700;color:var(--cyanInk)',text:fmtM(e.totalCost)})),
h('div',{'class':'form-actions'},
h('button',{'class':'btn btn-primary','data-action':e.isFuel?'edit-fuel':'edit-exp','data-id':e.id},ic('pencil'),'Изменить'),
h('button',{'class':'btn btn-ghost','data-action':'dup','data-id':e.id},ic('copy'),'Дубль'),
h('button',{'class':'btn btn-danger','data-action':e.isFuel?'del-fuel':'del-exp','data-id':e.id},ic('trash-2'),'Удалить')));
$('drawerPanel').setAttribute('aria-labelledby','drawerTitle');
$('drawerRoot').classList.add('open');setLock('drawer',true);syncInert();icons();
requestAnimationFrame(function(){var b=$('drawerBody').querySelector('button');if(b)b.focus();});},
close:function(){if(!ui.drawerId)return;ui.drawerId=null;$('drawerRoot').classList.remove('open');setLock('drawer',false);syncInert();
var f=this._focus;this._focus=null;if(f&&f.focus&&document.contains(f))f.focus();}
};
$('drawerRoot').addEventListener('click',function(e){if(e.target===$('drawerRoot'))Drawer.close();});
