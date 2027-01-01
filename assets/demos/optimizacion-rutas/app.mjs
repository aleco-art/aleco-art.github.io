import {scenario,position,nearest} from './engine.mjs';
import {icon,mountIcons,reduced,enter,changeText,setPhase} from './presentation.mjs';
mountIcons();document.querySelectorAll('.nav-link').forEach(link=>link.addEventListener('click',()=>{document.querySelectorAll('.nav-link').forEach(l=>l.classList.toggle('active',l===link))}));
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg',COLORS=['#635bff','#07959d','#c47a27'];
let map,s=scenario(),result=null,worker=null,phase='loading',now=480,selectedVan=-1,selectedOrder=0,lastFrame=0,seen=new Set(),seed=1111,view=[0,-40,1200,1120],drag=null,raf=0,toastTimer=0,lastDeliveryCount=-1;
const routeArt=[],lastPositions=[];
const time=v=>`${String(Math.floor(v/60)).padStart(2,'0')}:${String(Math.floor(v%60)).padStart(2,'0')}`;
const number=(n,d=0)=>n.toLocaleString('es-PA',{maximumFractionDigits:d,minimumFractionDigits:d});
const project=([lon,lat])=>[(lon+79.565)/.103*1200,(9.043-lat)/.099*900];
function el(tag,attrs={},parent){const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(parent)parent.append(e);return e}
const path=points=>points.map((p,i)=>(i?'L':'M')+project(p).map(n=>n.toFixed(1)).join(',')).join('');
function addEvent(title,body,at=now,color){
 const li=document.createElement('li');if(color)li.style.setProperty('--event',color);
 li.innerHTML=`<time>${time(at)}</time><b>${title}</b>${body}`;
 $('#events').prepend(li);enter(li,5,260);
 if($('#events').children.length>45)$('#events').lastElementChild.remove();
}
function confirmDelivery(o,van,stop){
 const [x,y]=project(o.coord),ring=el('circle',{cx:x,cy:y,r:15,class:'delivery-ring'},$('#delivery-pulses'));
 if(!reduced()){const animation=ring.animate([{opacity:.75,r:'14px'},{opacity:0,r:'42px'}],{duration:1000,easing:'ease-out'});animation.onfinish=()=>ring.remove()}else ring.remove();
 const toast=$('#delivery-toast');clearTimeout(toastTimer);toast.hidden=false;
 toast.innerHTML=`<span class="toast-check">${icon('check')}</span><span><strong>Pedido ${String(o.id).padStart(2,'0')} entregado en ${o.area}</strong><small>Furgoneta ${van+1} · ${o.kg} kg descargados</small></span>`;
 enter(toast,5,230);toastTimer=setTimeout(()=>{toast.hidden=true},4200);
}
function drawRoutes(){
 $('#route-paths').replaceChildren();routeArt.length=0;
 result.routes.forEach((route,i)=>{
  const d=path(route.legs.flatMap((leg,i)=>i?leg.path.slice(1):leg.path));
  el('path',{d,class:'route-underlay','data-van':i},$('#route-paths'));
  const planned=el('path',{d,class:'route-line',stroke:COLORS[i],'data-van':i},$('#route-paths'));
  const trail=el('path',{d,class:'route-trail',stroke:COLORS[i],'data-van':i},$('#route-paths'));
  const length=planned.getTotalLength();trail.style.strokeDasharray=length;trail.style.strokeDashoffset=length;
  routeArt.push({trail,length});
  if(!reduced())planned.animate([{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],{duration:1000,delay:i*110,easing:'cubic-bezier(.2,.7,.3,1)'});
  route.ids.forEach(id=>{const pin=$('#pin-'+id);pin.classList.add('assigned');pin.style.setProperty('--pin-color',COLORS[i])});
 });
}

function setView(){if(innerWidth<760&&view[2]===1200)view=[0,-100,1200,1550];$('#map').setAttribute('viewBox',view.join(' '))}
function drawMap(){
 const chains=map.coast.map(c=>[...c]);let changed=true;while(changed){changed=false;outer:for(let i=0;i<chains.length;i++)for(let j=0;j<chains.length;j++)if(i!==j&&JSON.stringify(chains[i].at(-1))===JSON.stringify(chains[j][0])){chains[i].push(...chains[j].slice(1));chains.splice(j,1);changed=true;break outer}}
 const mainland=chains.filter(c=>c.at(-1)[0]>-79.46).sort((a,b)=>b.length-a.length)[0];
 if(mainland)el('path',{d:path([...mainland,[-79.40,9.10],[-79.64,9.10],[-79.64,8.89]])+'Z',fill:'#f2f5f9'},$('#geography'));
 for(const c of chains)if(JSON.stringify(c[0])===JSON.stringify(c.at(-1)))el('path',{d:path(c)+'Z',fill:'#edf1f4'},$('#geography'));
 el('path',{d:map.parks.map(p=>path(p)+'Z').join(''),fill:'#e2eceb',opacity:'.8'},$('#geography'));
 const groups={};for(const road of map.roads){let kind=/motorway|trunk/.test(road.type)?'major':/primary|secondary/.test(road.type)?'main':'street';(groups[kind]??=[]).push(path(road.p))}
 for(const [kind,width]of [['street',1.1],['main',2.3],['major',3.2]]){el('path',{d:groups[kind].join(''),fill:'none',stroke:kind==='street'?'#dfe5ed':'#d2dbe7','stroke-width':width+1.2,'stroke-linecap':'round'},$('#roads'));el('path',{d:groups[kind].join(''),fill:'none',stroke:kind==='major'?'#fdfcfb':'#ffffff','stroke-width':width,'stroke-linecap':'round'},$('#roads'))}
 const jam=map.roads.filter(r=>/primary|secondary/.test(r.type)&&r.p.some(([x,y])=>x> -79.53&&x< -79.50&&y<9.015&&y>8.98));el('path',{d:jam.map(r=>path(r.p)).join(''),class:'traffic-line'},$('#traffic'));
 for(const [name,coord] of [['EL DORADO',[-79.548,9.014]],['BETHANIA',[-79.542,9.034]],['PUEBLO NUEVO',[-79.513,9.036]],['SAN FRANCISCO',[-79.497,8.992]],['BELLA VISTA',[-79.535,8.984]],['COSTA DEL ESTE',[-79.474,9.025]],['ANCÓN',[-79.553,8.983]],['BAHÍA DE PANAMÁ',[-79.490,8.961]]]){const[x,y]=project(coord);const t=el('text',{x,y,class:name==='BAHÍA DE PANAMÁ'?'ocean-label':'place-label'},$('#place-labels'));t.textContent=name}
 const[x,y]=project(s.factory.coord),depot=el('g',{transform:`translate(${x},${y})`,filter:'url(#shadow)'},$('#depot'));el('rect',{x:-22,y:-22,width:44,height:44,rx:12,fill:'#635bff',stroke:'white','stroke-width':3},depot);el('path',{d:'M-11 10V-3L-4 1V-6L4-2V-10H10V10ZM-7 5H-3M1 5H5',fill:'none',stroke:'white','stroke-width':2},depot);const label=el('text',{x:x+29,y:y-10,fill:'#6256b9','font-size':12,'font-weight':700,'paint-order':'stroke',stroke:'white','stroke-width':4},$('#depot'));label.textContent='Fábrica · Bethania';
 setView();
}
function drawPins(){const group=$('#pins');group.replaceChildren();for(const o of s.orders){const[x,y]=project(o.coord),g=el('g',{transform:`translate(${x},${y})`,class:'pin',id:'pin-'+o.id,tabindex:0,role:'button','aria-label':`Pedido ${o.id}, ${o.name}, ${o.kg} kg`},group);el('circle',{r:12},g);const t=el('text',{},g);t.textContent=String(o.id).padStart(2,'0');g.addEventListener('click',()=>selectOrder(o.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectOrder(o.id)}})}
}
function drawFleet(){
 const g=$('#vans');g.replaceChildren();lastPositions.length=0;
 $('#fleet').innerHTML=COLORS.map((c,i)=>`<button class="van-card" style="--van:${c}" data-van="${i}" aria-label="Ver ruta de furgoneta ${i+1}" aria-pressed="false"><div class="van-heading"><span>${icon('truck')}Furgoneta ${i+1}</span><span class="van-count">Sin cargar</span></div><p class="van-detail">Esperando en fábrica</p><div class="load-track"><i style="width:0"></i></div><div class="van-bottom"><span class="van-load">0 / 220 kg</span><span class="van-time">Salida a las 08:00</span></div></button>`).join('');
 for(let i=0;i<3;i++){
  const v=el('g',{id:'van-'+i,class:'van-icon'},g),body=el('g',{class:'vehicle-body'},v);
  for(const [x,y]of [[-11,-10],[8,-10],[-11,7],[8,7]])el('rect',{x,y,width:3,height:6,rx:1,fill:'#405373'},body);
  el('rect',{x:-9,y:-16,width:18,height:32,rx:5,fill:COLORS[i],stroke:'white','stroke-width':2},body);
  el('rect',{x:-6,y:-12,width:12,height:7,rx:2,fill:'#ffffffc9'},body);
  el('rect',{x:-5,y:0,width:10,height:11,rx:2,fill:'#ffffff35'},body);
  el('path',{d:'M-6-15H-3M3-15H6',stroke:'white','stroke-width':2,'stroke-linecap':'round'},body);
  const t=el('text',{'text-anchor':'middle',x:18,y:4},v);t.textContent=i+1;
 }
 document.querySelectorAll('[data-van]').forEach(b=>b.onclick=()=>{
  selectedVan=selectedVan===+b.dataset.van?-1:+b.dataset.van;selectedOrder=0;$('#order-select').value='0';
  document.querySelectorAll('.pin').forEach(p=>p.classList.remove('selected'));renderRouteFocus();detail();enter($('#detail'),4,230);
 });
}
function renderRouteFocus(){
 document.querySelectorAll('#route-paths [data-van]').forEach(p=>{p.classList.toggle('faded',selectedVan>=0&&+p.dataset.van!==selectedVan);p.classList.toggle('focused',selectedVan===+p.dataset.van)});
 document.querySelectorAll('.van-card').forEach((p,i)=>{p.classList.toggle('active',selectedVan===i);p.setAttribute('aria-pressed',String(selectedVan===i))});
}
function selectOrder(id){
 selectedOrder=id;$('#order-select').value=String(id);selectedVan=result?result.routes.findIndex(r=>r.ids.includes(id)):-1;
 document.querySelectorAll('.pin').forEach(p=>{const chosen=p.id==='pin-'+id;p.classList.toggle('selected',chosen);p.setAttribute('aria-pressed',String(chosen))});
 renderRouteFocus();detail();enter($('#detail'),4,230);
}
function detail(){
 if(selectedOrder){
  const o=s.orders[selectedOrder-1],r=result?.routes.find(r=>r.ids.includes(o.id)),stop=r?.stops.find(p=>p.id===o.id),ordinal=r?.ids.indexOf(o.id)+1;
  $('#detail-heading').textContent='Datos del pedido';$('#detail-tag').textContent='Pedido '+String(o.id).padStart(2,'0');
  const done=stop&&now>=stop.end;
  $('#detail').innerHTML=`<strong>${o.name}</strong>${o.products}<div class="detail-grid"><div><small>Recibido a las</small><b>${time(o.created)} · ${o.id} de 25 en llegar</b></div><div><small>Peso del pedido</small><b>${o.kg} kg</b></div><div><small>Horario del cliente</small><b>${time(o.open)}–${time(o.close)}</b></div><div><small>Entrega prevista</small><b>${stop?time(stop.start):'Pendiente de cálculo'}</b></div></div>${stop?`<span class="status-pill ${stop.late>.01?'late':done?'':'waiting'}">${icon(done?'check':'clock')}${done?'Entregado':stop.late>.01?'Llegaría con retraso':'Previsto dentro del horario'}</span><span class="order-route-label">Furgoneta ${result.routes.indexOf(r)+1} · parada ${ordinal} de ${r.ids.length}</span><p>Al salir de fábrica, este pedido lleva ${480-o.created} minutos esperando. ${done?'La descarga terminó a las '+time(stop.end)+'.':stop.wait>.1?'La furgoneta esperará '+number(stop.wait)+' min hasta que abra el cliente.':'El cliente puede recibirlo en cuanto llegue.'}</p><div class="order-steps"><span class="done">Recibido<b>${time(o.created)}</b></span><span class="${now>=480?'done':''}">Salida<b>08:00</b></span><span class="${done?'done':''}">Descarga lista<b>${time(stop.end)}</b></span></div>`:'Al arrancar se asignará una furgoneta y se calculará la hora de llegada.'}`;
  return;
 }
 if(result&&selectedVan>=0){
  const r=result.routes[selectedVan];$('#detail-heading').textContent='Orden de las visitas';$('#detail-tag').textContent='Furgoneta '+(selectedVan+1);
  $('#detail').innerHTML=`<strong>${r.ids.length} clientes desde Bethania</strong>${number(r.km,1)} km · ${r.load} kg al salir · regreso ${time(r.end)}<p>${r.stops.map((p,i)=>`<a class="stop-link" href="#" data-order="${p.id}"><span>${String(i+1).padStart(2,'0')}</span>${s.orders[p.id-1].area}<b>${time(p.start)}</b></a>`).join('')}</p>`;
  $('#detail').querySelectorAll('[data-order]').forEach(a=>a.onclick=e=>{e.preventDefault();selectOrder(+a.dataset.order)});return;
 }
 $('#detail-heading').textContent='Salida de fábrica';$('#detail-tag').textContent='Bethania';
 $('#detail').innerHTML=`<strong>Panadería Bahía</strong>Los 25 pedidos salen de esta fábrica. Cada furgoneta vuelve al terminar sus entregas.<div class="detail-grid"><div><small>Mercancía preparada</small><b>${s.orders.reduce((a,o)=>a+o.kg,0)} kg</b></div><div><small>Capacidad por vehículo</small><b>220 kg</b></div></div><p class="policy-summary">Las visitas se organizan según el horario del cliente, el tráfico y la antigüedad del pedido.</p><p>${result?'Selecciona una furgoneta para ver sus visitas y horas de llegada.':'Al arrancar se repartirá la carga entre las tres furgonetas y se calculará el orden de las visitas.'}</p>`;
}
function impact(){
 const a=result.before,b=result.totals;
 const items=[{label:'Distancia total',value:b.km,unit:'km',before:a.km,max:Math.max(a.km,b.km),digits:1,delta:(a.km>=b.km?'−':'+')+number(Math.abs(a.km-b.km)/a.km*100)+'% de distancia'},
 {label:'Tiempo de las tres rutas',value:b.minutes,unit:'min',before:a.minutes,max:Math.max(a.minutes,b.minutes),digits:0,delta:(a.minutes>=b.minutes?'−':'+')+number(Math.abs(a.minutes-b.minutes))+' min'},
 {label:'Entregas dentro de horario',value:b.onTime,unit:'/ 25',before:a.onTime,max:25,digits:0,delta:b.onTime>=a.onTime?'+'+(b.onTime-a.onTime)+' a tiempo':String(b.onTime-a.onTime)+' a tiempo'}];
 $('#impact-metrics').innerHTML=items.map(item=>`<div class="metric"><div class="metric-head"><small>${item.label}</small><em>${item.delta}</em></div><strong>${number(item.value,item.digits)}<span>${item.unit}</span></strong>${[[item.before,'Por llegada',''],[item.value,'Ruta propuesta','proposed']].map(([n,label,cls])=>`<div class="comparison-row ${cls}"><span>${label}</span><div class="comparison-bar"><i style="width:${n/item.max*100}%"></i></div><b>${number(n,item.digits)} ${item.unit==='/ 25'?'':item.unit}</b></div>`).join('')}</div>`).join('');
 document.querySelectorAll('.metric').forEach((node,i)=>{enter(node,6,360,i*70);if(!reduced())node.querySelectorAll('.comparison-bar i').forEach(bar=>bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:650,delay:150+i*70,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}))});
}
function update(){
 if(!map)return;let delivered=0,remaining=0;
 $('#clock').textContent=time(now);
 const cards=document.querySelectorAll('.van-card');
 for(let i=0;i<3;i++){
  const route=result?.routes[i],pos=route?position(route,now,s.factory.coord):{coord:s.factory.coord,load:0,delivered:0,status:'Esperando en fábrica'};
  const parked=!route||now>=route.end,[x,y]=project(pos.coord),vehicle=$('#van-'+i),old=lastPositions[i];
  vehicle.setAttribute('transform',`translate(${x+(parked?(i-1)*22:0)},${y+(parked?34:0)})`);
  if(old&&Math.hypot(pos.coord[0]-old[0],pos.coord[1]-old[1])>.0000001){const angle=Math.atan2((pos.coord[1]-old[1])*-1,pos.coord[0]-old[0])*180/Math.PI+90;vehicle.querySelector('.vehicle-body').setAttribute('transform',`rotate(${angle})`)}
  lastPositions[i]=pos.coord;
  const waiting=route?.stops.some(stop=>now>=stop.arrival&&now<stop.start);const card=cards[i],status=waiting?'Esperando a que abra el cliente':pos.status==='En fábrica · ruta completada'?'De vuelta en fábrica':pos.status;
  card.querySelector('.van-detail').textContent=status;
  card.querySelector('.van-load').textContent=pos.load+' / 220 kg';card.querySelector('.load-track i').style.width=pos.load/220*100+'%';
  card.querySelector('.van-count').textContent=route?`${pos.delivered} de ${route.ids.length}`:'Sin cargar';card.querySelector('.van-time').textContent=route?'Regreso '+time(route.end):'Salida a las 08:00';
  delivered+=pos.delivered;if(route)remaining+=pos.load;
  if(route){
   let travelled=0;for(const leg of route.legs){if(now>=leg.arrival)travelled+=leg.km;else if(now>leg.depart)travelled+=leg.km*(now-leg.depart)/(leg.arrival-leg.depart)}
   const art=routeArt[i];if(art)art.trail.style.strokeDashoffset=art.length*(1-Math.min(1,travelled/route.km));
   for(const stop of route.stops)if(now>=stop.end&&!seen.has(stop.id)){
    seen.add(stop.id);const o=s.orders[stop.id-1],pin=$('#pin-'+stop.id);pin.classList.add('delivered');pin.querySelector('text').textContent='✓';
    pin.setAttribute('aria-label',`Pedido ${o.id}, ${o.name}, entregado a las ${time(stop.end)}`);
    addEvent('Entregado en '+o.area,`Furgoneta ${i+1}: ${o.kg} kg descargados${stop.late>.01?', con '+number(stop.late)+' min de retraso.':', dentro del horario.'}`,stop.end,COLORS[i]);
    confirmDelivery(o,i,stop);if(selectedOrder===o.id)detail();
   }
  }
 }
 if(!result)remaining=s.orders.reduce((a,o)=>a+o.kg,0);
 if(delivered!==lastDeliveryCount){changeText($('#delivered-value'),delivered);changeText($('#remaining'),remaining);lastDeliveryCount=delivered}
 $('#delivery-progress').style.width=delivered/25*100+'%';
 $('#traffic').style.opacity=now>=540?'.3':'1';$('#traffic-label').textContent=now>=540?'Tráfico moderado · desde las 09:00':'Tráfico alto · 08:00–09:00';
}
async function start(){phase='analyzing';setPhase(phase);$('#play').disabled=true;$('#reset').disabled=true;$('#new').disabled=true;$('#play-label').textContent='Calculando las rutas…';$('#state-label').textContent='Calculando rutas';$('#panel-title').textContent='Calculando las visitas';$('#analysis').hidden=false;$('#analysis-label').textContent='Comparando trayectos';addEvent('Cálculo de rutas iniciado','Se están revisando los trayectos y los horarios de los clientes.');worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});worker.onmessage=({data})=>{if(data.error){fail(data.error);return}if(data.progress!==undefined){$('#analysis-progress').value=data.progress;$('#analysis-percent').textContent=data.progress+'%';if(data.progress>80){$('#analysis-label').textContent='Repartiendo los pedidos';$('#play-label').textContent='Organizando las entregas…'}}if(data.result){result=data.result;worker.terminate();worker=null;$('#analysis').hidden=true;$('#reset').disabled=false;$('#new').disabled=false;$('#export').disabled=false;$('#play').disabled=false;$('#intro').textContent='Selecciona una furgoneta para ver sus visitas o un cliente para consultar su entrega.';drawRoutes();addEvent('Rutas calculadas',`${number(result.totals.km,1)} km para entregar los 25 pedidos y volver a fábrica.`);addEvent('Las furgonetas salen de Bethania',result.routes.map((r,i)=>`Furgoneta ${i+1}: ${r.load} kg`).join(' · '));if(selectedOrder)selectedVan=result.routes.findIndex(r=>r.ids.includes(selectedOrder));renderRouteFocus();impact();detail();play();update()}};worker.onerror=e=>fail(e.message||'No se pudo iniciar el motor');worker.postMessage({map,scenario:s})}
function fail(message){phase='error';setPhase(phase);worker?.terminate();worker=null;$('#play-label').textContent='Reintentar el motor';$('#play').disabled=false;$('#reset').disabled=false;$('#new').disabled=false;$('#state-label').textContent='No se pudo calcular';$('#analysis').hidden=true;addEvent('Hay que repetir el cálculo',message)}
function play(){cancelAnimationFrame(raf);phase='running';setPhase(phase);lastFrame=0;$('#play-label').textContent='Pausar reparto';$('#state-label').textContent='Reparto en marcha';$('#panel-title').textContent='Reparto en marcha';$('#activity-dot').style.background='';raf=requestAnimationFrame(frame)}
function frame(ts){if(phase!=='running')return;if(lastFrame){now=Math.min(result.end,now+Math.min(ts-lastFrame,500)/1000*Number($('#speed').value))}lastFrame=ts;update();if(now>=result.end){phase='complete';setPhase(phase);$('#play-label').textContent='Repetir el reparto';$('#state-label').textContent='Jornada completada';$('#panel-title').textContent='Reparto terminado';$('#activity-dot').style.background='';addEvent('Las tres furgonetas están en fábrica','Se han entregado los 25 pedidos. No queda mercancía por descargar.');return}raf=requestAnimationFrame(frame)}
function reset(newSeed=false){cancelAnimationFrame(raf);clearTimeout(toastTimer);$('#delivery-toast').hidden=true;$('#delivery-pulses').replaceChildren();routeArt.length=0;lastDeliveryCount=-1;worker?.terminate();worker=null;if(newSeed)seed+=1;s=scenario(seed);if(map){s.factory.coord=map.nodes[nearest(map,s.factory.coord)];s.orders.forEach(o=>o.coord=map.nodes[nearest(map,o.coord)])}result=null;phase='ready';setPhase(phase);now=480;selectedVan=-1;selectedOrder=0;seen.clear();$('#events').replaceChildren();$('#route-paths').replaceChildren();$('#analysis').hidden=true;$('#play').disabled=false;$('#reset').disabled=false;$('#new').disabled=false;$('#export').disabled=true;$('#play-label').textContent='Arrancar motor de ruta';$('#state-label').textContent='Esperando en fábrica';$('#panel-title').textContent='Pendiente de salida';$('#intro').textContent='Organiza las visitas a 25 clientes y sigue las entregas desde nuestra fábrica.';$('#impact-metrics').innerHTML=`<div class="impact-empty"><span class="empty-icon">${icon('route')}</span><div><strong>La comparación estará disponible al arrancar</strong><p>Verás los kilómetros, el tiempo de las tres rutas y las entregas previstas dentro de horario.</p></div></div>`;$('#order-select').innerHTML='<option value="0">Resumen del reparto</option>'+s.orders.map(o=>`<option value="${o.id}">${String(o.id).padStart(2,'0')} · ${o.area} · ${o.kg} kg</option>`).join('');drawPins();drawFleet();detail();update();addEvent('Pedidos preparados en Bethania',`Hay ${s.orders.reduce((a,o)=>a+o.kg,0)} kg para repartir entre 25 clientes.`,480)}
$('#play').onclick=()=>{if(phase==='ready'||phase==='error')start();else if(phase==='running'){phase='paused';setPhase(phase);cancelAnimationFrame(raf);$('#play-label').textContent='Continuar reparto';$('#state-label').textContent='Reparto en pausa';$('#panel-title').textContent='Reparto en pausa'}else if(phase==='paused')play();else if(phase==='complete'){now=480;seen.clear();lastDeliveryCount=-1;$('#events').replaceChildren();drawPins();drawRoutes();renderRouteFocus();detail();play()}};
$('#order-select').onchange=e=>selectOrder(+e.target.value);window.addEventListener('resize',()=>{view=[0,-40,1200,1120];setView()});$('#reset').onclick=()=>reset();$('#new').onclick=()=>reset(true);$('#export').onclick=()=>{if(!result)return;const output={schema:'panama-routing-1',exportedSimulationTime:now,seed:s.seed,cartography:{source:map.source,license:map.license,timestamp:map.timestamp},assumptions:'Synthetic customers, demand, speeds and traffic. Heuristic, not certified global optimum; no turn restrictions.',scenario:s,baseline:result.baseline,proposed:result.routes,before:result.before,after:result.totals};const blob=new Blob([JSON.stringify(output,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='rutas-panama-'+s.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('#about-open').onclick=()=>$('#about').showModal();$('#about-close').onclick=()=>$('#about').close();$('#about').onclick=e=>{if(e.target===$('#about'))$('#about').close()};
function zoom(factor){const [x,y,w,h]=view,nw=Math.max(450,Math.min(1600,w*factor)),nh=h*nw/w;view=[x+(w-nw)/2,y+(h-nh)/2,nw,nh];$('#map').setAttribute('viewBox',view.join(' '))}$('#zoom-in').onclick=()=>zoom(.8);$('#zoom-out').onclick=()=>zoom(1.25);$('#fit').onclick=()=>{view=[0,-40,1200,1120];setView()};$('#map').addEventListener('pointerdown',e=>{if(e.target.closest('.pin'))return;drag={x:e.clientX,y:e.clientY,view:[...view]};$('#map').setPointerCapture(e.pointerId)});$('#map').addEventListener('pointermove',e=>{if(!drag)return;const scale=drag.view[2]/$('#map').getBoundingClientRect().width;view=[Math.max(-250,Math.min(850,drag.view[0]-(e.clientX-drag.x)*scale)),Math.max(-300,Math.min(700,drag.view[1]-(e.clientY-drag.y)*scale)),drag.view[2],drag.view[3]];$('#map').setAttribute('viewBox',view.join(' '))});$('#map').addEventListener('pointerup',()=>drag=null);$('#map').addEventListener('pointercancel',()=>drag=null);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='running'){phase='paused';setPhase(phase);cancelAnimationFrame(raf);$('#play-label').textContent='Continuar reparto';$('#state-label').textContent='Reparto en pausa';$('#panel-title').textContent='Reparto en pausa'}});
try{const r=await fetch(new URL('./data/panama.json',import.meta.url));if(!r.ok)throw Error('No se pudo cargar el mapa local');map=await r.json();reset();drawMap()}catch(e){$('#state-label').textContent='Mapa no disponible';$('#play-label').textContent='Recarga para cargar el mapa';$('#intro').textContent='No hemos podido abrir el mapa. Recarga la página para volver a intentarlo.'}
// Read-only observability for verification and reproducible portfolio screenshots.
Object.defineProperty(window,'routeSimulation',{get:()=>({phase,now,result,scenario:s,delivered:seen.size})});
