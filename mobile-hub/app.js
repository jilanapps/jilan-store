(function(){
"use strict";
var S = window.SHOP, P = window.PRODUCTS, C = window.CATS;
var $ = function(s,r){return (r||document).querySelector(s)};
var view = $('#view');

/* ================= TRIAL (3 days from first open, hard stop 2026-12-01 23:59 PKT) ================= */
var HARD_END = Date.parse("2026-12-01T23:59:00+05:00");
var TRIAL_MS = 3*24*60*60*1000;
function firstOpen(){
  var t = 0;
  try { if (window.JilanApp && JilanApp.firstOpen) t = Number(JilanApp.firstOpen()) || 0; } catch(e){}
  if (!t) {
    try { t = Number(localStorage.getItem('mh_first_open')) || 0; } catch(e){}
    if (!t) { t = Date.now(); try { localStorage.setItem('mh_first_open', String(t)); } catch(e){} }
  }
  return t;
}
function trialEnd(){ return Math.min(firstOpen() + TRIAL_MS, HARD_END); }
function trialOver(){ return Date.now() >= trialEnd(); }
function showEnded(){
  if ($('#ended')) return;
  var d = document.createElement('div'); d.id = 'ended';
  d.innerHTML = '<div class="eic"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>'+
    '<h1>This trial has ended</h1>'+
    '<p>Contact Jilan Apps Official to get your full app — WhatsApp 0300-7379385</p>'+
    '<button class="btn wa" id="endWa">'+waIcon+' WhatsApp 0300-7379385</button>'+
    '<small>Jilan Apps Official</small>';
  document.body.appendChild(d);
  view.innerHTML = '';
  $('#endWa').onclick = function(){ openUrl('https://wa.me/923007379385?text=' + encodeURIComponent('Assalam-o-Alaikum, I saw the ' + S.name + ' app trial and want the full app for my shop.')); };
}

/* ================= helpers ================= */
var waIcon = '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';
function rs(n){ return 'Rs ' + Number(n).toLocaleString('en-PK'); }
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}); }
function load(k,d){ try{ var v = JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } }
function save(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function toast(t){ var e=$('#toast'); e.textContent=t; e.classList.add('show'); clearTimeout(e._t); e._t=setTimeout(function(){e.classList.remove('show')},1700); }
function openUrl(u){
  try { if (window.JilanApp && JilanApp.openUrl) { JilanApp.openUrl(u); return; } } catch(e){}
  var w = window.open(u, '_blank'); if (!w) location.href = u;
}
function byId(id){ for (var i=0;i<P.length;i++) if (P[i].id===id) return P[i]; }
function catName(id){ for (var i=0;i<C.length;i++) if (C[i].id===id) return C[i].name; return ''; }

var cart = load('mh_cart', []);      // [{id, color, storage, qty}]
var wish = load('mh_wish', []);      // [id]
var theme = load('mh_theme', null);
if (!theme) theme = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
document.documentElement.setAttribute('data-theme', theme);

document.querySelectorAll('[data-shop-name]').forEach(function(e){ e.textContent = S.name; });
document.querySelectorAll('[data-shop-tag]').forEach(function(e){ e.textContent = S.tagline; });
document.title = S.name + ' — ' + S.tagline;

function unitPrice(item){
  var p = byId(item.id), extra = 0;
  if (p.storage) p.storage.forEach(function(s){ if (s[0]===item.storage) extra = s[1]; });
  return p.price + extra;
}
function badges(){
  var n = cart.reduce(function(a,b){return a+b.qty},0);
  var cb=$('#cartBadge'), wb=$('#wishBadge');
  cb.hidden = !n; cb.textContent = n;
  wb.hidden = !wish.length; wb.textContent = wish.length;
}
function addToCart(id, color, storage, qty){
  var p = byId(id);
  color = color || (p.colors ? p.colors[0][0] : '');
  storage = storage || (p.storage ? p.storage[0][0] : '');
  var f = cart.filter(function(c){return c.id===id && c.color===color && c.storage===storage})[0];
  if (f) f.qty += qty||1; else cart.push({id:id,color:color,storage:storage,qty:qty||1});
  save('mh_cart', cart); badges(); toast('Added to cart');
}
function toggleWish(id){
  var i = wish.indexOf(id);
  if (i>=0) { wish.splice(i,1); toast('Removed from wishlist'); } else { wish.push(id); toast('Saved to wishlist'); }
  save('mh_wish', wish); badges();
}

/* ================= routing ================= */
var stack = [];
function go(route, push){
  if (trialOver()) { showEnded(); return; }
  if (push !== false) stack.push(route);
  render(route);
  window.scrollTo(0,0);
}
window.__back = function(){
  if ($('#ended')) return 'exit';
  if (stack.length > 1) { stack.pop(); render(stack[stack.length-1]); window.scrollTo(0,0); return 'nav'; }
  return 'exit';
};
function setHeader(title){
  var isRoot = !title;
  $('#brand').hidden = !isRoot; $('#pageTitle').hidden = isRoot; $('#backBtn').hidden = isRoot;
  $('#pageTitle').textContent = title || '';
}
function setTab(t){ document.querySelectorAll('#tabs button').forEach(function(b){ b.classList.toggle('on', b.dataset.tab===t); }); }

function render(route){
  var r = route.split(':'), name = r[0], arg = r.slice(1).join(':');
  document.querySelectorAll('.bar').forEach(function(b){ b.remove(); });
  if (name==='home') { setHeader(); setTab('home'); home(); }
  else if (name==='cats') { setHeader('Categories'); setTab('cats'); cats(); }
  else if (name==='cat') { setHeader(catName(arg)); setTab('cats'); list(arg, ''); }
  else if (name==='search') { setHeader('Search'); setTab('home'); list('all', arg); }
  else if (name==='p') { setHeader(catName(byId(+arg).cat)); detail(+arg); }
  else if (name==='wish') { setHeader('Wishlist'); setTab('wish'); wishView(); }
  else if (name==='cart') { setHeader('My Cart'); setTab('cart'); cartView(); }
  else if (name==='more') { setHeader('Account'); setTab('more'); more(); }
  else if (name==='deals') { setHeader('Offers & Deals'); setTab('home'); list('deals',''); }
  else if (name==='new') { setHeader('New Arrivals'); setTab('home'); list('new',''); }
}

/* ================= cards ================= */
function card(p){
  var on = wish.indexOf(p.id)>=0;
  return '<div class="card" data-p="'+p.id+'">'+
    (p.tag?'<span class="tag">'+esc(p.tag)+'</span>':'')+
    '<button class="heart'+(on?' on':'')+'" data-w="'+p.id+'" aria-label="Wishlist"><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.5 3.1 4.4 6.2C19.5 15.4 12 20 12 20z"/></svg></button>'+
    '<div class="im">'+productArt(p)+'</div>'+
    '<div class="bd"><div class="nm">'+esc(p.name)+'</div>'+
    '<div class="rate"><b>★</b> '+p.rating+' · '+esc(catName(p.cat))+'</div>'+
    '<div><span class="price">'+rs(p.price)+'</span>'+(p.old?'<span class="old">'+rs(p.old)+'</span>':'')+'</div>'+
    '<button class="add" data-a="'+p.id+'">+ Add to Cart</button></div></div>';
}
function bindCards(root){
  root.querySelectorAll('[data-w]').forEach(function(b){ b.onclick=function(e){ e.stopPropagation(); toggleWish(+b.dataset.w); b.classList.toggle('on'); }; });
  root.querySelectorAll('[data-a]').forEach(function(b){ b.onclick=function(e){ e.stopPropagation(); addToCart(+b.dataset.a); }; });
  root.querySelectorAll('[data-p]').forEach(function(c){ c.onclick=function(){ go('p:'+c.dataset.p); }; });
}
var searchBox = '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="q" placeholder="Search mobiles, chargers, earbuds…" autocomplete="off"></div>';
function bindSearch(initial){
  var q = $('#q'); if (!q) return;
  if (initial) q.value = initial;
  q.onkeydown = function(e){ if (e.key==='Enter' && q.value.trim()) { go('search:'+q.value.trim()); } };
}

/* ================= views ================= */
function home(){
  var deals = P.filter(function(p){return p.old});
  var fresh = P.filter(function(p){return p.tag==='New' || p.tag==='Hot'});
  var phones = P.filter(function(p){return p.cat==='mobiles'});
  view.innerHTML = searchBox +
    '<div class="banners" id="bn">'+ BANNERS.map(function(b,i){
      return '<div class="banner" style="background:linear-gradient(135deg,'+b.grad[0]+','+b.grad[1]+')"><div class="bt"><h3>'+esc(b.title)+'</h3><p>'+esc(b.sub)+'</p><button data-go="'+b.go+'">'+esc(b.cta)+'</button></div><div class="ba">'+kindArt(b.art, ['#1d2333','#f4f5f7','#1f232c'][i])+'</div></div>';
    }).join('') +'</div><div class="dots" id="dots">'+BANNERS.map(function(_,i){return '<i'+(i?'':' class="on"')+'></i>'}).join('')+'</div>'+
    '<div class="sec"><h2>Categories</h2><button data-go="cats">See all</button></div>'+
    '<div class="cats">'+C.map(function(c){ return '<button class="cat" data-go="cat:'+c.id+'"><div class="ci">'+kindArt(c.icon, c.icon==='phone'?'#2563eb':c.icon==='watch'?'#e67e22':c.icon==='case'?'#e56b6f':c.icon==='glass'?'#8ab4f8':c.icon==='cable'?'#2b6cb0':'#f4f5f7')+'</div>'+esc(c.name)+'</button>'; }).join('')+'</div>'+
    '<div class="sec"><h2>Offers & Deals</h2><button data-go="deals">See all</button></div>'+
    '<div class="hscroll">'+deals.map(card).join('')+'</div>'+
    '<div class="promo"><div class="pi">'+waIcon+'</div><div><b>Order on WhatsApp</b><small>Cash on Delivery all over Pakistan · '+esc(S.whatsappShow)+'</small></div></div>'+
    '<div class="sec"><h2>New Arrivals</h2><button data-go="new">See all</button></div>'+
    '<div class="hscroll">'+fresh.map(card).join('')+'</div>'+
    '<div class="sec"><h2>Latest Mobiles</h2><button data-go="cat:mobiles">See all</button></div>'+
    '<div class="grid">'+phones.slice(0,4).map(card).join('')+'</div>'+
    '<div class="feat">'+
      '<div><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg><br>PTA Approved</div>'+
      '<div><svg viewBox="0 0 24 24"><rect x="2" y="7" width="13" height="10" rx="1.5"/><path d="M15 10h4l3 3v4h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="18" cy="18" r="1.8"/></svg><br>Fast Delivery</div>'+
      '<div><svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg><br>Cash on Delivery</div>'+
    '</div><div class="credit">'+esc(S.credit)+'</div>';
  bindCards(view); bindGo(view); bindSearch();
  var bn = $('#bn'), dots = $('#dots').children;
  bn.addEventListener('scroll', function(){ var i = Math.round(bn.scrollLeft / bn.clientWidth); for (var k=0;k<dots.length;k++) dots[k].className = k===i?'on':''; });
  clearInterval(window.__bnT);
  window.__bnT = setInterval(function(){ if (!document.body.contains(bn)) return clearInterval(window.__bnT); var i = (Math.round(bn.scrollLeft / bn.clientWidth)+1) % BANNERS.length; bn.scrollTo({left:i*bn.clientWidth, behavior:'smooth'}); }, 4000);
}
function bindGo(root){ root.querySelectorAll('[data-go]').forEach(function(b){ b.onclick=function(e){ e.stopPropagation(); go(b.dataset.go); }; }); }

function cats(){
  view.innerHTML = searchBox + '<div class="grid">'+C.map(function(c){
    var n = P.filter(function(p){return p.cat===c.id}).length;
    var sample = P.filter(function(p){return p.cat===c.id})[0];
    return '<div class="card" data-go="cat:'+c.id+'"><div class="im">'+productArt(sample)+'</div><div class="bd"><div class="nm" style="min-height:0">'+esc(c.name)+'</div><div class="rate">'+n+' products</div></div></div>';
  }).join('')+'</div>';
  bindGo(view); bindSearch();
}

function list(kind, query){
  var items, chips='';
  if (kind==='all') {
    var q = query.toLowerCase();
    items = P.filter(function(p){ return (p.name+' '+catName(p.cat)+' '+p.specs.join(' ')).toLowerCase().indexOf(q)>=0; });
  } else if (kind==='deals') items = P.filter(function(p){return p.old});
  else if (kind==='new') items = P.filter(function(p){return p.tag==='New'||p.tag==='Hot'});
  else {
    items = P.filter(function(p){return p.cat===kind});
    chips = '<div class="chips">'+C.map(function(c){return '<button class="chip'+(c.id===kind?' on':'')+'" data-chip="'+c.id+'">'+esc(c.name)+'</button>'}).join('')+'</div>';
  }
  view.innerHTML = searchBox + chips +
    (kind==='all'?'<div class="rate" style="margin-bottom:10px">'+items.length+' result'+(items.length===1?'':'s')+' for "'+esc(query)+'"</div>':'') +
    (items.length ? '<div class="grid">'+items.map(card).join('')+'</div>' :
      '<div class="empty"><div class="ea">'+kindArt('phone','#94a3b8')+'</div><b>Nothing found</b>Try another word like "charger" or "earbuds".</div>');
  bindCards(view); bindSearch(kind==='all'?query:'');
  view.querySelectorAll('[data-chip]').forEach(function(b){ b.onclick=function(){ stack[stack.length-1]='cat:'+b.dataset.chip; render('cat:'+b.dataset.chip); }; });
}

function detail(id){
  var p = byId(id), sel = { color: p.colors?p.colors[0][0]:'', storage: p.storage?p.storage[0][0]:'', qty:1 };
  function price(){ return unitPrice({id:id, storage:sel.storage}); }
  function colHex(){ var h=p.color; if (p.colors) p.colors.forEach(function(c){ if (c[0]===sel.color) h=c[1]; }); return h; }
  function draw(){
    var on = wish.indexOf(id)>=0, pr = price(), old = p.old ? p.old + (pr-p.price) : 0;
    view.innerHTML =
      '<div class="dimg">'+(p.tag?'<span class="tag">'+esc(p.tag)+'</span>':'')+
      '<button class="heart'+(on?' on':'')+'" id="dw"><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.5 3.1 4.4 6.2C19.5 15.4 12 20 12 20z"/></svg></button>'+
      productArt(p, colHex())+'</div>'+
      '<div class="dname">'+esc(p.name)+'</div>'+
      '<div class="rate"><b>★</b> '+p.rating+' rating · In stock</div>'+
      '<div class="dprice">'+rs(pr)+(old?'<span class="old">'+rs(old)+'</span><span class="save">Save '+rs(old-pr)+'</span>':'')+'</div>'+
      (p.colors?'<div class="lbl">Colour</div><div class="swatches">'+p.colors.map(function(c){return '<button class="sw'+(c[0]===sel.color?' on':'')+'" data-c="'+esc(c[0])+'"><i style="background:'+c[1]+'"></i>'+esc(c[0])+'</button>'}).join('')+'</div>':'')+
      (p.storage?'<div class="lbl">Storage</div><div class="opts">'+p.storage.map(function(s){return '<button class="opt'+(s[0]===sel.storage?' on':'')+'" data-s="'+esc(s[0])+'">'+esc(s[0])+(s[1]?' <small>(+'+rs(s[1])+')</small>':'')+'</button>'}).join('')+'</div>':'')+
      '<div class="lbl">Quantity</div><div class="qty"><button id="qm">−</button><span>'+sel.qty+'</span><button id="qp">+</button></div>'+
      '<div class="lbl">Specifications</div><ul class="specs">'+p.specs.map(function(s){return '<li>'+esc(s)+'</li>'}).join('')+'</ul>'+
      '<div class="cod"><svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg><div><b>Cash on Delivery available</b><br>Pay when you receive. Delivery all over Pakistan.</div></div>'+
      '<div class="pad-bar"></div>';
    var bar = document.createElement('div'); bar.className='bar';
    bar.innerHTML = '<button class="btn sec2" id="addc">Add to Cart</button><button class="btn wa" id="buyw">'+waIcon+' Order Now</button>';
    document.body.appendChild(bar);
    $('#dw').onclick = function(){ toggleWish(id); draw(); };
    view.querySelectorAll('[data-c]').forEach(function(b){ b.onclick=function(){ sel.color=b.dataset.c; draw(); }; });
    view.querySelectorAll('[data-s]').forEach(function(b){ b.onclick=function(){ sel.storage=b.dataset.s; draw(); }; });
    $('#qm').onclick=function(){ if (sel.qty>1){ sel.qty--; draw(); } };
    $('#qp').onclick=function(){ if (sel.qty<10){ sel.qty++; draw(); } };
    $('#addc').onclick=function(){ addToCart(id, sel.color, sel.storage, sel.qty); };
    $('#buyw').onclick=function(){ orderWhatsApp([{id:id,color:sel.color,storage:sel.storage,qty:sel.qty}]); };
  }
  draw();
}

function wishView(){
  var items = wish.map(byId).filter(Boolean);
  view.innerHTML = items.length ? '<div class="grid">'+items.map(card).join('')+'</div>' :
    '<div class="empty"><div class="ea">'+kindArt('buds','#cbd5e1')+'</div><b>Your wishlist is empty</b>Tap the heart on any product to save it here.</div>';
  bindCards(view);
  view.querySelectorAll('[data-w]').forEach(function(b){ var o=b.onclick; b.onclick=function(e){ o(e); wishView(); }; });
}

function cartView(){
  if (!cart.length) {
    view.innerHTML = '<div class="empty"><div class="ea">'+kindArt('power','#cbd5e1')+'</div><b>Your cart is empty</b>Browse mobiles and accessories and add them here.</div><button class="btn pri" data-go="home" style="width:100%">Start Shopping</button>';
    bindGo(view); return;
  }
  var sub = cart.reduce(function(a,c){ return a + unitPrice(c)*c.qty; },0);
  var cust = load('mh_cust', {name:'',city:'',address:''});
  view.innerHTML = cart.map(function(c,i){
    var p = byId(c.id), hex = p.color; if (p.colors) p.colors.forEach(function(x){ if (x[0]===c.color) hex=x[1]; });
    return '<div class="ci-row"><div class="im">'+productArt(p,hex)+'</div><div class="inf"><div class="nm">'+esc(p.name)+'</div>'+
      '<div class="vr">'+esc([c.color,c.storage].filter(Boolean).join(' · ')||catName(p.cat))+'</div>'+
      '<div style="display:flex;align-items:center;justify-content:space-between"><span class="price">'+rs(unitPrice(c)*c.qty)+'</span>'+
      '<div class="qty"><button data-m="'+i+'">−</button><span>'+c.qty+'</span><button data-pl="'+i+'">+</button></div></div></div>'+
      '<button class="rm" data-r="'+i+'" aria-label="Remove"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button></div>';
  }).join('') +
  '<div class="lbl">Delivery details (optional)</div>'+
  '<input class="field" id="cn" placeholder="Your name" value="'+esc(cust.name)+'">'+
  '<input class="field" id="cc" placeholder="City" value="'+esc(cust.city)+'">'+
  '<input class="field" id="ca" placeholder="Full address" value="'+esc(cust.address)+'">'+
  '<div class="sum"><div><span>Subtotal</span><b>'+rs(sub)+'</b></div><div><span>Delivery</span><span>Confirmed on WhatsApp</span></div><div><span>Payment</span><span>Cash on Delivery</span></div><div class="tot"><span>Total</span><span>'+rs(sub)+'</span></div></div>'+
  '<div class="pad-bar"></div>';
  var bar = document.createElement('div'); bar.className='bar';
  bar.innerHTML = '<button class="btn wa" id="cw">'+waIcon+' Order on WhatsApp · '+rs(sub)+'</button>';
  document.body.appendChild(bar);
  function keep(){ save('mh_cust', {name:$('#cn').value, city:$('#cc').value, address:$('#ca').value}); }
  ['#cn','#cc','#ca'].forEach(function(s){ $(s).oninput = keep; });
  view.querySelectorAll('[data-m]').forEach(function(b){ b.onclick=function(){ var c=cart[+b.dataset.m]; if (c.qty>1) c.qty--; else cart.splice(+b.dataset.m,1); save('mh_cart',cart); badges(); cartView(); }; });
  view.querySelectorAll('[data-pl]').forEach(function(b){ b.onclick=function(){ var c=cart[+b.dataset.pl]; if (c.qty<10) c.qty++; save('mh_cart',cart); badges(); cartView(); }; });
  view.querySelectorAll('[data-r]').forEach(function(b){ b.onclick=function(){ cart.splice(+b.dataset.r,1); save('mh_cart',cart); badges(); toast('Removed'); cartView(); }; });
  $('#cw').onclick = function(){ keep(); orderWhatsApp(cart); };
}

function orderWhatsApp(items){
  var cust = load('mh_cust', {name:'',city:'',address:''});
  var total = 0, lines = items.map(function(c,i){
    var p = byId(c.id), u = unitPrice(c); total += u*c.qty;
    return (i+1)+'. '+p.name+(c.color?' ('+c.color+(c.storage?', '+c.storage:'')+')':'')+'\n   Qty: '+c.qty+' × '+rs(u)+' = '+rs(u*c.qty);
  });
  var msg = 'Assalam-o-Alaikum, I want to order from ' + S.name + '.\n\n' +
    'ORDER ITEMS\n' + lines.join('\n') + '\n\nTotal: ' + rs(total) + '\nPayment: Cash on Delivery\n\n' +
    'CUSTOMER DETAILS\nName: ' + (cust.name||'') + '\nCity: ' + (cust.city||'') + '\nAddress: ' + (cust.address||'') + '\nPhone: ';
  openUrl('https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(msg));
}

function more(){
  view.innerHTML =
    '<div class="prof"><div class="av">'+esc(S.name.charAt(0))+'</div><div><b style="font-size:18px">Welcome to '+esc(S.name)+'</b><br><small style="opacity:.85">'+esc(S.tagline)+' · '+esc(S.city)+'</small></div></div>'+
    '<div class="list">'+
      '<button id="mW">'+waIcon.replace('style="','style="color:#25d366;')+'<span>Chat on WhatsApp</span><small>'+esc(S.whatsappShow)+'</small></button>'+
      '<button data-go="wish"><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.6 3.9 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.3 0 5.5 3.1 4.4 6.2C19.5 15.4 12 20 12 20z"/></svg><span>My Wishlist</span><small>'+wish.length+'</small></button>'+
      '<button data-go="cart"><svg viewBox="0 0 24 24"><path d="M3 4h2.5l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.3"/></svg><span>My Cart</span><small>'+cart.length+' items</small></button>'+
      '<button id="mT"><svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg><span>Dark mode</span><small>'+(theme==='dark'?'On':'Off')+'</small></button>'+
    '</div>'+
    '<div class="lbl">How to order</div><ul class="steps list" style="padding:6px 14px">'+
      '<li><i>1</i>Choose your mobile or accessory and add it to cart.</li>'+
      '<li><i>2</i>Tap "Order on WhatsApp" — your order message is ready.</li>'+
      '<li><i>3</i>Send it. We confirm price & delivery on WhatsApp.</li>'+
      '<li><i>4</i>Pay cash when the parcel reaches you.</li></ul>'+
    '<div class="lbl">Shop info</div><div class="list">'+
      '<button><svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg><span>'+esc(S.address)+'</span></button>'+
      '<button><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>'+esc(S.hours)+'</span></button>'+
      '<button><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg><span>PTA approved phones · warranty on all products</span></button>'+
    '</div>'+
    '<div class="credit">'+esc(S.credit)+'<br><small>Version 1.0</small></div>';
  bindGo(view);
  $('#mW').onclick = function(){ openUrl('https://wa.me/'+S.whatsapp+'?text='+encodeURIComponent('Assalam-o-Alaikum '+S.name+', I have a question.')); };
  $('#mT').onclick = function(){ toggleTheme(); more(); };
}

function toggleTheme(){ theme = theme==='dark'?'light':'dark'; document.documentElement.setAttribute('data-theme',theme); save('mh_theme',theme); }

/* ================= boot ================= */
$('#themeBtn').onclick = function(){ toggleTheme(); toast(theme==='dark'?'Dark mode':'Light mode'); };
$('#backBtn').onclick = function(){ window.__back(); };
document.querySelectorAll('#tabs button').forEach(function(b){ b.onclick=function(){ stack=[]; if (b.dataset.tab!=='home') stack.push('home'); go(b.dataset.tab); }; });
badges();
setTimeout(function(){ $('#splash').classList.add('hide'); }, 1400);
if (trialOver()) showEnded(); else go('home');
setInterval(function(){ if (trialOver()) showEnded(); }, 60000);
document.addEventListener('visibilitychange', function(){ if (!document.hidden && trialOver()) showEnded(); });
})();
