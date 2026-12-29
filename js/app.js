'use strict';
/* ═══════════ СТАРТ ═══════════ */
document.addEventListener('DOMContentLoaded',function(){
function boot(label,fn){try{fn();}catch(err){console.error('Сбой этапа «'+label+'»:',err);Toast.show('Сбой этапа «'+label+'»: '+err.message,{type:'err',duration:9000});}}
boot('роутер',initRouter);
boot('данные',function(){loadState();UIStore.restore();ViewsStore.load();if(!Array.isArray(appData.cars)||!appData.cars.length){appData=freshState();tombstones();}rebuildStamps();});
boot('облако',function(){SB.init();Sync.init();});
boot('аккаунт',function(){Auth.init();});
boot('тема',applyThemeBtn);
boot('формы',function(){resetExpense();resetFuel();resetPlan();});
boot('отрисовка',function(){Render.all();icons();});
boot('pwa',function(){PWA.init();});
});
