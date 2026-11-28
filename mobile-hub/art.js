/* Clean illustrated product art (SVG) — no brand logos, no scraped images */
(function(){
  function shade(hex, amt){
    var c = hex.replace('#',''); if (c.length===3) c=c.split('').map(function(x){return x+x}).join('');
    var n = parseInt(c,16), r=(n>>16)+amt, g=((n>>8)&255)+amt, b=(n&255)+amt;
    r=Math.max(0,Math.min(255,r)); g=Math.max(0,Math.min(255,g)); b=Math.max(0,Math.min(255,b));
    return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
  }
  var uid = 0;
  function wrap(inner, defs){ return '<svg viewBox="0 0 200 200" class="art" xmlns="http://www.w3.org/2000/svg"><defs>'+(defs||'')+'</defs>'+inner+'</svg>'; }
  function grad(id, a, b, x2, y2){ return '<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(x2||1)+'" y2="'+(y2||1)+'"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>'; }
  var shadow = '<ellipse cx="100" cy="182" rx="56" ry="7" fill="rgba(0,0,0,.18)"/>';

  var A = {};
  A.phone = function(col, i){
    var g='g'+(++uid), s='s'+uid, c=col||'#1d2333';
    var screens=[['#3b82f6','#9333ea'],['#06b6d4','#3b82f6'],['#f97316','#db2777'],['#10b981','#0ea5e9'],['#8b5cf6','#ec4899'],['#f59e0b','#ef4444'],['#14b8a6','#6366f1']];
    var sc = screens[(i||0)%screens.length];
    return wrap(shadow+
      '<g transform="rotate(-8 100 100)">'+
      '<rect x="118" y="26" width="52" height="132" rx="12" fill="'+shade(c,-18)+'"/>'+
      '<rect x="122" y="32" width="22" height="34" rx="7" fill="'+shade(c,-40)+'"/><circle cx="133" cy="41" r="5.5" fill="#0b0d12" stroke="'+shade(c,30)+'" stroke-width="1.5"/><circle cx="133" cy="57" r="5.5" fill="#0b0d12" stroke="'+shade(c,30)+'" stroke-width="1.5"/>'+
      '</g>'+
      '<rect x="46" y="18" width="78" height="160" rx="14" fill="url(#'+g+')"/>'+
      '<rect x="51" y="23" width="68" height="150" rx="10" fill="url(#'+s+')"/>'+
      '<circle cx="85" cy="31" r="3" fill="#0b0d12"/>'+
      '<path d="M51 120 Q85 90 119 112 L119 163 Q119 173 109 173 L61 173 Q51 173 51 163Z" fill="rgba(255,255,255,.14)"/>'+
      '<text x="85" y="70" text-anchor="middle" font-family="Inter,Arial" font-weight="700" font-size="20" fill="#fff">12:30</text>'+
      '<rect x="62" y="150" width="46" height="5" rx="2.5" fill="rgba(255,255,255,.55)"/>',
      grad(g, shade(c,25), shade(c,-15))+grad(s, sc[0], sc[1]));
  };
  A.charger = function(col){
    var g='g'+(++uid), c=col||'#f4f5f7', dark = parseInt(c.slice(1),16) < 0x777777;
    return wrap(shadow+
      '<rect x="78" y="24" width="10" height="30" rx="3" fill="#c9ccd3"/><rect x="112" y="24" width="10" height="30" rx="3" fill="#c9ccd3"/>'+
      '<rect x="56" y="48" width="88" height="112" rx="20" fill="url(#'+g+')" stroke="'+shade(c,-30)+'" stroke-width="1.5"/>'+
      '<rect x="84" y="128" width="32" height="12" rx="6" fill="'+(dark?'#0b0d12':'#2a2e38')+'"/>'+
      '<path d="M104 78 l-12 18 h10 l-6 16 16 -22 h-10 l6 -12z" fill="'+(dark?'#22d3ee':'#2563eb')+'"/>',
      grad(g, shade(c,12), shade(c,-22)));
  };
  A.cable = function(col){
    var c=col||'#f2f2f2';
    return wrap(shadow+
      '<path d="M50 150 C 40 90, 160 120, 140 60 S 70 40, 80 30" fill="none" stroke="'+shade(c,-35)+'" stroke-width="11" stroke-linecap="round"/>'+
      '<path d="M50 150 C 40 90, 160 120, 140 60 S 70 40, 80 30" fill="none" stroke="'+c+'" stroke-width="7" stroke-linecap="round"/>'+
      '<rect x="36" y="146" width="28" height="34" rx="6" fill="'+shade(c,-10)+'" stroke="'+shade(c,-40)+'"/><rect x="42" y="176" width="16" height="10" rx="3" fill="#b8bcc6"/>'+
      '<rect x="68" y="6" width="26" height="30" rx="6" fill="'+shade(c,-10)+'" stroke="'+shade(c,-40)+'"/><rect x="73" y="0" width="16" height="9" rx="3" fill="#b8bcc6"/>');
  };
  A["case"] = function(col){
    var g='g'+(++uid), c=col||'#e56b6f';
    return wrap(shadow+
      '<rect x="52" y="16" width="96" height="164" rx="22" fill="url(#'+g+')"/>'+
      '<rect x="62" y="26" width="76" height="144" rx="16" fill="'+shade(c,-14)+'" opacity=".45"/>'+
      '<rect x="66" y="32" width="38" height="50" rx="12" fill="'+shade(c,-35)+'"/><circle cx="85" cy="47" r="8" fill="#0b0d12" opacity=".75"/><circle cx="85" cy="68" r="8" fill="#0b0d12" opacity=".75"/>'+
      '<path d="M60 140 Q100 110 140 135 L140 160 Q140 172 128 172 L72 172 Q60 172 60 160Z" fill="rgba(255,255,255,.18)"/>',
      grad(g, shade(c,20), shade(c,-20)));
  };
  A.buds = function(col){
    var g='g'+(++uid), c=col||'#f4f5f7';
    return wrap(shadow+
      '<rect x="44" y="96" width="112" height="78" rx="34" fill="url(#'+g+')" stroke="'+shade(c,-28)+'"/>'+
      '<line x1="50" y1="122" x2="150" y2="122" stroke="'+shade(c,-30)+'" stroke-width="2"/><circle cx="100" cy="146" r="3.5" fill="#22c55e"/>'+
      '<g transform="rotate(-18 72 60)"><ellipse cx="72" cy="52" rx="18" ry="20" fill="'+c+'" stroke="'+shade(c,-30)+'"/><rect x="66" y="58" width="12" height="38" rx="6" fill="'+c+'" stroke="'+shade(c,-30)+'"/></g>'+
      '<g transform="rotate(18 128 60)"><ellipse cx="128" cy="52" rx="18" ry="20" fill="'+c+'" stroke="'+shade(c,-30)+'"/><rect x="122" y="58" width="12" height="38" rx="6" fill="'+c+'" stroke="'+shade(c,-30)+'"/></g>',
      grad(g, shade(c,14), shade(c,-18)));
  };
  A.power = function(col){
    var g='g'+(++uid), c=col||'#f4f5f7', dark = parseInt(c.slice(1),16) < 0x777777;
    return wrap(shadow+
      '<rect x="58" y="20" width="84" height="156" rx="16" fill="url(#'+g+')" stroke="'+shade(c,-30)+'"/>'+
      '<rect x="72" y="40" width="56" height="26" rx="6" fill="#0b0d12"/><text x="100" y="59" text-anchor="middle" font-family="Inter,Arial" font-weight="700" font-size="15" fill="#22d3ee">100%</text>'+
      '<rect x="82" y="150" width="14" height="6" rx="2" fill="'+(dark?'#000':'#3a3f4b')+'"/><rect x="104" y="150" width="14" height="6" rx="2" fill="'+(dark?'#000':'#3a3f4b')+'"/>'+
      '<path d="M104 88 l-14 22 h12 l-6 20 18 -26 h-12 l6 -16z" fill="'+(dark?'#facc15':'#2563eb')+'"/>',
      grad(g, shade(c,14), shade(c,-24)));
  };
  A.watch = function(col){
    var c=col||'#1f232c', s='s'+(++uid);
    return wrap(shadow+
      '<rect x="74" y="4" width="52" height="60" rx="12" fill="'+shade(c,-10)+'"/><rect x="74" y="136" width="52" height="60" rx="12" fill="'+shade(c,-10)+'"/>'+
      '<rect x="56" y="46" width="88" height="104" rx="26" fill="#2a2e38" stroke="'+shade(c,20)+'" stroke-width="4"/>'+
      '<rect x="64" y="54" width="72" height="88" rx="20" fill="url(#'+s+')"/>'+
      '<text x="100" y="98" text-anchor="middle" font-family="Inter,Arial" font-weight="700" font-size="22" fill="#fff">10:08</text>'+
      '<text x="100" y="118" text-anchor="middle" font-family="Inter,Arial" font-size="10" fill="#a5f3fc">♥ 72 bpm</text>'+
      '<rect x="144" y="84" width="7" height="22" rx="3" fill="'+shade(c,10)+'"/>',
      grad(s,'#0f172a','#1e3a8a'));
  };
  A.glass = function(col){
    var c=col||'#8ab4f8', g='g'+(++uid);
    return wrap(shadow+
      '<rect x="62" y="22" width="92" height="156" rx="16" fill="'+shade(c,-40)+'" opacity=".35" transform="rotate(6 100 100)"/>'+
      '<rect x="50" y="16" width="92" height="160" rx="16" fill="url(#'+g+')" stroke="rgba(255,255,255,.9)" stroke-width="2"/>'+
      '<path d="M60 40 L90 24 M58 70 L120 30 M66 92 L132 52" stroke="rgba(255,255,255,.8)" stroke-width="4" stroke-linecap="round"/>'+
      '<text x="96" y="140" text-anchor="middle" font-family="Inter,Arial" font-weight="800" font-size="26" fill="rgba(255,255,255,.9)">9H</text>',
      '<linearGradient id="'+g+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c+'" stop-opacity=".55"/><stop offset="1" stop-color="'+shade(c,-30)+'" stroke-opacity=".8" stop-opacity=".85"/></linearGradient>');
  };

  var catIcon = { mobiles:"phone", chargers:"charger", cables:"cable", covers:"case", audio:"buds", power:"power", watches:"watch", glass:"glass" };
  window.productArt = function(p, colorOverride){
    var kind = catIcon[p.cat] || "phone";
    var col = colorOverride || (p.colors ? p.colors[0][1] : p.color);
    return A[kind](col, p.id);
  };
  window.kindArt = function(kind, col){ return A[kind](col, 1); };
})();
