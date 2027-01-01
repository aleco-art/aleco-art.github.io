/* Read-only projections. Graphics cannot alter the simulation. */
(function(root){
function project(s){
 const warehouses=['Norte','Centro','Sur'].map(name=>{
  const products=s.products.filter(p=>p.warehouse===name),ids=new Set(products.map(p=>p.id)),orders=s.orders.filter(o=>ids.has(o.product));
  return {name,initial:products.reduce((n,p)=>n+p.initial,0),received:products.reduce((n,p)=>n+p.received,0),stock:products.reduce((n,p)=>n+p.stock,0),sold:products.reduce((n,p)=>n+p.sold,0),sales:products.reduce((n,p)=>n+p.sold*p.price,0),paid:orders.reduce((n,o)=>n+o.cost,0),orders:orders.length,critical:products.filter(p=>p.stock<=p.reorder).length,references:products.length,incoming:orders.filter(o=>o.status==='transit').reduce((n,o)=>n+o.qty,0)};
 });
 const daily=Array.from({length:30},(_,i)=>({day:i+1,sales:0,purchases:0,receipts:0,expenses:0})),keys={sale:'sales',purchase:'purchases',external_receipt:'receipts',operating_expense:'expenses'};
 for(const l of s.ledger)daily[l.day-1][keys[l.kind]]+=Math.abs(l.cents);
 return {warehouses,daily,initial:warehouses.reduce((n,w)=>n+w.initial,0),receivedUnits:warehouses.reduce((n,w)=>n+w.received,0),stock:s.products.reduce((n,p)=>n+p.stock,0),incoming:s.orders.filter(o=>o.status==='transit').reduce((n,o)=>n+o.qty,0),received:s.orders.filter(o=>o.status==='received').length,service:s.sold+s.lost?s.sold/(s.sold+s.lost):null,empty:s.products.filter(p=>p.stock===0).length,critical:s.products.filter(p=>p.stock>0&&p.stock<=p.reorder).length,healthy:s.products.filter(p=>p.stock>p.reorder).length,closedDay:s.history.length};
}
function impact(a,b){return {day:a.day,phase:a.phase,cash:b.cash-a.cash,stock:project(b).stock-project(a).stock,sold:b.sold-a.sold,lost:b.lost-a.lost,orders:b.orders.length-a.orders.length,received:b.products.reduce((n,p)=>n+p.received,0)-a.products.reduce((n,p)=>n+p.received,0),events:b.events.slice(a.events.length),warehouses:project(b).warehouses.map((w,i)=>w.stock-project(a).warehouses[i].stock)};}
function trace(s,id){
 const order=s.orders.find(o=>o.id===id);if(!order)return null;
 const placed=s.events.find(e=>e.type==='order'&&e.data?.order===id);
 const sale=[...s.events].reverse().find(e=>['sale','shortage'].includes(e.type)&&e.data?.product===order.product&&e.data.qty>0&&e.id<placed.id);
 const receipt=s.events.find(e=>e.type==='receive'&&e.data?.order===id);
 return {order,product:s.products.find(p=>p.id===order.product),sale,receipt};
}
const api={project,impact,trace};if(typeof module!=='undefined')module.exports=api;else root.SimulationAnalytics=api;
})(typeof window!=='undefined'?window:globalThis);
