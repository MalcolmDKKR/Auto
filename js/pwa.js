'use strict';
/* ═══════════ PWA: установка, обновление, офлайн-статус ═══════════ */
var PWA={deferred:null,waiting:null,reg:null,updateRequested:false,installed:false,_regStarted:false,
init:function(){var self=this;
this.installed=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();self.deferred=e;self.renderUI();});
window.addEventListener('appinstalled',function(){self.deferred=null;self.installed=true;self.renderUI();Toast.show('AutoTracker установлен на устройство',{type:'ok'});});
onMQ(window.matchMedia('(display-mode: standalone)'),function(e){self.installed=e.matches;self.renderUI();});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')self.checkUpdate(true);});
if(!('serviceWorker' in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){this.renderUI();return;}
navigator.serviceWorker.addEventListener('controllerchange',function(){if(!self.updateRequested)return;self.updateRequested=false;location.reload();});
window.addEventListener('load',function(){self.register();});
if(document.readyState==='complete')self.register();
this.renderUI();},
register:function(){var self=this;if(this._regStarted)return;this._regStarted=true;
navigator.serviceWorker.register('sw.js',{scope:'./'}).then(function(reg){self.reg=reg;
if(reg.waiting&&navigator.serviceWorker.controller){self.waiting=reg.waiting;self.renderUI();}
reg.addEventListener('updatefound',function(){var nw=reg.installing;if(!nw)return;
nw.addEventListener('statechange',function(){
if(nw.state==='installed'&&navigator.serviceWorker.controller){self.waiting=nw;self.renderUI();
Toast.show('Доступна новая версия приложения',{type:'info',duration:9000,action:{label:'Обновить',fn:function(){self.applyUpdate();}}});}});});
self.renderUI();
}).catch(function(e){console.warn('PWA: сервис-воркер не зарегистрирован:',e.message);self.renderUI();});},
install:function(){var self=this;
if(this.installed){Toast.show('Приложение уже установлено на это устройство',{type:'info'});return;}
if(!this.deferred){Toast.show(this.isIOS()?this.iosHint():'Откройте меню браузера → «Установить приложение». Кнопка появится здесь, когда браузер разрешит установку.',{type:'info',duration:9000});return;}
var d=this.deferred;this.deferred=null;
d.prompt();
d.userChoice.then(function(choice){
if(choice.outcome==='accepted')Toast.show('Установка запущена — подтвердите в диалоге системы',{type:'ok'});
self.renderUI();
}).catch(function(){self.renderUI();});},
applyUpdate:function(){if(!this.waiting){Toast.show('Обновлений нет — версия актуальна',{type:'info'});return;}
this.updateRequested=true;this.waiting.postMessage({type:'SKIP_WAITING'});},
checkUpdate:function(quiet){if(!this.reg){if(!quiet)Toast.show('Проверка обновлений доступна на опубликованном сайте',{type:'info'});return;}
var self=this;
this.reg.update().then(function(){
if(!quiet&&!self.waiting)Toast.show('Установлена актуальная версия',{type:'ok'});
}).catch(function(){if(!quiet)Toast.show('Не удалось проверить обновления — проверьте сеть',{type:'err'});});},
isIOS:function(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);},
iosHint:function(){return 'iPhone/iPad: нажмите «Поделиться» → «На экран “Домой”» — приложение появится на рабочем столе.';},
renderUI:function(){
var ib=$('installBtn');if(ib)ib.hidden=!(this.deferred&&!this.installed);
var badge=$('pwaBadge'),status=$('pwaStatus'),hint=$('pwaHint'),installB=$('pwaInstallBtn'),updateB=$('pwaUpdateBtn');
if(!badge||!status||!hint||!installB||!updateB)return;
var local=location.protocol==='file:';
var b,s;
if(local){b='Локальный файл';s='Сайт открыт как файл — установка и офлайн работают на опубликованном адресе (GitHub Pages) или localhost.';}
else if(this.installed){b='Установлено';s='Приложение установлено и работает в отдельном окне. Данные, облако и аккаунт — как в браузере.';}
else if(this.deferred){b='Готово к установке';s='Всё готово: иконка на рабочем столе, отдельное окно без вкладок, работа офлайн.';}
else if(this.isIOS()){b='iOS';s='На iPhone/iPad установка делается через меню «Поделиться».';}
else{b='Браузер';s='Если кнопки нет: меню браузера → «Установить приложение» / «Добавить на главный экран».';}
badge.textContent=b;status.textContent=s;
installB.hidden=!(this.deferred&&!this.installed);
updateB.hidden=!this.waiting;
var parts=[];
if(this.waiting)parts.push('Доступна новая версия — нажмите «Обновить версию».');
if(!this.installed&&this.isIOS()&&!local)parts.push(this.iosHint());
hint.textContent=parts.join(' ');
if('caches' in window&&!local){caches.keys().then(function(keys){
var ready=keys.some(function(k){return k.indexOf('at-pwa-')===0;});
var t=hint.textContent;
hint.textContent=(t?t+' ':'')+(ready?'Офлайн-копия готова: приложение откроется без сети.':'Офлайн-копия появится после первой полной загрузки.');
}).catch(function(){});}
icons();}
};
