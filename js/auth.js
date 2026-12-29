'use strict';
/* ═══════════ АККАУНТ: РЕГИСТРАЦИЯ / ВХОД / СЕАНС ═══════════ */
var Auth={user:null,mode:'login',busy:false,_sub:null,_bootGateShown:false,
init:function(){var self=this;
if(!SB.client){this.user=null;Render.account();return Promise.resolve();}
if(this._sub){try{this._sub.data.subscription.unsubscribe();}catch(e){}this._sub=null;}
this._sub=SB.client.auth.onAuthStateChange(function(event,session){
if(event==='SIGNED_OUT'){self._applySession(null);return;}
self._applySession(session||null);});
return SB.client.auth.getSession().then(function(res){
var session=res&&res.data?res.data.session:null;
self._applySession(session);
if(!self.user&&SB.configured()&&!self._bootGateShown){self._bootGateShown=true;self.showGate();}
}).catch(function(e){console.warn('Сеанс:',e.message);Render.account();});},
rebind:function(){this.user=null;return this.init();},
_applySession:function(session){
var u=session&&session.user?session.user:null;
var changed=(!!u!==!!this.user)||(u&&this.user&&u.id!==this.user.id);
this.user=u;
if(!changed){Render.account();return;}
if(u){this.hideGate();Sync.onAuthReady();}
else{Sync.onSignOut();}
Render.account();},
showGate:function(){var g=$('authGate');if(!g||!g.hidden)return;
if(!SB.configured()){Toast.show('Сначала подключите Supabase в настройках',{type:'info'});go('settings');return;}
this.setMode(this.mode);this.err('');g.hidden=false;setLock('auth',true);syncInert();icons();
requestAnimationFrame(function(){var f=$('authEmail');if(f)f.focus();});},
hideGate:function(){var g=$('authGate');if(!g||g.hidden)return;g.hidden=true;setLock('auth',false);syncInert();},
setMode:function(mode){this.mode=mode==='register'?'register':'login';var reg=this.mode==='register';
document.querySelectorAll('#authGate [data-auth="tab"]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-mode')===Auth.mode);});
$('authPass2Wrap').hidden=!reg;
$('authPass').setAttribute('autocomplete',reg?'new-password':'current-password');
$('authPass2').required=reg;
updateSpecificNode('authTitle',reg?'Создать аккаунт':'Семейный гараж');
updateSpecificNode('authSub',reg?'Аккаунт для доступа к вашему закрытому облаку.':'Войдите, чтобы данные синхронизировались между устройствами.');
fill($('authSubmit'),ic(reg?'user-plus':'log-in'),h('span',{text:reg?'Создать аккаунт':'Войти'}));
icons();},
err:function(msg){var el=$('authErr');if(!el)return;el.hidden=!msg;el.textContent=msg||'';},
_mapErr:function(e){var m=(e&&e.message)||String(e);
if(/Invalid login credentials/i.test(m))return'Неверный e-mail или пароль';
if(/Email not confirmed/i.test(m))return'E-mail не подтверждён — откройте письмо из Supabase';
if(/already registered|already been registered/i.test(m))return'Этот e-mail уже зарегистрирован — войдите';
if(/rate limit|too many/i.test(m))return'Слишком много попыток — подождите минуту';
if(/Password should be/i.test(m))return'Пароль слишком короткий (минимум 6 символов)';
if(/Failed to fetch|NetworkError|ERR_BLOCKED|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|fetch/i.test(m)){var host=SB.url?SB.url.replace(/^https?:\/\//,'').replace(/\/.*$/,''):'(URL не задан)';return'Нет связи с '+host+' — отключите блокировщик/антивирус, проверьте URL проекта или откройте в приватном окне';}
return m;},
submit:function(){if(this.busy)return;var self=this;
var email=$('authEmail').value.trim(),pass=$('authPass').value,reg=this.mode==='register';
if(!email||!pass){this.err('Заполните e-mail и пароль');return;}
if(pass.length<6){this.err('Пароль: минимум 6 символов');return;}
if(reg&&pass!==$('authPass2').value){this.err('Пароли не совпадают');return;}
if(!SB.client){this.err('Supabase не подключён');return;}
this.busy=true;var btn=$('authSubmit');btn.disabled=true;
fill(btn,ic('refresh-cw','ic spin'),h('span',{text:reg?'Создаём…':'Входим…'}));icons();this.err('');
var run=reg?SB.client.auth.signUp({email:email,password:pass}):SB.client.auth.signInWithPassword({email:email,password:pass});
run.then(function(res){
if(res.error)throw res.error;
if(reg&&!(res.data&&res.data.session)){self.setMode('login');Toast.show('Письмо с подтверждением отправлено на '+email,{type:'info',duration:9000});$('authPass').value='';$('authPass2').value='';return;}
Toast.show(reg?'Аккаунт создан':'Вход выполнен',{type:'ok'});$('authPass').value='';$('authPass2').value='';
}).catch(function(e){self.err(self._mapErr(e));}).then(function(){self.busy=false;btn.disabled=false;self.setMode(self.mode);});},
signOut:function(){var self=this;if(!SB.client||!this.user)return Promise.resolve();
return Modal.confirm('Выйти из аккаунта? Локальные данные останутся на устройстве, синхронизация остановится.',{title:'Выход',ok:'Выйти'}).then(function(ok){if(!ok)return;
return SB.client.auth.signOut().then(function(res){if(res.error)throw res.error;Toast.show('Вы вышли. Данные остались на устройстве',{type:'info'});self.showGate();}).catch(function(e){Toast.show('Ошибка выхода: '+e.message,{type:'err'});});});}
};
/* Делегирование событий внутри статичного контейнера auth-гейта */
(function(){var g=$('authGate');if(!g)return;
g.addEventListener('click',function(e){var t=e.target.closest('[data-auth]');if(!t)return;var a=t.getAttribute('data-auth');
if(a==='tab'){Auth.setMode(t.getAttribute('data-mode'));Auth.err('');}
else if(a==='eye'){var inp=$('authPass');var show=inp.type==='password';inp.type=show?'text':'password';t.setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');fill(t,ic(show?'eye-off':'eye'));icons();}});
$('authForm').addEventListener('submit',function(e){e.preventDefault();Auth.submit();});
})();
