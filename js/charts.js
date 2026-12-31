'use strict';
/* ═══════════ ГРАФИКИ ═══════════ */
var Charts={map:{},
base:function(){return{txt:cssVar('--text2'),grid:cssVar('--line'),tipBg:cssVar('--surfaceSolid'),tipTxt:cssVar('--text'),tipLine:cssVar('--line2')};},
tip:function(b,cb){return{backgroundColor:b.tipBg,titleColor:b.tipTxt,bodyColor:b.tipTxt,borderColor:b.tipLine,borderWidth:1,padding:11,cornerRadius:10,displayColors:false,titleFont:{family:"'Inter',sans-serif",weight:'600'},bodyFont:{family:"'JetBrains Mono',monospace"},callbacks:cb};},
timeline:function(exp){if(!window.Chart)return;var g=groupPeriod(exp,ui.timelineMode);var keys=Object.keys(g).sort();
var wrap=$('timelineWrap'),empty=$('timelineEmpty');
if(!keys.length){wrap.hidden=true;empty.hidden=false;if(this.map.timeline){this.map.timeline.data.labels=[];this.map.timeline.data.datasets[0].data=[];this.map.timeline.update('none');}return;}
wrap.hidden=false;empty.hidden=true;
var b=this.base(),labels=keys.map(function(k){return periodLabel(k,ui.timelineMode);}),data=keys.map(function(k){return g[k];});
function grad(c){var area=c.chart.chartArea;if(!area)return'#22d3ee';var gr=c.chart.ctx.createLinearGradient(0,area.bottom,0,area.top);gr.addColorStop(0,'rgba(91,140,255,.55)');gr.addColorStop(1,'#22d3ee');return gr;}
if(this.map.timeline){var c=this.map.timeline;c.data.labels=labels;c.data.datasets[0].data=data;c.resize();c.update();return;}
this.map.timeline=new Chart($('timelineChart'),{type:'bar',data:{labels:labels,datasets:[{data:data,backgroundColor:grad,hoverBackgroundColor:'#5fe0f5',borderRadius:7,maxBarThickness:36}]},
options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:this.tip(b,{label:function(c){return fmtM(c.raw);}})},
scales:{y:{beginAtZero:true,ticks:{color:b.txt,callback:function(v){return v>=1000?(v/1000)+'k':v;},font:{family:"'JetBrains Mono',monospace",size:10}},grid:{color:b.grid},border:{display:false}},
x:{ticks:{color:b.txt,maxTicksLimit:8,font:{size:10}},grid:{display:false},border:{display:false}}}}});},
categories:function(exp){if(!window.Chart)return;var car=curCar();var sums={};exp.forEach(function(e){sums[e.category]=(sums[e.category]||0)+num(e.totalCost);});
var rows=car.categories.filter(function(c){return(sums[c.id]||0)>0;}).map(function(c){return{cat:c,val:sums[c.id]};}).sort(function(a,b){return b.val-a.val;});
var total=rows.reduce(function(s,r){return s+r.val;},0);
var wrap=$('catWrap'),empty=$('catEmpty');
if(!rows.length){wrap.hidden=true;empty.hidden=false;updateSpecificNode('catCenterTotal',fmtM0(0));fill($('catLegend'));if(this.map.cat){this.map.cat.data.labels=[];this.map.cat.data.datasets[0].data=[];this.map.cat.update('none');}return;}
wrap.hidden=false;empty.hidden=true;
updateSpecificNode('catCenterTotal',fmtM0(total));
var b=this.base(),labels=rows.map(function(r){return r.cat.name;}),data=rows.map(function(r){return r.val;}),colors=rows.map(function(r){return r.cat.color;});
if(this.map.cat){var c=this.map.cat;c.data.labels=labels;c.data.datasets[0].data=data;c.data.datasets[0].backgroundColor=colors;c.data.datasets[0].borderColor=b.tipBg;c.resize();c.update();}
else this.map.cat=new Chart($('catChart'),{type:'doughnut',data:{labels:labels,datasets:[{data:data,backgroundColor:colors,borderWidth:2,borderColor:b.tipBg,hoverOffset:9}]},
options:{responsive:true,maintainAspectRatio:false,cutout:'70%',plugins:{legend:{display:false},tooltip:this.tip(b,{label:function(c){var arr=c.chart.data.datasets[0].data;var t=arr.reduce(function(s,v){return s+num(v);},0);return c.label+': '+fmtM(c.raw)+(t>0?' ('+((num(c.raw)/t)*100).toFixed(1)+'%)':'');}})}}});
fill($('catLegend'),rows.map(function(r,i){return h('button',{'class':'legend-row','data-action':'legend-cat','data-cat':r.cat.id,'data-index':i},
dotEl(r.cat.color),h('span',{'class':'grow trunc',text:r.cat.name}),h('b',{text:fmtM0(r.val)}),h('span',{'class':'pct',text:total>0?((r.val/total)*100).toFixed(1)+'%':'0%'}));}));},
fuel:function(logs){if(!window.Chart)return;
/* Выбросы (fuelSuspect) не попадают на график — только достоверные сегменты */
var valid=logs.filter(function(l){return l.fuelConsumption!=null&&!l.fuelSuspect;}).sort(function(a,b){return num(a.mileage)-num(b.mileage);});
var wrap=$('fuelChartWrap'),empty=$('fuelChartEmpty');
if(valid.length<2){wrap.hidden=true;empty.hidden=false;if(this.map.fuel){this.map.fuel.data.labels=[];this.map.fuel.data.datasets[0].data=[];this.map.fuel.data.datasets[0].dates=[];this.map.fuel.update('none');}return;}
wrap.hidden=false;empty.hidden=true;
var b=this.base(),labels=valid.map(function(l){return fmtN(l.mileage)+' км';}),data=valid.map(function(l){return+num(l.fuelConsumption).toFixed(2);}),dates=valid.map(function(l){return l.date;});
function fillG(c){var area=c.chart.chartArea;if(!area)return'rgba(34,211,238,.12)';var g=c.chart.ctx.createLinearGradient(0,area.top,0,area.bottom);g.addColorStop(0,'rgba(34,211,238,.3)');g.addColorStop(1,'rgba(91,140,255,0)');return g;}
if(this.map.fuel){var c=this.map.fuel;c.data.labels=labels;c.data.datasets[0].data=data;c.data.datasets[0].dates=dates;c.data.datasets[0].pointBorderColor=b.tipBg;c.resize();c.update();return;}
this.map.fuel=new Chart($('fuelChart'),{type:'line',data:{labels:labels,datasets:[{data:data,dates:dates,borderColor:'#22d3ee',backgroundColor:fillG,borderWidth:2.5,fill:true,tension:.35,pointRadius:4,pointHoverRadius:6,pointBackgroundColor:'#22d3ee',pointBorderColor:b.tipBg,pointBorderWidth:1.5}]},
options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:this.tip(b,{title:function(items){var ds=items[0].chart.data.datasets[0];var d=ds.dates&&ds.dates[items[0].dataIndex];return d?fmtD(d):items[0].label;},label:function(c){return'Расход: '+num(c.raw).toFixed(1)+' л/100км';}})},
scales:{y:{beginAtZero:false,ticks:{color:b.txt,font:{family:"'JetBrains Mono',monospace",size:10}},grid:{color:b.grid},border:{display:false}},x:{ticks:{color:b.txt,maxTicksLimit:7,font:{size:10}},grid:{display:false},border:{display:false}}}}});},
mileage:function(logs){if(!window.Chart)return;var sorted=logs.slice().sort(function(a,b){return(a.date||'').localeCompare(b.date||'');});
var wrap=$('mileageChartWrap'),empty=$('mileageChartEmpty');
if(sorted.length<2){wrap.hidden=true;empty.hidden=false;if(this.map.mileage){this.map.mileage.data.labels=[];this.map.mileage.data.datasets[0].data=[];this.map.mileage.update('none');}return;}
wrap.hidden=false;empty.hidden=true;
var b=this.base(),labels=sorted.map(function(l){return fmtDs(l.date);}),data=sorted.map(function(l){return num(l.mileage);});
function fillG(c){var area=c.chart.chartArea;if(!area)return'rgba(167,139,250,.12)';var g=c.chart.ctx.createLinearGradient(0,area.top,0,area.bottom);g.addColorStop(0,'rgba(167,139,250,.32)');g.addColorStop(1,'rgba(91,140,255,0)');return g;}
if(this.map.mileage){var c=this.map.mileage;c.data.labels=labels;c.data.datasets[0].data=data;c.data.datasets[0].pointBorderColor=b.tipBg;c.resize();c.update();return;}
this.map.mileage=new Chart($('mileageChart'),{type:'line',data:{labels:labels,datasets:[{data:data,borderColor:'#a78bfa',backgroundColor:fillG,borderWidth:2.5,fill:true,tension:.25,pointRadius:3.5,pointHoverRadius:6,pointBackgroundColor:'#a78bfa',pointBorderColor:b.tipBg,pointBorderWidth:1.5}]},
options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:this.tip(b,{label:function(c){return'Пробег: '+fmtN(c.raw)+' км';}})},
scales:{y:{ticks:{color:b.txt,callback:function(v){return fmtN(v);},font:{family:"'JetBrains Mono',monospace",size:10}},grid:{color:b.grid},border:{display:false}},x:{ticks:{color:b.txt,maxTicksLimit:7,font:{size:10}},grid:{display:false},border:{display:false}}}}});},
restyle:function(){if(!window.Chart)return;var b=this.base();Chart.defaults.color=b.txt;var self=this;
Object.keys(this.map).forEach(function(k){var c=self.map[k];if(!c)return;
if(c.options.scales)Object.keys(c.options.scales).forEach(function(sk){var s=c.options.scales[sk];if(s.ticks)s.ticks.color=b.txt;if(s.grid&&s.grid.color)s.grid.color=b.grid;});
var t=c.options.plugins&&c.options.plugins.tooltip;if(t){t.backgroundColor=b.tipBg;t.titleColor=b.tipTxt;t.bodyColor=b.tipTxt;t.borderColor=b.tipLine;}
c.data.datasets.forEach(function(ds){if(c.config.type==='doughnut')ds.borderColor=b.tipBg;if(c.config.type==='line')ds.pointBorderColor=b.tipBg;});
c.update('none');});}
};
if(window.Chart){Chart.defaults.font.family="'Inter',system-ui,sans-serif";Chart.defaults.font.size=11;Chart.defaults.resizeDelay=160;
/* touchmove у Chart.js — non-passive listener на канвасе: скролл
пальцем по графику ждёт main thread. Убираем его из набора событий;
тап (touchstart) по-прежнему показывает тултип. */
Chart.defaults.events=['mousemove','mouseout','click','touchstart'];}
