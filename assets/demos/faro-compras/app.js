'use strict';
(() => {
  const D = window.FARO_DATA;
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const suppliers=['senda','orbita','marea'];
  const money = n => new Intl.NumberFormat('es-PA',{style:'currency',currency:'USD',minimumFractionDigits:4,maximumFractionDigits:4}).format(Number(n));
  const packMoney = n => new Intl.NumberFormat('es-PA',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
  const percent = n => `${n>0?'+':''}${new Intl.NumberFormat('es',{maximumFractionDigits:1}).format(n*100)} %`;
  const labels={price:'Precio por unidad',stock:'Disponibilidad',pack:'Contenido del envase',new:'Oferta nueva',not_observed:'No observada',identity:'Referencia distinta'};
  const stockLabel=s=>s==='available'?'Disponible':'Sin existencias';
  const state={view:'catalogo',capture:1,query:'',category:'all',available:false,changeType:'all'};
  const descriptions={catalogo:['CATÁLOGO CONSOLIDADO','Una referencia. Tres proveedores.','Compara el precio por unidad y comprueba de dónde sale cada oferta.'],cambios:['COMPARACIÓN ENTRE CAPTURAS','Los cambios que merecen una revisión.','Captura A → Captura B. Dos versiones diseñadas del escenario, sin histórico comercial.'],fuentes:['TRAZABILIDAD Y CONTROL','Cada dato conserva su origen.','Revisa la extracción, las incidencias y los archivos que respaldan el catálogo.'],caso:['CASO DE PORTAFOLIO / 02','De catálogos dispersos a datos comparables.','Un escenario de compras resuelto con captación HTTP, reglas de calidad y una interfaz de consulta.']};
  const selected=()=>D.captures[state.capture];
  const pageHref=p=>p; // All paths come from the controlled, bundled collector output.
  const uniqueProducts=cap=>D.products.filter(p=>cap.offers.some(o=>o.ref===p.ref));
  function stats(items){return `<div class="stats">${items.map((x,i)=>`<article class="stat"><div class="stat-label">${esc(x[0])}</div><span class="stat-tag" aria-hidden="true">${i===0?'↗':'·'}</span><div class="stat-value">${esc(x[1])}</div><div class="stat-note">${esc(x[2])}</div></article>`).join('')}</div>`;}
  function currentStats(){const c=selected();return stats([['Ofertas comparables',c.accepted_count,`De ${c.raw_count} registros captados`],['Referencias de producto',uniqueProducts(c).length,'Identidad de fabricante exacta'],['Páginas captadas',c.pages.length,'3 fuentes · HTML + API'],['Registros por revisar',c.quarantine_count,'Excluidos de la comparación']]);}
  function setView(view,changeHash=true){
    state.view=descriptions[view]?view:'catalogo';
    const [eyebrow,title,intro]=descriptions[state.view];$('#eyebrow').textContent=eyebrow;$('#title').textContent=title;$('#intro').textContent=intro;
    $('.capture-control').hidden=['cambios','caso'].includes(state.view);
    $$('.nav-button').forEach(b=>{b.classList.toggle('active',b.dataset.view===state.view);if(b.dataset.view===state.view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    if(changeHash){const nextURL=new URL(location.href);nextURL.hash=state.view;history.replaceState(null,'',nextURL.href);}
    render();
  }
  function render(){({catalogo:renderCatalog,cambios:renderChanges,fuentes:renderSources,caso:renderCase}[state.view])();}
  function renderCatalog(){
    $('#screen').innerHTML=currentStats()+`<section class="panel" aria-labelledby="catalog-title"><div class="panel-head"><div><h2 id="catalog-title">Comparador de proveedores</h2><p>Precio normalizado por unidad, rollo o resma. Abre un producto para ver el envase y la fuente.</p></div><a href="downloads/faro-catalogo.json" download class="text-link">Descargar JSON ↓</a></div><div class="filters"><label class="search-wrap"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Buscar producto o referencia…" aria-label="Buscar producto o referencia" value="${esc(state.query)}"></label><select id="category" aria-label="Filtrar por categoría"><option value="all">Todas las categorías</option>${[...new Set(D.products.map(p=>p.category))].map(c=>`<option ${state.category===c?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select><label class="check-label"><input id="available" type="checkbox" ${state.available?'checked':''}>Solo ofertas disponibles</label></div><div class="table-wrap"><table class="catalog-table"><thead><tr><th scope="col">PRODUCTO / REFERENCIA</th>${suppliers.map(s=>`<th scope="col">${esc(D.suppliers[s])}</th>`).join('')}</tr></thead><tbody id="catalog-body"></tbody></table></div><div class="table-foot"><span id="result-count" aria-live="polite"></span><span class="legend"><i></i>Menor precio entre las ofertas disponibles de la misma referencia</span></div></section><aside class="callout"><span aria-hidden="true">↳</span><div><strong>El precio del envase puede ocultar la diferencia.</strong><p>Faro divide el importe por su contenido y compara la misma referencia y unidad. Los envíos, plazos, mínimos de compra e impuestos quedan fuera de esta demo.</p></div></aside>`;
    $('#search').addEventListener('input',e=>{state.query=e.target.value;renderRows();});
    $('#category').addEventListener('change',e=>{state.category=e.target.value;renderRows();});
    $('#available').addEventListener('change',e=>{state.available=e.target.checked;renderRows();});renderRows();
  }
  function renderRows(){
    const c=selected();const search=state.query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const products=uniqueProducts(c).filter(p=>(state.category==='all'||p.category===state.category)&&`${p.name} ${p.ref}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(search)&&(!state.available||c.offers.some(o=>o.ref===p.ref&&o.stock==='available')));
    $('#catalog-body').innerHTML=products.length?products.map(p=>{
      const offers=c.offers.filter(o=>o.ref===p.ref);const available=offers.filter(o=>o.stock==='available');
      // Integer cross products compare exact unit costs, before display rounding.
      const best=available.reduce((a,b)=>!a||b.price_cents*a.pack<a.price_cents*b.pack?b:a,null);
      return `<tr><td><button class="product-button" data-product="${esc(p.ref)}">${esc(p.name)} ↗</button><span class="ref">${esc(p.ref)} · ${esc(p.category)}</span></td>${suppliers.map(s=>{
        const o=offers.find(o=>o.supplier===s);
        if(!o)return `<td><span class="no-offer">${c.issues.some(r=>r.supplier===s&&r.ref===p.ref&&r.disposition==='quarantine')?'Oferta en revisión':'No observada'}</span></td>`;
        if(state.available&&o.stock!=='available')return '<td><span class="no-offer">Oculta · sin existencias</span></td>';
        const isBest=o.stock==='available'&&best&&o.price_cents*best.pack===best.price_cents*o.pack;
        return `<td><div class="price-line ${isBest?'best':''}">${money(o.unit_price)}${isBest?'<span class="best-mark">MENOR</span>':''}</div><div class="offer-note ${o.stock!=='available'?'out-stock':''}">/ ${esc(o.unit)} · ${stockLabel(o.stock)}</div></td>`;
      }).join('')}</tr>`;
    }).join(''):'<tr><td colspan="4"><div class="empty">No hay referencias con estos filtros. Prueba otra búsqueda o categoría.</div></td></tr>';
    $('#result-count').textContent=`${products.length} de ${uniqueProducts(c).length} referencias · Captura ${state.capture?'B':'A'}`;
    $$('[data-product]',$('#catalog-body')).forEach(b=>b.addEventListener('click',()=>openProduct(b.dataset.product)));
  }
  function openProduct(ref){
    const c=selected(),p=D.products.find(p=>p.ref===ref),offers=c.offers.filter(o=>o.ref===ref),issues=c.issues.filter(r=>r.ref===ref&&r.disposition==='quarantine');
    $('#dialog-content').innerHTML=`<h2 id="dialog-title">${esc(p.name)}</h2><p class="dialog-subtitle">${esc(p.ref)} · ${esc(p.category)} · Captura ${state.capture?'B':'A'}</p>`+offers.map(o=>`<article class="detail-offer"><div class="detail-offer-head"><h3>${esc(D.suppliers[o.supplier])}</h3><span class="unit-price">${money(o.unit_price)} <span class="subtle">/ ${esc(o.unit)}</span></span></div><div class="detail-facts"><span>Contenido: <strong>${o.pack} × ${esc(o.unit)}</strong></span><span>Precio del envase: <strong>${packMoney(o.price_cents)}</strong></span><span>${stockLabel(o.stock)}</span></div><div class="source-proof"><a href="${esc(pageHref(o.source_path))}" target="_blank" rel="noopener">Abrir fuente de prueba ↗</a><span class="locator">Oferta ${esc(o.id)} · ${esc(o.locator)}</span><code>SHA-256 ${esc(o.page_sha256)}</code></div></article>`).join('')+(issues.length?`<div class="detail-notice">${issues.length} registros apartados para esta referencia. ${esc([...new Set(issues.map(i=>D.suppliers[i.supplier]+': '+i.explanation))].join('. '))}.</div>`:'')+`<p class="explanation">Importe del envase ÷ contenido = precio comparable. Se muestran cuatro decimales; la selección del menor precio utiliza la proporción exacta. Fuentes y ofertas ficticias.</p>`;
    $('#product-dialog').showModal();
  }
  function renderChanges(){
    const c=D.change_counts;
    $('#screen').innerHTML=stats([['Cambios de precio',c.price||0,'Comparados por unidad'],['Cambios de disponibilidad',c.stock||0,'Requieren confirmar reposición'],['Ofertas nuevas',c.new||0,'Presentes solo en la captura B'],['Ofertas no observadas',c.not_observed||0,'Ausencia ≠ retirada confirmada']])+`<section class="panel"><div class="panel-head"><div><h2>Qué cambió entre A y B</h2><p>Además, un envase cambia de tamaño sin variar su precio por unidad.</p></div><span class="badge-inline">A → B</span></div><div class="chip-row">${[['all','Todos'],...Object.entries(labels).filter(([k])=>c[k])].map(([k,label])=>`<button class="chip ${state.changeType===k?'selected':''}" data-change="${k}" aria-pressed="${state.changeType===k}">${esc(label)}${k==='all'?'':` · ${c[k]}`}</button>`).join('')}</div><div id="changes-list"></div></section><aside class="callout"><span aria-hidden="true">↳</span><div><strong>Una ausencia es una señal para comprobar.</strong><p>El proceso contrasta capturas completas. Una oferta que deja de aparecer no se interpreta como retirada del catálogo ni como falta de existencias.</p></div></aside>`;
    $$('[data-change]').forEach(b=>b.addEventListener('click',()=>{state.changeType=b.dataset.change;renderChanges();}));
    const changes=D.changes.filter(c=>state.changeType==='all'||c.types.includes(state.changeType));
    $('#changes-list').innerHTML=changes.map(c=>{
      const type=state.changeType==='all'?c.types[0]:state.changeType;let a='—',b='—',noteA='Captura A',noteB='Captura B';
      if(type==='price'){a=money(c.before.unit_price);b=money(c.after.unit_price);noteA=`/ ${c.before.unit}`;noteB=percent(c.unit_price_change);}
      else if(type==='pack'){a=`${c.before.pack} ${c.before.unit}s`;b=`${c.after.pack} ${c.after.unit}s`;noteA=packMoney(c.before.price_cents);noteB=`${packMoney(c.after.price_cents)} · mismo precio/unidad`;}
      else if(type==='stock'){a=stockLabel(c.before.stock);b=stockLabel(c.after.stock);}
      else if(type==='new'){a='No observada';b=money(c.after.unit_price);noteB=`/ ${c.after.unit}`;}
      else if(type==='not_observed'){a=money(c.before.unit_price);b='No observada';noteA=`/ ${c.before.unit}`;}
      return `<article class="change-card"><div><h3>${esc(c.product)}</h3><p>${esc(D.suppliers[c.supplier])} · <span class="mono">${esc(c.ref)}</span></p></div><div><span class="tag ${type==='price'&&c.unit_price_change>0?'alert':type==='not_observed'?'warn':'good'}">${esc(labels[type])}</span></div><div class="change-values"><div><b>${esc(a)}</b><small>${esc(noteA)}</small></div><span aria-hidden="true">→</span><div><b>${esc(b)}</b><small>${esc(noteB)}</small></div></div></article>`;
    }).join('');
  }
  function renderSources(){
    const c=selected(),names=['Tarjetas HTML','API JSON paginada','Tabla HTML'];
    $('#screen').innerHTML=currentStats()+`<div class="source-grid">${suppliers.map((s,i)=>{
      const pages=c.pages.filter(p=>p.supplier===s),accepted=c.offers.filter(o=>o.supplier===s).length;
      return `<article class="source-card"><div class="source-icon" aria-hidden="true">${['&lt;/&gt;','{ }','▦'][i]}</div><h3>${esc(D.suppliers[s])}</h3><p>${names[i]} · fuente ficticia propia</p><div class="source-meta"><span>${pages.length} páginas completas</span><strong>${accepted} ofertas válidas</strong></div><a href="${esc(pageHref(pages[0].path))}" target="_blank" rel="noopener">Explorar fuente ↗</a></article>`;
    }).join('')}</div><section class="verification"><div><h2>Comprueba los archivos que respaldan esta captura</h2><p>Se descargan de nuevo las 9 páginas de esta demo y se compara su huella SHA-256 con la registrada al captarlas. No se consulta a proveedores externos.</p><div id="verify-result" class="verify-result" role="status" aria-live="polite">${location.protocol==='file:'?'Para verificar por HTTP, abre esta demo con el servidor del proyecto. El catálogo funciona sin conexión.':''}</div></div><button class="button" id="verify" ${location.protocol==='file:'?'disabled':''}>Verificar archivos fuente</button></section><section class="panel"><div class="panel-head"><div><h2>Destino de cada registro</h2><p>Las incidencias conservan su fuente y posición. Los registros en revisión no participan en el comparador.</p></div></div><div class="quality-flow"><span><b>${c.raw_count}</b> captados</span><span><b>${c.accepted_count}</b> aceptados</span><span><b>${c.duplicate_count}</b> duplicados</span><span><b>${c.quarantine_count}</b> en revisión</span></div><div class="table-wrap"><table class="quality-table"><thead><tr><th>Oferta / proveedor</th><th>Estado</th><th>Motivo</th><th>Origen</th></tr></thead><tbody>${c.issues.map(r=>`<tr><td><span class="mono">${esc(r.id)}</span><br><span class="subtle">${esc(D.suppliers[r.supplier])}</span></td><td><span class="tag ${r.disposition==='quarantine'?'warn':''}">${r.disposition==='quarantine'?'En revisión':'Duplicado'}</span></td><td>${esc(r.explanation)}</td><td><a class="evidence-link" href="${esc(pageHref(r.source_path))}" target="_blank" rel="noopener">${esc(r.source_path.split('/').slice(-2).join('/'))} ↗</a><div class="subtle">Posición ${r.source_position}</div></td></tr>`).join('')}</tbody></table></div></section><p class="explanation">Captura ejecutada: ${esc(new Date(c.executed_at_utc).toLocaleString('es-ES',{timeZone:'UTC'}))} UTC · ID ${esc(c.run_id)}. Esta fecha acredita la ejecución técnica, no una observación histórica del mercado.</p>`;
    $('#verify').addEventListener('click',verifySources);
  }
  async function verifySources(){
    const button=$('#verify'),status=$('#verify-result'),cap=selected();button.disabled=true;button.textContent='Verificando…';
    let completed=0;const failures=[];const queue=[...cap.pages];
    status.textContent=`Comprobando archivos de la captura ${state.capture?'B':'A'}…`;
    async function worker(){while(queue.length){const page=queue.shift();try{
      const response=await fetch(pageHref(page.path),{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const data=await response.arrayBuffer();const digest=await crypto.subtle.digest('SHA-256',data);const actual=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
      if(actual!==page.sha256)throw new Error('Contenido distinto');
      completed++;
    }catch(error){failures.push(`${page.request_path}: ${error.message}`);}status.textContent=`${completed} de ${cap.pages.length} archivos coinciden${failures.length?` · ${failures.length} incidencias`:''}.`;}}
    try{await Promise.all([worker(),worker(),worker()]);status.textContent=failures.length?`${completed}/${cap.pages.length} verificados. Revisar: ${failures.join('; ')}`:`${completed}/${cap.pages.length} archivos verificados. Todas las huellas coinciden con la captura.`;}
    finally{button.disabled=false;button.textContent='Verificar de nuevo';}
  }
  function renderCase(){
    $('#screen').innerHTML=`<section class="case-hero"><div><p class="eyebrow">ESCENARIO FICTICIO · SOLUCIÓN EJECUTABLE</p><h2>El equipo necesita comparar proveedores, pero cada catálogo habla un idioma distinto.</h2><p>Faro Compras es un distribuidor ficticio de material de oficina y embalaje. Su responsable de compras consulta tres catálogos, copia precios y trata de recordar qué ha cambiado. El problema comienza antes del análisis: conseguir datos comparables y saber si están completos.</p></div><aside class="case-aside"><h3>ALCANCE DEL EJERCICIO</h3><div>25 referencias de fabricante</div><div>3 proveedores y formatos</div><div>2 versiones de las fuentes</div><div>USD · sin impuestos ni envíos</div></aside></section><div class="steps">${[['01','Captar','Un colector Python recorre páginas HTML y una API JSON sobre HTTP, con límites, pausas y reintentos.'],['02','Comprobar','Valida el esquema y la paginación, aparta conflictos y concilia el destino de cada registro.'],['03','Normalizar','Relaciona la referencia exacta y calcula el precio por unidad a partir del contenido de cada envase.'],['04','Comparar','Guarda capturas completas en SQLite y señala cambios con acceso a la fuente y su huella.']].map(([n,h,p])=>`<article class="step"><span class="step-number">${n} /</span><h3>${h}</h3><p>${p}</p></article>`).join('')}</div><div class="case-text"><article><h2>Decisiones que evitan comparaciones engañosas</h2><ul><li>Una coincidencia de título no basta: se exige la referencia del fabricante y la misma unidad base.</li><li>Se compara el precio por unidad, no el importe del envase. Las proporciones se calculan sin redondear antes de comparar.</li><li>Los conflictos de una misma oferta se apartan completos. No se elige la fila más conveniente.</li><li>Si falla una página o cambia su esquema, no se publica una captura parcial.</li></ul></article><article><h2>Qué demuestra esta implementación</h2><p>La segunda captura procesa 82 registros: 70 aceptados, 6 duplicados y 6 por revisar. Detecta 5 cambios de precio, 3 de disponibilidad, 1 de envase, 1 oferta nueva y 2 no observadas.</p><p>El colector y las comprobaciones se ejecutan sobre fuentes propias. La demo no acredita acceso a webs comerciales, ahorro laboral, decisiones de compra ni una implantación en un cliente. Las seis incidencias siguen abiertas.</p></article></div><section class="panel"><div class="panel-head"><div><h2>Reproduce el caso</h2><p>El paquete contiene código, pruebas, fuentes, capturas originales, base de datos, documentación y esta demo.</p></div></div><div style="padding:0 24px 24px"><div class="downloads"><a class="button package-link" href="downloads/faro-caso-completo.zip" download>Descargar caso completo ↓</a><a class="button secondary" href="downloads/faro-catalogo.json" download>Catálogo JSON ↓</a><a class="button secondary" href="downloads/faro-capturas.sqlite" download>Base SQLite ↓</a></div><p class="explanation">Python 3.10+ y biblioteca estándar para captar y validar. La interfaz funciona también sin conexión. Consulta README.md dentro del paquete.</p></div></section>`;
    fixOfflineLinks();
  }
  function fixOfflineLinks(){if(location.protocol==='file:')$$('.package-link').forEach(a=>{a.href='../README.md';a.textContent='Leer documentación del paquete ↗';a.removeAttribute('download');});}
  $$('.nav-button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $('.brand').addEventListener('click',e=>{e.preventDefault();setView('catalogo');});
  $('#capture').addEventListener('change',e=>{state.capture=Number(e.target.value);render();});
  $('#close-dialog').addEventListener('click',()=>$('#product-dialog').close());
  $('#product-dialog').addEventListener('click',e=>{if(e.target===$('#product-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  window.addEventListener('hashchange',()=>setView(location.hash.slice(1),false));
  if(location.protocol!=='file:')$('.skip').href=location.pathname+location.search+'#main';
  $('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView();});
  $('.nav-count').textContent=D.changes.length;
  setView(location.hash.slice(1)||'catalogo',false);fixOfflineLinks();
})();
