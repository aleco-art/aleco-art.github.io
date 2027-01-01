(function(root){'use strict';
const POLICY=Object.freeze({reserve:150000,horizon:30,version:'1.1',warehouses:['Norte','Centro','Sur'],cashScope:'shared',paymentTerms:'prepaid'});
function random(s,min,max){s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;return min+(s.rng%(max-min+1));}
function event(s,type,title,detail,rule,data){s.events.push({id:s.events.length+1,day:s.day,phase:s.phase,type,title,detail,rule,...(data?{data}:{})});}
function create(seed=11011){
 if(!Number.isInteger(seed)||seed<1||seed>4294967295)throw Error('Semilla fuera de rango');
 const s={seed,rng:seed,day:1,phase:0,steps:0,done:false,events:[],orders:[],ledger:[],history:[],cash:0,initialCash:0,sales:0,receipts:0,expenses:0,purchases:0,lost:0,sold:0,products:[],deferred:0};
 s.cash=s.initialCash=random(s,350000,800000);
 for(let i=0;i<40;i++){const stock=random(s,4,18),cost=random(s,2000,9000);s.products.push({id:`SKU-${String(i+1).padStart(3,'0')}`,name:['Papel A4','Tóner','Carpetas','Cajas de embalaje','Cinta adhesiva','Etiquetas','Cuadernos','Sobres'][i%8]+' · '+(Math.floor(i/8)+1),warehouse:POLICY.warehouses[i%3],supplier:[3,4,5].includes(i%8)?'Embalajes Atlas':'Suministros Delta',stock,initial:stock,cost,price:Math.round(cost*1.45),reorder:random(s,5,9),target:random(s,18,28),lead:random(s,2,4),received:0,sold:0,lost:0,status:'Observación'});}
 event(s,'start','Cadena de tiendas inicializada',`40 referencias · tiendas propias Norte, Centro y Sur · caja central compartida · semilla ${seed}`,'P0 · Datos sintéticos');return s;
}
function pending(s,id){return s.orders.filter(o=>o.product===id&&o.status==='transit').reduce((a,o)=>a+o.qty,0);}
function ledger(s,kind,cents,ref){s.cash+=cents;s.ledger.push({id:s.ledger.length+1,day:s.day,kind,cents,balance:s.cash,ref});}
function step(input){
 if(input.done)return structuredClone(input);const s=structuredClone(input);s.steps++;
 if(s.phase===0){
  const due=s.orders.filter(o=>o.status==='transit'&&o.due<=s.day);
  for(const o of due){const p=s.products.find(p=>p.id===o.product),stockBefore=p.stock;p.stock+=o.qty;p.received+=o.qty;o.status='received';
   event(s,'receive',`Entrega en tienda ${p.warehouse} · ${p.id}`,`${p.supplier} entrega ${o.qty} unidades de ${o.id}. Existencias: ${stockBefore} → ${p.stock}. Ya pagado; no se vuelve a cargar caja.`,'P4 · Plazo de suministro cumplido',{product:p.id,store:p.warehouse,supplier:p.supplier,order:o.id,qty:o.qty,stockBefore,stockAfter:p.stock,cashChange:0});
  }
  if(!due.length)event(s,'idle','Consulta de entregas','No hay recepciones vencidas para este día.','P4 · Calendario de entregas');
 }
 if(s.phase===1){
  const transactions=random(s,3,8);
  for(let i=0;i<transactions;i++){
   const p=s.products[random(s,0,39)],demand=random(s,1,7),qty=Math.min(p.stock,demand),lost=demand-qty,stockBefore=p.stock,cashBefore=s.cash;
   p.stock-=qty;p.sold+=qty;p.lost+=lost;s.sold+=qty;s.lost+=lost;const revenue=qty*p.price;s.sales+=revenue;if(qty)ledger(s,'sale',revenue,p.id);
   event(s,lost?'shortage':'sale',`Venta en tienda ${p.warehouse} · ${p.id}`,`${qty} unidades vendidas: existencias ${stockBefore} → ${p.stock}. +${(revenue/100).toFixed(2)} USD a caja central. ${lost} unidades no atendidas.`,'P1 · No vender por encima de existencias',{product:p.id,store:p.warehouse,demand,qty,lost,revenue,stockBefore,stockAfter:p.stock,cashBefore,cashAfter:s.cash});
  }
 }
 if(s.phase===2){
  const receipt=random(s,0,65000),planned=random(s,15000,95000),expense=Math.min(s.cash+receipt,planned);
  s.receipts+=receipt;ledger(s,'external_receipt',receipt,'Cobro externo simulado');s.expenses+=expense;ledger(s,'operating_expense',-expense,'Gasto operativo simulado');
  event(s,'cash','Otros movimientos de caja central',`Cobro externo ${(receipt/100).toFixed(2)} USD; gasto operativo ${(expense/100).toFixed(2)} USD.${expense<planned?' Parte del gasto queda sin pagar; no se permite descubierto.':''}`,'P2 · Movimientos aleatorios contabilizados');
 }
 if(s.phase===3){
  s.deferred=0;const candidates=[...s.products].sort((a,b)=>(a.stock===0?0:1)-(b.stock===0?0:1)||a.stock/a.reorder-b.stock/b.reorder||a.id.localeCompare(b.id));
  for(const p of candidates){
   const onOrder=pending(s,p.id),position=p.stock+onOrder;
   if(position>p.reorder){p.status=onOrder?'En tránsito':'Cobertura suficiente';continue;}
   const qty=p.target-position,cost=qty*p.cost,available=Math.max(0,s.cash-POLICY.reserve);
   if(cost>available){s.deferred++;p.status='Diferida por liquidez';event(s,'defer',`Reposición diferida · tienda ${p.warehouse} · ${p.id}`,`Posición ${position} ≤ punto ${p.reorder}. Necesita ${(cost/100).toFixed(2)} USD; caja utilizable ${(available/100).toFixed(2)} USD. Sin pedido ni pago; se revisará mañana.`,'P3 · Preservar reserva de USD 1.500',{product:p.id,store:p.warehouse,position,reorder:p.reorder,cost,available});continue;}
   const order={id:`OC-${String(s.orders.length+1).padStart(4,'0')}`,product:p.id,store:p.warehouse,supplier:p.supplier,qty,cost,created:s.day,due:s.day+p.lead,status:'transit',paymentStatus:'paid',cashBefore:s.cash,cashAfter:s.cash-cost,stockAtOrder:p.stock,pendingAtOrder:onOrder,position,reorder:p.reorder,target:p.target};
   s.orders.push(order);s.purchases+=cost;ledger(s,'purchase',-cost,order.id);p.status='En tránsito';
   event(s,'order',`Pedido pagado para tienda ${p.warehouse} · ${p.id}`,`${order.id}: ${qty} unidades a ${p.supplier}; ${(cost/100).toFixed(2)} USD desde caja central. Llegada día ${order.due}; todavía no aumenta las existencias.`,'P3 · Posición ≤ punto de pedido y liquidez suficiente',{product:p.id,store:p.warehouse,order:order.id});
  }
  s.history.push({day:s.day,cash:s.cash,stock:s.products.reduce((n,p)=>n+p.stock,0),orders:s.orders.length,deferred:s.deferred});
  event(s,'close',`Cierre del día ${s.day}`,`${s.deferred} reposiciones diferidas; ${s.orders.filter(o=>o.status==='transit').length} órdenes en tránsito.`,'P5 · Reevaluación diaria sin intervención');
  if(s.day===POLICY.horizon){s.done=true;event(s,'end','Horizonte de simulación completado','Las órdenes posteriores al horizonte permanecen en tránsito; no se simula su recepción anticipada.','P5 · Fin a 30 días');}else s.day++;
 }
 s.phase=(s.phase+1)%4;return s;
}
function run(seed){let s=create(seed);while(!s.done)s=step(s);return s;}
const api={POLICY,create,step,run,pending};if(typeof module!=='undefined')module.exports=api;else root.InventorySimulation=api;
})(typeof window!=='undefined'?window:globalThis);
