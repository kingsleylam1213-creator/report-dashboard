'use strict';
(async () => {
try{if(window.DASHBOARD_DATA_READY)await window.DASHBOARD_DATA_READY;}catch(e){document.getElementById('content').textContent='数据加载失败，请刷新重试或使用新版 Edge / Chrome。';return;}
const D=window.DASHBOARD_DATA;
if(!D){document.getElementById('content').innerHTML='<div class="error-panel">未能读取数据。请检查 data.js 是否与看板页面放在同一目录。</div>';return;}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':Number(v).toLocaleString('zh-CN',{maximumFractionDigits:1});
const pct=(n,d)=>d?(n/d*100).toFixed(1)+'%':'—';
const sum=(arr,f)=>arr.reduce((s,r)=>s+(Number(typeof f==='function'?f(r):r[f])||0),0);
const unique=a=>[...new Set(a.filter(x=>x!==null&&x!==undefined&&x!==''))];
const productMap=new Map(D.products.map(p=>[p.sku,p]));
const paths={overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',sales:'<path d="M4 19V5m0 14h17M8 15l4-5 4 2 5-7"/><path d="M17 5h4v4"/>',inventory:'<path d="m3 7 9-4 9 4v11l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v11M7 5l10 4"/>',listings:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',audit:'<path d="m12 3 8 4v6c0 5-8 9-8 9S4 18 4 13V7l8-4Z"/><path d="m8 12 3 3 5-6"/>',sources:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',reset:'<path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',order:'<path d="M6 3h12v19l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.info}</svg>`;
const TABS={overview:{title:'经营总览',en:'BUSINESS OVERVIEW',desc:'连接销量、库存与刊登，掌握服饰经营全貌。',accent:'#315d99',soft:'#eaf1fc'},sales:{title:'订单销量',en:'SALES PERFORMANCE',desc:'从平台到单品，查看实际发货销量与订单表现。',accent:'#365f91',soft:'#eaf0f8'},inventory:{title:'库存与库龄',en:'INVENTORY HEALTH',desc:'看清库存结构，识别高库龄商品与积压风险。',accent:'#365c83',soft:'#e9f1fa'},listings:{title:'刊登与在售',en:'LISTING COVERAGE',desc:'按渠道检查库存商品的在售覆盖，发现待刊登产品。',accent:'#475d9b',soft:'#edf0fc'},forecast:{title:'销售与清货测算',en:'STOCK FORECAST',desc:'按月估算现有库存的正常销量、进入清货的比例及采购成本。',accent:'#2c648e',soft:'#e8f2fa'},audit:{title:'SKU 匹配校验',en:'DATA RECONCILIATION',desc:'追溯每条匹配依据，保留未匹配记录与源文件行号。',accent:'#4e6190',soft:'#edf0f8'},sources:{title:'数据与口径',en:'DATA SOURCES',desc:'查看数据来源、统计口径与本地更新方式。',accent:'#415a7d',soft:'#edf2fa'}};
let tab=TABS[location.hash.slice(1)]?location.hash.slice(1):'overview';
const states={}; const tableViews=new Map(); let visibleRows=[], visibleColumns=[], activeTable='', toastTimer, metricIndex=0;
const chartViews=new Map();let chartIndex=0,chartSelection='',chartAnchor=null,chartAnchorRect=null;
const chartTip=document.createElement('div');chartTip.id='chart-data-label';chartTip.className='chart-data-label';chartTip.hidden=true;chartTip.setAttribute('role','status');chartTip.setAttribute('aria-live','polite');document.body.append(chartTip);
function interactiveChart(body,points,options={}){const id=String(chartIndex++);chartViews.set(id,{points,...options});return `<div class="interactive-chart ${options.small?'mini-chart':''}" data-chart-id="${id}">${body}${options.small?'':'<div class="chart-hint">点击图形或图例查看数据标签</div>'}</div>`;}
function closeChartLabel(){chartTip.hidden=true;chartSelection='';chartAnchor=null;chartAnchorRect=null;$$('.chart-selected').forEach(x=>x.classList.remove('chart-selected'));}
function showChartLabel(container,index,anchor){const data=chartViews.get(container.dataset.chartId),point=data?.points[index];if(!point)return;const key=container.dataset.chartId+':'+index;if(chartSelection===key&&!chartTip.hidden){closeChartLabel();return;}closeChartLabel();chartSelection=key;
  container.querySelectorAll(`[data-chart-point="${index}"]`).forEach(x=>x.classList.add('chart-selected'));
  chartTip.innerHTML=`<div class="chart-label-heading"><strong>${escape(point.title)}</strong><button type="button" data-close-chart-label aria-label="收起数据标签">×</button></div><div class="chart-label-values">${point.items.map(x=>`<div><span>${x.color?`<i style="background:${escape(x.color)}"></i>`:''}${escape(x.label)}</span><strong>${fmt(x.value)}<small>${escape(x.unit||'')}</small></strong>${x.share!==undefined?`<em>${escape(x.share)}</em>`:''}</div>`).join('')}</div>${point.note?`<div class="chart-label-note">${escape(point.note)}</div>`:''}`;
  chartTip.hidden=false;chartTip.style.left='0px';chartTip.style.top='0px';const rect=anchor?.getBoundingClientRect?.()||container.getBoundingClientRect(),box=chartTip.getBoundingClientRect(),gap=10;
  const top=rect.bottom+gap+box.height<=innerHeight-10?rect.bottom+gap:rect.top-box.height-gap;
  chartTip.style.left=Math.max(10,Math.min(rect.left,innerWidth-box.width-10))+'px';chartTip.style.top=Math.max(10,Math.min(top,innerHeight-box.height-10))+'px';
  chartAnchor=anchor||container;chartAnchorRect=chartAnchor.getBoundingClientRect();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-close-chart-label]')){closeChartLabel();return;}if(chartTip.contains(e.target))return;const container=e.target.closest('[data-chart-id]');if(!container){closeChartLabel();return;}const data=chartViews.get(container.dataset.chartId),pie=e.target.closest('[data-chart-pie]');let point=e.target.closest('[data-chart-point]'),index=point?Number(point.dataset.chartPoint):null;
  if(pie){const rect=pie.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2,radius=rect.width/2,total=sum(data.segments,x=>x);index=0;if(Math.hypot(dx,dy)>radius*.68&&total>0){const angle=(Math.atan2(dx,-dy)+Math.PI*2)%(Math.PI*2)/(Math.PI*2);let end=0;index=data.segments.findIndex(v=>(end+=v/total)>angle)+1;}point=pie;}
  if(index===null&&data?.type==='line'&&e.target.closest('svg')){const svg=e.target.closest('svg'),p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const x=p.matrixTransform(svg.getScreenCTM().inverse()).x;index=data.positions.reduce((best,v,i)=>Math.abs(v-x)<Math.abs(data.positions[best]-x)?i:best,0);}
  if(index===null)index=0;showChartLabel(container,index,point||e.target.closest('svg')||container);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeChartLabel();return;}if(!['Enter',' '].includes(e.key))return;const point=e.target.closest('[data-chart-point],[data-chart-pie]');if(!point)return;e.preventDefault();showChartLabel(point.closest('[data-chart-id]'),Number(point.dataset.chartPoint||0),point);});
window.addEventListener('resize',closeChartLabel);document.addEventListener('scroll',e=>{if(chartTip.contains(e.target)||!chartAnchor)return;const r=chartAnchor.getBoundingClientRect();if(Math.abs(r.top-chartAnchorRect.top)>1||Math.abs(r.left-chartAnchorRect.left)>1)closeChartLabel();},true);
let font='medium';try{font=localStorage.getItem('apparel-font')||font;}catch{}
const ageColors=['#b2c9ea','#6289bd','#d1b77b','#c59362','#a36b52'];
function defaults(t){return {platform:'',shop:'',site:'',category:'',size:'',color:'',warehouse:'',search:'',status:t==='sales'?'已发货':'',age:'',stock:'positive',dateField:'paidAt',start:'',end:'',view:t==='sales'?'sku':t==='listings'?'coverage':'',page:1,pageSize:12,sort:'',sortDir:-1,method:''};}
function state(){return states[tab]||(states[tab]=defaults(tab));}
function tableState(context='main'){return context==='summary'?(state().summaryTable||={page:1,pageSize:12,sort:'',sortDir:-1}):state();}
function product(sku){return productMap.get(sku)||{sku,name:'未建档产品',category:'未匹配',color:'',size:'',spu:'',skc:''};}
function purchaseCost(sku) {
  const prices = D.purchaseCosts?.bySku;
  return prices && Object.hasOwn(prices, sku) ? prices[sku] : null;
}
function channelOK(r,s){return (!s.platform||r.platform===s.platform)&&(!s.shop||r.shop===s.shop)&&(!s.site||r.site===s.site);}
function productOK(p,s){const q=s.search.trim().toLowerCase();return (!s.category||p.category===s.category)&&(!s.size||p.size===s.size)&&(!s.color||p.color===s.color)&&(!q||[p.sku,p.spu,p.skc,p.name,p.color,p.size].join(' ').toLowerCase().includes(q));}
function orderRows(s){return D.orders.filter(r=>channelOK(r,s)&&productOK(product(r.sku),s)&&(!s.warehouse||r.warehouse===s.warehouse)&&(!s.status||r.status===s.status)&&(!(s.start||s.end)||r[s.dateField])&&(!s.start||r[s.dateField]>=s.start)&&(!s.end||r[s.dateField]<=s.end));}
function inventoryRows(s){return D.inventory.filter(r=>productOK(product(r.sku),s)&&(!s.warehouse||r.warehouse===s.warehouse));}
function inventoryBySKU(s){const m=new Map();for(const r of inventoryRows(s)){let p=m.get(r.sku);if(!p){p={...product(r.sku),qty:0,ages:[0,0,0,0,0],warehouses:[],asOf:r.asOf,goodsCodes:[],complete:true};m.set(r.sku,p);}if(r.qty===null)p.complete=false;else p.qty+=r.qty;r.ages.forEach((n,i)=>{if(n!==null)p.ages[i]+=n;else p.complete=false;});p.warehouses.push(r.warehouse);p.goodsCodes.push(r.goodsCode);}return [...m.values()].map(p=>({...p,warehouses:unique(p.warehouses),goodsCodes:unique(p.goodsCodes),old:p.ages[2]+p.ages[3]+p.ages[4],over365:p.ages[4]}));}
function listingRows(s, includeUnmatched=false){return D.listings.filter(r=>channelOK(r,s)&&(includeUnmatched||Object.keys(r.components).length)&&(!s.mapping||(s.mapping==='matched')===!!Object.keys(r.components).length)&&(!s.status||r.status===s.status)&&(!s.method||r.methods.includes(s.method))&&(!s.search||[r.platformSKU,r.itemId,r.title,...Object.keys(r.components)].join(' ').toLowerCase().includes(s.search.toLowerCase()))&&(!s.category||Object.keys(r.components).some(k=>product(k).category===s.category))&&(!s.size||Object.keys(r.components).some(k=>product(k).size===s.size)));}
function coverage(s){
  const inv=new Map(inventoryBySKU(s).map(r=>[r.sku,r]));const links=new Map();
  for(const r of D.listings){if(!channelOK(r,s))continue;for(const sku of Object.keys(r.components)){if(!links.has(sku))links.set(sku,[]);links.get(sku).push(r);}}
  const pending=new Set();for(const r of D.issues)if(channelOK(r,s))for(const k of r.candidates||[])pending.add(k);
  const rows=[];for(const p of D.products){if(!productOK(p,s))continue;const stock=inv.get(p.sku);const qty=stock?stock.qty:0;if(s.stock==='positive'&&qty<=0)continue;if(s.stock==='zero'&&qty>0)continue;
    const all=links.get(p.sku)||[];const live=all.filter(r=>r.status==='在售');const direct=live.filter(r=>r.kind==='单品');const combo=live.filter(r=>r.kind==='组合');
    const status=direct.length?'已在售':combo.length?'仅组合在售':pending.has(p.sku)?'刊登待核对':all.length?'已刊登未在售':'待刊登';
    const row={...p,qty:stock?.complete===false?null:qty,old:stock?.old||0,ages:stock?.ages||[0,0,0,0,0],warehouses:stock?.warehouses||[],status,direct:direct.length,combo:combo.length,listingCount:all.length,links:all,stockKnown:!!stock};
    if(!s.status||status===s.status)rows.push(row);
  }return rows;
}
function salesBySKU(rows){const m=new Map();for(const r of rows){let p=m.get(r.sku);if(!p){p={...product(r.sku),qty:0,orders:new Set(),platforms:new Set(),shops:new Set()};m.set(r.sku,p);}p.qty+=r.qty||0;p.orders.add([r.platform,r.shop,r.orderId||r.fulfillmentId].join('|'));p.platforms.add(r.platform);p.shops.add(r.shop);}return [...m.values()].map(r=>({...r,orderCount:r.orders.size,platforms:[...r.platforms].join(' / '),shops:[...r.shops].join(' / ')}));}
const orderKey=r=>[r.platform,r.shop,r.orderId||r.fulfillmentId].join('|');
const orderCount=rows=>new Set(rows.map(orderKey)).size;
function metric(label,value,unit,note,ico,emphasis=false){const key=String(metricIndex++),selected=state().summary===key;return `<button type="button" class="metric ${emphasis?'emphasis':''} ${selected?'selected':''}" data-summary="${key}" aria-expanded="${selected}" aria-controls="summary-detail" aria-label="${escape(label)}：${escape(value)}${escape(unit)}，${selected?'收起':'查看'}明细"><span class="metric-label">${label}<span class="metric-icon">${icon(ico)}</span></span><span class="metric-value">${value}<small>${unit}</small></span><span class="metric-note">${note}</span><span class="metric-hint">${selected?'收起明细':'查看明细'}${icon('arrow')}</span></button>`;}
function metrics(items){return `<div class="metric-grid">${items.join('')}</div>`;}
function banner(text,warning=false,action=''){return `<div class="banner ${warning?'warning':''}">${icon('info')}<span>${text}</span>${action}</div>`;}
function panelHead(title,sub='',extra=''){return `<div class="panel-head"><div><h2>${title}</h2>${sub?`<div class="sub">${sub}</div>`:''}</div>${extra}</div>`;}
function empty(message='当前筛选下暂无数据',help='可调整筛选条件或点击重置筛选'){return `<div class="empty">${icon('search')}<span>${message}</span><small>${help}</small></div>`;}
function badge(text){const c={'已在售':'green','在售':'green','仅组合在售':'purple','待刊登':'orange','刊登待核对':'red','已刊登未在售':'red','已发货':'green','已取消':'red','未匹配':'orange'}[text]||'blue';return `<span class="badge ${c}">${escape(text||'未提供')}</span>`;}
function skuCell(r){return `<button class="sku-link" data-sku="${escape(r.sku)}">${escape(r.sku)}</button><span class="subtext">${escape(r.name||product(r.sku).name)}</span>`;}
function ageBar(ages){const n=sum(ages,x=>x);return interactiveChart(`<div class="age-bar" data-chart-point="0" role="button" tabindex="0" aria-label="查看库龄分布数据标签">${ages.map((x,i)=>`<i title="${D.meta.ageLabels[i]}：${fmt(x)}" style="width:${n?x/n*100:0}%;background:${ageColors[i]}"></i>`).join('')}</div>`,[{title:'库龄分布',items:ages.map((value,i)=>({label:D.meta.ageLabels[i],value,unit:'件',color:ageColors[i],share:pct(value,n)}))}],{small:true});}
function donut(segments,total,label){let cursor=0;const n=sum(segments,'value'),unit=label.includes('SKU')?'SKU':label.includes('件')?'件':'条';const stops=segments.map(x=>{const a=cursor;cursor+=n?x.value/n*100:0;return `${x.color} ${a}% ${cursor}%`;});const items=segments.map(x=>({label:x.label,value:x.value,unit,color:x.color,share:pct(x.value,n)})),points=[{title:label,items,note:'占比以当前图表全部分类合计为分母。'},...items.map(x=>({title:x.label,items:[x],note:'占比以当前图表全部分类合计为分母。'}))];return interactiveChart(`<div class="donut-wrap"><div class="donut" data-chart-pie role="button" tabindex="0" aria-label="查看${escape(label)}数据标签" style="background:${n?'conic-gradient('+stops.join(',')+')':'#edf3fa'}"><div class="donut-center"><strong>${fmt(total)}</strong><span>${label}</span></div></div><div class="donut-legend">${segments.map((x,i)=>`<div class="legend-row" data-chart-point="${i+1}" role="button" tabindex="0" aria-label="查看${escape(x.label)}数据标签"><span class="legend-name"><i style="background:${x.color}"></i>${escape(x.label)}</span><strong>${fmt(x.value)}</strong></div>`).join('')}</div></div>`,points,{type:'pie',segments:segments.map(x=>x.value)});}
function trendChart(rows){
  if(!rows.length)return empty();const counts=new Map();for(const r of rows){const date=r[state().dateField||'paidAt'];if(date){const m=date.slice(0,7);counts.set(m,(counts.get(m)||0)+(r.qty||0));}}
  if(!counts.size)return empty('所选日期口径下没有有效日期','请切换日期口径');
  let months=[...counts.keys()].sort();const start=months[0],end=months.at(-1);const [sy,sm]=start.split('-').map(Number),[ey,em]=end.split('-').map(Number);months=[];for(let n=sy*12+sm-1;n<=ey*12+em-1;n++)months.push(`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`);
  const w=650,h=240,L=44,R=15,T=22,B=39,max=Math.max(...counts.values(),1),step=Math.max(1,Math.ceil(max/4/10)*10),ceil=step*4;const x=i=>L+i*(w-L-R)/Math.max(months.length-1,1), y=n=>h-B-n/ceil*(h-T-B);const pts=months.map((m,i)=>[x(i),y(counts.get(m)||0)]);const d=pts.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ');const area=d+` L${x(months.length-1)},${h-B} L${L},${h-B} Z`;
  const datedTotal=sum([...counts.values()],x=>x),points=months.map(m=>({title:m+' · '+({paidAt:'付款日期',createdAt:'创建日期',shippedAt:'发货日期'}[state().dateField]||'付款日期'),items:[{label:'单品数量',value:counts.get(m)||0,unit:'件',color:TABS[tab].accent,share:pct(counts.get(m)||0,datedTotal)}],note:counts.has(m)?'占当前筛选范围内有有效日期的单品数量；缺失日期不计入趋势。':'当前源数据中该月无符合筛选的有效日期记录。'}));
  return interactiveChart(`<div class="chart"><svg viewBox="0 0 ${w} ${h}" role="group" aria-label="月度单品销量趋势，点击数据点查看标签"><defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${TABS[tab].accent}" stop-opacity=".17"/><stop offset="100%" stop-color="${TABS[tab].accent}" stop-opacity=".01"/></linearGradient></defs>${[0,1,2,3,4].map(i=>`<line class="grid-line" x1="${L}" x2="${w-R}" y1="${y(i*step)}" y2="${y(i*step)}"/><text x="${L-10}" y="${y(i*step)+4}" text-anchor="end">${fmt(i*step)}</text>`).join('')}<path d="${area}" fill="url(#trend-fill)"/><path d="${d}" fill="none" stroke="${TABS[tab].accent}" stroke-width="2.5" stroke-linejoin="round"/>${pts.map((p,i)=>`<g data-chart-point="${i}" role="button" tabindex="0" aria-label="${escape(months[i])}，${fmt(counts.get(months[i])||0)}件，查看数据标签"><circle class="chart-hit" cx="${p[0]}" cy="${p[1]}" r="12" fill="transparent"/><circle class="chart-dot" cx="${p[0]}" cy="${p[1]}" r="3.5" stroke="${TABS[tab].accent}" stroke-width="2" fill="white"/></g>`).join('')}${months.map((m,i)=>`<text x="${x(i)}" y="${h-13}" text-anchor="middle">${Number(m.slice(5))}月</text>`).join('')}<text x="${L}" y="11">单位：件 · ${start.slice(0,4)}年</text></svg></div>`,points,{type:'line',positions:pts.map(p=>p[0])});
}
function rankChart(rows,field,value='qty',limit=5){const m=new Map();for(const r of rows){const k=r[field]||'未提供';m.set(k,(m.get(k)||0)+(Number(r[value])||0));}const sorted=[...m].sort((a,b)=>b[1]-a[1]).slice(0,limit),total=sum([...m.values()],x=>x);const max=Math.max(...sorted.map(x=>x[1]),1),unit=field==='method'?'条':'件',label=field==='method'?'匹配依据计次':tab==='inventory'?'库存数量':'单品数量';return sorted.length?interactiveChart(`<div class="ranking">${sorted.map(([k,v],i)=>`<div class="rank-row" data-chart-point="${i}" role="button" tabindex="0" aria-label="${escape(k)}，${fmt(v)}${unit}，查看数据标签"><span class="rank-no">${String(i+1).padStart(2,'0')}</span><span>${escape(k)}</span><div class="rank-bar"><i style="width:${v/max*100}%"></i></div><span class="rank-value">${fmt(v)}</span></div>`).join('')}</div>`,sorted.map(([k,v])=>({title:k,items:[{label,value:v,unit,color:TABS[tab].accent,share:pct(v,total)}],note:field==='method'?'占全部匹配依据计次，同一商品可能有多个依据。':'占当前筛选范围内全部分类合计，分母包含未进入排行的分类。'}))):empty();}
function selectField(key,label,options,all){const s=state();return `<div class="filter-field"><label for="f-${key}">${label}</label><select id="f-${key}" data-filter="${key}"><option value="">${all||'全部'}</option>${options.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${escape(v)}" ${s[key]===v?'selected':''}>${escape(l)}</option>`;}).join('')}</select></div>`;}
function renderFilters(){const s=state();const channels=[...D.listings,...D.orders,...D.salesCodes],historyMode=tab==='inventory'&&s.inventoryView==='history',historic=historyMode?(D.inventoryHistory?.snapshots||[]).flatMap(x=>x.rows):[],dimensions=historyMode?[...D.products,...historic]:D.products;let f='';
  const listingQuery = tab === 'listings' && s.view === 'details';
  if(['overview','sales','listings','audit'].includes(tab)){
    f+=selectField('platform','平台',unique(channels.map(r=>r.platform)).sort(),'全部平台');
    f+=selectField('shop','店铺',unique(channels.filter(r=>!s.platform||r.platform===s.platform).map(r=>r.shop)).sort(),'全部店铺');
    f+=selectField('site','站点',unique(channels.filter(r=>(!s.platform||r.platform===s.platform)&&(!s.shop||r.shop===s.shop)).map(r=>r.site)).sort(),'全部站点');
  }
  if(!['audit','sources'].includes(tab)){
    f+=selectField('category','产品分类',unique(dimensions.map(r=>r.category)).sort(),'全部分类');
    if(tab!=='overview'){f+=selectField('size','尺码',unique(dimensions.map(r=>r.size)).sort(),'全部尺码');f+=selectField('color','颜色',unique(dimensions.map(r=>r.color)).sort(),'全部颜色');}
    if(!listingQuery&&['inventory','listings','sales','forecast'].includes(tab))f+=selectField('warehouse','仓库',unique([...D.inventory,...historic].map(r=>r.warehouse)).sort(),'全部仓库');
  }
  if(['sales','overview'].includes(tab)){
    f+=`<div class="filter-field"><label for="f-dateField">日期口径</label><select id="f-dateField" data-filter="dateField">${[['paidAt','付款日期'],['createdAt','创建日期'],['shippedAt','发货日期']].map(([v,l])=>`<option value="${v}" ${s.dateField===v?'selected':''}>${l}</option>`).join('')}</select></div>`;
    for(const [key,label] of [['start','开始日期'],['end','结束日期']])f+=`<div class="filter-field"><label for="f-${key}">${label}</label><input type="date" id="f-${key}" data-filter="${key}" value="${escape(s[key])}"></div>`;
    if(tab==='sales')f+=selectField('status','履约单状态',unique(D.orders.map(r=>r.status)),'全部状态');
  }
  if(tab==='inventory'&&!historyMode)f+=selectField('age','库龄筛选',[['2','181天及以上'],['3','271天及以上'],['4','365天以上']],'全部库龄');
  if(listingQuery){
    f+=selectField('listingStatus','商品状态',unique(D.listings.map(r=>r.status)).sort(),'全部商品状态');
    for(const [key,label] of [['listingStart','上架开始日期'],['listingEnd','上架结束日期']]){
      f+=`<div class="filter-field"><label for="f-${key}">${label}</label><input type="date" id="f-${key}" data-filter="${key}" value="${escape(s[key]||'')}"></div>`;
    }
  }else if(tab==='listings'){
    f+=`<div class="filter-field"><label for="f-stock">库存范围</label><select id="f-stock" data-filter="stock">${[['positive','有库存产品'],['','全部档案产品'],['zero','未见正库存产品']].map(([v,l])=>`<option value="${v}" ${s.stock===v?'selected':''}>${l}</option>`).join('')}</select></div>`;
    f+=selectField('status','刊登状态',['已在售','仅组合在售','已刊登未在售','待刊登','刊登待核对'],'全部状态');
  }
  if(tab==='audit'){f+=selectField('mapping','匹配状态',[['matched','已匹配'],['unmatched','待核对']],'全部状态');f+=selectField('method','匹配方式',unique(D.listings.flatMap(r=>r.methods)).sort(),'全部方式');}
  if(tab!=='sources')f+=`<div class="filter-field search"><label for="f-search">搜索</label><input id="f-search" data-filter="search" placeholder="${tab==='audit'?'平台 SKU / 商品标题':'SKU / SPU / 商品名称'}" value="${escape(s.search)}" autocomplete="off"></div>`;
  if(tab==='sources')f=`<div class="filter-field search"><label for="f-search">查找来源或口径</label><input id="f-search" data-filter="search" placeholder="输入来源或口径关键字" value="${escape(s.search)}"></div>`;
  $('#filters').innerHTML=f;
}
const C={
 sku:{key:'sku',label:'单品 SKU / 商品',exportLabel:'单品SKU',render:skuCell},
 category:{key:'category',label:'产品分类'},color:{key:'color',label:'颜色'},size:{key:'size',label:'尺码'},spu:{key:'spu',label:'SPU'},skc:{key:'skc',label:'SKC'},
 qty:{key:'qty',label:'销量（件）',numeric:true,render:r=>`<strong>${fmt(r.qty)}</strong>`},stock:{key:'qty',label:'库存（件）',numeric:true,render:r=>`<strong>${fmt(r.qty)}</strong>`},
 status:{key:'status',label:'状态',render:r=>badge(r.status)},orderCount:{key:'orderCount',label:'订单数',numeric:true},
};
function table(rows,columns,{title='数据明细',view='',note='',defaultSort='qty',id='detail',context='main',controls='',caption='',compact=false}={}){
  const s=tableState(context);if(context==='main'){visibleRows=rows;visibleColumns=columns;activeTable=id;}
  const sortKey=s.sort||defaultSort;const sortColumn=columns.find(c=>c.key===sortKey);
  rows=[...rows].sort((a,b)=>{let av=sortColumn?.value?sortColumn.value(a):a[sortKey],bv=sortColumn?.value?sortColumn.value(b):b[sortKey];if(['paidAt','createdAt','shippedAt','listedTime'].includes(sortKey)&&(!av||!bv))return !av&&!bv?0:!av?1:-1;if(sortColumn?.numeric||typeof av==='number'||typeof bv==='number')return ((av??-Infinity)-(bv??-Infinity))*s.sortDir;return String(av??'').localeCompare(String(bv??''),'zh-CN')*s.sortDir;});
  tableViews.set(context,{rows,columns,title});if(context==='main')visibleRows=rows;
  const pages=Math.max(1,Math.ceil(rows.length/s.pageSize));s.page=Math.max(1,Math.min(s.page,pages));const start=(s.page-1)*s.pageSize;const page=rows.slice(start,start+s.pageSize);
  return `<section class="panel${compact?' inventory-table-compact':''}" data-table="${context}"><div class="table-toolbar"><div><div class="table-heading"><h2>${title}</h2><span class="table-count">${fmt(rows.length)} 条</span></div>${caption?`<div class="summary-caption">${caption}</div>`:''}</div><div class="table-actions">${view}<button class="button secondary mini" data-action="export">${icon('download')}${context==='summary'?'导出本项全部明细':'导出筛选结果'}</button>${controls}</div></div>${rows.length?`<div class="table-scroll"><table><thead><tr>${columns.map(c=>`<th class="${c.numeric?'num':''}"><button data-sort="${c.key}" aria-label="按${c.label}排序">${c.label}<span>${sortKey===c.key?(s.sortDir===1?'↑':'↓'):'↕'}</span></button></th>`).join('')}</tr></thead><tbody>${page.map(r=>`<tr>${columns.map(c=>`<td class="${c.numeric?'num':''}" title="${escape(c.title?c.title(r):Array.isArray(r[c.key])?r[c.key].join(' / '):r[c.key]??'')}">${c.render?c.render(r):escape(c.numeric?fmt(r[c.key]):Array.isArray(r[c.key])?r[c.key].join(' / '):r[c.key]||'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty()}<div class="pagination"><span>共 ${fmt(rows.length)} 条${rows.length?`，显示 ${start+1}–${Math.min(start+s.pageSize,rows.length)} 条`:''}</span><div class="pagination-controls"><label>每页 <select data-action="page-size">${[12,25,50,100].map(n=>`<option ${s.pageSize===n?'selected':''}>${n}</option>`).join('')}</select></label><button data-action="prev" ${s.page<=1?'disabled':''}>上一页</button><span>${s.page} / ${pages}</span><button data-action="next" ${s.page>=pages?'disabled':''}>下一页</button></div></div>${note?`<div class="table-note">${note}</div>`:''}</section>`;
}
function segments(options){return `<div class="segmented">${options.map(([key,label])=>`<button data-view="${key}" class="${state().view===key?'active':''}">${label}</button>`).join('')}</div>`;}
function overview(){const s={...state(),status:'已发货',stock:'positive'};const orders=orderRows(s),inv=inventoryBySKU(s),cov=coverage({...s,status:''});const total=sum(inv,'qty'),old=sum(inv,'old'),covered=cov.filter(r=>r.status==='已在售'||r.status==='仅组合在售'),waiting=cov.filter(r=>r.status==='待刊登');
  const ages=D.meta.ageLabels.map((label,i)=>({label,value:sum(inv,r=>r.ages[i]),color:ageColors[i]}));
  let html=metrics([metric('已发货单品销量',fmt(sum(orders,'qty')),'件',`${fmt(orderCount(orders))} 个平台订单 · 排除已取消`,'sales',true),metric('库龄库存总量',fmt(total),'件',`${fmt(inv.filter(r=>r.qty>0).length)} 个有库存单品 SKU`,'inventory'),metric('高库龄库存',fmt(old),'件',`181天及以上 · 占比 ${pct(old,total)}`,'order'),metric('有库存待刊登',fmt(waiting.length),'SKU',`在售覆盖率 ${pct(covered.length,cov.length)} · 含组合覆盖`,'listings')]);
  html+=`<div class="grid-two"><section class="panel">${panelHead('销量走势','按月汇总已发货单品数量',`<span class="small-pill">${{paidAt:'付款日期',createdAt:'创建日期',shippedAt:'发货日期'}[s.dateField]}</span>`)}${trendChart(orders)}</section><section class="panel">${panelHead('库存库龄结构','库龄快照 · '+escape(D.inventory[0]?.asOf||'未提供'))}${donut(ages,total,'库龄库存 / 件')}<div class="insight-strip">365天以上库存 <strong>${fmt(sum(inv,'over365'))} 件</strong>，占总库存 ${pct(sum(inv,'over365'),total)}。</div></section></div>`;
  html+=`<div class="grid-equal"><section class="panel">${panelHead('平台销量分布','按当前筛选范围统计，单位：件')}${rankChart(orders,'platform')}</section><section class="panel">${panelHead('库存商品刊登覆盖','组合商品覆盖单独标记')} ${donut([{label:'已在售',value:cov.filter(r=>r.status==='已在售').length,color:'#4c79b8'},{label:'仅组合在售',value:cov.filter(r=>r.status==='仅组合在售').length,color:'#8d86be'},{label:'待刊登',value:waiting.length,color:'#d5b879'},{label:'其他 / 待核对',value:cov.filter(r=>!['已在售','仅组合在售','待刊登'].includes(r.status)).length,color:'#c58d77'}],cov.length,'有库存 / SKU')}</section></div>`;
  const saleMap=new Map(salesBySKU(orders).map(r=>[r.sku,r.qty]));const rows=cov.map(r=>({...r,sales: saleMap.get(r.sku)||0}));
  html+=table(rows,[C.sku,C.category,C.size,{key:'sales',label:'已发货销量',numeric:true},C.stock,{key:'old',label:'181天及以上',numeric:true},C.status],{title:'库存商品经营明细',defaultSort:'sales',note:'销量受所选日期与渠道筛选影响；库存为共享仓快照。点击 SKU 可查看产品、库龄与原始刊登信息。'});return html;
}
function sales(){const s=state();const rows=orderRows(s),qty=sum(rows,'qty'),cancelled=orderRows({...s,status:'已取消'});let html=metrics([metric(s.status==='已发货'?'已发货单品销量':'所选状态单品数量',fmt(qty),'件','直接汇总对应单品 SKU 数量','sales',true),metric('平台订单数',fmt(orderCount(rows)),'单','按平台 + 店铺 + 平台订单号去重','order'),metric('销售单品',fmt(unique(rows.map(r=>r.sku)).length),'SKU',`${fmt(rows.length)} 条单品明细`,'inventory'),metric('已取消单品数量',fmt(sum(cancelled,'qty')),'件','同一日期和渠道范围；默认不计入销量','info')]);
  const missing=D.orders.filter(r=>!r[s.dateField]&&channelOK(r,s)&&(!s.status||s.status===r.status)).length;
  if(missing)html+=banner(`${fmt(missing)} 条源记录缺少所选日期；指定日期区间时这些记录不参与统计，未指定区间时保留在总量中。`,true);
  html+=`<div class="grid-two"><section class="panel">${panelHead('月度单品销量','未提供订单金额，不计算销售额或客单价')}${trendChart(rows)}</section><section class="panel">${panelHead('店铺销量排行','所选履约状态 · 单位：件')}${rankChart(rows,'shop', 'qty',6)}</section></div>`;
  const v=segments([['sku','单品汇总'],['rows','订单明细']]);
  if(s.view==='rows')html+=table(rows.map(r=>({...r,name:product(r.sku).name})),summaryOrderColumns(s),{title:'订单销量明细',view:v,defaultSort:s.dateField,note:'合并全部订单文件；唯一重叠业务明细取较新版本。默认按所选日期倒序，缺失日期排在末尾；未提供记录的日期不补造订单。组合拆分行不重复乘商品数量，订单数按平台、店铺、平台订单号去重。'});
  else html+=table(salesBySKU(rows),[C.sku,C.category,C.color,C.size,C.qty,C.orderCount,{key:'platforms',label:'平台'},{key:'shops',label:'店铺'}],{title:'单品销量明细',view:v,note:'单品订单数分别去重，同一订单可包含多个单品，各行订单数之和可能大于整体订单数。'});return html;
}
function inventoryTabs(){return `<div class="inventory-tabs" role="group" aria-label="库存视图"><button data-inventory-view="current" class="${state().inventoryView!=='history'?'active':''}">库存库龄分析</button><button data-inventory-view="history" class="${state().inventoryView==='history'?'active':''}">历史变化与升级预警</button></div>`;}
function inventory(){if(state().inventoryView==='history')return inventoryHistory();const s=state();let rows=inventoryBySKU(s);if(s.age!=='')rows=rows.filter(r=>sum(r.ages.slice(Number(s.age)),x=>x)>0);const qty=sum(rows,'qty'),old=sum(rows,'old');let html=inventoryTabs()+metrics([metric('库龄库存总量',fmt(qty),'件','五个库龄区间数量之和','inventory',true),metric('有库存产品',fmt(rows.filter(r=>r.qty>0).length),'SKU',`${fmt(unique(rows.flatMap(r=>r.warehouses)).length)} 个仓库`,'order'),metric('181天及以上库存',fmt(old),'件',`占总库存 ${pct(old,qty)}`,'info'),metric('365天以上库存',fmt(sum(rows,'over365')),'件',`占总库存 ${pct(sum(rows,'over365'),qty)}`,'inventory')]);
  html+=`<div class="grid-equal"><section class="panel">${panelHead('库龄分布','单位：件 · 生成于 '+escape(D.inventory[0]?.asOf))}${donut(D.meta.ageLabels.map((label,i)=>({label,value:sum(rows,r=>r.ages[i]),color:ageColors[i]})),qty,'库龄库存 / 件')}</section><section class="panel">${panelHead('分类库存排行','按产品档案分类汇总')}${rankChart(rows,'category','qty',6)}</section></div>`;
  html+=table(rows,summaryInventoryColumns(),{title:'库存库龄明细',compact:true,note:'库龄筛选保留命中区间的 SKU，展示这些 SKU 的全部实物库存（含锁定量和预留量）。货值成本按表中库存件数乘采购单价计算，库存数量或单价缺失时留空。'});return html;
}
const listingViewLabels = [['coverage','库存覆盖'],['details','刊登查询']];
function sourceListingTimes(row) {
  return row.listedTimes || (row.listedAt ? [row.listedAt] : []);
}
function listingLookupRows(s) {
  const query = s.search.trim().toLowerCase();
  const exactCode = query && D.products.some(p => p.sku.toLowerCase() === query || p.spu.toLowerCase() === query);
  const scopedProducts = new Set(D.products.filter(p => {
    if (s.listingSKU && p.sku !== s.listingSKU) return false;
    if (exactCode && p.sku.toLowerCase() !== query && p.spu.toLowerCase() !== query) return false;
    return productOK(p,s);
  }).map(p => p.sku));
  const rows = [];
  for (const listing of D.listings) {
    if (!channelOK(listing,s) || (s.listingStatus && listing.status !== s.listingStatus)) continue;
    const components = Object.keys(listing.components);
    const matching = components.filter(k => scopedProducts.has(k));
    if (!matching.length) continue;
    const times = sourceListingTimes(listing);
    const listedTime = times.length === 1 ? times[0] : '';
    const date = listedTime.slice(0,10);
    if ((s.listingStart || s.listingEnd) && (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        (s.listingStart && date < s.listingStart) || (s.listingEnd && date > s.listingEnd))) continue;
    rows.push({
      ...listing, listedTime, listedTimeText: times.join(' / '), timeConflict: times.length > 1,
      spu:unique(matching.map(k=>product(k).spu)).join(' / '), skuText:matching.join(' / '),
      componentText:components.map(k=>k+' × '+listing.components[k]).join(' / ')
    });
  }
  return rows;
}
function listingPlatformCards(rows) {
  const groups = new Map();
  for (const row of rows) {
    const platform = row.platform || '未提供平台';
    if (!groups.has(platform)) groups.set(platform,{count:0,live:0,shops:new Set(),dates:[]});
    const group = groups.get(platform);
    group.count++;
    if (row.status === '在售') group.live++;
    if (row.shop) group.shops.add(row.shop);
    if (row.listedTime) group.dates.push(row.listedTime.slice(0,10));
  }
  if (!groups.size) return '';
  return `<div class="listing-platforms">${[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([name,group])=>{
    const dates = group.dates.sort();
    const span = dates.length ? (dates[0]===dates.at(-1)?dates[0]:dates[0]+' 至 '+dates.at(-1)) : '未提供上架时间';
    return `<div class="panel listing-platform"><strong>${escape(name)}</strong><span>${fmt(group.count)} 条刊登 · ${fmt(group.live)} 条在售 · ${fmt(group.shops.size)} 家店铺</span><small>${escape(span)}</small></div>`;
  }).join('')}</div>`;
}
function listingQuery(s) {
  visibleRows = [];
  visibleColumns = [];
  if (s.listingStart && s.listingEnd && s.listingStart > s.listingEnd)
    return banner('上架开始日期不能晚于结束日期。',true);
  const rows = listingLookupRows(s);
  const undated = rows.filter(r=>!r.listedTime).length;
  const columns = [
    C.spu,{key:'skuText',label:'档案 SKU'},{key:'platform',label:'平台'},{key:'shop',label:'店铺'},
    {key:'site',label:'站点',title:r=>r.site + ' · ' + r.siteSource},
    {key:'listedTime',label:'上架时间',render:r=>r.timeConflict?'待核对':escape(r.listedTime||'未提供'),
      title:r=>r.listedTimeText,exportAfter:{key:'listedTimeText',label:'源上架时间（含待核对值）'}},
    C.status,{key:'kind',label:'刊登类型'},{key:'platformSKU',label:'原始平台 SKU'},
    {key:'itemId',label:'商品 ID'},{key:'componentText',label:'全部组合成分 / 单品'}
  ];
  const note = '每行是一条已匹配的刊登记录。时间取商品管理源表“上架时间”，沿用源表时间。缺失或冲突的记录可在不限制日期时查看，冲突的原值可悬停或导出核对。';
  return listingPlatformCards(rows)+table(rows,columns,{
    title:'SPU / SKU 刊登记录',defaultSort:'listedTime',compact:true,
    caption:(s.search.trim()?'搜索 '+escape(s.search.trim())+' · ':'')+fmt(unique(rows.map(r=>r.platform)).length)+' 个平台 · '+fmt(undated)+' 条时间缺失或待核对',
    note:note + (rows.length?'':' 当前条件下未查到已匹配的刊登，可清除筛选或前往 SKU 匹配校验。')
  });
}
function listings(){
  const s=state(), view=`<div class="listing-view">${segments(listingViewLabels)}</div>`;
  if(s.view==='details') return view + listingQuery(s);
  const all=coverage({...s,status:''}),rows=coverage(s),total=all.length,covered=all.filter(r=>['已在售','仅组合在售'].includes(r.status));
  let html=view+metrics([metric('库存商品在售覆盖率',pct(covered.length,total),'',`${fmt(covered.length)} / ${fmt(total)} 个所选范围 SKU`,'listings',true),metric('单品独立在售',fmt(all.filter(r=>r.status==='已在售').length),'SKU','有独立的单品在售记录','listings'),metric('仅组合在售',fmt(all.filter(r=>r.status==='仅组合在售').length),'SKU','通过组合商品覆盖，单独标记','inventory'),metric('待刊登产品',fmt(all.filter(r=>r.status==='待刊登').length),'SKU','所选渠道内未查到已匹配的刊登','info')]);
  html+=banner('共享仓库存不按店铺分摊。点击明细中的「查刊登」可查看 SKU 的渠道和时间。',false,`<button data-nav="audit">查看匹配校验 →</button>`);
  const count = (key,label) => ({key,label,numeric:true});
  return html+table(rows,[C.sku,C.spu,C.category,C.color,C.size,{...C.stock,render:r=>`<strong>${fmt(r.qty)}</strong>${ageBar(r.ages)}`},C.status,
    count('direct','独立在售刊登数'),count('combo','组合在售刊登数'),count('old','181天及以上'),listingLookupColumn],
    {title:'商品刊登覆盖明细',note:'“待刊登”表示在所选渠道的商品快照中未查到已匹配的刊登。组合在售计入覆盖。'});
}
function audit(){const s=state();const all=listingRows(s,true);const mapped=all.filter(r=>Object.keys(r.components).length),unmapped=all.filter(r=>!Object.keys(r.components).length);let html=metrics([metric('商品记录匹配率',pct(mapped.length,all.length),'',`${fmt(mapped.length)} / ${fmt(all.length)} 条去重商品记录`,'audit',true),metric('已匹配商品',fmt(mapped.length),'条','可追溯至产品档案与组合成分','listings'),metric('未匹配商品',fmt(unmapped.length),'条','含其他品类与待补充产品档案记录','info'),metric('订单 / 库存匹配率',pct(D.orders.filter(r=>r.matched).length,D.orders.length)+' / '+pct(D.inventory.filter(r=>r.matched).length,D.inventory.length),'','全部源记录 · 与当前渠道筛选无关','inventory')]);
  html+=banner('原始平台 SKU 全程保留。先精确匹配产品档案，再匹配完整边界；内部连接符唯一补配、缩写组合按已确认规则处理。未匹配不自动猜测品类或关联产品。',true);
  const methods=new Map();for(const r of all)for(const m of r.methods)methods.set(m,(methods.get(m)||0)+1);
  html+=`<div class="grid-equal"><section class="panel">${panelHead('商品匹配结果','按商品去重统计')}${donut([{label:'已匹配',value:mapped.length,color:'#6c94c7'},{label:'未匹配',value:unmapped.length,color:'#d1b188'}],all.length,'商品记录')}</section><section class="panel">${panelHead('匹配依据','同一商品可能包含多个匹配依据')}${rankChart([...methods].map(([method,qty])=>({method,qty})),'method','qty',6)}</section></div>`;
  const rows=all.map(r=>({...r,componentText:Object.entries(r.components).map(([k,q])=>k+' × '+q).join(' / '),methodsText:r.methods.join(' / '),sourceText:r.sourceRows.join(' / '),mappingStatus:Object.keys(r.components).length?'已匹配':'待核对'}));
  html+=table(rows,[{key:'platformSKU',label:'原始平台 SKU'},{key:'platform',label:'平台'},{key:'shop',label:'店铺'},{key:'mappingStatus',label:'匹配状态',render:r=>badge(r.mappingStatus)},{key:'componentText',label:'匹配单品与用量'},{key:'methodsText',label:'匹配依据'},{key:'candidates',label:'待确认候选（未计入覆盖）'},{key:'siteSource',label:'站点来源'},{key:'sourceText',label:'商品源表 / 行号'},{key:'title',label:'商品标题'}],{title:'SKU 匹配追溯',defaultSort:'mappingStatus',note:'平台 SKU 的前后“-”只用作候选边界，不按固定段数截取；不会把 L、XL、2XL 或不同颜色的 SKU 混为一体。'});return html;
}
const definitions=[
  ['库龄历史与升级预警','在“库存与库龄”的“历史变化与升级预警”中查看已归档的快照。每次更新自动保存，相同库存内容与库龄日期去重；可选择基准和本期，查看数量变化及升级线索。预警按仓库、货主、SKU核对，新增或未出现的记录不当作滚龄；现有分段报表不能确认同一批货的实际滚入量。'],
  ['汇总卡片明细','点击各业务页面顶部的汇总卡片，可在卡片下方展开全部对应明细。展开区支持独立排序、分页与导出，导出包含全部分页。再次点击卡片或“收起”可以关闭。比率卡片可切换分子明细与分母全部范围。'],
  ['销量与订单','单品销量直接汇总履约文件的“对应单品sku数量”。默认仅统计已发货，已取消可筛选。组合已拆成单品行，不再次乘商品数量。平台订单数按平台、店铺、平台订单号去重，平台订单号为空时使用履约单号。未提供金额字段，因此不显示销售额。'],
  ['库存与库龄','库存总量为 0–90天、91–180天、181–270天、271–365天、365天以上五个区间之和。高库龄指181天及以上。数据仅覆盖提供的仓库快照，不代表全部仓库或可售库存，未见库存不等于真实零库存。'],
  ['刊登覆盖与组合','按所选平台、店铺、站点检查；未选择时检查全部店铺。有独立单品在售记为“已在售”；仅有组合商品在售记为“仅组合在售”，计入覆盖。有记录但未在售记为“已刊登未在售”；未找到记录记为“待刊登”。候选关系未确认时显示“刊登待核对”。'],
  ['SKU 匹配规则','产品管理文件是单品、SPU、SKC、颜色、尺码和组合成分的依据。产品SKU非空时优先精确匹配；为空时查平台SKU的完整边界候选。严格匹配失败后，允许唯一的内部连接符补配。支持完整 A/B、A*2 及经确认的同SPU唯一前缀缩写组合；多个候选或未知成分保留待核对。'],
  ['渠道与销售代码','平台名称统一大小写及 Tiktok / TIKTOK SHOP 等明确名称。源站点为空且销售代码表中平台+店铺仅有一个站点时补充该站点，保留站点来源。销售代码表是2026年10月的参考表，不替代订单中的实际销售人员。共享仓库存不按销售代码或店铺分摊。'],
  ['筛选与导出','每个业务页独立保存筛选条件。导出当前视图的全部筛选结果，包含全部分页，文件为 UTF-8 BOM CSV，可用 Excel 打开。SKU、商品ID和订单号保留为文本内容，Excel导入时应将这些列指定为文本，避免长数字丢失精度。小、中、大字体会记住当前浏览器选择。'],
  ['更新数据','将最新 Excel 放回五个数据文件夹，双击“更新线上看板.cmd”。脚本会重读数据、提交到 GitHub 并等待 Pages 发布，显示“线上更新成功”后刷新网页即可。无需 GPT 或 Codex，需联网且 GitHub CLI 已登录。原“更新看板.cmd”只更新本地。'],
];
function sourceRows(){const keys={products:'产品档案',listings:'商品刊登',inventory:'库存库龄',orders:'履约订单',salesCodes:'销售代码'};return Object.entries(D.meta.sources).flatMap(([key,file])=>key==='orders'&&D.meta.orderImport?.files?D.meta.orderImport.files.map(f=>({source:keys[key],file:f.file,records:f.retainedRows,description:`源文件 ${fmt(f.inputRows)} 行，合并后保留 ${fmt(f.retainedRows)} 行；创建日期 ${f.dateRanges['创建日期'].min||'未提供'} 至 ${f.dateRanges['创建日期'].max||'未提供'}`})):[{source:keys[key],file,records:{products:D.meta.counts.products,listings:D.meta.counts.listingRows,inventory:D.meta.counts.inventoryRows,orders:D.meta.counts.orderRows,salesCodes:D.meta.counts.salesCodeRows}[key],description:{products:`另有 ${fmt(D.meta.counts.combos)} 个组合SKU`,listings:`去重后 ${fmt(D.meta.counts.listings)} 个商品`,inventory:'五个库龄区间',orders:'已拆分至单品SKU维度',salesCodes:'2026年10月参考表'}[key]}]);}
function sources(){const s=state(),q=s.search.toLowerCase();const sr=sourceRows().filter(r=>[r.source,r.file,r.description].join(' ').toLowerCase().includes(q));visibleRows=sr;visibleColumns=[{key:'source',label:'数据来源'},{key:'file',label:'源文件'},{key:'records',label:'记录数'},{key:'description',label:'说明'}];let html=`<div class="source-cards">${sr.map(r=>`<section class="panel source-card"><h3>${escape(r.source)}<span class="small-pill">XLSX</span></h3><div class="filename">${escape(r.file)}</div><div class="source-meta"><span>记录数<strong>${fmt(r.records)}</strong></span><span>${escape(r.description)}</span></div></section>`).join('')}</div>`;html+=`<section class="panel">${panelHead('统计口径与使用说明','数据按源文件快照展示，未连接实时业务系统')}<div class="definitions">${definitions.filter(r=>r.join(' ').toLowerCase().includes(q)).map(([h,p])=>`<div class="definition"><strong>${escape(h)}</strong>${escape(p)}</div>`).join('')}</div></section>`;return html;}
function inventoryViewRows(s){let rows=inventoryBySKU(s);if(s.age!=='')rows=rows.filter(r=>sum(r.ages.slice(Number(s.age)),x=>x)>0);return rows;}
function historyPeriod(snap){if(!snap)return '未选择';return snap.asOfStart?(snap.asOfStart+(snap.asOfEnd!==snap.asOfStart?'～'+snap.asOfEnd:'')):'库龄日期未提供';}
function historyContext(){
  const H=window.InventoryHistory,s=state(),archive=D.inventoryHistory||{snapshots:[]},snapshots=archive.snapshots;
  const current=snapshots.find(x=>x.id===(s.historyCurrent||archive.currentId))||snapshots.at(-1);
  const base=s.historyBase!==undefined?snapshots.find(x=>x.id===s.historyBase)||null:H.defaultBaseline(snapshots,current);
  const scoped=snap=>snap?{...snap,rows:snap.rows.filter(r=>productOK(r,s)&&(!s.warehouse||r.warehouse===s.warehouse))}:null;
  const now=scoped(current),before=scoped(base),records=H.compare(before,now),threshold=Number(s.historyThreshold||2);
  return {H,s,snapshots,current,base,now,before,records,threshold,nowMetrics:now?H.metrics(now.rows):null,baseMetrics:before?H.metrics(before.rows):null,scoped};
}
function historyDelta(now,before){if(now==null||before==null)return '<span class="text-muted">—</span>';const d=now-before;return `<span class="history-delta ${d>0?'up':d<0?'down':'flat'}">${d>0?'+':''}${fmt(d)}</span>`;}
function historySigned(n){return n==null?'—':(n>0?'+':'')+fmt(n);}
function historyChart(series,labels,colors,title){
  const points=series.flatMap(x=>x.values).filter(n=>typeof n==='number'&&Number.isFinite(n));if(!points.length)return empty('暂无可用库龄数据','快照中的缺失数量不会当作零绘制');
  const W=640,H=250,L=49,R=18,T=20,B=50,max=Math.max(1,...points),step=Math.max(1,Math.ceil(max/4)),top=step*4;
  const x=i=>labels.length===1?(L+W-R)/2:L+i*(W-L-R)/(labels.length-1),y=n=>H-B-n/top*(H-T-B);
  const dataPoints=labels.map((label,i)=>({title:label,items:series.map((line,j)=>({label:line.label,value:line.values[i],unit:'件',color:colors[j]})),note:title+' · 当前筛选范围；缺失数量显示“—”，不当作零。'}));
  return interactiveChart(`<div class="chart history-chart"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${escape(title)}，点击数据点查看标签">${[0,1,2,3,4].map(i=>`<line class="grid-line" x1="${L}" x2="${W-R}" y1="${y(i*step)}" y2="${y(i*step)}"/><text x="${L-8}" y="${y(i*step)+4}" text-anchor="end">${fmt(i*step)}</text>`).join('')}${series.map((line,j)=>{let d='',connected=false;line.values.forEach((n,i)=>{if(n==null){connected=false;return;}d+=(connected?' L':' M')+x(i)+','+y(n);connected=true;});return `<path d="${d}" fill="none" stroke="${colors[j]}" stroke-width="2.3" stroke-linejoin="round"/>${line.values.map((n,i)=>n==null?'':`<g data-chart-point="${i}" role="button" tabindex="0" aria-label="${escape(labels[i]+' '+line.label)}，${fmt(n)}件，查看数据标签"><circle class="chart-hit" cx="${x(i)}" cy="${y(n)}" r="12" fill="transparent"/><circle class="chart-dot" cx="${x(i)}" cy="${y(n)}" r="${labels.length===1?4:3}" fill="white" stroke="${colors[j]}" stroke-width="2"/></g>`).join('')}`;}).join('')}${labels.map((label,i)=>i===0||i===labels.length-1||i%Math.max(1,Math.ceil(labels.length/7))===0?`<text x="${x(i)}" y="${H-24}" text-anchor="middle">${escape(label.length>10?label.slice(5,10)+'*':label.slice(5))}</text>`:'').join('')}</svg><div class="legend">${series.map((line,i)=>`<span data-chart-point="${labels.length-1}" role="button" tabindex="0" aria-label="查看最新快照${escape(line.label)}数据"><i style="background:${colors[i]}"></i>${line.label}</span>`).join('')}</div></div>`,dataPoints,{type:'line',positions:labels.map((_,i)=>x(i))});
}
function historyRank(rows,positive){const ranked=rows.filter(r=>r.deltaOld!=null&&(positive?r.deltaOld>0:r.deltaOld<0)).sort((a,b)=>positive?b.deltaOld-a.deltaOld:a.deltaOld-b.deltaOld).slice(0,10),max=Math.max(1,...ranked.map(r=>Math.abs(r.deltaOld)));return ranked.length?interactiveChart(`<div class="ranking">${ranked.map((r,i)=>`<div class="rank-row" data-chart-point="${i}" role="button" tabindex="0" aria-label="${escape(r.spu)}，高库龄变化${historySigned(r.deltaOld)}件，查看数据标签"><span class="rank-no">${i+1}</span><span title="${escape(r.name)}">${escape(r.spu)}</span><div class="rank-bar"><i style="width:${Math.abs(r.deltaOld)/max*100}%;background:${positive?'#c67657':'#5784b7'}"></i></div><span class="rank-value">${historySigned(r.deltaOld)}</span></div>`).join('')}</div>`,ranked.map(r=>({title:r.spu+' · '+r.name,items:[{label:'基准181天及以上',value:r.beforeOld,unit:'件'},{label:'本期181天及以上',value:r.afterOld,unit:'件'},{label:'变化量',value:r.deltaOld,unit:'件',color:positive?'#c67657':'#5784b7',share:r.beforeOld?pct(r.deltaOld,r.beforeOld):'基准为0，不计算变化率'}],note:'本期 − 基准，仅统计两期完整可比的记录。'}))):empty(positive?'暂无可比的高库龄增长':'暂无可比的高库龄下降','仅统计两期记录完整可比的 SPU');}
function inventoryHistory(){
  const c=historyContext(),{H,s,snapshots,current,base,nowMetrics:n,baseMetrics:b,records,threshold}=c;
  if(!current)return inventoryTabs()+banner('还没有库龄历史快照。下次运行“更新线上看板.cmd”会自动保存当前基准。',true);
  const label=x=>historyPeriod(x)+' · '+x.source+' · '+x.id.slice(0,6),option=x=>`<option value="${x.id}">${escape(label(x))}</option>`;
  let html=inventoryTabs()+`<section class="panel history-controls"><div class="filter-field"><label for="history-current">本期快照</label><select id="history-current" data-history-field="historyCurrent">${snapshots.map(x=>`<option value="${x.id}" ${x.id===current.id?'selected':''}>${escape(label(x))}</option>`).join('')}</select></div><div class="filter-field"><label for="history-base">基准快照</label><select id="history-base" data-history-field="historyBase"><option value="">不设基准</option>${snapshots.filter(x=>x.id!==current.id).map(x=>`<option value="${x.id}" ${x.id===base?.id?'selected':''}>${escape(label(x))}</option>`).join('')}</select></div><div class="filter-field"><label for="history-threshold">升级预警起点</label><select id="history-threshold" data-history-field="historyThreshold">${[1,2,3,4].map(i=>`<option value="${i}" ${threshold===i?'selected':''}>${H.thresholds[i]}</option>`).join('')}</select></div><div class="filter-field"><label for="history-level">明细层级</label><select id="history-level" data-history-field="historyLevel"><option value="sku" ${s.historyLevel!=='spu'?'selected':''}>单品 SKU</option><option value="spu" ${s.historyLevel==='spu'?'selected':''}>SPU 汇总</option></select></div></section>`;
  const skuGroups=H.group(records,'sku',threshold),upgradeCount=skuGroups.filter(r=>r.isUpgrade).length;
  const kpi=(title,value,unit,note,list)=>`<button class="history-kpi ${s.historyList===list?'selected':''}" data-history-list="${list}"><span>${title}</span><strong>${fmt(value)}<small>${unit}</small></strong><div>${note}</div><em>查看明细 →</em></button>`;
  html+=`<div class="history-kpi-grid">${kpi('历史快照数',snapshots.length,'期','相同库存内容与库龄日期自动去重','snapshots')}${kpi('总库存数量',n.qty,'件','快照变化 '+historyDelta(n.qty,b?.qty),'all')}${kpi('181天及以上库存',n.old,'件','快照变化 '+historyDelta(n.old,b?.old),'old')}${kpi('高库龄 SKU 数',n.oldSKUs,'SKU','快照变化 '+historyDelta(n.oldSKUs,b?.oldSKUs),'old')}${kpi('365天以上库存',n.over365,'件','快照变化 '+historyDelta(n.over365,b?.over365),'over365')}${kpi('更高库龄升级预警',base?upgradeCount:null,'SKU',base?'首次出现更高库龄或疑似滚龄':'尚无基准，下一期自动开始对比','upgrade')}</div>`;
  html+=banner(`库龄历史自动留存，按仓库、货主和 SKU 核对。本期：${escape(historyPeriod(current))}；基准：${escape(historyPeriod(base))}。${!base?'目前尚未建立两期对比，显示现有快照，不生成历史变化或升级结论。':''}`);
  if(base&&base.asOfEnd>=current.asOfStart)html+=banner('两期库龄日期重叠、相同或倒序。数量变化仍按“本期－基准”展示；只有库龄日期确实前进的可比记录才参与升级预警，同日修订不判定自然滚龄。',true);
  if(n.invalid||(b?.invalid||0))html+=banner('快照含缺失或异常库龄数量。相关合计以“—”展示，这些记录不参与升级判断。',true);
  const periodMetrics=snapshots.map(x=>H.metrics(c.scoped(x).rows)),dates=snapshots.map(historyPeriod);
  html+=`<div class="grid-equal"><section class="panel">${panelHead('各库龄段历史趋势',snapshots.length===1?'当前为首期基准，后续快照会自动形成趋势':'按库龄生成日期排列，单位：件')}${historyChart(H.labels.map((label,i)=>({label,values:periodMetrics.map(m=>m.ages[i])})),dates,['#4574ad','#778cc5','#d2a45e','#c27c5b','#955d56'],'各库龄段历史趋势')}</section><section class="panel">${panelHead('高库龄数量变化','高库龄为181天及以上，365天以上单独展示')}${historyChart([{label:'181天及以上',values:periodMetrics.map(m=>m.old)},{label:'365天以上',values:periodMetrics.map(m=>m.over365)}],dates,['#c67457','#8f5d58'],'高库龄数量变化')}</section></div>`;
  const compareMetrics=[...H.labels.map((label,i)=>[label,b?.ages[i],n.ages[i]]),['高库龄合计（181天及以上）',b?.old,n.old],['总库存',b?.qty,n.qty],['高库龄 SKU 数',b?.oldSKUs,n.oldSKUs]];
  html+=`<section class="panel history-comparison">${panelHead('两期快照对比','变化量 = 本期快照 − 基准快照。基准为0时不计算变化率。')}<div class="table-scroll"><table><thead><tr><th>指标</th><th class="num">基准数量</th><th class="num">本期数量</th><th class="num">变化量</th><th class="num">变化率</th></tr></thead><tbody>${compareMetrics.map(([label,prev,now])=>`<tr><td>${label}</td><td class="num">${fmt(prev)}</td><td class="num">${fmt(now)}</td><td class="num">${historyDelta(now,prev)}</td><td class="num">${prev==null||now==null?'—':prev===0?'基准为0':historyDelta((now-prev)/prev*100,0)+'%'}</td></tr>`).join('')}</tbody></table></div><div class="table-note">快照合计变化包含各期提供的记录范围变化；新增记录、本期未出现与不可比记录会在明细中单独标记，不将缺失记录自动当作零库存。</div></section>`;
  const spu=H.group(records,'spu',threshold);
  html+=`<div class="grid-equal"><section class="panel">${panelHead('SPU 高库龄增长 TOP10','本期181天及以上数量 − 基准数量，单位：件')}${base?historyRank(spu,true):empty('下一期快照后开始对比','当前不补造增长记录')}</section><section class="panel">${panelHead('SPU 高库龄下降 TOP10','仅展示两期完整可比的 SPU，单位：件')}${base?historyRank(spu,false):empty('下一期快照后开始对比','当前不补造下降记录')}</section></div>`;
  html+=banner('“首次出现更高库龄”表示此前该仓库、货主、SKU 在该阈值以上为0，本期出现正数；“疑似滚龄”表示高库龄增加且较低库龄减少。现有分段报表没有批次流转明细，不能据此确认同一批货的实际滚入量。新增记录不会直接当作滚龄。',true);
  const mode=s.historyList||'all',select=`<div class="segmented"><select aria-label="历史明细范围" data-history-field="historyList">${[['all','全部产品'],['changed','仅有变化'],['upgrade','只看升级预警'],['increase','高库龄数量增加'],['old','181天及以上库存'],['over365','365天以上库存'],['new','新增记录'],['missing','本期未出现'],['invalid','不可比记录'],['snapshots','历史快照列表']].map(([v,t])=>`<option value="${v}" ${mode===v?'selected':''}>${t}</option>`).join('')}</select></div>`;
  if(mode==='snapshots'){
    const rows=snapshots.map((snap,i)=>({period:historyPeriod(snap),source:snap.source,capturedAt:snap.capturedAt,qty:periodMetrics[i].qty,old:periodMetrics[i].old,over365:periodMetrics[i].over365,records:c.scoped(snap).rows.length,id:snap.id}));
    html+=`<div id="history-detail">${table(rows,[{key:'period',label:'库龄生成日期'},{key:'source',label:'首次归档源文件'},{key:'capturedAt',label:'首次记录时间'},C.stock,{key:'old',label:'181天及以上',numeric:true},{key:'over365',label:'365天以上',numeric:true},{key:'records',label:'库存记录数',numeric:true}],{title:'库龄历史快照',defaultSort:'period',view:select,note:'相同库龄日期和库存内容不重复归档；同日内容发生修订则保留独立版本。即使移除原 Excel，也会保留已归档的历史。'})}</div>`;
  }else{
    const all=H.group(records,s.historyLevel||'sku',threshold),rows=all.filter(r=>mode==='changed'?r.changed:mode==='upgrade'?r.isUpgrade:mode==='increase'?r.hasIncrease||r.isUpgrade:mode==='old'?r.afterOld>0:mode==='over365'?r.after365>0:mode==='new'?r.state==='new':mode==='missing'?r.state==='missing':mode==='invalid'?!['comparable','baseline'].includes(r.state):true);
    const identifier=s.historyLevel==='spu'?[{key:'spu',label:'SPU / 产品',render:r=>`<strong>${escape(r.spu)}</strong><span class="subtext">${escape(r.name)}</span>`},{key:'skuText',label:'包含单品 SKU'}]:[C.sku,C.color,C.size];
    const cell=(current,change)=>`${fmt(current)}<span class="subtext">Δ ${change==null?'—':historyDelta(change,0)}</span>`;
    const columns=[...identifier,{key:'warningText',label:'升级预警 / 核对状态',title:r=>r.warningText+'；'+r.evidence,render:r=>`<span class="badge ${r.isUpgrade?'red':r.hasIncrease?'orange':'blue'}">${escape(r.warningText)}</span><span class="subtext">${escape(r.stateLabel)}</span>`},...H.labels.map((label,i)=>({key:'histAge'+i,label,numeric:true,value:r=>r.afterAges[i],render:r=>cell(r.afterAges[i],r.deltaAges[i]),title:r=>`基准：${fmt(r.beforeAges[i])}；本期：${fmt(r.afterAges[i])}；变化：${historySigned(r.deltaAges[i])}`})),{key:'afterOld',label:'181天及以上',numeric:true,render:r=>cell(r.afterOld,r.deltaOld)},{key:'afterQty',label:'总库存',numeric:true,render:r=>cell(r.afterQty,r.deltaQty)},{key:'warehouses',label:'仓库'},{key:'owners',label:'货主'}];
    html+=`<div id="history-detail">${table(rows,columns,{title:(s.historyLevel==='spu'?'SPU':'SKU')+' 各库龄段变化明细',defaultSort:base?'deltaOld':'afterQty',view:select,note:'单元格上方为本期数量，下方为相对基准的变化量。缺少一期、库龄缺失或异常时，变化量显示“—”，不以零替代。导出包含两期各库龄段原数、变化量和预警依据。'})}</div>`;
    tableViews.get('main').columns=[...(s.historyLevel==='spu'?[{key:'spu',label:'SPU'},{key:'skuText',label:'包含单品SKU'}]:[{key:'sku',label:'单品SKU'}]),{key:'name',label:'产品名称'},{key:'color',label:'颜色'},{key:'size',label:'尺码'},{key:'warehouses',label:'仓库'},{key:'owners',label:'货主'},{key:'stateLabel',label:'两期核对状态'},{key:'warningText',label:'预警类型'},{key:'evidence',label:'预警依据'},...H.labels.flatMap((label,i)=>[{key:'b'+i,label:'基准'+label,value:r=>r.beforeAges[i]},{key:'n'+i,label:'本期'+label,value:r=>r.afterAges[i]},{key:'d'+i,label:label+'变化',value:r=>r.deltaAges[i]}]),...['Qty','Old','365'].flatMap((k,i)=>[{key:'before'+k,label:'基准'+['总库存','高库龄','365天以上'][i]},{key:'after'+k,label:'本期'+['总库存','高库龄','365天以上'][i]},{key:'delta'+k,label:['总库存','高库龄','365天以上'][i]+'变化'}])];
  }
  const exported=tableViews.get('main');
  if(exported)exported.columns.unshift({key:'baseSnapshot',label:'基准快照',value:()=>base?historyPeriod(base)+' / '+base.source+' / '+base.id:'未选择基准'},{key:'currentSnapshot',label:'本期快照',value:()=>historyPeriod(current)+' / '+current.source+' / '+current.id});
  return html;
}
function ordersByOrder(rows){
  const groups=new Map();
  for(const r of rows){const key=orderKey(r);let g=groups.get(key);if(!g){g={platform:r.platform,shop:r.shop,site:r.site,orderId:r.orderId||r.fulfillmentId,qty:0,skus:new Set(),statuses:new Set(),sourceRows:[],fulfillments:new Set()};groups.set(key,g);}g.qty+=r.qty||0;g.skus.add(r.sku);g.statuses.add(r.status);g.sourceRows.push(r.sourceRow);g.fulfillments.add(r.fulfillmentId);}
  return [...groups.values()].map(g=>({...g,skuCount:g.skus.size,skuText:[...g.skus].join(' / '),status:[...g.statuses].join(' / '),fulfillmentText:[...g.fulfillments].join(' / ')}));
}
function summaryOrderColumns(s){return [{key:'orderId',label:'平台订单号'},{key:'fulfillmentId',label:'履约单号'},C.sku,{key:'platform',label:'平台'},{key:'shop',label:'店铺'},{key:'site',label:'站点'},{key:s.dateField,label:{paidAt:'付款日期',createdAt:'创建日期',shippedAt:'发货日期'}[s.dateField]},C.qty,C.status,{key:'platformSKU',label:'原始平台 SKU'},{key:'sourceFile',label:'源文件'},{key:'sourceSheet',label:'源工作表'},{key:'sourceRow',label:'源行号',numeric:true}];}
function summaryInventoryColumns(focus=''){
  const amounts=focus?[{key:'focusQty',label:focus==='old'?'181天及以上（件）':'365天以上（件）',numeric:true,value:r=>r[focus],render:r=>`<strong>${fmt(r[focus])}</strong>`},{...C.stock,label:'SKU全部库存（件）'}]:[C.stock];
  const amount = row => {
    const cost = purchaseCost(row.sku);
    const qty = row[focus || 'qty'];
    if (row.complete === false || !Number.isFinite(qty) || !Number.isFinite(cost?.unitCost)) return null;
    return Number((qty * cost.unitCost).toFixed(2));
  };
  const currency = row => amount(row) === null ? '' : purchaseCost(row.sku).currency;
  const stockValue = {
    key:'stockValue', label:focus ? '本项货值成本' : '货值成本', numeric:true, value:amount,
    render:row => {
      const value = amount(row);
      return value === null ? '—' : escape(currency(row) + ' ' + value.toLocaleString('zh-CN', {
        minimumFractionDigits:2, maximumFractionDigits:2
      }));
    },
    exportAfter:{key:'stockValueCurrency',label:'货值成本币种',value:currency}
  };
  return [C.sku,C.spu,C.category,C.color,C.size,...amounts,stockValue,...D.meta.ageLabels.map((label,i)=>({key:'age'+i,label,numeric:true,value:r=>r.ages[i],render:r=>fmt(r.ages[i])})),{key:'warehouses',label:'仓库'}];
}
const listingLookupColumn = {key:'listingCount',label:'全部刊登数',numeric:true,
  render:r=>r.listingCount ? `<button type="button" class="sku-link listing-lookup-link" data-listing-sku="${escape(r.sku)}">${fmt(r.listingCount)} · 查刊登</button>` : '0'};
function summaryCoverageColumns(){return [C.sku,C.spu,C.category,C.color,C.size,C.stock,C.status,{key:'direct',label:'独立在售刊登数',numeric:true},{key:'combo',label:'组合在售刊登数',numeric:true},tab==='listings'?listingLookupColumn:{key:'listingCount',label:'全部刊登数',numeric:true},{key:'warehouses',label:'仓库'}];}
function auditRows(rows){return rows.map(r=>({...r,componentText:Object.entries(r.components).map(([k,q])=>k+' × '+q).join(' / '),methodsText:r.methods.join(' / '),sourceText:r.sourceRows.join(' / '),mappingStatus:Object.keys(r.components).length?'已匹配':'待核对'}));}
function summaryAuditColumns(){return [{key:'platformSKU',label:'原始平台 SKU'},{key:'platform',label:'平台'},{key:'shop',label:'店铺'},{key:'site',label:'站点'},{key:'mappingStatus',label:'匹配状态',render:r=>badge(r.mappingStatus)},{key:'componentText',label:'匹配单品与用量'},{key:'methodsText',label:'匹配依据'},{key:'candidates',label:'待确认候选'},{key:'sourceText',label:'源表 / 行号'},{key:'title',label:'商品标题'}];}
function summaryData(){
  const s=state(),i=Number(s.summary);if(s.summary==null||!Number.isInteger(i)||i<0||i>3)return null;
  const result=(title,rows,columns,caption,note='',extra={})=>({title,rows,columns,caption,note,...extra});
  const lineDetails=(rows,title)=>result(title,rows.map(r=>({...r,name:product(r.sku).name})),summaryOrderColumns(s),`合计 ${fmt(sum(rows,'qty'))} 件 · ${fmt(orderCount(rows))} 个平台订单`,'数量直接汇总对应单品 SKU 数量；组合拆分行不重复乘算。默认按所选日期倒序，缺失日期排在末尾；指定日期区间时不计入缺失日期记录。未提供记录的日期不补造订单。',{defaultSort:s.dateField});
  const stockDetails=(rows,title,focus='')=>result(title,rows,summaryInventoryColumns(focus),`合计 ${fmt(sum(rows,focus||'qty'))} 件 · ${fmt(rows.length)} 个 SKU`,focus?'本项件数和货值成本按所选高库龄区间计算。':'货值成本按所选范围的库存件数乘采购单价计算，库存数量或单价缺失时留空。',{defaultSort:focus||'qty',compact:true});
  const coverageDetails=(rows,title)=>result(title,rows,summaryCoverageColumns(),`${fmt(rows.length)} 个 SKU · 库存 ${fmt(sum(rows,'qty'))} 件`,'按当前平台、店铺、站点与产品范围核对；状态范围与所点卡片一致，组合覆盖单独标记。');
  if(tab==='overview'){
    const scope={...s,status:'已发货',stock:'positive'},inv=inventoryBySKU(scope);
    if(i===0)return lineDetails(orderRows(scope),'已发货单品销量明细');
    if(i===1)return stockDetails(inv,'库龄库存总量明细');
    if(i===2)return stockDetails(inv.filter(r=>r.old>0),'高库龄库存明细','old');
    return coverageDetails(coverage({...scope,status:'待刊登'}),'有库存待刊登明细');
  }
  if(tab==='sales'){
    const rows=orderRows(s);
    if(i===0)return lineDetails(rows,s.status==='已发货'?'已发货单品销量明细':'所选状态单品数量明细');
    if(i===1){const orders=ordersByOrder(rows);return result('平台订单明细',orders,[{key:'orderId',label:'平台订单号'},{key:'platform',label:'平台'},{key:'shop',label:'店铺'},{key:'site',label:'站点'},C.qty,{key:'skuCount',label:'单品数',numeric:true},{key:'skuText',label:'包含单品 SKU'},C.status,{key:'fulfillmentText',label:'履约单号'},{key:'sourceRows',label:'源行号'}],`${fmt(orders.length)} 个去重平台订单 · ${fmt(sum(orders,'qty'))} 件`,'按平台 + 店铺 + 平台订单号去重，缺少平台订单号时使用履约单号；每行数量为当前筛选范围内该订单的单品数量之和。');}
    if(i===2){const products=salesBySKU(rows);return result('销售单品明细',products,[C.sku,C.category,C.color,C.size,C.qty,C.orderCount,{key:'platforms',label:'平台'},{key:'shops',label:'店铺'}],`${fmt(products.length)} 个 SKU · ${fmt(sum(products,'qty'))} 件`,'同一订单可以包含多个单品，各行单品订单数不能直接相加作为整页订单数。');}
    return lineDetails(orderRows({...s,status:'已取消'}),'已取消单品明细');
  }
  if(tab==='inventory'){
    const inv=inventoryViewRows(s);
    if(i===0)return stockDetails(inv,'库龄库存总量明细');
    if(i===1)return stockDetails(inv.filter(r=>r.qty>0),'有库存产品明细');
    if(i===2)return stockDetails(inv.filter(r=>r.old>0),'181天及以上库存明细','old');
    return stockDetails(inv.filter(r=>r.over365>0),'365天以上库存明细','over365');
  }
  if(tab==='listings'){
    const all=coverage({...s,status:''});
    if(i===0){const covered=all.filter(r=>['已在售','仅组合在售'].includes(r.status)),mode=s.summaryView||'covered';const data=coverageDetails(mode==='all'?all:covered,'库存商品在售覆盖明细');return {...data,caption:`覆盖 ${fmt(covered.length)} / ${fmt(all.length)} 个 SKU · 覆盖率 ${pct(covered.length,all.length)}`,options:[['covered','已覆盖（分子）'],['all','全部范围（分母）']],mode};}
    const status=['','已在售','仅组合在售','待刊登'][i];return coverageDetails(all.filter(r=>r.status===status),`${status==='已在售'?'单品独立在售':status==='待刊登'?'待刊登产品':status}明细`);
  }
  if(tab==='audit'){
    if(i===3){const mode=s.summaryView||'orders',orders=D.orders.filter(r=>r.matched).length,inventory=D.inventory.filter(r=>r.matched).length;
      const rows=mode==='orders'?D.orders.map(r=>({...product(r.sku),...r,mappingStatus:r.matched?'已匹配':'待核对'})):D.inventory.map(r=>({...product(r.sku),...r,mappingStatus:r.matched?'已匹配':'待核对'}));
      const columns=mode==='orders'?[...summaryOrderColumns(s),{key:'mappingStatus',label:'主档匹配',render:r=>badge(r.mappingStatus)}]:[C.sku,{key:'warehouse',label:'仓库'},C.stock,...D.meta.ageLabels.map((label,j)=>({key:'age'+j,label,numeric:true,value:r=>r.ages[j],render:r=>fmt(r.ages[j])})),{key:'mappingStatus',label:'主档匹配',render:r=>badge(r.mappingStatus)},{key:'sourceRow',label:'源行号',numeric:true}];
      return result('订单 / 库存主档匹配明细',rows,columns,`订单已匹配 ${fmt(orders)} / ${fmt(D.orders.length)} 条 · 库存已匹配 ${fmt(inventory)} / ${fmt(D.inventory.length)} 条`,'此项与卡片一致，核对全部源记录，不受当前页面的平台、店铺、站点或搜索条件限制。',{options:[['orders','订单记录'],['inventory','库存记录']],mode});
    }
    const all=listingRows(s,true),mapped=all.filter(r=>Object.keys(r.components).length);
    let rows,title,extra={};
    if(i===0){const mode=s.summaryView||'matched';rows=mode==='all'?all:mapped;title='商品记录匹配率明细';extra={options:[['matched','已匹配（分子）'],['all','全部范围（分母）']],mode};}
    else{rows=i===1?mapped:all.filter(r=>!Object.keys(r.components).length);title=i===1?'已匹配商品明细':'未匹配商品明细';}
    return result(title,auditRows(rows),summaryAuditColumns(),i===0?`已匹配 ${fmt(mapped.length)} / ${fmt(all.length)} 条 · 匹配率 ${pct(mapped.length,all.length)}`:`${fmt(rows.length)} 条商品记录`,'保留原始平台 SKU、源表行号与匹配依据；未匹配记录不推断为在售覆盖。',{defaultSort:'platformSKU',...extra});
  }
  return null;
}
function renderSummary(){
  const data=summaryData();if(!data)return '<div id="summary-detail" hidden></div>';
  const view=data.options?`<div class="segmented">${data.options.map(([key,label])=>`<button data-summary-view="${key}" class="${data.mode===key?'active':''}">${label}</button>`).join('')}</div>`:'';
  return `<div id="summary-detail" class="summary-detail" role="region" aria-label="${escape(data.title)}">${table(data.rows,data.columns,{title:data.title,caption:data.caption,note:data.note,compact:data.compact,defaultSort:data.defaultSort||'qty',context:'summary',view,controls:'<button class="button secondary mini" data-action="close-summary" aria-label="收起汇总明细">收起 ×</button>'})}</div>`;
}
function forecastOptions(key, label, values, selected) {
  return `<div class="filter-field"><label for="f-${key}">${label}</label><select id="f-${key}" data-filter="${key}">${values.map(([value, title]) => `<option value="${value}" ${String(value) === String(selected) ? 'selected' : ''}>${title}</option>`).join('')}</select></div>`;
}

function forecastMoney(rows, quantity) {
  const amounts = new Map();
  for (const row of rows) {
    if (!row.cost || !row[quantity]) continue;
    const {currency, unitCost} = row.cost;
    amounts.set(currency, (amounts.get(currency) || 0) + row[quantity] * unitCost);
  }
  return [...amounts].map(([currency, amount]) => currency + ' ' +
    amount.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})).join(' / ') || '—';
}

function forecastChart(months) {
  const max = Math.max(1, ...months.map(m => m.normal + m.clearance));
  const colors = ['#2c648e', '#c28250'];
  const points = months.map(m => ({
    title: m.from + ' 至 ' + m.to,
    items: [
      {label: '预计正常售出', value: m.normal, unit: '件', color: colors[0]},
      {label: '预计进入清货', value: m.clearance, unit: '件', color: colors[1], share: pct(m.clearance, m.opening)},
      {label: '月末仍待正常销售', value: m.closing, unit: '件'}
    ],
    note: '清货比例以该月期初待正常销售库存为分母。'
  }));
  const bars = months.map((m, i) => `<button type="button" class="forecast-bar-row" data-chart-point="${i}" aria-label="${m.month}，查看测算标签">
    <span>${m.month}</span>
    <span class="forecast-track"><i style="width:${m.normal / max * 100}%;background:${colors[0]}"></i><i style="width:${m.clearance / max * 100}%;background:${colors[1]}"></i></span>
    <strong>${fmt(m.normal)} / ${fmt(m.clearance)}</strong>
  </button>`);
  return interactiveChart(`<div class="forecast-bars">${bars.join('')}<div class="legend"><span><i style="background:${colors[0]}"></i>正常售出</span><span><i style="background:${colors[1]}"></i>进入清货</span></div></div>`, points);
}

function forecast() {
  visibleRows = [];
  visibleColumns = [];
  const s = state();
  const asOf = unique(D.inventory.map(r => r.asOf?.slice(0, 10))).filter(d => StockForecast.dayNumber(d) !== null).sort().at(-1);
  if (!asOf) return banner('库龄快照缺少有效的生成日期，无法测算。', true);
  const settings = {
    asOf, lookback: Number(s.forecastLookback || 90), horizon: Number(s.forecastHorizon || 6),
    threshold: Number(s.forecastThreshold || 366), demandFactor: Number(s.forecastFactor || 100) / 100
  };
  const inventory = inventoryRows(s);
  const result = StockForecast.calculate(inventory, D.orders, settings);
  const {months, details, historyStart, eligibleRows, excludedRows} = result;
  const costs = D.purchaseCosts;
  const priced = row => purchaseCost(row.sku);
  const priceRows = (period, rows = details) => rows.map(r => ({...(period < 0 ? r.total : r.monthly[period]), cost: priced(r)}));
  const initial = months[0].opening;
  const normal = sum(months, 'normal');
  const clearance = sum(months, 'clearance');
  const closing = months.at(-1).closing;
  const costRows = priceRows(-1);
  const unpricedClearance = sum(costRows.filter(r => !r.cost), 'clearance');
  let html = `<section class="panel history-controls forecast-controls">
    ${forecastOptions('forecastLookback', '销量参考窗口', [30,60,90,180].map(v => [v, '近 ' + v + ' 天']), settings.lookback)}
    ${forecastOptions('forecastHorizon', '预测月数（含首月）', [3,6,12].map(v => [v, v + ' 个月']), settings.horizon)}
    ${forecastOptions('forecastThreshold', '进入清货的库龄', [[181,'181 天及以上'],[271,'271 天及以上'],[366,'365 天以上']], settings.threshold)}
    ${forecastOptions('forecastFactor', '销售速度', [[50,'历史日均 × 50%'],[75,'历史日均 × 75%'],[100,'历史日均 × 100%'],[125,'历史日均 × 125%'],[150,'历史日均 × 150%']], settings.demandFactor * 100)}
  </section>`;
  html += banner(`快照 ${asOf} · 已发货参考期 ${historyStart} 至 ${asOf} · 测算期 ${months[0].from} 至 ${months.at(-1).to}`);
  if (excludedRows) html += banner(`有 ${fmt(excludedRows)} 条库存记录的日期不属于本期，或库龄数量缺失、异常，暂未纳入测算。`, true);
  if (!eligibleRows) return html + banner('参考期内没有可用的已发货记录，请扩大销量参考窗口或检查履约单发货日期。', true);
  if (!initial) return html + empty('当前筛选下没有可测算的正库存');
  const cards = [
    ['测算起始库存', initial, '件', fmt(details.length) + ' 个仓库 × SKU 记录'],
    ['预计正常售出', normal, '件', '占起始库存 ' + pct(normal, initial)],
    ['预计进入清货', clearance, '件', '占起始库存 ' + pct(clearance, initial)],
    ['期末仍待正常销售', closing, '件', '占起始库存 ' + pct(closing, initial)]
  ];
  html += `<div class="forecast-cards">${cards.map(([title, qty, unit, note]) => `<div class="history-kpi"><span>${title}</span><strong>${fmt(qty)}<small>${unit}</small></strong><div>${note}</div></div>`).join('')}</div>`;
  html += `<section class="panel forecast-section">${panelHead('每月正常销售与进入清货', '单位：件。首月从库龄快照次日起计算。')}${forecastChart(months)}</section>`;
  if (costs) {
    html += banner(`采购成本取 ${escape(costs.source)}${costs.sheet ? ' / ' + escape(costs.sheet) : ''}。测算期进入清货的采购成本 ${escape(forecastMoney(costRows, 'clearance'))}，其中 ${fmt(unpricedClearance)} 件缺少可用单价。金额按币种分别列示。 ${escape(costs.note || '')}`);
  }
  html += `<section class="panel forecast-section">${panelHead('月度测算汇总', '已达门槛的库存列在首月，后续滚入单列。')}`
    + `<div class="table-scroll"><table><thead><tr><th>月份</th><th class="num">期初待正常销售</th><th class="num">预计正常售出</th><th class="num">快照已达门槛</th><th class="num">预计新滚入</th><th class="num">进入清货合计</th><th class="num">占月初库存</th><th class="num">月末待正常销售</th>${costs ? '<th class="num">正常售出采购成本</th><th class="num">进入清货采购成本</th><th class="num">清货中缺成本件数</th>' : ''}</tr></thead><tbody>`;
  html += months.map((m, i) => {
    const monthlyCosts = costs ? priceRows(i) : null;
    return `<tr><td title="${m.from} 至 ${m.to}">${m.month}</td>${[m.opening,m.normal,m.existing,m.clearance-m.existing,m.clearance].map(n => `<td class="num">${fmt(n)}</td>`).join('')}<td class="num">${pct(m.clearance,m.opening)}</td><td class="num">${fmt(m.closing)}</td>${monthlyCosts ? `<td class="num">${escape(forecastMoney(monthlyCosts,'normal'))}</td><td class="num">${escape(forecastMoney(monthlyCosts,'clearance'))}</td><td class="num">${fmt(sum(monthlyCosts.filter(r=>!r.cost), 'clearance'))}</td>` : ''}</tr>`;
  }).join('') + '</tbody></table></div></section>';
  const selected = months.findIndex(m => m.month === s.forecastDetailMonth);
  const detailFilter = s.forecastDetailFilter || 'all';
  const detailRows = details.map(r => {
    const p = selected < 0 ? r.total : r.monthly[selected];
    const cost = priced(r);
    return {...p, sku:r.sku, warehouse:r.warehouse, historyQty:r.historyQty, dailyRate:Number(r.dailyRate.toFixed(3)),
      newlyEligible:p.clearance - p.existing, clearanceShare:p.opening ? p.clearance / p.opening : null,
      period:selected < 0 ? months[0].month + ' 至 ' + months.at(-1).month : months[selected].month,
      currency:cost?.currency ?? '', unitCost:cost?.unitCost ?? null,
      normalCost:cost ? Number((cost.unitCost * p.normal).toFixed(2)) : null,
      clearanceCost:cost ? Number((cost.unitCost * p.clearance).toFixed(2)) : null};
  }).filter(r => detailFilter === 'all' || (detailFilter === 'clearance' ? r.clearance > 0 : r.historyQty === 0));
  const quantityColumn = (key, label) => ({key, label, numeric:true});
  const moneyColumn = (key, label) => ({key,label,numeric:true,render:r=>r[key] == null ? '—' : r[key].toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2})});
  const columns = [C.sku,{key:'warehouse',label:'仓库'},{key:'period',label:'测算月份'},
    quantityColumn('historyQty','参考期发货量'),{...quantityColumn('dailyRate','测算日均销量'),render:r=>r.dailyRate.toLocaleString('zh-CN')},
    quantityColumn('opening','期初库存'),quantityColumn('normal','预计正常售出'),quantityColumn('existing','快照已达门槛'),
    quantityColumn('newlyEligible','预计新滚入'),quantityColumn('clearance','预计进入清货'),
    {...quantityColumn('clearanceShare','清货比例'),render:r=>r.clearanceShare == null ? '—' : pct(r.clearance,r.opening),
      value:r=>r.clearanceShare,exportLabel:'清货比例（小数）'},quantityColumn('closing','期末待正常销售')];
  if (costs) columns.push({key:'currency',label:'币种'},moneyColumn('unitCost','采购单价'),moneyColumn('normalCost','正常售出采购成本'),moneyColumn('clearanceCost','进入清货采购成本'));
  html += `<section class="panel history-controls forecast-controls">
    ${forecastOptions('forecastDetailMonth','明细月份',[['','测算期合计'],...months.map(m=>[m.month,m.month])],months[selected]?.month || '')}
    ${forecastOptions('forecastDetailFilter','明细范围',[['all','全部库存'],['clearance','预计进入清货'],['noSales','参考期无发货']],detailFilter)}
  </section>`;
  html += table(detailRows, columns, {title:'SKU 销售与清货明细', defaultSort:'clearance', note:'导出包含当前选择的月份与明细范围内的全部记录。'});
  html += `<details class="panel forecast-method"><summary>查看测算口径</summary><p>按仓库和单品 SKU 汇总参考期已发货数量，除以参考天数并应用销售速度系数。参考期无发货的 SKU 按当前销量为 0 测算。每天按累计日均销量取整，同 SKU 优先销售库龄较高的库存。测算仅消化快照库存，假设未来没有补货。</p><p>源表只有库龄区间，分别以 45、135、225、318、366 天代表五个库龄段。每天先把达到门槛的剩余库存移入待清货，再分配正常销量。实际滚入时间会随批次库龄变动。清货表示达到处理门槛，并不代表已清货成交。</p><p>期初库存 = 正常售出 + 进入清货 + 期末待正常销售。月度清货比例以当月期初库存为分母，测算期清货比例以快照起始库存为分母。成本按采购单价乘预计件数，未计包装费、售价或清货回款。</p></details>`;
  return html;
}

function updateContent(){const s=state();tableViews.clear();metricIndex=0;closeChartLabel();chartViews.clear();chartIndex=0;if(s.start&&s.end&&s.start>s.end){visibleRows=[];$('#content').innerHTML=banner('开始日期不能晚于结束日期，请调整日期范围。',true);return;}const html={overview,sales,inventory,listings,forecast,audit,sources}[tab]();$('#content').innerHTML=html;
  if($('.metric-grid'))$('.metric-grid').insertAdjacentHTML('afterend',renderSummary());
  const scoped=['overview','sales','listings','audit'].includes(tab);$('#active-scope').innerHTML=`<span>${scoped?`当前范围：<strong>${escape(s.platform||'全部平台')} / ${escape(s.shop||'全部店铺')} / ${escape(s.site||'全部站点')}</strong>`:`当前范围：<strong>${escape(s.warehouse||'全部仓库')} · ${escape(s.category||'全部分类')}</strong>`}</span><span class="${scoped&&tab!=='sales'?'scope-warning':''}">${tab==='sales'?'销量来自履约单品明细':tab==='audit'?'未匹配记录保留，支持导出':tab==='sources'?'源文件不包含在网页下载包中':tab==='inventory'&&s.inventoryView==='history'?'本期 '+escape(historyPeriod(historyContext().current))+' · 基准 '+escape(historyPeriod(historyContext().base)):'库存快照 '+escape(D.inventory[0]?.asOf||'未提供')+' · API同步 '+escape(D.inventory[0]?.syncedAt||'未提供')}</span>`;
}
function render(){const t=TABS[tab];document.documentElement.style.setProperty('--accent',t.accent);document.documentElement.style.setProperty('--accent-soft',t.soft);$('#breadcrumb').textContent=t.title;$('#page-title').textContent=t.title;$('#eyebrow').textContent=t.en;$('#page-description').textContent=t.desc;$('#reset-filters').innerHTML=icon('reset')+'重置筛选';$('#export').innerHTML=icon('download')+(tab==='sources'?'导出来源清单':'导出数据');$('#navigation').innerHTML=Object.entries(TABS).map(([k,v])=>(k==='audit'?'<div class="nav-divider"></div>':'')+`<button class="nav-item ${k===tab?'active':''}" data-nav="${k}" title="${v.title}" ${k===tab?'aria-current="page"':''}>${icon(k==='forecast'?'sales':k)}<span class="nav-text">${v.title}</span>${k==='audit'?`<span class="nav-count">${fmt(D.listings.filter(r=>!Object.keys(r.components).length).length)}</span>`:''}</button>`).join('');renderFilters();updateContent();}
function navigate(next){if(!TABS[next])return;tab=next;if(location.hash.slice(1)!==tab)history.replaceState(null,'','#'+tab);render();}
function showToast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3600);}
function exportData(context='main'){const registered=tableViews.get(context),rows=registered?.rows||(context==='main'?visibleRows:[]),columns=[...(registered?.columns||(context==='main'?visibleColumns:[]))];if(!rows.length){showToast('当前筛选下没有可导出的记录');return;}if(columns.some(c=>c.key==='sku')&&!columns.some(c=>c.key==='name'))columns.splice(1,0,{key:'name',label:'产品名称',value:r=>r.name||product(r.sku).name});
  const csvValue=v=>{if(v==null)return '""';if(Array.isArray(v))v=v.join(' / ');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+String(v).replace(/"/g,'""')+'"';};
  const exportColumns = columns.flatMap(c => c.exportAfter ? [c, c.exportAfter] : [c]);
  const csv='\ufeff'+[exportColumns.map(c=>csvValue(c.exportLabel||c.label)).join(','),...rows.map(r=>exportColumns.map(c=>csvValue(c.value?c.value(r):r[c.key])).join(','))].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;const name=context==='summary'?registered.title:`${TABS[tab].title}_${state().view||'明细'}`;a.download=`${name.replace(/[\\/:*?"<>|]/g,'_')}_${D.meta.exportDate}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);showToast(`已导出 ${fmt(rows.length)} 条${context==='summary'?'本项明细':'筛选结果'}，包含全部分页`);
}
function showDetail(sku){const p=product(sku),stock=D.inventory.filter(r=>r.sku===sku),links=D.listings.filter(r=>r.components[sku]).sort((a,b)=>(sourceListingTimes(b)[0]||'').localeCompare(sourceListingTimes(a)[0]||'')),orders=D.orders.filter(r=>r.sku===sku&&r.status==='已发货');$('#modal-title').textContent=sku;$('#modal-body').innerHTML=`<div class="detail-grid">${[['产品名称',p.name],['SPU',p.spu],['SKC',p.skc],['产品分类',p.category],['颜色',p.color],['尺码',p.size],['产品状态',p.productStatus],['采购状态',p.purchaseStatus]].map(([label,value])=>`<div><label>${label}</label><span>${escape(value||'未提供')}</span></div>`).join('')}</div><div class="banner">${icon('info')}详情展示该 SKU 的全部源数据，包含全部渠道和日期。已发货销量 ${fmt(sum(orders,'qty'))} 件。</div><section class="modal-section"><h3>库存库龄</h3>${stock.length?`<div class="table-scroll"><table><thead><tr><th>仓库</th>${D.meta.ageLabels.map(k=>`<th>${k}</th>`).join('')}<th>生成日期</th></tr></thead><tbody>${stock.map(r=>`<tr><td>${escape(r.warehouse)}</td>${r.ages.map(n=>`<td>${fmt(n)}</td>`).join('')}<td>${escape(r.asOf)}</td></tr>`).join('')}</tbody></table></div>`:empty('本次库龄快照未提供该 SKU','未提供库存不等于真实零库存')}</section><section class="modal-section"><h3>商品刊登记录 · ${fmt(links.length)} 条</h3>${links.length?`<div class="table-scroll"><table><thead><tr><th>平台 / 店铺</th><th>站点</th><th>上架时间</th><th>原始平台 SKU</th><th>类型 / 状态</th><th>匹配依据</th><th>源表行号</th></tr></thead><tbody>${links.map(r=>`<tr><td>${escape(r.platform)} / ${escape(r.shop)}</td><td>${escape(r.site)}</td><td title="${escape(sourceListingTimes(r).join(' / '))}">${sourceListingTimes(r).length>1?'待核对':escape(sourceListingTimes(r)[0]||'未提供')}</td><td title="${escape(r.platformSKU)}">${escape(r.platformSKU)}</td><td>${escape(r.kind)} ${badge(r.status)}</td><td>${escape(r.methods.join(' / '))}</td><td>${escape(r.sourceRows.join(' / '))}</td></tr>`).join('')}</tbody></table></div>`:empty('当前商品快照中未查到匹配刊登','可前往 SKU 匹配校验检查未匹配的商品记录')}</section>`;$('#detail-modal').showModal();}
function setFont(value){font=['small','medium','large'].includes(value)?value:'medium';document.documentElement.className='font-'+font;document.body.className='font-'+font;$$('[data-font]').forEach(b=>{b.classList.toggle('selected',b.dataset.font===font);b.setAttribute('aria-pressed',b.dataset.font===font?'true':'false');});try{localStorage.setItem('apparel-font',font);}catch{}}
function closeSummary(){const key=state().summary;state().summary=null;updateContent();const card=$(`[data-summary="${key}"]`);card?.focus({preventScroll:true});card?.scrollIntoView({block:'nearest'});}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const context=b.closest('[data-table]')?.dataset.table||'main';
  if(b.dataset.inventoryView){state().inventoryView=b.dataset.inventoryView;state().page=1;state().sort='';renderFilters();updateContent();return;}
  if(b.dataset.historyList){state().historyList=b.dataset.historyList;state().page=1;state().sort='';updateContent();$('#history-detail')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}
  if(b.dataset.summary!==undefined){const s=state();if(s.summary===b.dataset.summary){closeSummary();return;}s.summary=b.dataset.summary;s.summaryView='';s.summaryTable={page:1,pageSize:s.summaryTable?.pageSize||12,sort:'',sortDir:-1};updateContent();$('#summary-detail')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});$(`[data-summary="${s.summary}"]`)?.focus({preventScroll:true});return;}
  if(b.dataset.summaryView){state().summaryView=b.dataset.summaryView;Object.assign(tableState('summary'),{page:1,sort:'',sortDir:-1});updateContent();return;}
  if(b.dataset.action==='close-summary'){closeSummary();return;}
  if(b.dataset.nav)navigate(b.dataset.nav);if(b.dataset.font)setFont(b.dataset.font);if(b.dataset.sku)showDetail(b.dataset.sku);
  if(b.dataset.sort){const s=tableState(context);s.sortDir=s.sort===b.dataset.sort?-s.sortDir:1;s.sort=b.dataset.sort;s.page=1;updateContent();}
  if(b.dataset.listingSku){
    Object.assign(state(),{view:'details',search:b.dataset.listingSku,listingSKU:b.dataset.listingSku,
      listingModeExplicit:true,listingStatus:'',listingStart:'',listingEnd:'',page:1,sort:'',sortDir:-1,summary:null});
    renderFilters();updateContent();
    $('.listing-view')?.scrollIntoView({block:'start'});
    $('[data-view="details"]')?.focus({preventScroll:true});
    return;
  }
  if(b.dataset.view){
    const s = state();
    Object.assign(s,{view:b.dataset.view,page:1,sort:'',sortDir:-1});
    if(tab==='listings'){
      s.listingModeExplicit=true;s.summary=null;
      renderFilters();updateContent();
      $(`[data-view="${b.dataset.view}"]`)?.focus({preventScroll:true});
      return;
    }
    updateContent();
  }
  if(b.dataset.action==='export')exportData(context);
  if(['prev','next'].includes(b.dataset.action)){tableState(context).page+=b.dataset.action==='next'?1:-1;updateContent();}
});
$('#filters').addEventListener('change',e=>{const key=e.target.dataset.filter;if(!key||key==='search')return;const s=state();s[key]=e.target.value;s.page=1;if(s.summaryTable)s.summaryTable.page=1;if(key==='platform'){s.shop='';s.site='';}if(key==='shop')s.site='';if(key==='platform'||key==='shop')renderFilters();updateContent();});
let searchTimer;
$('#filters').addEventListener('input', e=>{
  if(e.target.dataset.filter!=='search')return;
  clearTimeout(searchTimer);
  const value=e.target.value,current=tab;
  searchTimer=setTimeout(()=>{
    if(tab!==current)return;
    const s=state();
    s.search=value;s.page=1;
    if(s.summaryTable)s.summaryTable.page=1;
    if(tab==='listings'){
      s.listingSKU='';
      if(value.trim() && !s.listingModeExplicit && s.view==='coverage'){
        const cursor=e.target.selectionStart;
        s.view='details';s.summary=null;s.sort='';s.sortDir=-1;
        renderFilters();
        $('#f-search').focus({preventScroll:true});
        $('#f-search').setSelectionRange(cursor,cursor);
      }
    }
    updateContent();
  },180);
});
$('#content').addEventListener('change', e => {
  const key = e.target.dataset.filter;
  if (tab !== 'forecast' || !key?.startsWith('forecast')) return;
  const s = state();
  s[key] = e.target.value;
  s.page = 1;
  if (key === 'forecastHorizon') s.forecastDetailMonth = '';
  updateContent();
  document.getElementById('f-' + key)?.focus({preventScroll:true});
});
document.addEventListener('change',e=>{if(e.target.dataset.historyField){const s=state(),key=e.target.dataset.historyField;s[key]=e.target.value;if(key==='historyCurrent')delete s.historyBase;s.page=1;s.sort='';updateContent();return;}if(e.target.dataset.action==='page-size'){const s=tableState(e.target.closest('[data-table]')?.dataset.table);s.pageSize=Number(e.target.value);s.page=1;updateContent();}});
$('#reset-filters').onclick=()=>{clearTimeout(searchTimer);const inventoryView=state().inventoryView;states[tab]=defaults(tab);if(tab==='inventory')states[tab].inventoryView=inventoryView;renderFilters();updateContent();showToast('已重置当前板块筛选');};$('#export').onclick=()=>exportData();$('#close-modal').onclick=()=>$('#detail-modal').close();$('#detail-modal').addEventListener('click',e=>{if(e.target===$('#detail-modal'))$('#detail-modal').close();});window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
$('#snapshot-date').textContent=D.meta.exportDate.replaceAll('-',' . ');$('#footer-info').textContent='文件快照 '+D.meta.exportDate+' · 订单 / 库存 / 刊登 / 产品 / 销售代码';setFont(font);render();
// Read-only diagnostics for data reconciliation and reproducible browser checks.
window.apparelDashboard={data:D,coverage,orderRows,inventoryBySKU,salesBySKU,defaults,navigate,getState:()=>({...state()}),getSummaryData:summaryData,getHistoryContext:historyContext};
})();
