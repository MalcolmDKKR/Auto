'use strict';
/* ═══════════ SERVICE WORKER · офлайн-оболочка AutoTracker ═══════════
   Same-origin: network-first через cache:'reload' — обходит HTTP-кэш
   GitHub Pages, поэтому свежий деплой доезжает без Ctrl+F5.
   CDN: stale-while-revalidate. Supabase API/auth не перехватываются.
   Ключи кэша без query-строки: ?v=N не ломает офлайн-фallback. */
var VERSION='at-pwa-v5';
var SHELL=VERSION+'-shell';
var RUNTIME=VERSION+'-runtime';
var CORE=[
'./','./index.html','./manifest.webmanifest',
'./css/styles.css','./css/overrides.css',
'./js/config.js','./js/helpers.js','./js/core.js','./js/state.js','./js/overlays.js',
'./js/supabase.js','./js/auth.js','./js/sync.js','./js/charts.js','./js/render.js',
'./js/filters.js','./js/forms.js','./js/actions.js','./js/router.js','./js/pwa.js','./js/app.js',
'./icons/icon.svg','./icons/icon-maskable.svg'
];
var OPTIONAL=[
'./icons/icon-192.png','./icons/icon-512.png',
'./icons/icon-maskable-192.png','./icons/icon-maskable-512.png','./icons/apple-touch-icon.png'
];
var CDN_HOSTS=['cdn.jsdelivr.net','unpkg.com','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',function(e){
e.waitUntil(caches.open(SHELL).then(function(c){
return Promise.allSettled(CORE.map(function(u){return c.add(new Request(u,{cache:'reload'}));}));
}).then(function(){
return caches.open(RUNTIME).then(function(c){
return Promise.allSettled(OPTIONAL.map(function(u){return c.add(u);}));
});
}).then(function(){return self.skipWaiting();}));
});

self.addEventListener('activate',function(e){
e.waitUntil(caches.keys().then(function(keys){
return Promise.all(keys.filter(function(k){return k.indexOf('at-pwa-')===0&&k!==SHELL&&k!==RUNTIME;}).map(function(k){return caches.delete(k);}));
}).then(function(){return self.clients.claim();}));
});

self.addEventListener('message',function(e){
if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
});

self.addEventListener('fetch',function(e){
var req=e.request;
if(req.method!=='GET')return;
var url=new URL(req.url);
if(url.protocol!=='http:'&&url.protocol!=='https:')return;

if(url.origin===self.location.origin){
var isNav=req.mode==='navigate';
var key=isNav?new URL('./index.html',self.location.href).href:(url.origin+url.pathname);
e.respondWith(fetch(req,{cache:'reload'}).then(function(r){
if(r&&r.ok){var copy=r.clone();caches.open(SHELL).then(function(c){c.put(key,copy);}).catch(function(){});}
return r;
}).catch(function(){
return caches.match(key).then(function(hit){
if(hit)return hit;
if(isNav)return caches.match(new URL('./',self.location.href).href);
return caches.match(req,{ignoreSearch:true});
});
}));
return;
}

if(CDN_HOSTS.indexOf(url.hostname)>=0){
e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(hit){
var net=fetch(req).then(function(r){
if(r&&(r.ok||r.type==='opaque')){var copy=r.clone();caches.open(RUNTIME).then(function(c){c.put(req,copy);}).catch(function(){});}
return r;
}).catch(function(){return hit;});
return hit||net;
}));
}
});
