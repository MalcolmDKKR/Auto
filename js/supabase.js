'use strict';
/* ═══════════ КЛИЕНТ SUPABASE ═══════════ */
var SB={client:null,url:'',key:'',
load:function(){
this.url=(StorageManager.get(KEYS.SB_URL)||AT_CONFIG.SUPABASE_URL||'').trim();
this.key=(StorageManager.get(KEYS.SB_KEY)||AT_CONFIG.SUPABASE_ANON_KEY||'').trim();},
configured:function(){return!!(this.client&&this.url&&this.key);},
init:function(){this.load();
if(!this.url||!this.key||!window.supabase)return false;
try{
var host=(this.url.match(/^https?:\/\/([^./]+)/)||[])[1]||'project';
this.client=window.supabase.createClient(this.url,this.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'at_sb_'+host}});
return true;
}catch(e){console.error('Supabase init:',e);this.client=null;return false;}},
setConfig:function(url,key){
if(this.client){try{this.client.auth.stopAutoRefresh();}catch(e){}}
this.client=null;
if(url)StorageManager.set(KEYS.SB_URL,url);else StorageManager.remove(KEYS.SB_URL);
if(key)StorageManager.set(KEYS.SB_KEY,key);else StorageManager.remove(KEYS.SB_KEY);
this.url=url;this.key=key;
if(!url||!key)return false;
return this.init();}
};