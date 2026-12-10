/* Shah G Fertilizer — demo management software. Data: localStorage (this browser only). Website by Jilan Apps Official. */
(function(){
'use strict';
var EXPIRY = Date.parse('2026-12-13T16:30:00Z');
var KEY = 'shahg_demo_v1', SKEY = 'shahg_session_v1';
var WA = '923007379385';
var app = document.getElementById('app');

var ROLES = {
  owner:   {name:'Owner',    pin:'1111', urdu:'Malik'},
  manager: {name:'Manager',  pin:'2222', urdu:'Manager'},
  salesman:{name:'Salesman', pin:'3333', urdu:'Salesman'}
};
var VIEWS = [
  {id:'home',  t:'Dashboard', u:'Khulasa',     roles:['owner','manager','salesman'], i:'M3 12l9-8 9 8M5 10v10h14V10'},
  {id:'stock', t:'Stock',     u:'Maal / Bori', roles:['owner','manager','salesman'], i:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10'},
  {id:'sale',  t:'Sale & Bill',u:'Bechna',     roles:['owner','manager','salesman'], i:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'},
  {id:'khata', t:'Khata',     u:'Udhaar hisaab',roles:['owner','manager','salesman'], i:'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM9 9h6M9 13h4'},
  {id:'godam', t:'Godam & Gaari',u:'Transfer / Trips',roles:['owner','manager'], i:'M3 17h11V6H3zM14 10h4l3 4v3h-7M7 20a2 2 0 100-4 2 2 0 000 4zM17 20a2 2 0 100-4 2 2 0 000 4z'},
  {id:'reports',t:'Reports',  u:'Hisaab / Munafa',roles:['owner','manager'], i:'M4 20V10M10 20V4M16 20v-7M22 20H2'},
  {id:'settings',t:'Settings',u:'Staff / Reset',roles:['owner','manager','salesman'], i:'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1l2-1.6-2-3.4-2.4 1a7 7 0 00-1.7-1L14.5 3h-5l-.3 2.6a7 7 0 00-1.7 1l-2.4-1-2 3.4 2 1.6a7 7 0 000 2l-2 1.6 2 3.4 2.4-1a7 7 0 001.7 1l.3 2.4h5l.3-2.6a7 7 0 001.7-1l2.4 1 2-3.4-2-1.6c.1-.3.1-.7.1-1z'}
];

/* ---------- helpers ---------- */
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function rs(n){n=Math.round(n||0);return 'Rs '+n.toLocaleString('en-PK');}
function pad(n){return (n<10?'0':'')+n;}
function dstr(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function sd(d){if(!d)return '—';var p=String(d).split('-');return +p[2]+' '+MON[+p[1]-1];}
function today(){return dstr(new Date());}
function daysAgo(n){var d=new Date();d.setDate(d.getDate()-n);return dstr(d);}
function uid(){return Math.random().toString(36).slice(2,9);}
function val(id){var e=$(id);return e?String(e.value).trim():'';}
function numv(id){var n=parseFloat(val(id));return isNaN(n)?0:n;}
function toast(m){var t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(function(){t.classList.remove('on');},2200);}
function ic(p){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+p+'"/></svg>';}
function wa(text,phone){var to=phone?('92'+String(phone).replace(/\D/g,'').replace(/^0/,'').replace(/^92/,'')):WA;window.open('https://wa.me/'+to+'?text='+encodeURIComponent(text),'_blank');}

/* ---------- data ---------- */
var D;
function seed(){
  var products=[
    {id:'urea',name:'Urea',buy:4350,sell:4550,min:80},
    {id:'dap',name:'DAP',buy:11900,sell:12350,min:40},
    {id:'np',name:'NP',buy:8800,sell:9150,min:30},
    {id:'sop',name:'SOP',buy:10400,sell:10850,min:20},
    {id:'mop',name:'MOP',buy:7600,sell:7950,min:20},
    {id:'zinc',name:'Zinc Sulphate',buy:2300,sell:2550,min:25},
    {id:'boron',name:'Boron',buy:1700,sell:1900,min:25}
  ];
  var godams=[{id:'g1',name:'Main Godam'},{id:'g2',name:'Godam No. 2'}];
  var stock={g1:{urea:420,dap:150,np:90,sop:45,mop:60,zinc:70,boron:18},g2:{urea:180,dap:35,np:40,sop:12,mop:25,zinc:30,boron:40}};
  var customers=[
    {id:'c1',name:'Sample Dealer A (fake)',phone:'03000000001',type:'Dealer',village:'Sample Town',opening:0},
    {id:'c2',name:'Sample Kisan B (fake)',phone:'03000000002',type:'Kisan',village:'Chak 00 (fake)',opening:0},
    {id:'c3',name:'Sample Kisan C (fake)',phone:'03000000003',type:'Kisan',village:'Basti Sample',opening:0},
    {id:'c4',name:'Sample Dealer D (fake)',phone:'03000000004',type:'Dealer',village:'Sample Mandi',opening:0},
    {id:'cash',name:'Cash Customer',phone:'',type:'Walk-in',village:'',opening:0}
  ];
  D={products:products,godams:godams,stock:stock,customers:customers,sales:[],ledger:[],purchases:[],adjust:[],transfers:[],vehicles:[{id:'v1',no:'ABC-000 (fake)',driver:'Driver 1 (fake)'},{id:'v2',no:'XYZ-111 (fake)',driver:'Driver 2 (fake)'}],trips:[],expenses:[],dues:{},billNo:1000};
  // sample history (fake)
  var plan=[[13,'c1','udhaar','g1',[['urea',40],['dap',10]]],[11,'cash','cash','g1',[['urea',6]]],[9,'c2','udhaar','g1',[['dap',4],['zinc',3]]],[7,'c4','udhaar','g2',[['urea',30],['np',8]]],[6,'cash','cash','g1',[['sop',3]]],[4,'c3','cash','g1',[['urea',10],['boron',4]]],[3,'c2','udhaar','g1',[['urea',8]]],[2,'cash','cash','g2',[['mop',5]]],[1,'c1','udhaar','g1',[['dap',12]]],[0,'cash','cash','g1',[['urea',5],['zinc',2]]],[0,'c3','udhaar','g1',[['np',3]]]];
  plan.forEach(function(p){
    var items=p[4].map(function(x){return {pid:x[0],bags:x[1],rate:prod(x[0]).sell};});
    makeSale({date:daysAgo(p[0]),cid:p[1],mode:p[2],godam:p[3],items:items,by:'Owner'},true);
  });
  D.ledger.push({id:uid(),cid:'c1',date:daysAgo(5),type:'payment',amount:150000,note:'Cash wasooli (sample)'});
  D.ledger.push({id:uid(),cid:'c4',date:daysAgo(2),type:'payment',amount:60000,note:'Bank transfer (sample)'});
  D.ledger.push({id:uid(),cid:'c2',date:daysAgo(1),type:'payment',amount:20000,note:'Cash (sample)'});
  D.purchases.push({id:uid(),date:daysAgo(12),godam:'g1',pid:'urea',bags:200,rate:4350,supplier:'Sample Supplier (fake)'});
  D.purchases.push({id:uid(),date:daysAgo(8),godam:'g2',pid:'dap',bags:30,rate:11900,supplier:'Sample Supplier (fake)'});
  D.transfers.push({id:uid(),date:daysAgo(6),from:'g1',to:'g2',pid:'urea',bags:50});
  D.trips.push({id:uid(),date:daysAgo(7),vid:'v1',from:'Main Godam',to:'Sample Mandi',bags:38,note:'Dealer D delivery'});
  D.trips.push({id:uid(),date:daysAgo(1),vid:'v2',from:'Main Godam',to:'Sample Town',bags:12,note:'Dealer A delivery'});
  D.expenses.push({id:uid(),date:daysAgo(10),cat:'Labour',amount:6000,note:'Loading (sample)'});
  D.expenses.push({id:uid(),date:daysAgo(4),cat:'Diesel',amount:9500,note:'Gaari (sample)'});
  D.expenses.push({id:uid(),date:today(),cat:'Bijli',amount:3200,note:'Bill (sample)'});
  D.dues={c1:daysAgo(-3),c2:daysAgo(-1),c4:daysAgo(2)};
  save();
}
function load(){try{D=JSON.parse(localStorage.getItem(KEY));}catch(e){D=null;} if(!D||!D.products){seed();}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(D));}catch(e){}}
function prod(id){for(var i=0;i<D.products.length;i++)if(D.products[i].id===id)return D.products[i];return {id:id,name:id,buy:0,sell:0,min:0};}
function cust(id){for(var i=0;i<D.customers.length;i++)if(D.customers[i].id===id)return D.customers[i];return {id:id,name:'?',phone:''};}
function godam(id){for(var i=0;i<D.godams.length;i++)if(D.godams[i].id===id)return D.godams[i];return {id:id,name:'?'};}
function qty(g,p){return (D.stock[g]&&D.stock[g][p])||0;}
function addQty(g,p,n){D.stock[g]=D.stock[g]||{};D.stock[g][p]=(D.stock[g][p]||0)+n;}
function totalQty(p){var t=0;D.godams.forEach(function(g){t+=qty(g.id,p);});return t;}
function balance(cid){var c=cust(cid),b=c.opening||0;D.ledger.forEach(function(l){if(l.cid!==cid)return;b+= l.type==='sale'?l.amount:-l.amount;});return b;}
function makeSale(s,noCheck){
  var total=0;s.items.forEach(function(it){total+=it.bags*it.rate;});
  if(!noCheck){for(var i=0;i<s.items.length;i++){var it=s.items[i];if(it.bags>qty(s.godam,it.pid))return 'Stock kam hai: '+prod(it.pid).name+' ('+godam(s.godam).name+' me sirf '+qty(s.godam,it.pid)+' bori)';}}
  s.id=uid();s.no=++D.billNo;s.total=total;
  s.items.forEach(function(it){it.buy=prod(it.pid).buy;if(!noCheck)addQty(s.godam,it.pid,-it.bags);});
  D.sales.push(s);
  if(s.mode==='udhaar')D.ledger.push({id:uid(),cid:s.cid,date:s.date,type:'sale',amount:total,note:'Bill #'+s.no,bill:s.id});
  return s;
}

/* ---------- session ---------- */
var S=null,view='home',sub={},cart=[];
function getSession(){try{return JSON.parse(sessionStorage.getItem(SKEY));}catch(e){return null;}}
function can(v){var x=VIEWS.filter(function(z){return z.id===v;})[0];return x&&x.roles.indexOf(S.role)>=0;}
function isSales(){return S&&S.role==='salesman';}

/* ---------- render ---------- */
function render(){
  if(Date.now()>=EXPIRY){app.innerHTML='<div class="exp"><div><div style="font-size:50px">⏳</div><h2>Demo ki muddat khatam</h2><p>Full software ke liye Jilan Apps Official se rabta karein.</p><a class="btn y" style="margin-top:16px" href="https://wa.me/'+WA+'?text='+encodeURIComponent('Assalam-o-Alaikum, Shah G Fertilizer software ke baare me baat karni hai.')+'" target="_blank" rel="noopener">WhatsApp 0300-7379385</a></div></div>';return;}
  if(!S){renderLogin();return;}
  if(!can(view))view='home';
  var nav=VIEWS.filter(function(v){return v.roles.indexOf(S.role)>=0;});
  var side=nav.map(function(v){return '<a data-v="'+v.id+'" class="'+(v.id===view?'on':'')+'">'+ic(v.i)+v.t+'</a>';}).join('');
  var bnav=nav.map(function(v){return '<a data-v="'+v.id+'" class="'+(v.id===view?'on':'')+'">'+ic(v.i)+v.t.split(' ')[0]+'</a>';}).join('');
  var cur=VIEWS.filter(function(v){return v.id===view;})[0];
  app.innerHTML='<div class="shell"><aside class="side"><div class="brand"><i>SG</i><div>Shah G<small>FERTILIZER</small></div></div>'+side+
    '<div class="who">'+esc(ROLES[S.role].name)+' login<br><a data-act="logout" style="padding:6px 0;color:#fde68a">Logout</a> · <a href="../" style="display:inline;padding:0;color:#d1fae5">Website</a></div></aside>'+
    '<main class="main"><div class="top"><div><h1>'+cur.t+'</h1><div class="hint">'+cur.u+' · '+esc(ROLES[S.role].name)+'</div></div><div class="noprint"><button class="btn o s" data-act="logout">Logout</button></div></div><div id="view"></div></main></div>'+
    '<nav class="bnav">'+bnav+'</nav>';
  ({home:vHome,stock:vStock,sale:vSale,khata:vKhata,godam:vGodam,reports:vReports,settings:vSettings})[view]();
}
function setView(h){$('view').innerHTML=h;}

function renderLogin(){
  var r=sub.loginRole||'owner';
  app.innerHTML='<div class="login"><div class="lbox"><div class="brand"><i>SG</i><div>Shah G Fertilizer<small>MANAGEMENT SOFTWARE</small></div></div>'+
  '<p class="muted" style="margin-top:10px">Staff login — role chunein aur PIN dalein.</p>'+
  '<div class="roles">'+Object.keys(ROLES).map(function(k){return '<button data-role="'+k+'" class="'+(k===r?'on':'')+'">'+ROLES[k].name+'<small>PIN '+ROLES[k].pin+'</small></button>';}).join('')+'</div>'+
  '<label>PIN</label><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••" autocomplete="off">'+
  '<button class="btn" style="width:100%;margin-top:12px" data-act="login">Login</button>'+
  '<div class="pins"><b>Demo PINs:</b> Owner 1111 · Manager 2222 · Salesman 3333<br><span class="muted">Salesman reports aur munafa nahi dekh sakta.</span></div>'+
  '<p class="muted" style="margin-top:12px;text-align:center"><a href="../" style="color:var(--g);font-weight:700">← Website par wapas</a></p></div></div>';
  setTimeout(function(){var p=$('pin');if(p)p.focus();},50);
}

/* Dashboard */
function vHome(){
  var t=today(),m=t.slice(0,7),ts=0,ms=0,cash=0,udh=0;
  D.sales.forEach(function(s){if(s.date===t)ts+=s.total;if(s.date.slice(0,7)===m){ms+=s.total;if(s.mode==='cash')cash+=s.total;else udh+=s.total;}});
  var rec=0;D.customers.forEach(function(c){var b=balance(c.id);if(b>0)rec+=b;});
  var low=D.products.filter(function(p){return totalQty(p.id)<p.min;});
  var h='';
  if(low.length)h+='<div class="warn">⚠ Low stock: '+low.map(function(p){return esc(p.name)+' ('+totalQty(p.id)+' bori)';}).join(', ')+'</div>';
  h+='<div class="cards"><div class="kpi g"><span>Aaj ki sale</span><b>'+rs(ts)+'</b></div><div class="kpi"><span>Is mahine sale</span><b>'+rs(ms)+'</b></div><div class="kpi y"><span>Wasooli baqi (udhaar)</span><b>'+rs(rec)+'</b></div>'+
     (isSales()?'<div class="kpi"><span>Kul stock</span><b>'+D.products.reduce(function(a,p){return a+totalQty(p.id);},0)+' bori</b></div>':'<div class="kpi g"><span>Is mahine munafa</span><b>'+rs(profit(m).profit)+'</b></div>')+'</div>';
  h+='<div class="two"><div class="panel"><h2>Aakhri bills <button class="btn s" data-v="sale">+ New bill</button></h2><div class="tw"><table><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Type</th><th class="num">Total</th></tr>'+
     D.sales.slice(-6).reverse().map(function(s){return '<tr><td>#'+s.no+'</td><td>'+sd(s.date)+'</td><td>'+esc(cust(s.cid).name)+'</td><td>'+modeTag(s.mode)+'</td><td class="num">'+rs(s.total)+'</td></tr>';}).join('')+'</table></div></div>';
  var dueList=Object.keys(D.dues).filter(function(c){return balance(c)>0;}).sort(function(a,b){return D.dues[a]<D.dues[b]?-1:1;});
  h+='<div class="panel"><h2>Qist / wasooli dates</h2><div class="tw"><table><tr><th>Customer</th><th>Due</th><th class="num">Baqi</th><th></th></tr>'+
     (dueList.length?dueList.map(function(c){var late=D.dues[c]<t;return '<tr><td>'+esc(cust(c).name)+'</td><td>'+(late?'<span class="tag tr">'+sd(D.dues[c])+'</span>':sd(D.dues[c]))+'</td><td class="num">'+rs(balance(c))+'</td><td><button class="btn w s" data-act="remind" data-c="'+c+'">WhatsApp</button></td></tr>';}).join(''):'<tr><td colspan="4" class="muted">Koi due nahi</td></tr>')+'</table></div></div></div>';
  setView(h);
}
function modeTag(m){return m==='cash'?'<span class="tag tg">Cash</span>':'<span class="tag ty">Udhaar</span>';}

/* Stock */
function vStock(){
  var h='<div class="panel"><h2>Current stock <small>bori (50 kg bags) — godam wise</small></h2><div class="tw"><table><tr><th>Product</th>'+D.godams.map(function(g){return '<th class="num">'+esc(g.name)+'</th>';}).join('')+'<th class="num">Total</th>'+(isSales()?'':'<th class="num">Khareed rate</th>')+'<th class="num">Sale rate</th><th></th></tr>'+
    D.products.map(function(p){var t=totalQty(p.id),low=t<p.min;return '<tr><td><b>'+esc(p.name)+'</b></td>'+D.godams.map(function(g){return '<td class="num">'+qty(g.id,p.id)+'</td>';}).join('')+'<td class="num"><b>'+t+'</b></td>'+(isSales()?'':'<td class="num">'+rs(p.buy)+'</td>')+'<td class="num">'+rs(p.sell)+'</td><td>'+(low?'<span class="tag tr">Low (min '+p.min+')</span>':'<span class="tag tg">OK</span>')+'</td></tr>';}).join('')+'</table></div></div>';
  if(!isSales()){
    h+='<div class="two"><div class="panel"><h2>Stock aamad (Stock in) <small>khareed</small></h2><div class="f">'+
      sel('inP',D.products,'Product')+sel('inG',D.godams,'Godam')+inp('inB','Bori','number','')+inp('inR','Khareed rate / bori','number','')+inp('inS','Supplier','text','')+
      '<div><button class="btn" data-act="stockIn">Save aamad</button></div></div></div>'+
      '<div class="panel"><h2>Stock kharch (Stock out) <small>kharab / wapsi / adjust</small></h2><div class="f">'+
      sel('outP',D.products,'Product')+sel('outG',D.godams,'Godam')+inp('outB','Bori','number','')+inp('outN','Wajah','text','')+
      '<div><button class="btn r" data-act="stockOut">Save kharch</button></div></div></div></div>';
    h+='<div class="panel"><h2>Product / rate update</h2><div class="f">'+sel('rP',D.products,'Product')+inp('rBuy','Khareed rate','number','')+inp('rSell','Sale rate','number','')+inp('rMin','Low-stock hadd','number','')+'<div><button class="btn o" data-act="rateSave">Update</button></div></div><p class="muted" style="margin-top:8px">Naya product: neeche naam likh kar add karein.</p><div class="f" style="margin-top:6px">'+inp('npName','Naya product naam','text','')+'<div><button class="btn o" data-act="addProd">+ Add product</button></div></div></div>';
    h+='<div class="panel"><h2>Aamad history</h2><div class="tw"><table><tr><th>Date</th><th>Product</th><th>Godam</th><th class="num">Bori</th><th class="num">Rate</th><th>Supplier</th></tr>'+D.purchases.slice(-8).reverse().map(function(x){return '<tr><td>'+sd(x.date)+'</td><td>'+esc(prod(x.pid).name)+'</td><td>'+esc(godam(x.godam).name)+'</td><td class="num">'+x.bags+'</td><td class="num">'+rs(x.rate)+'</td><td>'+esc(x.supplier)+'</td></tr>';}).join('')+'</table></div></div>';
  }
  setView(h);
  var rp=$('rP');if(rp){var fill=function(){var p=prod(rp.value);$('rBuy').value=p.buy;$('rSell').value=p.sell;$('rMin').value=p.min;};rp.onchange=fill;fill();}
}
function sel(id,list,lab,cur){return '<div><label>'+lab+'</label><select id="'+id+'">'+list.map(function(x){return '<option value="'+x.id+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name||x.no)+'</option>';}).join('')+'</select></div>';}
function inp(id,lab,type,v,extra){return '<div><label>'+lab+'</label><input id="'+id+'" type="'+type+'" value="'+esc(v)+'" '+(type==='number'?'min="0" inputmode="decimal" ':'')+(extra||'')+'></div>';}

/* Sale */
function vSale(){
  if(sub.bill){return showBill(sub.bill);}
  if(!cart.length)cart=[{pid:D.products[0].id,bags:1,rate:D.products[0].sell}];
  var h='<div class="panel"><h2>Naya bill <small>items × bori × rate — stock khud kam hoga</small></h2><div class="f">'+
    sel('sC',D.customers,'Customer',sub.cid||'cash')+sel('sG',D.godams,'Godam',sub.g||'g1')+
    '<div><label>Payment</label><select id="sM"><option value="cash">Cash</option><option value="udhaar"'+(sub.m==='udhaar'?' selected':'')+'>Udhaar (khata me)</option></select></div>'+inp('sD','Date','date',sub.d||today())+'</div>'+
    '<div class="items" style="margin-top:14px">'+cart.map(function(it,i){return '<div class="it"><div class="p">'+sel('ip'+i,D.products,'Product',it.pid).replace('<select','<select data-i="'+i+'" data-f="pid"')+'</div>'+
      '<div><label>Bori</label><input type="number" min="1" data-i="'+i+'" data-f="bags" value="'+it.bags+'"></div><div><label>Rate</label><input type="number" min="0" data-i="'+i+'" data-f="rate" value="'+it.rate+'"></div><div><label>Amount</label><input disabled value="'+rs(it.bags*it.rate)+'"></div><div><button class="btn o s" data-act="rmItem" data-i="'+i+'" title="Remove">✕</button></div></div>';}).join('')+'</div>'+
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px"><button class="btn o s" data-act="addItem">+ Item</button><div class="total">Total: <span id="cartTot">'+rs(cartTotal())+'</span></div><button class="btn" data-act="saveSale">Save bill</button></div>'+
    '<p class="ur" style="margin-top:8px">Udhaar bill customer ke khata me jud jata hai. Walk-in "Cash Customer" ka udhaar nahi hota.</p></div>';
  h+='<div class="panel"><h2>Bills</h2><div class="tw"><table><tr><th>Bill</th><th>Date</th><th>Customer</th><th>Items</th><th>Type</th><th class="num">Total</th><th></th></tr>'+
    D.sales.slice().reverse().slice(0,25).map(function(s){return '<tr><td>#'+s.no+'</td><td>'+sd(s.date)+'</td><td>'+esc(cust(s.cid).name)+'</td><td>'+s.items.map(function(it){return esc(prod(it.pid).name)+' ×'+it.bags;}).join(', ')+'</td><td>'+modeTag(s.mode)+'</td><td class="num">'+rs(s.total)+'</td><td><button class="btn o s" data-act="viewBill" data-id="'+s.id+'">View</button></td></tr>';}).join('')+'</table></div></div>';
  setView(h);
}
function cartTotal(){return cart.reduce(function(a,it){return a+it.bags*it.rate;},0);}
function billText(s){
  var c=cust(s.cid),l=['*Shah G Fertilizer Company*','Bill #'+s.no+'  |  '+s.date,'Customer: '+c.name,'Godam: '+godam(s.godam).name,'------------------'];
  s.items.forEach(function(it){l.push(prod(it.pid).name+': '+it.bags+' bori x '+rs(it.rate)+' = '+rs(it.bags*it.rate));});
  l.push('------------------','Total: '+rs(s.total),'Payment: '+(s.mode==='cash'?'Cash':'Udhaar'));
  if(s.mode==='udhaar')l.push('Kul baqi: '+rs(balance(s.cid)));
  l.push('Shukriya!');return l.join('\n');
}
function showBill(id){
  var s=D.sales.filter(function(x){return x.id===id;})[0];if(!s){sub.bill=null;return vSale();}
  var c=cust(s.cid);
  setView('<div class="noprint" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn o" data-act="backSale">← Back</button><button class="btn" data-act="print">Print</button><button class="btn w" data-act="waBill" data-id="'+s.id+'">WhatsApp par bhejein</button></div>'+
  '<div class="bill"><h3>Shah G Fertilizer Company</h3><p class="muted" style="text-align:center">Sale bill (demo)</p><hr style="margin:10px 0;border:0;border-top:1px dashed #a8a29e">'+
  '<p>Bill <b>#'+s.no+'</b> · '+sd(s.date)+'<br>Customer: <b>'+esc(c.name)+'</b><br>Godam: '+esc(godam(s.godam).name)+'</p><table style="margin-top:10px"><tr><th>Item</th><th class="num">Bori</th><th class="num">Rate</th><th class="num">Amount</th></tr>'+
  s.items.map(function(it){return '<tr><td>'+esc(prod(it.pid).name)+'</td><td class="num">'+it.bags+'</td><td class="num">'+rs(it.rate)+'</td><td class="num">'+rs(it.bags*it.rate)+'</td></tr>';}).join('')+
  '</table><p class="total" style="text-align:right;margin-top:10px">'+rs(s.total)+'</p><p style="text-align:right">'+modeTag(s.mode)+(s.mode==='udhaar'?' · Kul baqi '+rs(balance(s.cid)):'')+'</p><p class="muted" style="text-align:center;margin-top:12px">Shukriya!</p></div>');
}

/* Khata */
function vKhata(){
  if(sub.cust)return ledgerView(sub.cust);
  var tot=0;D.customers.forEach(function(c){var b=balance(c.id);if(b>0)tot+=b;});
  var h='<div class="cards"><div class="kpi y"><span>Kul wasooli baqi</span><b>'+rs(tot)+'</b></div><div class="kpi"><span>Customers</span><b>'+D.customers.length+'</b></div></div>';
  h+='<div class="panel"><h2>Dealer / Kisan list</h2><div class="tw"><table><tr><th>Naam</th><th>Type</th><th>Gaon</th><th>Qist date</th><th class="num">Baqi</th><th></th></tr>'+
    D.customers.map(function(c){var b=balance(c.id);return '<tr><td><b>'+esc(c.name)+'</b><br><span class="muted">'+esc(c.phone)+'</span></td><td>'+esc(c.type)+'</td><td>'+esc(c.village)+'</td><td>'+sd(D.dues[c.id])+'</td><td class="num">'+(b>0?'<b style="color:var(--red)">'+rs(b)+'</b>':rs(b))+'</td><td><button class="btn o s" data-act="openCust" data-c="'+c.id+'">Khata</button></td></tr>';}).join('')+'</table></div></div>';
  h+='<div class="two"><div class="panel"><h2>Wasooli (payment received)</h2><div class="f">'+sel('pC',D.customers.filter(function(c){return c.id!=='cash';}),'Customer')+inp('pA','Raqam (Rs)','number','')+inp('pN','Note','text','Cash')+'<div><button class="btn" data-act="payment">Save payment</button></div></div></div>'+
    '<div class="panel"><h2>Naya customer</h2><div class="f">'+inp('ncN','Naam','text','')+inp('ncP','Phone','tel','')+'<div><label>Type</label><select id="ncT"><option>Kisan</option><option>Dealer</option></select></div>'+inp('ncV','Gaon / Shehar','text','')+'<div><button class="btn o" data-act="addCust">+ Add</button></div></div></div></div>';
  setView(h);
}
function ledgerView(cid){
  var c=cust(cid),run=c.opening||0,rows=D.ledger.filter(function(l){return l.cid===cid;}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0;});
  var h='<div style="margin-bottom:12px"><button class="btn o" data-act="backKhata">← Sab customers</button></div>'+
  '<div class="cards"><div class="kpi"><span>'+esc(c.type)+'</span><b style="font-size:17px">'+esc(c.name)+'</b></div><div class="kpi r"><span>Baqi</span><b>'+rs(balance(cid))+'</b></div><div class="kpi"><span>Qist date</span><b style="font-size:17px">'+(D.dues[cid]||'—')+'</b></div></div>'+
  '<div class="panel"><h2>Ledger <small>Udhaar (+) · Wasooli (−)</small></h2><div class="tw"><table><tr><th>Date</th><th>Detail</th><th class="num">Udhaar</th><th class="num">Wasooli</th><th class="num">Baqi</th></tr>'+
  rows.map(function(l){run+= l.type==='sale'?l.amount:-l.amount;return '<tr><td>'+sd(l.date)+'</td><td>'+esc(l.note)+'</td><td class="num">'+(l.type==='sale'?rs(l.amount):'')+'</td><td class="num">'+(l.type==='payment'?rs(l.amount):'')+'</td><td class="num"><b>'+rs(run)+'</b></td></tr>';}).join('')+'</table></div></div>'+
  '<div class="panel"><h2>Qist date + reminder</h2><div class="f">'+inp('dueD','Agli qist date','date',D.dues[cid]||'')+'<div><button class="btn o" data-act="saveDue" data-c="'+cid+'">Save date</button></div><div><button class="btn w" data-act="remind" data-c="'+cid+'">WhatsApp reminder</button></div></div></div>';
  setView(h);
}

/* Godam & gaari */
function vGodam(){
  var t=sub.gt||'transfer';
  var h='<div class="tabs"><button data-gt="transfer" class="'+(t==='transfer'?'on':'')+'">Godam transfer</button><button data-gt="trips" class="'+(t==='trips'?'on':'')+'">Gaari trips</button><button data-gt="godams" class="'+(t==='godams'?'on':'')+'">Godams</button></div>';
  if(t==='transfer'){
    h+='<div class="panel"><h2>Aik godam se doosre me maal</h2><div class="f">'+sel('tP',D.products,'Product')+sel('tF',D.godams,'Se (from)')+sel('tT',D.godams,'Tak (to)',D.godams[1]&&D.godams[1].id)+inp('tB','Bori','number','')+'<div><button class="btn" data-act="transfer">Transfer</button></div></div></div>'+
    '<div class="panel"><h2>Transfer history</h2><div class="tw"><table><tr><th>Date</th><th>Product</th><th>Se</th><th>Tak</th><th class="num">Bori</th></tr>'+D.transfers.slice().reverse().map(function(x){return '<tr><td>'+sd(x.date)+'</td><td>'+esc(prod(x.pid).name)+'</td><td>'+esc(godam(x.from).name)+'</td><td>'+esc(godam(x.to).name)+'</td><td class="num">'+x.bags+'</td></tr>';}).join('')+'</table></div></div>';
  }else if(t==='trips'){
    h+='<div class="two"><div class="panel"><h2>Nayi trip</h2><div class="f">'+sel('trV',D.vehicles,'Gaari')+inp('trF','Kahan se','text','Main Godam')+inp('trT','Kahan tak','text','')+inp('trB','Bori','number','')+inp('trD','Date','date',today())+inp('trN','Note','text','')+'<div><button class="btn" data-act="addTrip">Save trip</button></div></div></div>'+
    '<div class="panel"><h2>Gaariyan</h2><table><tr><th>Number</th><th>Driver</th><th class="num">Trips</th></tr>'+D.vehicles.map(function(v){return '<tr><td>'+esc(v.no)+'</td><td>'+esc(v.driver)+'</td><td class="num">'+D.trips.filter(function(x){return x.vid===v.id;}).length+'</td></tr>';}).join('')+'</table><div class="f" style="margin-top:10px">'+inp('nvN','Gaari number','text','')+inp('nvD','Driver','text','')+'<div><button class="btn o" data-act="addVeh">+ Add</button></div></div></div></div>'+
    '<div class="panel"><h2>Trips</h2><div class="tw"><table><tr><th>Date</th><th>Gaari</th><th>Driver</th><th>Se</th><th>Tak</th><th class="num">Bori</th><th>Note</th></tr>'+D.trips.slice().reverse().map(function(x){var v=D.vehicles.filter(function(z){return z.id===x.vid;})[0]||{};return '<tr><td>'+sd(x.date)+'</td><td>'+esc(v.no)+'</td><td>'+esc(v.driver)+'</td><td>'+esc(x.from)+'</td><td>'+esc(x.to)+'</td><td class="num">'+x.bags+'</td><td>'+esc(x.note)+'</td></tr>';}).join('')+'</table></div></div>';
  }else{
    h+='<div class="panel"><h2>Godams</h2><table><tr><th>Godam</th><th class="num">Kul bori</th></tr>'+D.godams.map(function(g){var n=0;D.products.forEach(function(p){n+=qty(g.id,p.id);});return '<tr><td>'+esc(g.name)+'</td><td class="num">'+n+'</td></tr>';}).join('')+'</table><div class="f" style="margin-top:10px">'+inp('ngN','Naya godam naam','text','')+'<div><button class="btn o" data-act="addGodam">+ Add godam</button></div></div></div>';
  }
  setView(h);
}

/* Reports */
function profit(period){
  var sale=0,cost=0,exp=0,cash=0,udh=0;
  D.sales.forEach(function(s){if(s.date.indexOf(period)!==0)return;sale+=s.total;if(s.mode==='cash')cash+=s.total;else udh+=s.total;s.items.forEach(function(it){cost+=it.bags*(it.buy!=null?it.buy:prod(it.pid).buy);});});
  D.expenses.forEach(function(e){if(e.date.indexOf(period)===0)exp+=e.amount;});
  return {sale:sale,cost:cost,exp:exp,cash:cash,udh:udh,profit:sale-cost-exp};
}
function vReports(){
  var per=sub.rp||'month',p=per==='today'?today():today().slice(0,7),r=profit(p);
  var rec=0;D.customers.forEach(function(c){var b=balance(c.id);if(b>0)rec+=b;});
  var h='<div class="tabs"><button data-rp="today" class="'+(per==='today'?'on':'')+'">Aaj</button><button data-rp="month" class="'+(per==='month'?'on':'')+'">Is mahine</button></div>'+
  '<div class="cards"><div class="kpi g"><span>Kul sale</span><b id="rSale">'+rs(r.sale)+'</b></div><div class="kpi"><span>Cash sale</span><b id="rCash">'+rs(r.cash)+'</b></div><div class="kpi y"><span>Udhaar sale</span><b id="rUdh">'+rs(r.udh)+'</b></div><div class="kpi r"><span>Kharche</span><b id="rExp">'+rs(r.exp)+'</b></div></div>'+
  '<div class="cards"><div class="kpi"><span>Khareed lagat (sold bags)</span><b>'+rs(r.cost)+'</b></div><div class="kpi g"><span>Munafa (sale − lagat − kharche)</span><b id="rProfit">'+rs(r.profit)+'</b></div><div class="kpi y"><span>Wasooli baqi (sab)</span><b id="rRec">'+rs(rec)+'</b></div><div class="kpi"><span>Bills</span><b>'+D.sales.filter(function(s){return s.date.indexOf(p)===0;}).length+'</b></div></div>';
  // chart last 14 days
  var days=[],max=1;for(var i=13;i>=0;i--){var d=daysAgo(i),v=0;D.sales.forEach(function(s){if(s.date===d)v+=s.total;});days.push([d,v]);if(v>max)max=v;}
  var W=700,H=220,bw=W/14;
  var svg='<svg viewBox="0 0 '+W+' '+(H+30)+'">'+days.map(function(x,i){var bh=Math.round((x[1]/max)*(H-20));return '<rect x="'+(i*bw+6)+'" y="'+(H-bh)+'" width="'+(bw-12)+'" height="'+bh+'" rx="6" fill="'+(i===13?'#ca8a04':'#16a34a')+'"><title>'+x[0]+': '+rs(x[1])+'</title></rect><text x="'+(i*bw+bw/2)+'" y="'+(H+18)+'" font-size="12" text-anchor="middle" fill="#78716c">'+x[0].slice(8)+'</text>';}).join('')+'</svg>';
  h+='<div class="two"><div class="panel chart"><h2>Rozana sale <small>aakhri 14 din</small></h2>'+svg+'</div>';
  // product-wise bags this month
  var pm={},pmax=1;D.sales.forEach(function(s){if(s.date.indexOf(today().slice(0,7))!==0)return;s.items.forEach(function(it){pm[it.pid]=(pm[it.pid]||0)+it.bags;});});
  D.products.forEach(function(x){if((pm[x.id]||0)>pmax)pmax=pm[x.id];});
  h+='<div class="panel"><h2>Product wise bori <small>is mahine</small></h2>'+D.products.map(function(x){var n=pm[x.id]||0;return '<div style="margin:6px 0"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600"><span>'+esc(x.name)+'</span><span>'+n+' bori</span></div><div style="background:#f1f0ee;border-radius:99px;height:10px"><div style="width:'+Math.round(n/pmax*100)+'%;background:linear-gradient(90deg,#16a34a,#ca8a04);height:10px;border-radius:99px"></div></div></div>';}).join('')+'</div></div>';
  h+='<div class="two"><div class="panel"><h2>Kharcha entry</h2><div class="f"><div><label>Qisam</label><select id="eC"><option>Labour</option><option>Diesel</option><option>Kiraya</option><option>Bijli</option><option>Tankhwah</option><option>Other</option></select></div>'+inp('eA','Raqam (Rs)','number','')+inp('eN','Note','text','')+inp('eD','Date','date',today())+'<div><button class="btn" data-act="addExp">Save kharcha</button></div></div></div>'+
  '<div class="panel"><h2>Kharche</h2><div class="tw"><table><tr><th>Date</th><th>Qisam</th><th>Note</th><th class="num">Raqam</th></tr>'+D.expenses.slice().reverse().slice(0,10).map(function(e){return '<tr><td>'+sd(e.date)+'</td><td>'+esc(e.cat)+'</td><td>'+esc(e.note)+'</td><td class="num">'+rs(e.amount)+'</td></tr>';}).join('')+'</table></div></div></div>';
  setView(h);
}

/* Settings */
function vSettings(){
  var h='<div class="panel"><h2>Staff logins <small>demo</small></h2><table><tr><th>Role</th><th>PIN</th><th>Kya kar sakta hai</th></tr>'+
  '<tr><td>Owner</td><td>1111</td><td>Sab kuch — reports, munafa, rates, reset</td></tr><tr><td>Manager</td><td>2222</td><td>Stock, bills, khata, godam, reports</td></tr><tr><td>Salesman</td><td>3333</td><td>Bill banana, stock dekhna, wasooli — reports/munafa nahi</td></tr></table><p class="muted" style="margin-top:8px">Asli software me har staff ka apna naam aur PIN hota hai.</p></div>'+
  '<div class="panel"><h2>Demo</h2><p class="muted">Ye demo hai. Data sirf is browser me save hota hai. Asli software me data online cloud me safe rehta hai aur mobile + computer dono par chalta hai.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+
  (S.role==='owner'?'<button class="btn r" data-act="reset">Reset demo data</button>':'<span class="muted">Reset sirf Owner kar sakta hai.</span>')+
  '<button class="btn o" data-act="logout">Logout</button><a class="btn y" href="https://wa.me/'+WA+'?text='+encodeURIComponent('Assalam-o-Alaikum, Shah G Fertilizer software ke baare me baat karni hai.')+'" target="_blank" rel="noopener">Full software ke liye rabta</a></div>'+
  '<p class="muted" style="margin-top:14px">Software by Jilan Apps Official</p></div>';
  setView(h);
}

function reminder(cid){
  var c=cust(cid),b=balance(cid),d=D.dues[cid];
  wa('Assalam-o-Alaikum '+c.name+',\nShah G Fertilizer Company ki taraf se yaad-dehani: aap ka baqi '+rs(b)+' hai'+(d?(' aur qist ki tareekh '+d+' hai'):'')+'.\nMehrbani kar ke waqt par ada kar dein. Shukriya!',c.phone);
}

/* ---------- events ---------- */
app.addEventListener('click',function(e){
  var t=e.target.closest('[data-v],[data-act],[data-role],[data-gt],[data-rp]');if(!t)return;
  if(t.dataset.role){sub.loginRole=t.dataset.role;renderLogin();return;}
  if(t.dataset.v){view=t.dataset.v;sub={};render();window.scrollTo(0,0);return;}
  if(t.dataset.gt){sub.gt=t.dataset.gt;vGodam();return;}
  if(t.dataset.rp){sub.rp=t.dataset.rp;vReports();return;}
  act(t.dataset.act,t);
});
app.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='pin')act('login');});
app.addEventListener('input',function(e){
  var el=e.target;if(el.dataset&&el.dataset.i!=null&&el.dataset.f){var i=+el.dataset.i,f=el.dataset.f;
    if(f==='pid'){cart[i].pid=el.value;cart[i].rate=prod(el.value).sell;keepSale();vSale();return;}
    cart[i][f]=Math.max(0,parseFloat(el.value)||0);var tot=$('cartTot');if(tot)tot.textContent=rs(cartTotal());
    var row=el.closest('.it');if(row){var am=row.querySelector('input[disabled]');if(am)am.value=rs(cart[i].bags*cart[i].rate);}}
});
app.addEventListener('change',function(e){var el=e.target;if(el.dataset&&el.dataset.f==='pid'){cart[+el.dataset.i].pid=el.value;cart[+el.dataset.i].rate=prod(el.value).sell;keepSale();vSale();}});
function keepSale(){if($('sC')){sub.cid=val('sC');sub.g=val('sG');sub.m=val('sM');sub.d=val('sD');}}

function act(a,t){
  switch(a){
  case 'login':
    var r=sub.loginRole||'owner';if(val('pin')!==ROLES[r].pin){toast('Ghalat PIN — demo PIN: '+ROLES[r].pin);return;}
    S={role:r};try{sessionStorage.setItem(SKEY,JSON.stringify(S));}catch(x){} view='home';sub={};render();toast(ROLES[r].name+' login ho gaya');break;
  case 'logout':S=null;try{sessionStorage.removeItem(SKEY);}catch(x){} sub={};cart=[];render();break;
  case 'remind':reminder(t.dataset.c);break;
  case 'stockIn':
    var b=numv('inB');if(b<=0){toast('Bori likhein');return;}
    addQty(val('inG'),val('inP'),b);D.purchases.push({id:uid(),date:today(),godam:val('inG'),pid:val('inP'),bags:b,rate:numv('inR')||prod(val('inP')).buy,supplier:val('inS')||'—'});save();toast(b+' bori aamad save');vStock();break;
  case 'stockOut':
    var ob=numv('outB'),og=val('outG'),op=val('outP');if(ob<=0){toast('Bori likhein');return;} if(ob>qty(og,op)){toast('Itna stock nahi: '+qty(og,op)+' bori');return;}
    addQty(og,op,-ob);D.adjust.push({id:uid(),date:today(),godam:og,pid:op,bags:ob,note:val('outN')});save();toast(ob+' bori kharch save');vStock();break;
  case 'rateSave':var p=prod(val('rP'));p.buy=numv('rBuy');p.sell=numv('rSell');p.min=numv('rMin');save();toast(p.name+' update');vStock();break;
  case 'addProd':var n=val('npName');if(!n){toast('Naam likhein');return;} D.products.push({id:'p'+uid(),name:n,buy:0,sell:0,min:10});save();toast(n+' add ho gaya — rate update karein');vStock();break;
  case 'addItem':keepSale();cart.push({pid:D.products[0].id,bags:1,rate:D.products[0].sell});vSale();break;
  case 'rmItem':keepSale();cart.splice(+t.dataset.i,1);vSale();break;
  case 'saveSale':
    keepSale();var items=cart.filter(function(it){return it.bags>0;});if(!items.length){toast('Koi item nahi');return;}
    if(sub.m==='udhaar'&&sub.cid==='cash'){toast('Udhaar ke liye customer chunein');return;}
    var res=makeSale({date:sub.d||today(),cid:sub.cid,mode:sub.m,godam:sub.g,items:items.map(function(x){return {pid:x.pid,bags:x.bags,rate:x.rate};}),by:ROLES[S.role].name});
    if(typeof res==='string'){toast(res);return;}
    save();cart=[];toast('Bill #'+res.no+' save — stock kam ho gaya');sub={bill:res.id};vSale();break;
  case 'viewBill':sub={bill:t.dataset.id};vSale();break;
  case 'backSale':sub={};vSale();break;
  case 'print':window.print();break;
  case 'waBill':var s=D.sales.filter(function(x){return x.id===t.dataset.id;})[0];wa(billText(s),cust(s.cid).phone);break;
  case 'openCust':sub={cust:t.dataset.c};vKhata();break;
  case 'backKhata':sub={};vKhata();break;
  case 'payment':
    var amt=numv('pA');if(amt<=0){toast('Raqam likhein');return;}
    D.ledger.push({id:uid(),cid:val('pC'),date:today(),type:'payment',amount:amt,note:val('pN')||'Wasooli'});save();toast(rs(amt)+' wasooli save');vKhata();break;
  case 'addCust':var cn=val('ncN');if(!cn){toast('Naam likhein');return;} D.customers.splice(D.customers.length-1,0,{id:'c'+uid(),name:cn,phone:val('ncP'),type:val('ncT'),village:val('ncV'),opening:0});save();toast(cn+' add ho gaya');vKhata();break;
  case 'saveDue':var dd=val('dueD');if(dd)D.dues[t.dataset.c]=dd;else delete D.dues[t.dataset.c];save();toast('Qist date save');ledgerView(t.dataset.c);break;
  case 'transfer':
    var tb=numv('tB'),tf=val('tF'),tt=val('tT'),tp=val('tP');if(tf===tt){toast('Dono godam alag chunein');return;} if(tb<=0){toast('Bori likhein');return;} if(tb>qty(tf,tp)){toast('Itna stock nahi: '+qty(tf,tp)+' bori');return;}
    addQty(tf,tp,-tb);addQty(tt,tp,tb);D.transfers.push({id:uid(),date:today(),from:tf,to:tt,pid:tp,bags:tb});save();toast(tb+' bori transfer ho gayi');vGodam();break;
  case 'addTrip':if(!val('trT')){toast('Kahan tak likhein');return;} D.trips.push({id:uid(),date:val('trD')||today(),vid:val('trV'),from:val('trF'),to:val('trT'),bags:numv('trB'),note:val('trN')});save();toast('Trip save');vGodam();break;
  case 'addVeh':if(!val('nvN')){toast('Number likhein');return;} D.vehicles.push({id:'v'+uid(),no:val('nvN'),driver:val('nvD')});save();toast('Gaari add');vGodam();break;
  case 'addGodam':var gn=val('ngN');if(!gn){toast('Naam likhein');return;} var gid='g'+uid();D.godams.push({id:gid,name:gn});D.stock[gid]={};save();toast(gn+' add');vGodam();break;
  case 'addExp':var ea=numv('eA');if(ea<=0){toast('Raqam likhein');return;} D.expenses.push({id:uid(),date:val('eD')||today(),cat:val('eC'),amount:ea,note:val('eN')});save();toast('Kharcha save');vReports();break;
  case 'reset':if(!confirm('Demo data reset karein? Sab nayi entries mit jayengi.'))return;localStorage.removeItem(KEY);seed();sub={};cart=[];toast('Demo data reset');render();break;
  }
}

/* ---------- start ---------- */
load();S=getSession();render();
window.SHAHG={get data(){return D;},balance:balance,qty:qty,totalQty:totalQty,profit:profit}; // for testing
})();
