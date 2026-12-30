'use strict';
/* ═══════════ СИНХРОНИЗАЦИЯ · SUPABASE (вместо Gist) ═══════════ */
var SB_TABLE='autotracker_data';
var Sync={timer:null,state:'off',pending:false,busy:false,baseAt:0,conflict:false,
isDirty:function(){return!!(appData&&appData.meta&&num(appData.meta.dirtyAt));},
markClean:function(){appData.meta=appData.meta||{};appData.meta.dirtyAt=0;this.pending=false;persistState();},
creds:function(){return!!(SB.client&&Auth.user);},
init:function(){this.baseAt=num(StorageManager.get(KEYS.BASE));this.pending=this.isDirty();this.refreshChip();this.renderHistory();},
refreshChip:function(){if(this.busy)return;
if(!navigator.onLine){this.chip('offline');return;}
if(!SB.configured()){this.chip('off');return;}
if(!Auth.user){this.chip('local');return;}
if(this.conflict){this.chip('err','Конфликт');return;}
this.chip(this.pending?'warn':'idle',this.pending?'Не отправлено':null);},
onAuthReady:function(){var prev=StorageManager.get(KEYS.OWNER),id=Auth.user.id;
if(prev&&prev!==id){clearTimeout(this.timer);
StorageManager.set('autotracker_acc_'+prev,StateSerializer.serialize(appData));
var saved=StorageManager.get('autotracker_acc_'+id);
appData=saved?StateSerializer.deserialize(saved):freshState();
Undo.snap=null;this.setBase(0);rebuildStamps();persistState();ui.selection.clear();ui.expanded.clear();Render.all();}
StorageManager.set(KEYS.OWNER,id);
this.baseAt=num(StorageManager.get(KEYS.BASE));this.pending=this.isDirty();this.conflict=false;this.refreshChip();this.startPull();},
onSignOut:function(){clearTimeout(this.timer);this.pending=this.isDirty();this.conflict=false;this.refreshChip();},
setBase:function(t){this.baseAt=num(t);StorageManager.set(KEYS.BASE,String(this.baseAt));},
chip:function(state,text){this.state=state;var map={off:['cloud-off','Не настроено',''],local:['log-in','Войти','s-warn'],idle:['cloud','Облако','s-ok'],busy:['refresh-cw','Обмен…','s-busy'],ok:['check-circle','Сохранено','s-ok'],err:['alert-triangle','Ошибка','s-err'],warn:['alert-triangle','Не отправлено','s-warn'],offline:['cloud-off','Оффлайн','s-err'],load:['refresh-cw','Загрузка…','s-busy']};var m=map[state]||map.off;
$('syncChip').className='sync-chip '+m[2];fill($('syncChip'),ic(m[0]),h('span',{text:text||m[1]}));
var st=$('syncStatus');if(st)st.textContent='Статус: '+(text||m[1])+(Auth.user?' · '+Auth.user.email:'')+(this.pending?' · есть неотправленные изменения':'');icons();},
history:function(){try{var a=JSON.parse(StorageManager.get(KEYS.HIST));return Array.isArray(a)?a:[];}catch(e){return[];}},
log:function(msg,isError){var hist=this.history();var d=new Date();
hist.unshift({date:isoOf(d)+' '+pad2(d.getHours())+':'+pad2(d.getMinutes())+':'+pad2(d.getSeconds()),message:msg,isError:!!isError});
while(hist.length>50)hist.pop();StorageManager.set(KEYS.HIST,JSON.stringify(hist));this.renderHistory();},
renderHistory:function(){var box=$('syncHistory');if(!box)return;var hist=this.history();
if(!hist.length){fill(box,h('p',{'class':'dim',style:'font-size:12px;text-align:center;padding:8px',text:'История пуста'}));return;}
fill(box,hist.map(function(x){return h('div',{'class':'hist-row'+(x.isError?' err':'')},h('time',{text:x.date}),h('span',{'class':'grow',text:x.message}));}));},
queue:function(){this.pending=true;
if(!this.creds()||!navigator.onLine){this.refreshChip();return;}
if(this.conflict){this.chip('err','Конфликт');return;}
var self=this;this.chip('warn','Не отправлено');clearTimeout(this.timer);
this.timer=setTimeout(function(){self.up(true);},2500);},
flush:function(keepalive){if(!this.pending||this.conflict||!this.creds()||!navigator.onLine)return Promise.resolve();clearTimeout(this.timer);return this.up(true,false,!!keepalive);},
resolveConflict:function(remote){var self=this;
var run=remote?Promise.resolve(remote):this._fetch().catch(function(){return null;});
return run.then(function(rem){
if(rem&&Array.isArray(rem.cars))rem.cars.forEach(migrateCar);
var lN=countRecords(appData),rN=countRecords(rem),pv=mergePreview(appData,rem);
return Modal.open({title:'Конфликт версий',iconName:'alert-triangle',danger:true,
body:h('div',{'class':'stack',style:'gap:10px'},
h('p',{'class':'modal-text',text:'Локальная копия и облако разошлись. Объединение сохранит записи с обоих устройств.'}),
h('div',{'class':'breakdown'},
h('div',{'class':'bd-row'},ic('smartphone'),h('span',{'class':'grow',text:'На этом устройстве'}),h('b',{text:lN+' '+plural(lN,'запись','записи','записей')})),
h('div',{'class':'bd-row'},ic('cloud'),h('span',{'class':'grow',text:'В облаке'}),h('b',{text:rN+' '+plural(rN,'запись','записи','записей')})),
h('div',{'class':'bd-row'},ic('git-merge'),h('span',{'class':'grow',text:'Только локальные / только облачные'}),h('b',{text:'+'+pv.onlyLocal+' / +'+pv.onlyRemote})),
h('div',{'class':'bd-row'},ic('alert-triangle'),h('span',{'class':'grow',text:'Правки одной записи с двух сторон'}),h('b',{text:String(pv.conflicts)}))),
h('p',{'class':'mini-det',text:'При объединении побеждает более свежая правка каждой записи, удаления распространяются на оба устройства. Перед любым выбором сохраняется снимок — действие можно отменить.'})),
actions:[{label:'Отмена',key:'cancel'},{label:'Объединить',key:'merge',kind:'btn-primary'},{label:'Загрузить облако',key:'load'},{label:'Перезаписать',key:'overwrite',kind:'btn-solid-danger'}]}).then(function(v){return{v:v,rem:rem};});
}).then(function(r){
if(!r||!r.v)return null;
if(r.v==='merge')return self.merge(r.rem);
if(r.v==='load')return self.down(true);
if(r.v==='overwrite')return self.up(false,true);
return null;});},
merge:function(remote){var self=this;
if(this.busy){Toast.show('Обмен с облаком уже идёт',{type:'info'});return Promise.resolve();}
this.busy=true;this.chip('busy','Слияние…');
var run=remote?Promise.resolve(remote):this._fetch();
return run.then(function(rem){
(rem.cars||[]).forEach(migrateCar);
Undo.commit('Данные объединены с облаком');
appData=mergeStates(appData,rem);
appData.cars.forEach(migrateCar);
if(!appData.currentCarId||!appData.cars.some(function(c){return c.id===appData.currentCarId;}))appData.currentCarId=appData.cars[0].id;
appData.meta.updatedAt=Date.now();appData.meta.dirtyAt=appData.meta.updatedAt;appData.meta.schema=5;
self.pending=true;self.conflict=false;self.setBase(rem._rev);rebuildStamps();persistState();Render.all();
var n=countRecords(appData);
self.log('Слияние завершено: '+n+' '+plural(n,'запись','записи','записей'));
self.busy=false;
return self.up(false,false);
}).catch(function(e){self.busy=false;self.chip('err');self.log('Ошибка слияния: '+e.message,true);Toast.show('Ошибка слияния: '+e.message,{type:'err'});});},
up:function(quiet,force,keepalive){var self=this;
if(!SB.configured()){this.chip('off');if(!quiet)Toast.show('Подключите Supabase в настройках',{type:'err'});return Promise.resolve();}
if(!Auth.user){this.chip('local');if(!quiet)Toast.show('Войдите в аккаунт для синхронизации',{type:'info'});return Promise.resolve();}
if(this.busy)return Promise.resolve();
this.busy=true;this.chip('busy',force?'Перезапись…':'Проверка…');
var fail=function(e){self.busy=false;self.pending=true;self.chip('err');self.log('Ошибка сохранения: '+e.message,true);if(!quiet)Toast.show('Ошибка сохранения: '+e.message,{type:'err'});};
var onConflict=function(remote){self.busy=false;self.pending=true;self.conflict=true;self.chip('err','Конфликт');
self.log('Конфликт версий: отправка остановлена',true);
if(quiet){Toast.show('Облако изменено на другом устройстве. Автоотправка остановлена.',{type:'err',duration:9000,action:{label:'Решить',fn:function(){self.resolveConflict(remote);}}});return null;}
return self.resolveConflict(remote);};
/* при закрытии вкладки не читаем облако: версию проверит сам запрос записи */
var pre=keepalive?Promise.resolve(null):this._fetch();
return pre.then(function(remote){
if(remote&&!force&&remote._rev!==self.baseAt&&!isEmptyState(remote))return onConflict(remote);
var rev=remote?remote._rev:self.baseAt;
self.chip('busy','Сохранение…');
var sentAt=num(appData.meta&&appData.meta.updatedAt)||Date.now();
var payload=StateSerializer.toPlain(Object.assign({},appData,{meta:Object.assign({},appData.meta,{dirtyAt:0})}));
var row={data:payload,updated_at:new Date().toISOString()};
var t=SB.client.from(SB_TABLE);
var q=rev?t.update(row).eq('user_id',Auth.user.id).eq('version',rev):t.insert(Object.assign({user_id:Auth.user.id},row));
return q.select('version').then(function(res){
if(res.error&&res.error.code!=='23505')throw new Error(res.error.message);
if(res.error||!res.data||!res.data.length)return onConflict(null);
clearTimeout(self.timer);self.busy=false;self.conflict=false;self.setBase(res.data[0].version);
if(num(appData.meta&&appData.meta.updatedAt)===sentAt)self.markClean();else{self.pending=true;self.queue();}
self.chip('ok');self.log('Сохранено в облако');if(!quiet)Toast.show('Данные сохранены в облако',{type:'ok'});});
}).catch(fail);},
down:function(skipConfirm){var self=this;
if(!this.creds()){Toast.show('Подключите Supabase и войдите в аккаунт',{type:'info'});return Promise.resolve();}
if(skipConfirm)return self._pullReplace();
self.chip('load');
return self._fetch().then(function(rem){
(rem.cars||[]).forEach(migrateCar);
var pv=mergePreview(appData,rem),rN=countRecords(rem);
return Modal.open({title:'Загрузить из облака',iconName:'download-cloud',
body:h('div',{'class':'stack',style:'gap:10px'},
h('p',{'class':'modal-text',text:'В облаке '+rN+' '+plural(rN,'запись','записи','записей')+'. Объединение добавит их к вашим, замена — перезапишет локальные данные.'}),
h('div',{'class':'breakdown'},
h('div',{'class':'bd-row'},ic('git-merge'),h('span',{'class':'grow',text:'Только локальные / только облачные'}),h('b',{text:'+'+pv.onlyLocal+' / +'+pv.onlyRemote})),
h('div',{'class':'bd-row'},ic('alert-triangle'),h('span',{'class':'grow',text:'Правки одной записи с двух сторон'}),h('b',{text:String(pv.conflicts)}))),
h('p',{'class':'mini-det',text:'Перед любым выбором сохраняется снимок — действие можно отменить.'})),
actions:[{label:'Отмена',key:'cancel'},{label:'Объединить',key:'merge',kind:'btn-primary'},{label:'Заменить локальные',key:'replace',kind:'btn-solid-danger'}]}).then(function(v){
if(v==='merge')return self.merge(rem);
if(v==='replace'){self._apply(rem,'Локальные данные заменены облачной версией');self.chip('ok','Загружено');self.log('Загружено из облака (замена)');Toast.show('Данные загружены из облака',{type:'ok'});}
return null;});
}).catch(function(e){self.chip('err');self.log('Ошибка загрузки: '+e.message,true);Toast.show('Ошибка загрузки: '+e.message,{type:'err'});});},
_pullReplace:function(){var self=this;this.chip('load');
return this._fetch().then(function(data){self._apply(data);self.chip('ok','Загружено');self.log('Загружено из облака');Toast.show('Данные загружены из облака',{type:'ok'});})
.catch(function(e){self.chip('err');self.log('Ошибка загрузки: '+e.message,true);Toast.show('Ошибка загрузки: '+e.message,{type:'err'});});},
_fetch:function(){
if(!this.creds())return Promise.reject(new Error('Нет подключения к облаку'));
return SB.client.from(SB_TABLE).select('data,version').eq('user_id',Auth.user.id).maybeSingle()
.then(function(res){
if(res.error)throw new Error(res.error.message);
var row=res.data;
if(!row||!row.data||!Array.isArray(row.data.cars))return{cars:[],meta:{updatedAt:0,deleted:{}},_rev:row?num(row.version):0};
var p=StateSerializer.fromPlain(row.data);
if(!p||!Array.isArray(p.cars))throw new Error('Неверный формат данных в облаке');
p._rev=num(row.version);
return p;});},
_apply:function(data,label){
var rev=num(data&&data._rev);
if(!data||!data.cars||!data.cars.length){this.setBase(rev);this.refreshChip();return;}
delete data._rev;
if(!isEmptyState(appData))Undo.commit(label||'Данные заменены версией из облака');else StorageManager.snapshot();
appData=data;appData.cars.forEach(migrateCar);
if(!appData.currentCarId||!appData.cars.some(function(c){return c.id===appData.currentCarId;}))appData.currentCarId=appData.cars[0].id;
if(!appData.meta||typeof appData.meta.updatedAt!=='number')appData.meta={updatedAt:Date.now()};
appData.meta.dirtyAt=0;appData.meta.schema=5;this.pending=false;this.conflict=false;
this.setBase(rev);
tombstones();rebuildStamps();
ui.selection.clear();ui.expanded.clear();ui.selectMode=false;persistState();Render.all();},
startPull:function(){var self=this;if(!this.creds()||!navigator.onLine)return Promise.resolve();
this.pending=this.isDirty();this.chip('load');
return this._fetch().then(function(remote){
var rT=num(remote.meta&&remote.meta.updatedAt),lT=num(appData.meta&&appData.meta.updatedAt);
var localEmpty=isEmptyState(appData),remoteEmpty=isEmptyState(remote),changed=remote._rev!==self.baseAt;
if(remoteEmpty){if(localEmpty){self.setBase(remote._rev);self.chip('idle','Актуально');}else{self.chip(self.pending?'warn':'idle',self.pending?'Не отправлено':'Локально новее');self.log('Облако пустое, локальные данные не тронуты');}return;}
if(self.isDirty()){
if(changed){
self.conflict=true;self.chip('err','Конфликт');self.log('Старт: неотправленные правки и изменённое облако — требуется решение',true);
Toast.show('Есть неотправленные правки, и облако изменилось на другом устройстве.',{type:'err',duration:10000,action:{label:'Решить',fn:function(){self.resolveConflict(remote);}}});
return;}
self.chip('warn','Не отправлено');self.log('Старт: локальные правки сохранены, отправка только вручную');
Toast.show('Есть неотправленные изменения. Отправить в облако?',{type:'info',duration:9000,action:{label:'Отправить',fn:function(){self.up(false);}}});
return;}
if(localEmpty||(changed&&(self.baseAt||rT>=lT))){self._apply(remote);self.chip('ok','Загружено');self.log('Автозагрузка при старте: данные обновлены из облака');return;}
if(changed){self.chip('idle','Локально новее');self.log('Локальная копия новее облака. Отправка — только вручную.');return;}
self.chip('idle','Актуально');
}).catch(function(e){self.chip(navigator.onLine?'err':'offline');console.log('Автозагрузка не удалась:',e.message);});},
reset:function(){var self=this;return Modal.confirm('Отключить облако на этом устройстве? URL и ключ будут удалены, локальные данные останутся.',{title:'Отключить Supabase',ok:'Отключить',danger:true}).then(function(ok){if(!ok)return;
clearTimeout(self.timer);
var done=function(){SB.setConfig('','');Auth.user=null;self.baseAt=0;StorageManager.remove(KEYS.BASE);self.pending=self.isDirty();self.conflict=false;self.refreshChip();
var u=$('sbUrl'),k=$('sbKey');if(u)u.value='';if(k)k.value='';Render.account();Toast.show('Облако отключено на этом устройстве',{type:'ok'});};
if(SB.client&&Auth.user){SB.client.auth.signOut().then(done,done);}else done();});}
};
