/* Naat World — redesign sample app.js
   Same data files (data/*.js) and same localStorage key (jnwb1) as the live app,
   so books, user kalam and bookmarks carry over. */
'use strict';
var DATA='data/';
var S={books:[],kalam:[],bm:[],font:22,theme:'light',admin:false,pin:'1234'};
var UI={last:null,lang:'all'};
var stack=['home'],curBook=null,curLetter='سب',bookPage=0,curKalam=null,romanOn=false,PAGE=40;
var ALPHA=['سب','آ','ا','ب','پ','ت','ٹ','ث','ج','چ','ح','خ','د','ڈ','ذ','ر','ڑ','ز','ژ','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ک','گ','ل','م','ن','و','ہ','ھ','ء','ی','ے'];
var LANGS=[{id:'all',ur:'سب'},{id:'Urdu',ur:'اردو'},{id:'Arabic',ur:'عربی'},{id:'Persian',ur:'فارسی'}];
var LANGUR={Urdu:'اردو',Arabic:'عربی',Persian:'فارسی'};
var TONES=[['#0f5a45','#093a2d'],['#1d4f6e','#0f2f45'],['#6b3a2a','#3e2016'],['#2f5d4f','#173a30'],['#4a3d6e','#2a2145']];

/* ---------- library manifest (same as live v2.5, LIBVER 25) ---------- */
var LIBMAN=[{"id":"b1","title":"حدائقِ بخشش","poetShort":"اعلیٰ حضرت","poetName":"امام احمد رضا خان","honor":"رحمۃ اللہ علیہ","bio":"مجددِ دین و ملت — اردو نعت کے عظیم شاعر","scheme":0,"ord":1,"count":122,"file":"data/b1.js","lang":"Urdu"},{"id":"zauq","title":"ذوقِ نعت","poetShort":"استادِ زمن","poetName":"مولانا حسن رضا خان بریلوی","honor":"رحمۃ اللہ علیہ","bio":"برادرِ اعلیٰ حضرت — نعتیہ دیوان ذوقِ نعت","scheme":2,"ord":3,"count":103,"file":"data/zauq.js","lang":"Urdu"},{"id":"bayaz","title":"بیاضِ پاک","poetShort":"حجۃ الاسلام","poetName":"مولانا حامد رضا خان بریلوی","honor":"رحمۃ اللہ علیہ","bio":"فرزندِ اعلیٰ حضرت — مجموعۂ کلام بیاضِ پاک","scheme":3,"ord":4,"count":11,"file":"data/bayaz.js","lang":"Urdu"},{"id":"qibala","title":"قبالۂ بخشش","poetShort":"مداح الحبیب","poetName":"مولانا جمیل الرحمن قادری رضوی","honor":"رحمۃ اللہ علیہ","bio":"خلیفۂ اعلیٰ حضرت — نعتیہ دیوان قبالۂ بخشش","scheme":4,"ord":5,"count":111,"file":"data/qibala.js","lang":"Urdu"},{"id":"salik","title":"دیوانِ سالک","poetShort":"حکیم الامت","poetName":"مفتی احمد یار خان نعیمی","honor":"رحمۃ اللہ علیہ","bio":"مفسرِ قرآن — نعتیہ دیوان (تخلص سالک)","scheme":0,"ord":6,"count":44,"file":"data/salik.js","lang":"Urdu"},{"id":"riyaz","title":"ریاضِ نعیم","poetShort":"صدر الافاضل","poetName":"مولانا سید محمد نعیم الدین مراد آبادی","honor":"رحمۃ اللہ علیہ","bio":"صاحبِ خزائن العرفان — نعتیہ دیوان ریاضِ نعیم","scheme":1,"ord":7,"count":16,"file":"data/riyaz.js","lang":"Urdu"},{"id":"kafi","title":"کلامِ کافی","poetShort":"شہیدِ جنگِ آزادی","poetName":"مولانا سید کفایت علی کافی مراد آبادی","honor":"رحمۃ اللہ علیہ","bio":"نعت گو شاعر — 1857ء کی جنگِ آزادی کے شہید","scheme":2,"ord":8,"count":36,"file":"data/kafi.js","lang":"Urdu"},{"id":"mohsin","title":"کلامِ محسن","poetShort":"محسن کاکوروی","poetName":"مولانا محسن کاکوروی","honor":"رحمۃ اللہ علیہ","bio":"اردو نعت کے مشہور قصیدہ گو","scheme":3,"ord":9,"count":2,"file":"data/mohsin.js","lang":"Urdu"},{"id":"amir","title":"نعتیں — امیر مینائی","poetShort":"امیر مینائی","poetName":"امیر احمد مینائی","honor":"رحمۃ اللہ علیہ","bio":"لکھنوی دبستان کے استاد شاعر","scheme":4,"ord":10,"count":4,"file":"data/amir.js","lang":"Urdu"},{"id":"rumi","title":"مولانا رومؒ","poetShort":"مولانا روم","poetName":"مولانا جلال الدین رومی","honor":"رحمۃ اللہ علیہ","bio":"مثنوی معنوی و دیوانِ شمس — فارسی","scheme":0,"ord":11,"count":6,"file":"data/rumi.js","lang":"Persian"},{"id":"jami","title":"مولانا جامیؒ","poetShort":"مولانا جامی","poetName":"مولانا عبدالرحمن جامی","honor":"رحمۃ اللہ علیہ","bio":"فارسی نعت کے امام — ہفت اورنگ و دیوان","scheme":1,"ord":12,"count":24,"file":"data/jami.js","lang":"Persian"},{"id":"saadi","title":"شیخ سعدیؒ","poetShort":"شیخ سعدی","poetName":"شیخ سعدی شیرازی","honor":"رحمۃ اللہ علیہ","bio":"بوستان و گلستان — فارسی","scheme":2,"ord":13,"count":4,"file":"data/saadi.js","lang":"Persian"},{"id":"attar","title":"شیخ عطارؒ","poetShort":"شیخ عطار","poetName":"شیخ فرید الدین عطار نیشاپوری","honor":"رحمۃ اللہ علیہ","bio":"منطق الطیر و الٰہی نامہ — فارسی","scheme":3,"ord":14,"count":13,"file":"data/attar.js","lang":"Persian"},{"id":"khusrau","title":"امیر خسروؒ","poetShort":"امیر خسرو","poetName":"امیر خسرو دہلوی","honor":"رحمۃ اللہ علیہ","bio":"طوطیِ ہند — فارسی","scheme":4,"ord":15,"count":6,"file":"data/khusrau.js","lang":"Persian"},{"id":"iqbal","title":"علامہ اقبالؒ","poetShort":"علامہ اقبال","poetName":"علامہ محمد اقبال","honor":"رحمۃ اللہ علیہ","bio":"رموزِ بیخودی سے نعتیہ حصے — فارسی","scheme":0,"ord":16,"count":3,"file":"data/iqbal.js","lang":"Persian"},{"id":"burda","title":"قصیدہ بردہ شریف","poetShort":"امام بوصیری","poetName":"امام شرف الدین محمد البوصیری","honor":"رحمۃ اللہ علیہ","bio":"قصیدۂ بردہ و قصیدۂ ہمزیہ — عربی","scheme":1,"ord":17,"count":20,"file":"data/burda.js","lang":"Arabic"},{"id":"hassan","title":"حسان بن ثابتؓ","poetShort":"شاعرِ رسول ﷺ","poetName":"حضرت حسان بن ثابت انصاری","honor":"رضی اللہ عنہ","bio":"صحابیِ رسول ﷺ — مدحِ رسول ﷺ کے عربی اشعار","scheme":2,"ord":18,"count":7,"file":"data/hassan.js","lang":"Arabic"},{"id":"kab","title":"بانت سعاد — کعب بن زہیرؓ","poetShort":"کعب بن زہیر","poetName":"حضرت کعب بن زہیر","honor":"رضی اللہ عنہ","bio":"صحابیِ رسول ﷺ — قصیدۂ بانت سعاد (بردۂ کعب) — عربی","scheme":3,"ord":19,"count":1,"file":"data/kab.js","lang":"Arabic"},{"id":"abutalib","title":"لامیہ ابی طالب","poetShort":"ابو طالب","poetName":"ابو طالب بن عبد المطلب","honor":"","bio":"عمِ رسول ﷺ — قصیدۂ لامیہ — عربی","scheme":4,"ord":20,"count":1,"file":"data/abutalib.js","lang":"Arabic"},{"id":"burai","title":"دیوانِ برعی","poetShort":"امام برعی","poetName":"شیخ عبد الرحیم البرعی الیمانی","honor":"رحمۃ اللہ علیہ","bio":"یمن کے مداحِ رسول ﷺ — عربی مدائح","scheme":0,"ord":21,"count":6,"file":"data/burai.js","lang":"Arabic"},{"id":"nizami","title":"حکیم نظامیؒ","poetShort":"حکیم نظامی","poetName":"حکیم نظامی گنجوی","honor":"رحمۃ اللہ علیہ","bio":"خمسۂ نظامی کے نعتیہ و معراجیہ حصے — فارسی","scheme":1,"ord":22,"count":14,"file":"data/nizami.js","lang":"Persian"},{"id":"sanai","title":"حکیم سنائیؒ","poetShort":"حکیم سنائی","poetName":"حکیم سنائی غزنوی","honor":"رحمۃ اللہ علیہ","bio":"حدیقۃ الحقیقہ و دیوان کے نعتیہ حصے — فارسی","scheme":2,"ord":23,"count":9,"file":"data/sanai.js","lang":"Persian"},{"id":"qudsi","title":"حاجی جان محمد قدسیؒ","poetShort":"قدسی","poetName":"حاجی جان محمد قدسی مشہدی","honor":"رحمۃ اللہ علیہ","bio":"مرحبا سید مکی مدنی العربی — فارسی","scheme":3,"ord":24,"count":2,"file":"data/qudsi.js","lang":"Persian"}];
/* mazar photos — Wikimedia Commons, see img/poets/CREDITS.md */
var POETPH={"b1": {"img": "img/poets/b1.webp", "cap": "درگاہِ اعلیٰ حضرت، بریلی شریف", "cr": "MLD9 · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Barielly_Sharif_Dargah_Barielly_UP.jpg"}, "bayaz": {"img": "img/poets/bayaz.webp", "cap": "درگاہِ اعلیٰ حضرت، بریلی شریف — والدِ گرامی کے پہلو میں", "cr": "Aslam (M a razvi) · Public domain · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:DargahAlahazrat.jpg"}, "rumi": {"img": "img/poets/rumi.webp", "cap": "مزارِ مولانا روم، قونیہ", "cr": "Zeynel Cebeci · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Mevlana_Tomb_01.jpg"}, "jami": {"img": "img/poets/jami.webp", "cap": "مزارِ مولانا جامی، ہرات", "cr": "Hariva · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Jami_Tomb.JPG"}, "saadi": {"img": "img/poets/saadi.webp", "cap": "مزارِ شیخ سعدی، شیراز", "cr": "Omid Hatami · Public domain · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Saadi_Tomb.jpg"}, "attar": {"img": "img/poets/attar.webp", "cap": "مزارِ شیخ عطار، نیشاپور", "cr": "Morteza Aminoroayayi · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Attar_Mausoleum_295A.jpg"}, "khusrau": {"img": "img/poets/khusrau.webp", "cap": "مزارِ امیر خسرو، درگاہ حضرت نظام الدین، دہلی", "cr": "Ujala.chowdhry · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Tomb_of_Amir_Khusro_from_a_roof.jpg"}, "iqbal": {"img": "img/poets/iqbal.webp", "cap": "مزارِ علامہ اقبال، لاہور", "cr": "Mhtoori · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Allama_Iqbal_Tomb_Lahore.jpg"}, "burda": {"img": "img/poets/burda.webp", "cap": "مسجد و مزارِ امام بوصیری، اسکندریہ", "cr": "Saleh Abdelrazeq · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Imam_Al-Busiri_Mosque_02.jpg"}, "nizami": {"img": "img/poets/nizami.webp", "cap": "مزارِ حکیم نظامی، گنجہ", "cr": "Wertuose · CC BY-SA 3.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Nizami_Ganjavi_mausoleum_in_Ganja,_Azerbaijan.JPG"}, "abutalib": {"img": "img/poets/abutalib.webp", "cap": "جنت المعلیٰ، مکہ مکرمہ", "cr": "Tubi719 · CC BY-SA 4.0 · Wikimedia Commons", "src": "https://commons.wikimedia.org/wiki/File:Jannat_ul_Mualla_Cemetery.jpg"}};
function poetPh(id){return POETPH[id]||null;}
var LIB=[],LIBLOADED={},LIBWAIT={},LIBVER='25';

/* ---------- icons ---------- */
var IC={
 home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
 heart:'<path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6.3 5 5 0 0 1 21.2 11C19 15.6 12 20 12 20z"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 back:'<path d="m9 18 6-6-6-6"/>',
 moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
 copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
 book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 play:'<path d="M7 4v16l13-8z"/>',pause:'<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
 prev:'<path d="M19 20 9 12l10-8z"/><path d="M5 19V5"/>',next:'<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>',
 refresh:'<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
 download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
 lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
 type:'<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
 music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
function ic(n,c){return '<svg class="i'+(c?' '+c:'')+'" viewBox="0 0 24 24" aria-hidden="true">'+(IC[n]||'')+'</svg>';}
/* subtle 8-point star geometric pattern */
function patSVG(id,col){col=col||'#d9b866';
 return '<svg class="pat" aria-hidden="true"><defs><pattern id="p'+id+'" width="44" height="44" patternUnits="userSpaceOnUse">'
 +'<path d="M22 4 27 17 40 22 27 27 22 40 17 27 4 22 17 17Z" fill="none" stroke="'+col+'" stroke-width="1"/>'
 +'<rect x="15" y="15" width="14" height="14" transform="rotate(45 22 22)" fill="none" stroke="'+col+'" stroke-width=".8"/>'
 +'</pattern></defs><rect width="100%" height="100%" fill="url(#p'+id+')"/></svg>';}
function ornSVG(){return '<svg class="orn" viewBox="0 0 120 18" aria-hidden="true"><path d="M0 9h44M76 9h44" stroke="currentColor" stroke-width="1"/><path d="M60 2l4 7-4 7-4-7z" fill="currentColor"/><circle cx="50" cy="9" r="1.6" fill="currentColor"/><circle cx="70" cy="9" r="1.6" fill="currentColor"/></svg>';}

/* ---------- helpers ---------- */
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function toast(m){var t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('on');},2200);}
function showErr(m){var e=$('err');e.textContent=m;e.style.display='block';setTimeout(function(){e.style.display='none';},5000);}
function bookById(id){return S.books.find(function(b){return b.id===id;});}
function libMan(id){for(var i=0;i<LIBMAN.length;i++)if(LIBMAN[i].id===id)return LIBMAN[i];return null;}
function allK(){return LIB.length?S.kalam.concat(LIB):S.kalam;}
function kalamById(id){return allK().find(function(k){return k.id===id;});}
function nq(t){return String(t||'').replace(/[\u064B-\u065F\u0670\u0640\u06E1\u200C]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[يى]/g,'ی').replace(/[كک]/g,'ک').replace(/ۂ/g,'ہ').toLowerCase();}
function bookLang(b){var m=libMan(b.id);if(m)return m.lang;var k=S.kalam.find(function(x){return x.bookId===b.id;});return k&&k.lang?k.lang:'Urdu';}
function fcls(lang){return lang==='Arabic'?'ar':lang==='Persian'?'fa':'ur';}
function lineCount(k){return String(k.urdu||'').split('\n').filter(function(s){return s.trim();}).length;}
function firstLine(k){return String(k.urdu||'').split('\n').filter(function(s){return s.trim();})[0]||'';}
function vBadge(k){return k.status==='verified'?'<span class="vbadge vok">تصدیق شدہ</span>':'<span class="vbadge vpend">⏳ تصدیق باقی</span>';}
function isFav(id){return S.bm.indexOf(id)>=0;}
function tone(b){return TONES[(b.scheme||0)%TONES.length];}

/* ---------- persistence (shared with live app) ---------- */
var LSKEY='jnwb1';
function seedBooks(){return [{id:'b1',title:'حدائقِ بخشش',poetShort:'اعلیٰ حضرت',poetName:'امام احمد رضا خان',honor:'رحمۃ اللہ علیہ',bio:'مجددِ دین و ملت — اردو نعت کے عظیم شاعر',scheme:0,ord:1}];}
function save(){try{localStorage.setItem(LSKEY,JSON.stringify({books:S.books,kalam:S.kalam,bm:S.bm,font:S.font,theme:S.theme,pin:S.pin}));}catch(e){}}
function saveUI(){try{localStorage.setItem('jnw_ui',JSON.stringify(UI));}catch(e){}}
function load(){
 try{var d=JSON.parse(localStorage.getItem(LSKEY)||'null');
  if(d){if(d.books&&d.books.length)S.books=d.books;if(d.kalam&&d.kalam.length)S.kalam=d.kalam;
   if(d.bm)S.bm=d.bm;if(d.font)S.font=d.font;if(d.theme)S.theme=d.theme;if(d.pin)S.pin=d.pin;}}catch(e){}
 try{var u=JSON.parse(localStorage.getItem('jnw_ui')||'null');if(u){UI.last=u.last||null;UI.lang=u.lang||'all';}}catch(e){}
 /* migrate oldest v1 store (jnw1: wpoets/wnaats/wfavs) */
 try{var o=JSON.parse(localStorage.getItem('jnw1')||'null');
  if(o){
   if(o.wpoets&&o.wpoets.length&&(!S.books||!S.books.length))S.books=o.wpoets.map(function(p,i){return {id:p.id,title:p.short,poetShort:p.short,poetName:p.name,honor:p.honor||'',bio:p.bio||'',scheme:i%5,ord:p.ord||99};});
   if(o.wnaats&&o.wnaats.length&&(!S.kalam||!S.kalam.length))S.kalam=o.wnaats.map(function(w){return {id:w.id,bookId:w.poetId,title:w.title,urdu:w.urdu,roman:w.roman||'',lang:w.lang||'Urdu',cat:w.cat||'نعتِ رسول ﷺ',source:w.source||'',status:w.status||'pending',note:'',copyright:w.copyright||''};});
   if(o.wfavs&&o.wfavs.length&&(!S.bm||!S.bm.length))S.bm=o.wfavs;}}catch(e){}
 if(!S.books||!S.books.length)S.books=seedBooks();
 /* v2.3.1 cleanup: keep only library books + user-created books; v2.4 seed id remap */
 var keep={};LIBMAN.forEach(function(m){keep[m.id]=1;});
 S.books=S.books.filter(function(b){return keep[b.id]||/^b\d{10,}$/.test(b.id);});
 if(!S.books.some(function(b){return b.id==='b1';}))S.books.unshift(seedBooks()[0]);
 var ok={};S.books.forEach(function(b){ok[b.id]=1;});ok.b1=1;
 S.kalam=(S.kalam||[]).filter(function(k){return ok[k.bookId];});
 var KM={"k1":"b1-89","k2":"b1-52","k3":"b1-35","k4":"b1-9"};
 S.bm=(S.bm||[]).map(function(x){return KM[x]||x;}).filter(function(x,i,a){return a.indexOf(x)===i;});
 S.kalam=S.kalam.filter(function(k){return !(/^k[1-4]$/.test(k.id)&&k.bookId==='b1');});
 LIBMAN.forEach(function(m){var b=bookById(m.id),o={id:m.id,title:m.title,poetShort:m.poetShort,poetName:m.poetName,honor:m.honor,bio:m.bio,scheme:m.scheme,ord:m.ord,lib:true};
  if(b){for(var k in o)b[k]=o[k];}else S.books.push(o);});
 S.font=S.font||22;S.theme=S.theme||'light';S.pin=S.pin||'1234';
 save();
}

/* ---------- lazy data loading ---------- */
window.NW_LOAD=function(id,arr){if(LIBLOADED[id])return;LIBLOADED[id]=true;LIB=LIB.concat(arr||[]);
 var w=LIBWAIT[id]||[];LIBWAIT[id]=[];w.forEach(function(f){try{f();}catch(e){}});};
function ensureBook(id,cb){var m=libMan(id);if(!m||LIBLOADED[id]){cb&&cb();return;}
 (LIBWAIT[id]=LIBWAIT[id]||[]).push(cb||function(){});if(LIBWAIT[id].length>1)return;
 var sc=document.createElement('script');sc.src=DATA+m.file.replace(/^data\//,'')+'?v='+LIBVER;
 sc.onerror=function(){LIBLOADED[id]=true;var w=LIBWAIT[id]||[];LIBWAIT[id]=[];showErr('کتاب لوڈ نہیں ہو سکی — انٹرنیٹ چیک کریں');w.forEach(function(f){try{f();}catch(e){}});};
 document.head.appendChild(sc);}
function ensureAll(cb){var left=LIBMAN.length;LIBMAN.forEach(function(m){ensureBook(m.id,function(){if(--left===0)cb();});});}
function kalamCount(bid){var n=S.kalam.filter(function(k){return k.bookId===bid;}).length;var m=libMan(bid);
 if(m)n+=LIBLOADED[bid]?LIB.filter(function(k){return k.bookId===bid;}).length:m.count;return n;}
function skel(n){var h='';for(var i=0;i<n;i++)h+='<div class="skc"><div class="sk a"></div><div class="b"><div class="sk" style="width:70%"></div><div class="sk" style="width:45%"></div></div></div>';return '<div class="list">'+h+'</div>';}

/* ---------- navigation ---------- */
var TABS={home:1,search:1,fav:1,settings:1};
function setTab(id){document.querySelectorAll('.tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.t===id);});}
function go(id,noPush){if(!noPush&&stack[stack.length-1]!==id)stack.push(id);
 if(TABS[id])stack=[id==='home'?'home':'home',id].filter(function(x,i,a){return a.indexOf(x)===i;});
 render(id);}
function goBack(){if(stack.length>1){stack.pop();render(stack[stack.length-1]);}else render('home');}
function render(id){
 document.querySelectorAll('.screen').forEach(function(s){s.classList.remove('on');});
 var el=$('scr-'+id);if(!el)return;el.classList.add('on');window.scrollTo(0,0);
 if(TABS[id])setTab(id);
 ({home:renderHome,book:renderBook,reader:renderReader,search:renderSearch,fav:renderFav,settings:renderSettings}[id]||function(){})();
}

/* ---------- home ---------- */
function renderHome(){
 var books=S.books.slice().sort(function(a,b){return (a.ord||99)-(b.ord||99);});
 var total=books.reduce(function(s,b){return s+kalamCount(b.id);},0);
 $('hStats').innerHTML='<span><b>'+books.length+'</b> کتابیں</span><span><b>'+total+'</b> کلام</span><span>اردو • عربی • فارسی</span>';
 $('langChips').innerHTML=LANGS.map(function(l){
  var n=l.id==='all'?books.length:books.filter(function(b){return bookLang(b)===l.id;}).length;
  return '<button class="chip'+(UI.lang===l.id?' on':'')+'" onclick="setLang(\''+l.id+'\')">'+l.ur+' <small>'+n+'</small></button>';}).join('');
 var list=UI.lang==='all'?books:books.filter(function(b){return bookLang(b)===UI.lang;});
 $('bookCnt').textContent=list.length+' کتابیں';
 $('bookGrid').innerHTML=list.map(bookCard).join('')||'<div class="empty">کوئی کتاب نہیں</div>';
 var c=$('contCard');
 if(UI.last){var lb=String(UI.last.id).split('-')[0];
  c.innerHTML='<div class="ic">'+ic('book')+'</div><div class="g"><div class="k">جہاں چھوڑا تھا وہیں سے پڑھیں</div><div class="n">'+esc(UI.last.title)+'</div></div>'+ic('back','s');
  c.style.display='flex';c.onclick=function(){openReader(UI.last.id);};}else c.style.display='none';
}
function bookCard(b){var t=tone(b),lang=bookLang(b),c=kalamCount(b.id);
 return '<div class="bk" onclick="openBook(\''+b.id+'\')" data-book="'+b.id+'">'
 +(poetPh(b.id)?'<div class="cv ph" style="background-color:'+t[1]+'"><img src="'+poetPh(b.id).img+'" alt="'+esc(poetPh(b.id).cap)+'" loading="lazy" decoding="async"><span class="lang">'+(LANGUR[lang]||'')+'</span><span class="pcap">'+esc(poetPh(b.id).cap)+'</span></div>'
 :'<div class="cv" style="background:linear-gradient(150deg,'+t[0]+','+t[1]+')">'+patSVG(b.id)
 +'<span class="lang">'+(LANGUR[lang]||'')+'</span><div class="medal">'+esc((b.title||'').trim().charAt(0))+'</div></div>')
 +'<div class="b"><div class="n">'+esc(b.title)+'</div><div class="p">'+esc(b.poetShort||b.poetName||'')+'</div>'
 +'<span class="c" data-count="'+c+'">'+c+' کلام</span></div></div>';}
function setLang(l){UI.lang=l;saveUI();renderHome();}
function homeSearch(v){if(v.trim()){go('search');$('gq').value=v;$('hq').value='';doSearch();$('gq').focus();}}

/* ---------- book ---------- */
function openBook(bid){curBook=bid;curLetter='سب';bookPage=0;go('book');}
function renderBook(){
 var b=bookById(curBook);if(!b){goBack();return;}
 var t=tone(b),lang=bookLang(b);
 $('bkTop').textContent=b.title;$('bkTopSub').textContent=(b.poetShort||'')+' — '+(b.poetName||'');
 $('bq').value='';
 var head=function(){var ks=allK().filter(function(k){return k.bookId===curBook;});
  var ver=ks.filter(function(k){return k.status==='verified';}).length;
  var ph=poetPh(b.id);
  $('bkHead').innerHTML=(ph?'<figure class="bph"><img src="'+ph.img+'" alt="'+esc(ph.cap)+'" decoding="async"><figcaption><span class="pc">'+esc(ph.cap)+'</span><a class="cr" href="'+ph.src+'" target="_blank" rel="noopener" dir="ltr">'+esc(ph.cr)+'</a></figcaption></figure>':'')
  +(ph?'':'<div class="cv" style="background:linear-gradient(150deg,'+t[0]+','+t[1]+')">'+patSVG('h'+b.id)+'<span>'+esc((b.title||'').charAt(0))+'</span></div>')
  +'<div class="g"><h2>'+esc(b.title)+'</h2><div class="p">'+esc(b.poetName||'')+' '+esc(b.honor||'')+'</div>'
  +(b.bio?'<div class="bio">'+esc(b.bio)+'</div>':'')
  +'<div class="row"><span class="pill">'+kalamCount(curBook)+' کلام</span><span class="pill">'+(LANGUR[lang]||'')+'</span>'
  +(ver?'<span class="pill ok">'+ver+' تصدیق شدہ</span>':'')+'</div></div>';};
 if(libMan(curBook)&&!LIBLOADED[curBook]){
  head();$('alphaBar').innerHTML='';$('bookList').innerHTML=skel(6);$('moreBtn').style.display='none';
  ensureBook(curBook,function(){if(stack[stack.length-1]==='book')renderBook();});return;}
 head();
 var present={};allK().forEach(function(k){if(k.bookId===curBook)present[firstLetter(k.title)]=1;});
 var letters=ALPHA.filter(function(l){return l==='سب'||present[l];});
 $('alphaBar').innerHTML=letters.length>2?letters.map(function(l){return '<button class="chip alpha'+(l===curLetter?' on':'')+'" onclick="curLetter=\''+l+'\';bookPage=0;renderBook()">'+l+'</button>';}).join(''):'';
 renderBookList();
}
function firstLetter(t){t=String(t||'').trim();var ch=t.charAt(0);if(ch==='آ'||ch==='أ'||ch==='إ')ch='ا';return ch;}
function filteredKalam(){var q=$('bq').value.trim();var list=allK().filter(function(k){return k.bookId===curBook;});
 if(q){var n=nq(q);list=list.filter(function(k){return nq(k.title).indexOf(n)>=0||nq(k.urdu).indexOf(n)>=0||(k.roman&&k.roman.toLowerCase().indexOf(q.toLowerCase())>=0);});}
 else if(curLetter!=='سب')list=list.filter(function(k){return firstLetter(k.title)===curLetter;});
 return list;}
function renderBookList(){var list=filteredKalam(),slice=list.slice(0,(bookPage+1)*PAGE),q=$('bq').value.trim();
 $('bookList').innerHTML=slice.length?'<div class="list">'+slice.map(function(k,i){return kCard(k,i+1,false,q);}).join('')+'</div>'
  :'<div class="empty">'+ic('search')+'<br>کوئی کلام نہیں ملا</div>';
 $('moreBtn').style.display=list.length>slice.length?'block':'none';}
function hl(text,q){var t=esc(text);if(!q)return t;var i=nq(text).indexOf(nq(q));
 if(i<0||nq(text).length!==text.length)return t;return esc(text.slice(0,i))+'<mark>'+esc(text.slice(i,i+q.length))+'</mark>'+esc(text.slice(i+q.length));}
function matchLine(k,q){if(!q)return firstLine(k);var n=nq(q),ls=String(k.urdu||'').split('\n');
 for(var i=0;i<ls.length;i++)if(nq(ls[i]).indexOf(n)>=0)return ls[i];return firstLine(k);}
function kCard(k,n,showBook,q){var b=bookById(k.bookId),f=fcls(k.lang),fav=isFav(k.id);
 return '<div class="kc" onclick="openReader(\''+k.id+'\')" data-k="'+esc(k.id)+'"><div class="no">'+n+'</div>'
 +'<div class="g"><div class="t '+f+'">'+hl(k.title,q)+'</div><div class="l '+f+'">'+hl(matchLine(k,q).slice(0,90),q)+'</div>'
 +'<div class="m">'+(showBook&&b?'<span>'+esc(b.title)+'</span>•':'')+'<span>'+lineCount(k)+' مصرعے</span>'+vBadge(k)+(k.audio?'<span class="pill ok">'+ic('music','s')+'</span>':'')+'</div></div>'
 +'<div class="acts"><button class="'+(fav?'fav':'')+'" aria-label="favorite" onclick="event.stopPropagation();toggleFav(\''+k.id+'\',this)">'+ic('heart','s')+'</button>'
 +'<button aria-label="share" onclick="event.stopPropagation();shareK(\''+k.id+'\')">'+ic('share','s')+'</button></div></div>';}

/* ---------- reader ---------- */
function openReader(kid){curKalam=kid;romanOn=false;go('reader');}
function renderReader(){
 var k=kalamById(curKalam);
 if(!k){var lb=String(curKalam).split('-')[0];
  if(libMan(lb)&&!LIBLOADED[lb]){$('rdBody').innerHTML='<div style="padding:30px 18px">'+skel(3)+'</div>';ensureBook(lb,renderReader);return;}
  goBack();return;}
 var b=bookById(k.bookId),f=fcls(k.lang);
 UI.last={id:k.id,title:k.title};saveUI();
 $('rdTop').textContent=k.title;$('rdTopSub').textContent=b?b.title:'';
 var stanzas=String(k.urdu||'').split(/\n\s*\n/).map(function(s){return s.split('\n').filter(function(x){return x.trim();});}).filter(function(s){return s.length;});
 var vh=stanzas.map(function(s){return '<div class="st'+(s.length===2?' couplet':'')+'">'+s.map(function(l){return '<span class="v">'+esc(l)+'</span>';}).join('')+'</div>';}).join('');
 $('rdBody').innerHTML='<div class="rh">'+ornSVG()+'<h1 class="'+f+'">'+esc(k.title)+'</h1>'
  +'<div class="poet">'+(b?esc((b.poetShort||'')+' — '+(b.poetName||'')+' '+(b.honor||'')):'')+'</div>'
  +'<div class="badges">'+vBadge(k)+'<span class="pill">'+(LANGUR[k.lang]||esc(k.lang||''))+'</span><span class="pill">'+lineCount(k)+' مصرعے</span></div></div>'
  +'<div class="verses '+f+'" id="verses">'+vh+'</div>'
  +(k.roman?'<div class="roman" id="roman">'+esc(k.roman)+'</div>':'');
 $('rdTools').innerHTML=(k.audio?'<button class="tb play" onclick="Player.playK(\''+k.id+'\')">'+ic('play','s')+'<span class="lbl">سنیں</span></button>':'')
  +'<button class="tb'+(isFav(k.id)?' on':'')+'" id="favBtn" onclick="toggleFav(curKalam)">'+ic('heart','s')+'<span class="lbl">پسند</span></button>'
  +'<button class="tb" onclick="wCopy()">'+ic('copy','s')+'<span class="lbl">کاپی</span></button>'
  +'<button class="tb" onclick="shareK(curKalam)">'+ic('share','s')+'<span class="lbl">شیئر</span></button>'
  +'<button class="tb" onclick="wFont(-2)" aria-label="smaller">'+ic('minus','s')+'</button>'
  +'<button class="tb" onclick="wFont(2)" aria-label="bigger">'+ic('type','s')+'</button>'
  +(k.roman?'<button class="tb" id="romanBtn" onclick="toggleRoman()">Roman</button>':'');
 var meta='<b>ماخذ:</b> '+esc(k.source||'—')+'<br><b>کاپی رائٹ:</b> '+esc(k.copyright||'—')+'<br><b>زبان:</b> '+(LANGUR[k.lang]||esc(k.lang||'—'))+' • <b>زمرہ:</b> '+esc(k.cat||'—');
 if(k.note)meta='<div class="note">'+esc(k.note)+'</div>'+meta;
 if(k.status!=='verified')meta='<div class="note">⏳ <b>تصدیق باقی:</b> متن نیچے دیے گئے ماخذ سے لفظ بہ لفظ لیا گیا ہے، دوسرے ماخذ سے مکمل تقابل ابھی باقی ہے — کوئی مصرع خود سے نہیں بنایا یا بدلا گیا۔</div>'+meta;
 $('rdMeta').innerHTML=meta;applyFont();
}
function applyFont(){var v=$('verses');if(v)v.style.fontSize=(S.font||22)+'px';var r=$('roman');if(r)r.style.fontSize=Math.max(13,(S.font||22)-6)+'px';
 var fs=$('fsVal');if(fs)fs.textContent=S.font;}
function wFont(d){S.font=Math.min(36,Math.max(14,(S.font||22)+d));save();applyFont();}
function toggleRoman(){romanOn=!romanOn;var r=$('roman');if(r)r.classList.toggle('on',romanOn);var b=$('romanBtn');if(b)b.classList.toggle('on',romanOn);}
function toggleFav(id,btn){var i=S.bm.indexOf(id);if(i>=0){S.bm.splice(i,1);toast('پسندیدہ سے ہٹا دیا');}else{S.bm.push(id);toast('پسندیدہ میں محفوظ');}
 save();var on=isFav(id);if(btn)btn.classList.toggle('fav',on);var fb=$('favBtn');if(fb&&id===curKalam)fb.classList.toggle('on',on);
 if(stack[stack.length-1]==='fav')renderFav();}
function fullText(id){var k=kalamById(id),b=bookById(k.bookId);return k.title+'\n'+(b?b.poetShort+' — '+b.poetName:'')+'\n\n'+k.urdu+'\n\n(نعتیہ کلام — Jilan Naat World)';}
function wCopy(){var t=fullText(curKalam);
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('کاپی ہو گیا');}).catch(function(){copyFb(t);});else copyFb(t);}
function copyFb(t){var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('کاپی ہو گیا');}catch(e){toast('کاپی نہیں ہو سکا');}document.body.removeChild(ta);}
function shareK(id){var k=kalamById(id);if(!k)return;var t=fullText(id);
 if(navigator.share)navigator.share({title:k.title,text:t}).catch(function(){});
 else{try{window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank');}catch(e){}toast('WhatsApp شیئر کھولا گیا');}}

/* ---------- search ---------- */
var sLang='all',_deb=null;
function renderSearch(){$('sChips').innerHTML=LANGS.map(function(l){return '<button class="chip'+(sLang===l.id?' on':'')+'" onclick="sLang=\''+l.id+'\';renderSearch();doSearch()">'+l.ur+'</button>';}).join('');
 if(!$('gq').value.trim())$('gRes').innerHTML='<div class="empty">'+ic('search')+'<br>نعت کا مصرع، عنوان، کتاب یا شاعر کا نام لکھیں</div>';}
function debSearch(){$('gbox').classList.toggle('has',!!$('gq').value);clearTimeout(_deb);_deb=setTimeout(doSearch,220);}
function clearSearch(){$('gq').value='';$('gbox').classList.remove('has');renderSearch();$('gq').focus();}
function doSearch(){var q=$('gq').value.trim();$('gbox').classList.toggle('has',!!q);
 if(!q){renderSearch();return;}
 if(!window._allLoaded){$('gRes').innerHTML=skel(5);ensureAll(function(){window._allLoaded=true;doSearch();});return;}
 var n=nq(q),ql=q.toLowerCase(),hits=[],AK=allK();
 for(var i=0;i<AK.length&&hits.length<80;i++){var k=AK[i],b=bookById(k.bookId);
  if(sLang!=='all'&&(k.lang||'Urdu')!==sLang)continue;
  if(nq(k.title).indexOf(n)>=0||nq(k.urdu).indexOf(n)>=0||(k.roman&&k.roman.toLowerCase().indexOf(ql)>=0)
   ||(b&&nq(b.title+' '+(b.poetShort||'')+' '+(b.poetName||'')).indexOf(n)>=0))hits.push(k);}
 $('gRes').innerHTML=hits.length?'<div class="sec"><h2>نتائج</h2><span class="ln"></span><span class="cnt">'+hits.length+(hits.length>=80?'+':'')+'</span></div><div class="list">'+hits.map(function(k,i){return kCard(k,i+1,true,q);}).join('')+'</div>'
  :'<div class="empty">'+ic('search')+'<br>کوئی نتیجہ نہیں ملا</div>';}

/* ---------- favorites ---------- */
function renderFav(){
 var need=S.bm.map(function(id){return String(id).split('-')[0];}).filter(function(b,i,a){return libMan(b)&&!LIBLOADED[b]&&a.indexOf(b)===i;});
 if(need.length){$('favList').innerHTML=skel(3);var left=need.length;need.forEach(function(b){ensureBook(b,function(){if(--left===0)renderFav();});});return;}
 var l=S.bm.map(kalamById).filter(Boolean);
 $('favCnt').textContent=l.length?l.length+' کلام':'';
 $('favList').innerHTML=l.length?'<div class="list">'+l.map(function(k,i){return kCard(k,i+1,true);}).join('')+'</div>'
  :'<div class="empty">'+ic('heart')+'<br>ابھی کوئی پسندیدہ کلام نہیں<br>کسی بھی کلام پر دل کا نشان دبا کر محفوظ کریں</div>';}

/* ---------- settings ---------- */
function renderSettings(){
 document.querySelectorAll('#themeSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.v===S.theme);});
 $('fsVal').textContent=S.font;
 if(!S.admin){$('adminGate').style.display='block';$('adminBody').style.display='none';}else renderAdminBody();
 $('installRow').style.display=deferredPrompt?'flex':'none';
}
function setTheme(t){S.theme=t;save();applyTheme();renderSettings();}
function toggleTheme(){setTheme(S.theme==='dark'?'light':'dark');}
function applyTheme(){document.documentElement.setAttribute('data-theme',S.theme==='dark'?'dark':'light');
 var mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=S.theme==='dark'?'#0c1512':'#0f5a45';
 var tb=$('themeBtn');if(tb)tb.innerHTML=ic(S.theme==='dark'?'sun':'moon');}
function checkUpdate(){try{JilanUpdater.checkUpdate();}catch(e){toast('اپڈیٹ چیک صرف ایپ کے اندر ہوتا ہے');}}

/* ---------- admin (same behaviour as live app) ---------- */
function adminLogin(){if($('adminPin').value===S.pin){S.admin=true;renderAdminBody();toast('خوش آمدید');}else toast('غلط PIN');}
function adminLogout(){S.admin=false;$('adminPin').value='';renderSettings();}
function renderAdminBody(){if(!S.admin)return;$('adminGate').style.display='none';$('adminBody').style.display='block';
 var bh=S.books.slice().sort(function(a,b){return(a.ord||99)-(b.ord||99);}).map(function(b){
  return '<div class="rowitem"><div class="grow"><div class="nm">'+esc(b.title)+'</div><div class="mt">'+esc(b.poetShort||'')+' • '+kalamCount(b.id)+' • #'+(b.ord||99)+'</div></div>'
  +'<button class="btn sm ghost" onclick="bookForm(\''+b.id+'\')">Edit</button><button class="btn sm danger" onclick="delBook(\''+b.id+'\')">'+ic('x','s')+'</button></div>';}).join('');
 var kh=S.kalam.slice(0,200).map(function(k){var b=bookById(k.bookId);
  return '<div class="rowitem"><div class="grow"><div class="nm">'+esc(k.title)+' '+vBadge(k)+'</div><div class="mt">'+esc(b?b.title:'')+'</div></div>'
  +'<button class="btn sm ghost" onclick="toggleStatus(\''+k.id+'\')">'+(k.status==='verified'?'✓':'⏳')+'</button>'
  +'<button class="btn sm ghost" onclick="kalamForm(\''+k.id+'\')">Edit</button><button class="btn sm danger" onclick="delKalam(\''+k.id+'\')">'+ic('x','s')+'</button></div>';}).join('');
 $('adminBody').innerHTML='<div class="hdr2"><h3>کتابیں</h3><button class="btn sm" onclick="bookForm()">'+ic('plus','s')+' کتاب</button></div>'+bh
 +'<div class="hdr2"><h3>کلام ('+S.kalam.length+')</h3><button class="btn sm" onclick="kalamForm()">'+ic('plus','s')+' کلام</button></div>'+(kh||'<div class="empty">کوئی کلام نہیں</div>')
 +'<div class="hdr2"><h3>بلک امپورٹ</h3></div><div class="about">ہر کلام — پہلی سطر عنوان، باقی متن۔ کلام "---" لائن سے الگ کریں۔</div>'
 +'<select class="sel" id="bulkBook">'+S.books.map(function(b){return '<option value="'+b.id+'">'+esc(b.title)+'</option>';}).join('')+'</select>'
 +'<textarea class="ta" id="bulkText"></textarea><button class="btn" onclick="bulkImport()">امپورٹ کریں</button>'
 +'<div class="warnbox">صرف تصدیق شدہ کلام شامل کریں۔ بلک امپورٹ "⏳ تصدیق باقی" کے ساتھ محفوظ ہوتا ہے۔ کوئی مصرع خود سے نہ بنائیں۔</div>'
 +'<div style="display:flex;gap:8px;padding:8px 0 12px"><button class="btn ghost sm" onclick="changePin()">PIN بدلیں</button><button class="btn ghost sm" onclick="adminLogout()">لاگ آؤٹ</button></div>';}
function changePin(){var p=prompt('نیا PIN:',S.pin);if(p&&p.trim()){S.pin=p.trim();save();toast('PIN بدل گیا');}}
function bookForm(id){var b=id?bookById(id):{title:'',poetShort:'',poetName:'',honor:'',bio:'',scheme:0,ord:99};
 var t=prompt('کتاب کا عنوان:',b.title||'');if(t===null)return;t=t.trim();if(!t)return;
 var ps=prompt('شاعر کا مختصر نام:',b.poetShort||'')||'',pn=prompt('شاعر کا پورا نام:',b.poetName||'')||'',hn=prompt('اعزازی کلمات:',b.honor||'')||'',bio=prompt('مختصر تعارف:',b.bio||'')||'';
 var ord=parseInt(prompt('ترتیب نمبر:',b.ord||99)||'99',10)||99;
 if(id){b.title=t;b.poetShort=ps;b.poetName=pn;b.honor=hn;b.bio=bio;b.ord=ord;}
 else S.books.push({id:'b'+Date.now(),title:t,poetShort:ps,poetName:pn,honor:hn,bio:bio,scheme:S.books.length%5,ord:ord});
 save();renderAdminBody();toast('کتاب محفوظ');}
function delBook(id){var n=kalamCount(id);if(!confirm('کتاب'+(n?' اور اس کے '+n+' کلام':'')+' حذف کریں؟'))return;
 S.books=S.books.filter(function(x){return x.id!==id;});var del=S.kalam.filter(function(k){return k.bookId===id;}).map(function(k){return k.id;});
 S.kalam=S.kalam.filter(function(k){return k.bookId!==id;});S.bm=S.bm.filter(function(x){return del.indexOf(x)<0;});save();renderAdminBody();}
function kalamForm(id){var k=id?kalamById(id):{title:'',bookId:(S.books[0]||{}).id||'',urdu:'',roman:'',lang:'Urdu',cat:'نعتِ رسول ﷺ',source:'',status:'pending',note:'',copyright:''};
 var t=prompt('کلام کا عنوان:',k.title||'');if(t===null)return;t=t.trim();if(!t)return;
 var bl=S.books.map(function(b,i){return (i+1)+'. '+b.title;}).join('\n');var bi=parseInt(prompt('کتاب منتخب کریں:\n'+bl,'1')||'1',10)-1;
 var bookId=(S.books[bi]||{}).id||k.bookId;var urdu=prompt('متن (صرف تصدیق شدہ):',k.urdu||'');if(urdu===null)return;
 var roman=prompt('رومن (اختیاری):',k.roman||'')||'',lang=prompt('زبان (Urdu/Arabic/Persian):',k.lang||'Urdu')||'Urdu',cat=prompt('زمرہ:',k.cat||'نعتِ رسول ﷺ')||'نعتِ رسول ﷺ';
 var source=prompt('منبع/حوالہ:',k.source||'')||'',note=prompt('نوٹ:',k.note||'')||'';
 var ver=confirm('کیا یہ کلام مکمل تصدیق شدہ ہے؟\nOK = تصدیق شدہ، Cancel = تصدیق باقی');
 if(id){k.title=t;k.bookId=bookId;k.urdu=urdu;k.roman=roman;k.lang=lang;k.cat=cat;k.source=source;k.note=note;k.status=ver?'verified':'pending';}
 else S.kalam.push({id:'k'+Date.now(),title:t,bookId:bookId,urdu:urdu,roman:roman,lang:lang,cat:cat,source:source,status:ver?'verified':'pending',note:note,copyright:''});
 save();renderAdminBody();toast('کلام محفوظ');}
function delKalam(id){if(!confirm('کلام حذف کریں؟'))return;S.kalam=S.kalam.filter(function(k){return k.id!==id;});S.bm=S.bm.filter(function(x){return x!==id;});save();renderAdminBody();}
function toggleStatus(id){var k=kalamById(id);if(!k)return;k.status=k.status==='verified'?'pending':'verified';save();renderAdminBody();}
function bulkImport(){var bookId=$('bulkBook').value,txt=$('bulkText').value.trim();if(!txt){toast('متن خالی ہے');return;}var n=0;
 txt.split(/\n---+\n/).forEach(function(bl){var lines=bl.split('\n').map(function(s){return s.trim();}).filter(Boolean);if(!lines.length)return;
  S.kalam.push({id:'k'+Date.now()+n,title:lines[0],bookId:bookId,urdu:lines.slice(1).join('\n')||'(متن جلد شامل ہوگا)',roman:'',lang:'Urdu',cat:'نعتِ رسول ﷺ',source:'بلک امپورٹ — تصدیق باقی',status:'pending',note:'انتخاب',copyright:''});n++;});
 save();$('bulkText').value='';renderAdminBody();toast(n+' کلام امپورٹ (تصدیق باقی)');}

/* ---------- audio player module ----------
   Hidden by default. Appears only when a kalam has an `audio` URL.
   No kalam has audio yet, so users will not see it until real recordings are added. */
var Player=(function(){var a=new Audio(),q=[],i=-1,speeds=[1,1.25,1.5,0.75],si=0,el=null;a.preload='metadata';
 function fmt(s){if(!isFinite(s))return '0:00';s=Math.floor(s);return Math.floor(s/60)+':'+('0'+s%60).slice(-2);}
 function ui(){el=$('player');var k=q[i];if(!k)return;var b=bookById(k.bookId);
  $('plT').textContent=k.title;$('plS').textContent=(k.reciter?k.reciter+' • ':'')+(b?b.title:'');
  $('plPP').innerHTML=ic(a.paused?'play':'pause');}
 function show(on){el=$('player');el.classList.toggle('on',on);document.body.classList.toggle('has-player',on);}
 function load(idx){if(idx<0||idx>=q.length)return;i=idx;var k=q[i];el=$('player');el.classList.add('buf');a.src=k.audio;a.playbackRate=speeds[si];
  a.play().catch(function(){el.classList.remove('buf');ui();});show(true);ui();}
 a.addEventListener('playing',function(){$('player').classList.remove('buf');ui();});
 a.addEventListener('waiting',function(){$('player').classList.add('buf');});
 a.addEventListener('pause',ui);
 a.addEventListener('loadedmetadata',function(){$('plDur').textContent=fmt(a.duration);});
 a.addEventListener('timeupdate',function(){$('plCur').textContent=fmt(a.currentTime);if(a.duration)$('plSeek').value=Math.round(a.currentTime/a.duration*1000);});
 a.addEventListener('ended',function(){if(i<q.length-1)load(i+1);else ui();});
 a.addEventListener('error',function(){$('player').classList.remove('buf');toast('آڈیو نہیں چل سکی');ui();});
 return {
  audio:a,
  playK:function(id){var k=kalamById(id);if(!k||!k.audio)return;
   q=allK().filter(function(x){return x.bookId===k.bookId&&x.audio;});var idx=q.findIndex(function(x){return x.id===id;});load(idx<0?0:idx);},
  toggle:function(){if(a.paused)a.play().catch(function(){});else a.pause();ui();},
  next:function(){if(i<q.length-1)load(i+1);},prev:function(){if(a.currentTime>3)a.currentTime=0;else if(i>0)load(i-1);},
  seek:function(v){if(a.duration)a.currentTime=v/1000*a.duration;},
  speed:function(){si=(si+1)%speeds.length;a.playbackRate=speeds[si];$('plSp').textContent=speeds[si]+'x';},
  close:function(){a.pause();show(false);},
  state:function(){return {visible:$('player').classList.contains('on'),paused:a.paused,index:i,len:q.length,rate:a.playbackRate,time:a.currentTime,title:q[i]?q[i].title:null};}
 };})();

/* ---------- PWA ---------- */
var deferredPrompt=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;$('installCard').classList.add('on');var r=$('installRow');if(r)r.style.display='flex';});
function doInstall(){if(!deferredPrompt){toast('براؤزر مینیو سے "Add to Home screen" دبائیں');return;}
 deferredPrompt.prompt();deferredPrompt.userChoice.finally(function(){deferredPrompt=null;$('installCard').classList.remove('on');});}
window.addEventListener('appinstalled',function(){$('installCard').classList.remove('on');toast('ایپ انسٹال ہو گئی');});
/* PWA service worker: browser only. Inside the Android app (JilanUpdater bridge) the app keeps its own bundled offline copy. */
if('serviceWorker' in navigator&&location.protocol!=='file:'){window.addEventListener('load',function(){if(typeof window.JilanUpdater!=='undefined'){try{navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister();});});}catch(e){}return;}navigator.serviceWorker.register('sw.js').catch(function(){});});}

/* ---------- init ---------- */
window.onerror=function(m){showErr('Error: '+m);};
document.addEventListener('DOMContentLoaded',function(){
 load();applyTheme();
 document.querySelectorAll('[data-ic]').forEach(function(e){e.innerHTML=ic(e.dataset.ic)+e.innerHTML;});
 $('heroGeo').innerHTML=patSVG('hero');
 render('home');
});
