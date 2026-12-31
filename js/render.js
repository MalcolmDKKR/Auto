'use strict';
/* ═══════════ ОДОМЕТР / СПАРКЛАЙН ═══════════ */
function renderOdo(el,val){var str=String(Math.max(0,Math.round(num(val)))).padStart(6,'0');
if(el.childElementCount!==str.length+1){var cells=[];for(var i=0;i<str.length;i++)cells.push(h('span',{'class':'odo-cell'+(i===str.length-1?' odo-last':'')},h('span',{text:str[i]})));cells.push(h('span',{'class':'odo-unit',text:'км'}));fill(el,cells);return;}
for(var j=0;j<str.length;j++){var cell=el.children[j],inner=cell.firstChild;if(inner.textContent!==str[j]){inner.textContent=str[j];cell.classList.remove('tick');void cell.offsetWidth;cell.classList.add('tick');}}}
var sparkBound=false;
function bindSpark(){if(sparkBound)return;var el=$('heroSpark');if(!el)return;sparkBound=true;
function pick(e){var t=e.target;return t&&t.closest?t.closest('.spark-bar'):null;}
el.addEventListener('click',function(e){var b=pick(e);if(!b)return;e.preventDefault();sparkSelect(b.getAttribute('data-key'));});
el.addEventListener('pointerover',function(e){if(e.pointerType==='touch')return;var b=pick(e);if(b)sparkSelect(b.getAttribute('data-key'));});
el.addEventListener('focusin',function(e){var b=pick(e);if(b)sparkSelect(b.getAttribute('data-key'));});}
function renderSpark(el,exp){bindSpark();var now=new Date();var buckets=[];for(var i=7;i>=0;i--){var d=new Date(now.getFullYear(),now.getMonth()-i,1);var k=d.getFullYear()+'-'+pad2(d.getMonth()+1);buckets.push({k:k,label:MONTHS[d.getMonth()]+' '+d.getFullYear(),v:0});}
exp.forEach(function(e){var b=buckets.find(function(x){return x.k===monthKey(e&&e.date);});if(b)b.v+=num(e.totalCost);});
var max=Math.max.apply(null,buckets.map(function(b){return b.v;}).concat([1]));
if(ui.sparkMonth&&!buckets.some(function(b){return b.k===ui.sparkMonth;}))ui.sparkMonth=null;
fill(el,buckets.map(function(b){var hot=ui.sparkMonth===b.k;
return h('button',{type:'button','class':'spark-bar'+(hot?' hot':''),'data-key':b.k,title:b.label+': '+fmtM0(b.v),'aria-label':b.label+': '+fmtM0(b.v),'aria-pressed':hot?'true':'false'},
h('span',{'class':'spark-fill'+(b.v===0?' zero':''),style:'height:'+(b.v===0?6:Math.max(10,(b.v/max)*100))+'%'}));}));
updateSparkRead();}
function sparkSelect(key){if(!key)return;ui.sparkMonth=key;
document.querySelectorAll('#heroSpark .spark-bar').forEach(function(b){var on=b.getAttribute('data-key')===key;b.classList.toggle('hot',on);b.setAttribute('aria-pressed',on?'true':'false');});
updateSparkRead();}
function updateSparkRead(){var el=$('sparkRead');if(!el)return;var k=ui.sparkMonth;
if(!k){fill(el,h('span',{'class':'dim',text:'Коснитесь столбца — покажем месяц и сумму'}));return;}
var p=k.split('-');var label=MONTHS[+p[1]-1]+' '+p[0];
var rows=curCar().expenses.filter(function(e){return monthKey(e&&e.date)===k;});
var sum=rows.reduce(function(s,e){return s+num(e.totalCost);},0);
fill(el,h('span',{'class':'spark-m',text:label}),document.createTextNode(' · '),h('b',{text:fmtM0(sum)}),h('span',{'class':'dim',text:' · '+rows.length+' '+plural(rows.length,'запись','записи','записей')}));}
function odoText(e){return e.mileage==null?'—':fmtN(e.mileage)+' км';}
/* ═══════════ РЕНДЕР ═══════════ */
var Render={
all:function(){this.header();this.view(ui.tab);updateBulk();},
header:function(){var car=curCar();if(!car)return;updateSpecificNode('plateModel',car.profile.model||'Без названия');updateSpecificNode('plateYear',car.profile.year||'');},
view:function(tab){if(!$('view-'+tab))tab='dashboard';
var sec=$('view-'+tab);var changed=ui.tab!==tab||!sec.classList.contains('active');
ui.tab=tab;UIStore.save();Drawer.close();closeSug();
if(changed){document.querySelectorAll('.view').forEach(function(v){v.classList.remove('active');});sec.classList.add('active');}
document.querySelectorAll('#topNav [data-tab],#bottomNav [data-tab],.hdr-tools [data-tab]').forEach(function(b){var on=b.getAttribute('data-tab')===tab;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
try{
if(tab==='dashboard')this.dashboard();else if(tab==='journal')this.journal();else if(tab==='fuel')this.fuel();else if(tab==='mileage')this.mileage();else if(tab==='add')this.add();else if(tab==='settings')this.settings();
}catch(err){console.error(err);Toast.show('Ошибка отрисовки раздела: '+err.message,{type:'err'});}
updateBulk();updateDirtyBadge();icons();if(changed)window.scrollTo(0,0);},
dashboard:function(){var car=curCar();var exp=car.expenses;var total=exp.reduce(function(s,e){return s+num(e.totalCost);},0);
var odo=carOdo(car),driven=Math.max(0,odo-num(car.profile.initialMileage));
var now=new Date(),mk=now.getFullYear()+'-'+pad2(now.getMonth()+1);
var prevD=new Date(now.getFullYear(),now.getMonth()-1,1),pk=prevD.getFullYear()+'-'+pad2(prevD.getMonth()+1);
var mSum=exp.filter(function(e){return monthKey(e.date)===mk;}).reduce(function(s,e){return s+num(e.totalCost);},0);
var pSum=exp.filter(function(e){return monthKey(e.date)===pk;}).reduce(function(s,e){return s+num(e.totalCost);},0);
var avg=avgMonth(exp);
updateSpecificNode('dashCarName',(car.profile.model||'Без названия')+(car.profile.year?' · '+car.profile.year:'')+' · '+exp.length+' '+plural(exp.length,'запись','записи','записей'));
countUp($('heroTotal'),total,fmtM0);
var hasStart=num(car.profile.initialMileage)>0;
countUp($('statKmCost'),hasStart&&driven>0?total/driven:0,function(v){return hasStart?v.toFixed(2)+THIN+'₽':'—';});
updateSpecificNode('statKmDetail',hasStart?'Пройдено '+fmtN(driven)+' км':'Укажите начальный пробег');
countUp($('statMonth'),mSum,fmtM0);countUp($('statAvg'),avg.avg,fmtM0);
updateSpecificNode('statAvgDetail','За '+avg.months+' '+plural(avg.months,'месяц','месяца','месяцев'));
var dEl=$('statMonthDelta');
if(pSum>0){var pct=((mSum-pSum)/pSum)*100;var up=pct>=0;fill(dEl,h('span',{'class':'delta '+(up?'up':'down')},ic(up?'arrow-up-right':'arrow-down-right'),document.createTextNode((up?'+':'')+pct.toFixed(0)+'% к прошлому')));}
else fill(dEl,h('span',{'class':'dim',text:'прошлый месяц: '+fmtM0(pSum)}));
renderOdo($('odoCluster'),odo);renderSpark($('heroSpark'),exp);
/* Сейчас в сезоне: топ-3, остальное — в пит-стоп */
var items=seasonItems(car);
$('seasonCard').hidden=!items.length;
$('seasonBadge').hidden=!items.length;
if(items.length){updateSpecificNode('seasonBadge',String(items.length));
fill($('seasonList'),items.slice(0,3).map(seasonRowNode));
$('seasonMore').hidden=items.length<=3;
if(items.length>3)updateSpecificNode('seasonMore','Ещё '+(items.length-3)+' → пит-стоп и документы');}
var plans=car.plans;$('plansCard').hidden=!plans.length;
if(plans.length){updateSpecificNode('plansTotal',fmtM0(plans.reduce(function(s,p){return s+num(p.cost);},0)));
fill($('plansList'),plans.map(function(p,i){var st=planStatus(car,p);
var metaCls='plan-meta'+(st.code==='due'?' status-due':st.code==='soon'?' status-soon':st.code==='season'?' status-season':'');
var muted=p.kind!=='once'&&(st.code==='disabled'||st.code==='snoozed');
return h('div',{'class':'plan-row'+(muted?' muted':''),'data-id':p.id,draggable:isDesktop()},
h('span',{'class':'grip'},ic('grip-vertical')),
h('div',{'class':'grow'},
h('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'},h('span',{style:'font-weight:600;font-size:13.5px',text:p.title}),h('span',{'class':'badge'+(p.kind==='once'?'':' accent'),text:PLAN_KINDS[p.kind]||'Разовый'})),
p.kind!=='once'?h('div',{'class':metaCls,text:st.text}):null,
p.description?h('div',{'class':'mini-det',text:p.description}):null),
h('span',{'class':'plan-cost',text:num(p.cost)?fmtM0(p.cost):'—'}),
h('div',{'class':'acts'},
h('button',{'class':'btn-icon green','data-action':'plan-complete','data-id':p.id,'aria-label':'Выполнено → в журнал',title:'Выполнено → в журнал'},ic('check')),
h('button',{'class':'btn-icon','data-action':'plan-move','data-id':p.id,'data-dir':'-1','aria-label':'Переместить выше',title:'Выше',disabled:i===0},ic('chevron-up')),
h('button',{'class':'btn-icon','data-action':'plan-move','data-id':p.id,'data-dir':'1','aria-label':'Переместить ниже',title:'Ниже',disabled:i===plans.length-1},ic('chevron-down')),
h('button',{'class':'btn-icon accent','data-action':'edit-plan','data-id':p.id,'aria-label':'Изменить',title:'Изменить'},ic('pencil')),
h('button',{'class':'btn-icon danger','data-action':'del-plan','data-id':p.id,'aria-label':'Удалить',title:'Удалить'},ic('trash-2'))));}));}
/* Колёса: активный комплект выводится из истории переобувок */
var sets=car.tireSets;$('wheelsCard').hidden=!sets.length;
if(sets.length){var act=activeTireSet(car);
if(act){var tSt=tireStats(car,act);
fill($('wheelsBody'),h('div',{'class':'wheel-now'},
h('span',{'class':'wheel-ic'},ic('circle-dot')),
h('div',{'class':'grow'},
h('div',{style:'font-weight:700;font-size:14px',text:act.name}),
h('div',{'class':'mini-det',text:act.size+' · '+TIRE_SEASONS[act.season]+(act.onRims?' · на своих дисках':'')}),
h('div',{'class':'plan-meta status-season',text:'На них '+fmtN(tSt.km)+' км · '+tSt.installs+' '+plural(tSt.installs,'установка','установки','установок')}))));
}else fill($('wheelsBody'),h('p',{'class':'mini-det',text:'Комплект не выбран — отметьте переобувку, чтобы видеть, на чём ездите.'}));
var spare=sets.filter(function(s){return!act||s.id!==act.id;});
fill($('wheelsSpare'),spare.map(function(s){return h('span',{'class':'fchip'},ic('package'),document.createTextNode(s.name+' · '+s.size+(s.storage?' · '+s.storage:'')));}));}
var top=exp.slice().sort(function(a,b){return num(b.totalCost)-num(a.totalCost);}).slice(0,5);
fill($('topList'),top.length?top.map(function(e,i){var cat=catOf(car,e.category);return h('button',{'class':'top-row','data-action':'open','data-id':e.id},
h('span',{'class':'top-rank',text:i+1}),h('div',{'class':'grow'},h('div',{'class':'trunc',style:'font-weight:600;font-size:13px',text:e.description}),
h('div',{style:'display:flex;gap:8px;align-items:center;margin-top:4px'},chipEl(cat),h('span',{'class':'rc-date',text:fmtDs(e.date)}))),
h('div',{style:'text-align:right'},h('div',{'class':'mono',style:'font-weight:700;font-size:13px',text:fmtM0(e.totalCost)}),h('div',{'class':'rc-date',text:odoText(e)})));}):
[h('div',{'class':'empty'},h('span',{'class':'empty-ic'},ic('trophy')),h('p',{text:'Самые дорогие покупки появятся здесь'}),h('button',{'class':'btn btn-soft btn-sm','data-action':'demo-add'},ic('sparkles'),'Показать на демо-данных'))]);
var units=car.units;
fill($('unitsStrip'),units.length?units.map(function(u){return h('div',{'class':'unit-card'},h('span',{'class':'unit-ic'},ic(unitIcon(u.type))),
h('div',{'class':'grow'},u.type?h('div',{'class':'unit-type',text:u.type}):null,h('div',{style:'font-weight:600;font-size:13.5px;margin-top:2px',text:u.name||'Без названия'}),u.specs?h('div',{'class':'mini-det',text:u.specs}):null));}):
[h('div',{'class':'empty',style:'grid-column:1/-1'},h('span',{'class':'empty-ic'},ic('cog')),h('p',{text:'Добавьте двигатель, коробку, шины — важный контекст под рукой'}),h('button',{'class':'btn btn-soft btn-sm','data-action':'nav','data-tab':'settings'},ic('plus'),'Добавить агрегаты'))]);
document.querySelectorAll('[data-action="tl-mode"]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===ui.timelineMode);});
var st=structureOf(exp);var stTotal=st.parts+st.work+st.other;
$('structWrap').hidden=stTotal===0;$('structEmpty').hidden=stTotal>0;
if(stTotal>0){fill($('structBar'),STRUCT.filter(function(s){return st[s.k]>0;}).map(function(s){var pct=(st[s.k]/stTotal)*100;return h('div',{'class':'struct-seg',style:'width:'+pct+'%;background:'+s.color,title:s.label+': '+fmtM0(st[s.k])},pct>14?h('span',{text:pct.toFixed(0)+'%'}):null);}));
fill($('structLegend'),STRUCT.map(function(s){return h('div',{'class':'struct-li'},dotEl(s.color),h('span',{text:s.label}),h('b',{text:fmtM0(st[s.k])}),h('span',{'class':'pct',text:((st[s.k]/stTotal)*100).toFixed(1)+'%'}));}));}
requestAnimationFrame(function(){Charts.timeline(exp);Charts.categories(exp);});icons();},
journal:function(){var car=curCar();fillFilterCats();syncFilterInputs();
var list=filtered();updateSpecificNode('jCount',list.length+' из '+car.expenses.length+' '+plural(car.expenses.length,'записи','записей','записей'));
var n=filterCount();$('filtersBadge').hidden=n===0;updateSpecificNode('filtersBadge',String(n));
$('filtersPanel').classList.toggle('open',ui.filtersOpen);
renderChips();
var empty=list.length===0;$('journalEmpty').hidden=!empty;$('journalTableWrap').hidden=empty;$('journalCards').hidden=empty;
if(isDesktop()){
fill($('journalBody'),list.map(function(e){var cat=catOf(car,e.category);var sel=ui.selection.has(e.id);var open=ui.expanded.has(e.id);
var bd=h('div',{'class':'breakdown',hidden:!open},breakdownRows(e));
return h('tr',{'class':sel?'selected':'','data-id':e.id},
h('td',{'class':'sel-col'},h('input',{type:'checkbox','data-change':'sel-row','data-id':e.id,checked:sel,'aria-label':'Выбрать запись'})),
h('td',{'class':'mono',style:'white-space:nowrap;font-size:12px',text:fmtD(e.date)}),
h('td',{'class':'mono',style:'white-space:nowrap;color:var(--text2);font-size:12px',text:odoText(e)}),
h('td',{},chipEl(cat)),
h('td',{'class':'desc-cell','data-action':'open','data-id':e.id,tabindex:'0',role:'button','aria-label':'Открыть детали: '+(e.description||'запись')},h('div',{'class':'desc-line'},h('span',{'class':'trunc',text:e.description}),h('button',{'class':'btn-icon','data-action':'expand','data-id':e.id,'aria-label':'Разбивка','aria-expanded':open?'true':'false',title:open?'Свернуть разбивку':'Показать разбивку',style:'width:26px;height:26px;min-height:26px'},ic('chevron-down','ic chev'+(open?' open':'')))),bd),
h('td',{'class':'r sum',text:fmtM(e.totalCost)}),
h('td',{'class':'r'},h('div',{'class':'acts'},
h('button',{'class':'btn-icon accent','data-action':e.isFuel?'edit-fuel':'edit-exp','data-id':e.id,title:'Изменить','aria-label':'Изменить'},ic('pencil')),
h('button',{'class':'btn-icon green','data-action':'dup','data-id':e.id,title:'Дублировать','aria-label':'Дублировать'},ic('copy')),
h('button',{'class':'btn-icon danger','data-action':e.isFuel?'del-fuel':'del-exp','data-id':e.id,title:'Удалить','aria-label':'Удалить'},ic('trash-2')))));}));
}else{
fill($('journalCards'),list.map(function(e){var cat=catOf(car,e.category);var sel=ui.selection.has(e.id);var open=ui.expanded.has(e.id);
return h('div',{'class':'rowcard'+(sel?' selected':''),'data-id':e.id},
h('div',{'class':'rc-check'},h('input',{type:'checkbox','data-change':'sel-row','data-id':e.id,checked:sel,'aria-label':'Выбрать запись'})),
h('div',{'class':'rc-main','data-action':'open','data-id':e.id,tabindex:'0',role:'button','aria-label':'Открыть детали: '+(e.description||'запись')},
h('div',{'class':'rc-l1'},h('span',{'class':'rc-date',text:fmtD(e.date)}),h('span',{'class':'rc-sum',text:fmtM(e.totalCost)})),
h('div',{'class':'rc-l2'},chipEl(cat),h('span',{'class':'rc-odo',text:odoText(e)})),
h('div',{'class':'rc-desc trunc',text:e.description}),
h('div',{'class':'breakdown',hidden:!open},breakdownRows(e))),
h('div',{'class':'rc-side'},h('button',{'class':'btn-icon','data-action':'expand','data-id':e.id,'aria-label':'Разбивка','aria-expanded':open?'true':'false',title:open?'Свернуть разбивку':'Показать разбивку'},ic('chevron-down','ic chev'+(open?' open':'')))));}));
}
updateBulk();icons();},
fuel:function(){var car=curCar();recalcFuel(car);var logs=fuelOf(car);
var total=logs.reduce(function(s,l){return s+num(l.totalCost);},0),liters=logs.reduce(function(s,l){return s+num(l.fuelLiters);},0);
/* Среднее — взвешенное по достоверным сегментам, рядом медиана */
var segL=0,segD=0,trusted=[];
logs.forEach(function(l){if(l.fuelConsumption!=null&&!l.fuelSuspect){segL+=num(l.fuelSegLiters);segD+=num(l.fuelSegKm);trusted.push(num(l.fuelConsumption));}});
var avgC=segD>0?(segL/segD)*100:0,medC=median(trusted);
var prices=logs.map(function(l){return num(l.fuelPrice);}).filter(Boolean);
countUp($('fuelAvgCons'),avgC,function(v){return v.toFixed(1)+' л';});
updateSpecificNode('fuelConsDetail',trusted.length?('на 100 км · медиана '+medC.toFixed(1)+' · '+trusted.length+' '+plural(trusted.length,'сегмент','сегмента','сегментов')):'на 100 км · нет достоверных сегментов');
countUp($('fuelAvgPrice'),prices.length?prices.reduce(function(a,b){return a+b;},0)/prices.length:0,fmtM);
countUp($('fuelTotal'),total,fmtM0);updateSpecificNode('fuelVolume',liters.toFixed(1)+' литров · '+logs.length+' '+plural(logs.length,'заправка','заправки','заправок'));
var sorted=logs.slice().sort(function(a,b){return(b.date||'').localeCompare(a.date||'')||num(b.mileage)-num(a.mileage);});
var empty=!sorted.length;$('fuelEmpty').hidden=!empty;$('fuelTableWrap').hidden=empty;$('fuelCards').hidden=empty;
function consCell(l){
if(l.fuelGap||l.fuelVerdict==='gap')return h('span',{'class':'dim',style:'font-size:11px',text:'пропуск'});
if(l.fuelFull===false)return h('span',{'class':'dim',style:'font-size:11px',text:'частичная'});
if(l.fuelConsumption==null)return h('span',{'class':'dim',style:'font-size:11px',text:'первая'});
if(l.fuelSuspect)return h('span',{'class':'cons-badge suspect',title:'Подозрительный сегмент — исключён из среднего. Оцените его в деталях записи.',text:num(l.fuelConsumption).toFixed(1)+' ?'});
return h('span',{'class':'cons-badge',text:num(l.fuelConsumption).toFixed(1)});}
function verdictBtns(l){if(!(l.fuelConsumption!=null&&l.fuelSuspect))return null;
return[h('button',{'class':'btn-icon green','data-action':'fuel-ok','data-id':l.id,title:'Это нормально','aria-label':'Это нормально'},ic('check')),
h('button',{'class':'btn-icon danger','data-action':'fuel-gap','data-id':l.id,title:'Был пропуск','aria-label':'Был пропуск'},ic('circle-slash'))];}
function stChip(l){return l.fuelStation?h('span',{'class':'chip',style:'background:'+rgba('#5b8cff',.15)+';color:'+mixHex('#5b8cff',document.documentElement.getAttribute('data-theme')==='dark'?'#ffffff':'#000000',.4)+';border:1px solid '+rgba('#5b8cff',.36)},ic('map-pin','ic'),document.createTextNode(l.fuelStation)):h('span',{'class':'dim',style:'font-size:11.5px;font-style:italic',text:'не указана'});}
if(isDesktop()){fill($('fuelBody'),sorted.map(function(l){var vb=verdictBtns(l)||[];
return h('tr',{},
h('td',{'class':'mono',style:'white-space:nowrap;font-size:12px',text:fmtD(l.date)}),
h('td',{'class':'desc-cell','data-action':'open','data-id':l.id,tabindex:'0',role:'button','aria-label':'Открыть заправку'},stChip(l)),
h('td',{'class':'mono',style:'white-space:nowrap;color:var(--text2);font-size:12px',text:fmtN(l.mileage)+' км'}),
h('td',{'class':'mono',style:'font-size:12px',text:num(l.fuelLiters).toFixed(2)+' л'}),
h('td',{'class':'mono',style:'font-size:12px',text:fmtM(l.fuelPrice)}),
h('td',{'class':'r sum',text:fmtM(l.totalCost)}),h('td',{'class':'c'},consCell(l)),
h('td',{'class':'r'},h('div',{'class':'acts'},vb,
h('button',{'class':'btn-icon accent','data-action':'edit-fuel','data-id':l.id,title:'Изменить','aria-label':'Изменить'},ic('pencil')),
h('button',{'class':'btn-icon danger','data-action':'del-fuel','data-id':l.id,title:'Удалить','aria-label':'Удалить'},ic('trash-2')))));}));}
else{fill($('fuelCards'),sorted.map(function(l){var vb=verdictBtns(l);
return h('div',{'class':'rowcard'},
h('div',{'class':'rc-main','data-action':'open','data-id':l.id,tabindex:'0',role:'button','aria-label':'Открыть заправку'},
h('div',{'class':'rc-l1'},h('span',{'class':'rc-date',text:fmtD(l.date)}),h('span',{'class':'rc-sum',text:fmtM(l.totalCost)})),
h('div',{'class':'rc-l2'},stChip(l),h('span',{'class':'rc-odo',text:fmtN(l.mileage)+' км'})),
h('div',{'class':'rc-l2'},h('span',{'class':'mono',style:'font-size:12px;color:var(--text2)',text:num(l.fuelLiters).toFixed(1)+' л × '+fmtM(l.fuelPrice)}),consCell(l)),
vb?h('div',{'class':'verdict-row'},
h('button',{'class':'btn btn-soft btn-sm','data-action':'fuel-ok','data-id':l.id},ic('check'),'Норма'),
h('button',{'class':'btn btn-danger btn-sm','data-action':'fuel-gap','data-id':l.id},ic('circle-slash'),'Пропуск')):null),
h('div',{'class':'rc-side'},h('button',{'class':'btn-icon accent','data-action':'edit-fuel','data-id':l.id,'aria-label':'Изменить'},ic('pencil')),h('button',{'class':'btn-icon danger','data-action':'del-fuel','data-id':l.id,'aria-label':'Удалить'},ic('trash-2'))));}));}
var stats=stationStats(car);$('stationsCard').hidden=!stats.length;
if(stats.length){var mode=ui.stationMode;function val(s){return mode==='count'?s.count:mode==='sum'?s.sum:s.liters;}
stats.sort(function(a,b){return val(b)-val(a);});var max=Math.max.apply(null,stats.map(val).concat([1]));
document.querySelectorAll('[data-action="st-mode"]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===mode);});
fill($('stationsList'),stats.map(function(s,i){var pct=(val(s)/max)*100;var avgP=s.prices.length?s.prices.reduce(function(a,b){return a+b;},0)/s.prices.length:0;
return h('div',{'class':'podium-row'},h('div',{'class':'podium-top'},
h('span',{'class':'rank'+(i<3?' rank-'+(i+1):''),text:i+1}),
h('div',{'class':'grow'},h('div',{'class':'trunc',style:'font-weight:700;font-size:14px',text:s.name}),
h('div',{'class':'podium-meta',style:'margin-top:4px'},
h('span',{},h('b',{text:s.count}),document.createTextNode(' визитов')),
h('span',{},h('b',{text:s.liters.toFixed(1)}),document.createTextNode(' л')),
h('span',{},h('b',{text:fmtM0(s.sum)})),
h('span',{'class':'dim',text:avgP?'ср. '+fmtM(avgP)+'/л':''}))),
h('span',{'class':'mono',style:'font-weight:700;color:var(--cyanInk)',text:pct.toFixed(0)+'%'})),
h('div',{'class':'bar-track'},h('div',{'class':'bar-fill'+(i===0?' main':''),style:'width:'+pct.toFixed(1)+'%'})));}));}
requestAnimationFrame(function(){Charts.fuel(logs);});icons();},
mileage:function(){var car=curCar();var logs=car.mileageLogs.slice().sort(function(a,b){return(a.date||'').localeCompare(b.date||'');});
renderOdo($('odoMain'),carOdo(car));
var now=new Date(),mk=now.getFullYear()+'-'+pad2(now.getMonth()+1);
function periodDelta(inPeriod,initial){var inside=logs.filter(inPeriod);if(!inside.length)return 0;
var firstT=Math.min.apply(null,inside.map(function(l){return parseISO(l.date).getTime();}));
var before=logs.filter(function(l){return parseISO(l.date).getTime()<firstT;});
var base=before.length?Math.max.apply(null,before.map(function(l){return num(l.mileage);})):(num(initial)||0);
var mx=Math.max.apply(null,inside.map(function(l){return num(l.mileage);}));return Math.max(0,mx-base);}
countUp($('mmMonth'),periodDelta(function(l){return(l.date||'').indexOf(mk)===0;},car.profile.initialMileage),function(v){return fmtN(v)+' км';});
countUp($('mmYear'),periodDelta(function(l){return(l.date||'').indexOf(String(now.getFullYear()))===0;},car.profile.initialMileage),function(v){return fmtN(v)+' км';});
var avg=0;if(logs.length>=2){var t0=parseISO(logs[0].date).getTime(),t1=parseISO(logs[logs.length-1].date).getTime();
if(isFinite(t0)&&isFinite(t1)){var days=Math.max(1,Math.ceil((t1-t0)/864e5));avg=(num(logs[logs.length-1].mileage)-num(logs[0].mileage))/days;}}
countUp($('mmAvg'),avg,function(v){return v.toFixed(1)+' км';});
if(!$('mDate').value)$('mDate').value=todayISO();
var desc=logs.slice().reverse();var empty=!desc.length;$('mileageListEmpty').hidden=!empty;$('mileageTableWrap').hidden=empty;$('mileageCards').hidden=empty;
function deltaOf(i){var prev=desc[i+1];if(!prev)return h('span',{'class':'dim',text:'—'});var d=num(desc[i].mileage)-num(prev.mileage);return h('span',{'class':'delta '+(d>=0?'down':'up'),style:'font-family:var(--font-m)',text:(d>=0?'+':'')+fmtN(d)+' км'});}
if(isDesktop()){fill($('mileageBody'),desc.map(function(l,i){return h('tr',{},
h('td',{'class':'mono',style:'font-size:12px',text:fmtD(l.date)}),h('td',{'class':'sum',text:fmtN(l.mileage)+' км'}),h('td',{},deltaOf(i)),
h('td',{'class':'r'},h('button',{'class':'btn-icon danger','data-action':'del-mil','data-id':l.id,title:'Удалить','aria-label':'Удалить'},ic('trash-2'))));}));}
else{fill($('mileageCards'),desc.map(function(l,i){return h('div',{'class':'rowcard'},
h('div',{'class':'rc-main',style:'cursor:default'},h('div',{'class':'rc-l1'},h('span',{'class':'rc-date',text:fmtD(l.date)}),h('span',{'class':'rc-sum',text:fmtN(l.mileage)+' км'})),h('div',{'class':'rc-l2'},deltaOf(i))),
h('div',{'class':'rc-side'},h('button',{'class':'btn-icon danger','data-action':'del-mil','data-id':l.id,'aria-label':'Удалить'},ic('trash-2'))));}));}
requestAnimationFrame(function(){Charts.mileage(logs);});icons();},
add:function(){document.querySelectorAll('#addSeg [data-kind]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-kind')===ui.addTab);});
$('formExpense').hidden=ui.addTab!=='expense';$('formFuel').hidden=ui.addTab!=='fuel';$('formPlan').hidden=ui.addTab!=='plan';
fillExpCats();fillPlanCats();syncPlanForm();renderQuickChips();
var editing=!!$(ui.addTab==='expense'?'expId':ui.addTab==='fuel'?'fuelId':'planId').value;
$('editBadge').hidden=!editing;
if(ui.completePlanId&&ui.addTab==='expense'){var cp=curCar().plans.find(function(p){return p.id===ui.completePlanId;});updateSpecificNode('addTitle','Выполнение: '+(cp?cp.title:'работа'));}
else updateSpecificNode('addTitle',editing?'Редактирование':'Новая запись');
if(ui.addTab==='fuel')calcFuelTotal();if(ui.addTab==='expense')calcExpTotal();updateDirtyBadge();icons();},
settings:function(){var car=curCar();
fill($('garageList'),appData.cars.map(function(c){var t=c.expenses.reduce(function(s,e){return s+num(e.totalCost);},0);var cur=c.id===appData.currentCarId;
return h('div',{'class':'garage-row'+(cur?' current':'')},ic('car'),
h('div',{'class':'grow'},h('div',{style:'font-weight:700;font-size:13.5px',text:c.profile.model||'Без названия'}),
h('div',{'class':'mini-det',text:(c.profile.year?c.profile.year+' · ':'')+c.expenses.length+' '+plural(c.expenses.length,'запись','записи','записей')+' · '+fmtM0(t)})),
cur?h('span',{'class':'badge accent',text:'Текущий'}):h('button',{'class':'btn btn-soft btn-sm','data-action':'car-switch','data-id':c.id,text:'Выбрать'}),
h('button',{'class':'btn-icon danger','data-action':'car-del','data-id':c.id,disabled:appData.cars.length<=1,title:'Удалить авто','aria-label':'Удалить авто'},ic('trash-2')));}));
$('pModel').value=car.profile.model||'';$('pYear').value=car.profile.year||'';$('pVin').value=car.profile.vin||'';
$('pOdo').value=car.profile.initialMileage||'';$('pCost').value=car.profile.initialCost||'';
fill($('catList'),car.categories.map(function(c){var prot=c.id==='Прочее';
return h('div',{'class':'cat-row'},h('input',{type:'color',value:c.color,'data-change':'cat-color','data-id':c.id,'aria-label':'Цвет категории'}),
h('input',{type:'text','class':'field grow',value:c.name,'data-change':'cat-name','data-id':c.id,readonly:prot,style:'min-width:140px','aria-label':'Название категории'}),
prot?h('span',{'class':'badge',text:'системная'}):null,
h('button',{'class':'btn-icon danger','data-action':'del-cat','data-id':c.id,disabled:prot,title:'Удалить категорию','aria-label':'Удалить категорию'},ic('trash-2')));}));
if($('uId').value&&!car.units.some(function(u){return u.id===$('uId').value;}))resetUnitForm();
fill($('unitsList'),car.units.length?car.units.map(unitRowNode):
[h('p',{'class':'dim',style:'font-size:12.5px;text-align:center;padding:10px',text:'Агрегаты не добавлены'})]);
setUnitFormMode($('uId').value);
renderDocs(false);renderDocs(true);renderTires();renderSnapshots();
$('sbUrl').value=SB.url;$('sbKey').value=SB.key;this.account();Sync.chip(Sync.state);Sync.renderHistory();if(window.PWA)PWA.renderUI();icons();},
account:function(){var box=$('accountBox');if(!box)return;
if(!SB.configured()){fill(box,h('p',{'class':'mini-det',text:'Укажите URL проекта и anon-ключ, затем нажмите «Подключить».'}));icons();return;}
if(Auth.user){fill(box,h('div',{'class':'garage-row current'},ic('user'),
h('div',{'class':'grow'},h('div',{style:'font-weight:700;font-size:13.5px',text:Auth.user.email}),h('div',{'class':'mini-det',text:'Аккаунт подключён · данные защищены RLS'})),
h('button',{'class':'btn btn-ghost btn-sm','data-action':'signout'},ic('log-out'),'Выйти')));}
else{fill(box,h('div',{'class':'garage-row'},ic('user'),
h('div',{'class':'grow'},h('div',{style:'font-weight:700;font-size:13.5px',text:'Вход не выполнен'}),h('div',{'class':'mini-det',text:'Синхронизация включится после входа в аккаунт'})),
h('button',{'class':'btn btn-soft btn-sm','data-action':'auth-open'},ic('log-in'),'Войти')));}
icons();}
};
/* ═══════════ ТОЧЕЧНЫЙ РЕНДЕР СТРОКИ ЖУРНАЛА ═══════════ */
function findJournalRow(id){var rows=document.querySelectorAll('#journalBody tr[data-id],#journalCards .rowcard[data-id]');for(var i=0;i<rows.length;i++){if(rows[i].getAttribute('data-id')===id)return rows[i];}return null;}
function breakdownRows(e){var items=(e&&e.items)||[];
if(!items.length)return[h('div',{'class':'bd-row'},ic('info'),h('span',{'class':'grow',text:'Разбивка не указана'}),h('b',{text:fmtM(e&&e.totalCost)}))];
return items.map(function(i){var m=STRUCT.find(function(s){return s.k===(i.type||guessType(i.name));})||STRUCT[0];return h('div',{'class':'bd-row'},ic(m.icon),h('span',{'class':'grow trunc',text:i.name+(e.isFuel&&e.fuelStation?' · '+e.fuelStation:'')}),h('b',{text:fmtM(i.cost)}));});}
function toggleBreakdown(id){
var open=!ui.expanded.has(id);if(open)ui.expanded.add(id);else ui.expanded.delete(id);
var row=findJournalRow(id);var e=curCar().expenses.find(function(x){return x.id===id;});
if(!row||!e){Render.journal();return;}
var bd=row.querySelector('.breakdown');
if(!bd){var host=row.querySelector('.rc-main')||row.querySelector('.desc-cell');if(!host){Render.journal();return;}bd=h('div',{'class':'breakdown'});host.append(bd);}
if(open&&!bd.childElementCount){fill(bd,breakdownRows(e));icons();}
bd.hidden=!open;
var btn=row.querySelector('[data-action="expand"]');
if(btn){btn.setAttribute('aria-expanded',open?'true':'false');btn.setAttribute('title',open?'Свернуть разбивку':'Показать разбивку');var chev=btn.querySelector('.chev');if(chev)chev.classList.toggle('open',open);}
}
