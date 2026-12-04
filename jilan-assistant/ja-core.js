/* Jilan Assistant v2.0 — core logic (pure, no DOM).
   - JA.norm(): text normalization for Urdu / Roman Urdu / English commands
   - JA.parseWhen(): spoken time -> timestamp ("kal subah 8 baje", "in 10 minutes", "saade 5")
   - JA.parseDuration(): "5 minute", "aadha ghanta", "1 hour 30 min"
   - JA.parseIntent(): command text -> {k:"intent", ...args}
   - JA.prayerTimes(): local astronomical prayer-time calculation (offline)
   Loaded with <script src> (WebView file:// cannot fetch()). Also require()-able in Node for tests. */
(function (root) {
  "use strict";
  var JA = {};

  /* ================= normalization ================= */
  var NUMW = {
    ek: 1, aik: 1, ik: 1, "do": 2, teen: 3, tin: 3, char: 4, chaar: 4, chār: 4, paanch: 5, panch: 5, panj: 5,
    chhe: 6, chay: 6, che: 6, chha: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, no9: 9, das: 10, dus: 10,
    gyarah: 11, gyara: 11, barah: 12, bara: 12, pandrah: 15, pandra: 15, bees: 20, tees: 30, chalees: 40, pachaas: 50, pachas: 50,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, a: null,
    "ایک": 1, "دو": 2, "تین": 3, "چار": 4, "پانچ": 5, "چھ": 6, "سات": 7, "آٹھ": 8, "اٹھ": 8, "نو": 9, "دس": 10,
    "گیارہ": 11, "بارہ": 12, "پندرہ": 15, "بیس": 20, "تیس": 30, "چالیس": 40, "پچاس": 50
  };
  // Urdu-script command words -> Roman Urdu (so one set of patterns covers both)
  var UR2RO = [
    [/کھول\s*دیں|کھولیں|کھول\s*دو|کھولو/g, "kholo"], [/بند\s*کر\s*دیں|بند\s*کر\s*دو|بند\s*کرو|بند\s*کریں/g, "band karo"],
    [/لگا\s*دیں|لگا\s*دو|لگاؤ|لگاو|لگائیں/g, "lagao"], [/بتا\s*دیں|بتا\s*دو|بتاؤ|بتاو|بتائیں/g, "batao"],
    [/دکھا\s*دیں|دکھا\s*دو|دکھاؤ|دکھاو|دکھائیں/g, "dikhao"], [/سناؤ|سناو|سنائیں|سنا\s*دو/g, "sunao"],
    [/یاد\s*(?:تو\s*)?(?:کرانا|کروانا|کروا\s*دینا|کروا\s*دیں|کروا\s*دو|کرا\s*دینا|کرا\s*دیں|کرا\s*دو|کراؤ|کرواؤ)/g, "yaad dilao"],
    [/یاد\s*دلانا|یاد\s*دلاؤ|یاد\s*دلاو|یاد\s*دلا\s*دینا|یاد\s*دلائیں/g, "yaad dilao"],
    [/کال\s*کرو|کال\s*کریں|کال\s*لگاؤ|کال\s*لگاو|کال\s*ملاؤ|کال\s*ملاو/g, "call karo"], [/کال/g, "call"],
    [/جلاؤ|جلاو|جلا\s*دو|جلائیں|آن\s*کرو|آن\s*کر\s*دو|(?<![\u0600-\u06FF])ان\s*کرو|(?<![\u0600-\u06FF])ان\s*کر\s*دو|چلا\s*دو|چلاؤ|چلاو/g, "jalao"], [/چالو/g, "chalu"], [/لکھو|لکھ\s*دو|لکھیں/g, "likho"], [/بناؤ|بناو|بنا\s*دو|بنائیں/g, "banao"],
    [/کرو|کریں|کر\s*دو|کر\s*دیں/g, "karo"], [/بھیجو|بھیج\s*دو|بھیجیں/g, "bhejo"], [/سو\s*جاؤ|سو\s*جاو|سو\s*جا/g, "so jao"],
    [/چپ\s*کرو|چپ\s*کر|چپ\s*ہو\s*جاؤ/g, "chup karo"], [/سننا/g, "sunna"],
    [/ٹاسک/g, "task"], [/ریمائنڈر|ریمانڈر/g, "reminder"], [/الارم/g, "alarm"], [/ٹائمر/g, "timer"], [/نوٹ/g, "note"],
    [/وائی\s*فائی|وائے\s*فائی|وائفائی/g, "wifi"], [/بلو\s*ٹوتھ|بلیو\s*ٹوتھ/g, "bluetooth"], [/بڑھاؤ|بڑھاو|بڑھا\s*دو|بڑھائیں/g, "barhao"], [/بجھاؤ|بجھاو|بجھا\s*دو|بجھائیں/g, "bujhao"], [/(?<![\u0600-\u06FF])آف(?![\u0600-\u06FF])/g, "off"], [/(?<![\u0600-\u06FF])فل(?![\u0600-\u06FF])/g, "full"],
    [/ٹارچ/g, "torch"], [/لائٹ/g, "light"], [/بتی/g, "batti"], [/موسم/g, "mausam"], [/نماز/g, "namaz"], [/حدیث/g, "hadees"],
    [/آیت/g, "ayat"], [/بیٹری/g, "battery"], [/والیوم/g, "volume"], [/آواز/g, "awaz"], [/کم/g, "kam"], [/زیادہ/g, "zyada"], [/تیز/g, "tez"],
    [/فوٹو|تصویر/g, "photo"], [/سیلفی/g, "selfie"], [/راستہ/g, "rasta"], [/گھر/g, "ghar"], [/کہاں\s*ہے/g, "kahan hai"],
    [/میرا\s*دن|آج\s*کا\s*دن/g, "mera din"], [/وقت/g, "waqt"], [/کتنے\s*بجے/g, "kitne baje"], [/کیا\s*ہے/g, "kya hai"], [/کیا/g, "kya"],
    [/تاریخ/g, "tareekh"], [/اگلی/g, "agli"], [/کب/g, "kab"], [/ہے/g, "hai"], [/ہیں/g, "hain"],
    [/صبح/g, "subah"], [/شام/g, "shaam"], [/رات/g, "raat"], [/دوپہر/g, "dopahar"], [/آج/g, "aaj"], [/پرسوں/g, "parson"], [/کل/g, "kal"],
    [/بجے/g, "baje"], [/ساڑھے/g, "saade"], [/سوا/g, "sawa"], [/پونے/g, "paune"], [/منٹ/g, "minute"], [/سیکنڈ/g, "second"],
    [/گھنٹے|گھنٹہ|گھنٹا/g, "ghanta"], [/آدھا|آدھے/g, "aadha"], [/ڈیڑھ/g, "dedh"], [/بعد/g, "baad"], [/میں/g, "mein"],
    [/(?<![\u0600-\u06FF])اور(?![\u0600-\u06FF])/g, "aur"], [/شاپنگ\s*لسٹ|خریداری\s*کی\s*لسٹ|سودا\s*لسٹ/g, "shopping list"], [/ڈال\s*دو|ڈال\s*دیں|ڈالو|ڈالیں/g, "daal do"], [/کیو\s*آر/g, "qr"], [/اسکین|سکین/g, "scan"], [/پی\s*ڈی\s*ایف/g, "pdf"],
    [/ڈالر/g, "dollar"], [/روپے|روپیہ|روپئے/g, "rupay"], [/ریال/g, "riyal"], [/یورو/g, "euro"], [/درہم/g, "dirham"], [/پاؤنڈ/g, "pound"], [/کتنے|کتنا/g, "kitne"], [/ہٹا\s*دو|نکال\s*دو/g, "hata do"], [/صاف\s*کرو|صاف\s*کر\s*دو/g, "saaf karo"],
    [/مجھے/g, "mujhe"], [/میرے|میری/g, "mere"], [/کو/g, "ko"], [/کا/g, "ka"], [/کی/g, "ki"], [/کے/g, "ke"], [/پر/g, "par"],
    [/مسیج|میسج|پیغام/g, "message"], [/واٹس\s*ایپ|واٹساپ|واٹس\s*اپ/g, "whatsapp"], [/یوٹیوب/g, "youtube"], [/گوگل/g, "google"],
    [/سرچ|تلاش/g, "search"], [/پلے\s*اسٹور|پلے\s*سٹور/g, "play store"], [/فیس\s*بک|فیسبک/g, "facebook"], [/انسٹاگرام|انسٹا\s*گرام/g, "instagram"],
    [/ٹک\s*ٹاک|ٹکٹاک/g, "tiktok"], [/کروم/g, "chrome"], [/جی\s*میل|جیمیل/g, "gmail"], [/میپس|میپ|نقشہ/g, "maps"],
    [/کیمرہ|کیمرا/g, "camera"], [/گیلری/g, "gallery"], [/سیٹنگز|سیٹنگ/g, "settings"], [/گھڑی/g, "clock"], [/کیلکولیٹر/g, "calculator"],
    [/جیلان/g, "jilan"], [/جمع/g, "jama"], [/ضرب/g, "zarb"], [/تقسیم/g, "taqseem"], [/تفریق|منفی/g, "minus"], [/حساب/g, "hisab"],
    [/فیصد/g, "percent"], [/ڈالر/g, "dollar"], [/روپے|روپیہ/g, "rupees"], [/ریال/g, "riyal"], [/درہم/g, "dirham"],
    [/سبحان\s*اللہ|سبحان\s*الله/g, "subhan allah"], [/الحمد\s*للہ|الحمدللہ|الحمد\s*لله/g, "alhamdulillah"], [/اللہ\s*اکبر|الله\s*اکبر/g, "allahu akbar"],
    [/استغفر\s*اللہ|استغفراللہ/g, "astaghfirullah"], [/درود/g, "durood"], [/تسبیح/g, "tasbeeh"], [/قبلہ/g, "qibla"], [/خرچہ|خرچ/g, "kharcha"],
    [/ادھار/g, "udhaar"], [/دیا/g, "diya"], [/لیا/g, "liya"], [/سے/g, "se"], [/ویڈیو/g, "video"]
  ];
  JA.norm = function (x) {
    x = String(x == null ? "" : x).toLowerCase();
    x = x.replace(/[٠-٩۰-۹]/g, function (ch) { var c = ch.charCodeAt(0); return String(c >= 0x6F0 ? c - 0x6F0 : c - 0x660); });
    x = x.replace(/[\u064B-\u0670\u065F\u0640]/g, "");
    x = x.replace(/[أإآ]/g, function (c) { return c === "آ" ? "آ" : "ا"; }).replace(/ى|ي/g, "ی").replace(/ؤ/g, "و").replace(/ة/g, "ہ").replace(/ك/g, "ک");
    x = x.replace(/[۔،؟!?.,]+(\s|$)/g, " ").replace(/[“”"']/g, "");
    for (var i = 0; i < UR2RO.length; i++) x = x.replace(UR2RO[i][0], " " + UR2RO[i][1] + " ");
    x = x.replace(/ئ/g, "ی");
    // polite / variant verb forms -> one canonical form
    var V = [
      [/\b(?:please|plz|pls|zara|zra|meherbani\s+kar\s+ke|meharbani\s+karke|jaldi\s+se)\b/g, " "],
      [/\b(?:kar\s+dein|kar\s+dain|kar\s+dijiye|kar\s+dijie|kijiye|kijie|karein|karen|krein|kardo|kar\s+do|krdo|kro|kar\s+de|karna)\b/g, " karo "],
      [/\b(?:laga\s+dein|laga\s+dain|lagaiye|lagaen|lagayen|laga\s+do|lagado|laga\s+de|lagana|lgao)\b/g, " lagao "],
      [/\b(?:khol\s+dein|kholiye|kholen|kholain|khol\s+do|kholdo|khol\s+de|kholna|khool)\b/g, " kholo "],
      [/\b(?:bata\s+dein|bataiye|bataen|batayen|bata\s+do|batado|bata\s+de|batana|btao)\b/g, " batao "],
      [/\b(?:dikha\s+dein|dikhaiye|dikhayen|dikhaen|dikha\s+do|dikhado|dikha\s+de|dikhana)\b/g, " dikhao "],
      [/\b(?:suna\s+dein|sunaiye|sunayen|suna\s+do|sunado|suna\s+de|sunana)\b/g, " sunao "],
      [/\b(?:jala\s+dein|jalaiye|jala\s+do|jalado|jala\s+de|jalana|chala\s+do|on\s+karo)\b/g, " jalao "],
      [/\b(?:yaa?d\s+(?:to\s+)?(?:karana|karaana|krana|kraana|kar[wv]ana|kr[wv]ana|kar[wv]a\s+dena|kar[wv]a\s+do|kar[wv]a\s+dein|kar[wv]a\s+dijiye|kar[wv]a\s+dijiye\s*ga|kar[wv]a\s+dijie|kara\s+dena|kara\s+do|kara\s+dein|karao|kar[wv]ao|krao|dila\s+do|dila\s+dein|dil[wv]a\s+dena|dil[wv]a\s+do|dil[wv]ana))\b/g, " yaad dilao "],
      [/\b(?:yaad\s+dila\s+dena|yaad\s+dilana|yad\s+dilana|yaad\s+dilaiye|yaad\s+dilayen|yad\s+dilao|yaa?d\s+kar[wv]ana|yaad\s+kara\s+dena)\b/g, " yaad dilao "],
      [/\b(?:bhej\s+dein|bhej\s+do|bhejdo|bhejiye|bhejna)\b/g, " bhejo "],
      [/\b(?:likh\s+dein|likh\s+do|likhdo|likhiye|likhna|likh\s+lo)\b/g, " likho "],
      [/\b(?:bana\s+dein|bana\s+do|banado|banaiye|banana)\b/g, " banao "],
      [/\b(?:so\s+jaao|so\s+ja|soja|sojao|so\s+jayein)\b/g, " so jao "],
      [/\b(?:minutes|mins|minat|mint|mnt)\b/g, " minute "], [/\b(?:seconds|secs)\b/g, " second "],
      [/\b(?:ghante|ghanty|ghanta|ghnta|hours|hrs|hr)\b/g, " ghanta "], [/\b(?:subha|subhe|sobah)\b/g, " subah "],
      [/\b(?:sham|shaam|shyam)\b/g, " shaam "], [/\b(?:bajay|bajey|bje|baj)\b/g, " baje "], [/\b(?:baad|bad|bd)\b/g, " baad "],
      [/\b(?:hadis|hadith|hades|hadees)\b/g, " hadees "], [/\b(?:what's|whats)\b/g, " what is "]
    ];
    for (var j = 0; j < V.length; j++) x = x.replace(V[j][0], V[j][1]);
    return x.replace(/\s+/g, " ").trim();
  };
  function numTok(w) { if (/^\d+$/.test(w)) return +w; var v = NUMW[w]; return v == null ? null : v; }
  JA.numWords = function (s) { return s.split(" ").map(function (w) { var n = numTok(w); return (n != null && !/^\d+$/.test(w)) ? String(n) : w; }).join(" "); };

  /* ================= durations ================= */
  // returns {sec, span} or null. "5 minute", "1 ghanta 30 minute", "aadha ghanta", "dedh ghanta", "half an hour", "a minute", "30 second"
  JA.parseDuration = function (s) {
    s = " " + JA.numWords(s) + " ";
    var sec = 0, spans = [], m;
    var re = /(?:^|\s)(\d+(?:\.\d+)?|aadha|adha|aadhe|half(?:\s+an?)?|dedh|sawa|an?|one)\s*(ghanta|minute|second|hour|min|sec)\b/g;
    while ((m = re.exec(s))) {
      var q = m[1], u = m[2], n;
      if (/^(aadha|adha|aadhe|half)/.test(q)) n = 0.5; else if (q === "dedh") n = 1.5; else if (q === "sawa") n = 1.25;
      else if (q === "a" || q === "an" || q === "one") n = 1; else n = parseFloat(q);
      var mul = /ghanta|hour/.test(u) ? 3600 : /min/.test(u) ? 60 : 1;
      sec += n * mul; spans.push(m[0].trim());
    }
    if (!sec) {
      m = s.match(/\b(aadha|adha|aadhe)\s+ghanta\b|\bhalf\s+an\s+hour\b/);
      if (m) { sec = 1800; spans.push(m[0]); }
    }
    if (!sec) return null;
    return { sec: Math.round(sec), spans: spans };
  };

  /* ================= spoken time -> timestamp ================= */
  // returns {ms, spans:[matched text], hasTime} or null.  now = Date ms (for tests)
  JA.parseWhen = function (input, nowMs) {
    var now = new Date(nowMs || Date.now());
    var s = " " + JA.numWords(input) + " ";
    var spans = [];
    // 1) relative: "in 10 minute", "10 minute baad/mein", "aadhe ghante baad"
    var rel = s.match(/\b(?:in|after)\s+((?:\d+(?:\.\d+)?|an?|half\s+an?|one)\s*(?:ghanta|minute|second)(?:\s+(?:and\s+)?\d+\s*(?:minute|second))?)/) ||
              s.match(/\b((?:\d+(?:\.\d+)?|aadha|aadhe|adha|dedh)\s*(?:ghanta|minute|second)(?:\s+\d+\s*minute)?)\s+(?:baad|mein|me)\b/);
    if (rel) {
      var d = JA.parseDuration(rel[1]);
      if (d) { spans.push(rel[0].trim()); return { ms: now.getTime() + d.sec * 1000, spans: spans, hasTime: true, rel: true }; }
    }
    // 2) day offset
    var dayOff = null, part = null;
    var dm = s.match(/\b(parson|day after tomorrow)\b/); if (dm) { dayOff = 2; spans.push(dm[0]); }
    else { dm = s.match(/\b(kal|tomorrow)\b/); if (dm) { dayOff = 1; spans.push(dm[0]); } else { dm = s.match(/\b(aaj|today)\b/); if (dm) { dayOff = 0; spans.push(dm[0]); } } }
    var tn = s.match(/\btonight\b/); if (tn) { dayOff = 0; part = "night"; spans.push(tn[0]); }
    // 3) part of day
    var pm = s.match(/\b(subah|morning|savere)\b/); if (pm) { part = "am"; spans.push(pm[0]); }
    pm = s.match(/\b(dopahar|noon|afternoon)\b/); if (pm) { part = "noon"; spans.push(pm[0]); }
    pm = s.match(/\b(shaam|evening)\b/); if (pm) { part = "pm"; spans.push(pm[0]); }
    pm = s.match(/\b(raat|night)\b/); if (pm) { part = "night"; spans.push(pm[0]); }
    // 4) clock
    var h = null, mi = 0, ampm = null, cm;
    if ((cm = s.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m|p\.m)?/))) { h = +cm[1]; mi = +cm[2]; ampm = cm[3] ? cm[3][0] : null; spans.push(cm[0].trim()); }
    else if ((cm = s.match(/\b(saade|sade|saarhe|sawa|paune|pone)\s+(\d{1,2})\b(\s*baje)?/))) {
      var base = +cm[2]; var k = cm[1];
      if (/^sa+r?h?e$|^sade$|saade|saarhe/.test(k)) { h = base; mi = 30; } else if (k === "sawa") { h = base; mi = 15; } else { h = base - 1; mi = 45; if (h <= 0) h += 12; }
      spans.push(cm[0].trim());
    }
    else if ((cm = s.match(/\b(\d{1,2})\s*(baje|o'?clock|am|pm|a\.m\.?|p\.m\.?)/))) { h = +cm[1]; var x = cm[2]; if (/^a/.test(x)) ampm = "a"; else if (/^p/.test(x)) ampm = "p"; spans.push(cm[0].trim()); }
    else if ((cm = s.match(/\bat\s+(\d{1,2})\b/))) { h = +cm[1]; spans.push(cm[0].trim()); }
    else if (part && (cm = s.match(/\b(subah|shaam|raat|dopahar|morning|evening|night)\s+(\d{1,2})\b/))) { h = +cm[2]; spans.push(cm[2]); }
    if (h == null && dayOff == null && !part) return null;
    if (h != null && (h > 23 || mi > 59)) return null;
    var hasTime = h != null;
    if (h == null) { h = part === "am" ? 9 : part === "noon" ? 13 : part === "pm" ? 18 : part === "night" ? 21 : 9; mi = 0; }
    else if (h <= 12) {
      if (ampm === "p" && h < 12) h += 12; else if (ampm === "a" && h === 12) h = 0;
      else if (!ampm) {
        if (part === "pm" && h < 12) h += 12;
        else if (part === "noon") { if (h < 6) h += 12; }
        else if (part === "night") { if (h >= 5 && h < 12) h += 12; else if (h === 12) h = 0; }
        else if (part === "am") { if (h === 12) h = 0; }
        else if (dayOff == null) {
          // no day, no am/pm: pick the nearest FUTURE of h:mm / (h+12):mm today, else tomorrow morning
          var a = new Date(now); a.setHours(h % 12, mi, 0, 0);
          var b = new Date(now); b.setHours(h % 12 + 12, mi, 0, 0);
          if (a.getTime() > now.getTime() + 30000) return { ms: a.getTime(), spans: spans, hasTime: true };
          if (b.getTime() > now.getTime() + 30000) return { ms: b.getTime(), spans: spans, hasTime: true };
          a.setDate(a.getDate() + 1); return { ms: a.getTime(), spans: spans, hasTime: true };
        } else { if (h < 7) h += 12; }
      }
    }
    var t = new Date(now); t.setSeconds(0, 0); t.setHours(h, mi, 0, 0);
    if (dayOff != null) t.setDate(t.getDate() + dayOff);
    if (part === "night" && hasTime && h < 5 && dayOff == null) t.setDate(t.getDate() + 1); // "raat 1 baje" = after midnight
    if (dayOff == null && t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
    return { ms: t.getTime(), spans: spans, hasTime: hasTime };
  };

  /* strip matched spans + command words, then trim filler words at the edges */
  function cleanText(s, spans, cmdRe) {
    var x = " " + JA.numWords(s) + " ";
    (spans || []).forEach(function (sp) { if (sp) x = x.replace(sp, " "); });
    if (cmdRe) x = x.replace(cmdRe, " ");
    x = x.replace(/\s+/g, " ").trim();
    var EDGE = /^(?:ko|ki|ke|ka|par|pe|mein|me|baje|at|on|to|for|that|about|i|need|mujhe|ho|is|the|and|aur|wala|wali|ye|yeh|ek|aik|a|an|ka reminder|ki reminder|reminder|karo|lagao|set)$/;
    var w = x.split(" ");
    while (w.length && EDGE.test(w[0])) w.shift();
    while (w.length && EDGE.test(w[w.length - 1])) w.pop();
    return w.join(" ").trim();
  }
  JA._cleanText = cleanText;

  /* ================= apps ================= */
  JA.APPS = {
    whatsapp: "com.whatsapp", "whatsapp business": "com.whatsapp.w4b", youtube: "com.google.android.youtube", chrome: "com.android.chrome",
    gmail: "com.google.android.gm", maps: "com.google.android.apps.maps", "play store": "com.android.vending", facebook: "com.facebook.katana",
    messenger: "com.facebook.orca", instagram: "com.instagram.android", tiktok: "com.zhiliaoapp.musically", snapchat: "com.snapchat.android",
    telegram: "org.telegram.messenger", jazzcash: "com.techlogix.mobilinkcustomer", easypaisa: "pk.com.telenor.phoenix", daraz: "com.daraz.android",
    foodpanda: "com.global.foodpanda.android", careem: "com.careem.acma", spotify: "com.spotify.music", threads: "com.instagram.barcelona",
    "google": "com.google.android.googlequicksearchbox", "youtube music": "com.google.android.apps.youtube.music", imo: "com.imo.android.imoim"
  };
  JA.SYSAPPS = { camera: "camera", gallery: "gallery", photos: "gallery", settings: "settings", clock: "clock", calculator: "calculator", calendar: "calendar", dialer: "dialer", phone: "dialer", messages: "messages", sms: "messages", contacts: "contacts", files: "files" };
  JA.TABS = { medicine: "s-more:meds", dawai: "s-more:meds", birthdays: "s-more:bdays", backup: "s-more:backup", memory: "s-more:memory", yaadasht: "s-more:memory", tools: "s-more", more: "s-more", tasks: "s-tasks", task: "s-tasks", goals: "s-tasks:goals", reminders: "s-rems", reminder: "s-rems", notes: "s-notes", "ai chat": "s-ai", guide: "s-voice:guide" };
  function appKey(name) {
    var n = (name || "").replace(/\bapp\b/g, "").replace(/\s+/g, " ").trim();
    if (JA.APPS[n]) return { pkg: JA.APPS[n], name: n };
    var c = n.replace(/\s+/g, "");
    for (var k in JA.APPS) if (k.replace(/\s+/g, "") === c) return { pkg: JA.APPS[k], name: k };
    if (JA.SYSAPPS[n]) return { sys: JA.SYSAPPS[n], name: n };
    return { label: n, name: n };
  }
  JA.appKey = appKey;

  /* ================= intent parser ================= */
  // ctx: {hfOn:bool, now:ms}
  JA.parseIntent = function (raw, ctx) {
    ctx = ctx || {};
    var s0 = JA.norm(raw);
    var s = s0.replace(/^(?:(?:hey|ok|okay|acha|achha|ji)\s+)?jilan\s+/, "").replace(/\s+jilan$/, "").trim();
    if (!s) return null;
    var m;
    // --- hands-free exit ("so jao") — anchored so "light band karo" is never eaten
    if (/^(?:so jao|go to sleep|sleep|stop listening|sunna band karo|listening band karo|hands ?free band karo|hands ?free off|bas so jao|ab so jao|chup karo|chup ho jao|chup kar)$/.test(s)) {
      if (/^chup/.test(s) && !ctx.hfOn) return { k: "volMute" };
      return { k: "hfExit" };
    }
    if (ctx.hfOn && /^(?:band karo|bas karo|bas|stop)$/.test(s)) return { k: "hfExit" };
    // --- v2.1: shopping list
    var shopRe = /\b(?:shopping|shoping|sauda|grocery|kharidari)\s*(?:list|lisst|lis)\b/;
    if (shopRe.test(s) || /\bto (?:my |the )?shopping\b/.test(s)) {
      var splitItems = function (t) { return t.split(/\s*(?:,|\baur\b|\band\b|\bor\b|\btatha\b|&|\+)\s*/).map(function (x) { return x.replace(/^(?:some|a|an|the|kuch|thora|thoda)\s+/, "").replace(/\s+(?:bhi|b)$/, "").trim(); }).filter(function (x) { return x && !/^(?:mein|me|main|mai|par|pe|ko|ki|ka)$/.test(x); }); };
      if (/\b(?:clear|saaf karo|saaf|khatam karo|delete|empty|mitao|mita do|sab hata do)\b/.test(s) && !/\b(?:se|from)\s+\S/.test(s.replace(shopRe, ""))) return { k: "shopClear" };
      var mr = s.match(/^(?:remove|delete)\s+(.+?)\s+from\s+(?:my |the )?shopping\s*list$/) || s.match(/^shopping\s*list\s+(?:se|say)\s+(.+?)\s+(?:hata do|hatao|nikal do|nikalo|delete karo|remove karo|khatam karo)$/) || s.match(/^(.+?)\s+shopping\s*list\s+(?:se|say)\s+(?:hata do|hatao|nikal do|nikalo|remove karo)$/);
      if (mr) return { k: "shopRemove", items: splitItems(mr[1]) };
      var ma = s.match(/^(?:add|put)\s+(.+?)\s+(?:to|in|on)\s+(?:my |the )?shopping\s*list$/) ||
        s.match(/^shopping\s*list\s+(?:mein|me|main|mai|par|pe)\s+(.+?)\s+(?:daal do|dal do|daalo|dalo|add karo|add kar do|likho|likh do|shamil karo|jama karo|rakh do)$/) ||
        s.match(/^(.+?)\s+shopping\s*list\s+(?:mein|me|main|mai|par|pe)\s+(?:daal do|dal do|daalo|dalo|add karo|add kar do|likho|likh do|shamil karo|rakh do)$/) ||
        s.match(/^(?:add|put)\s+(.+?)\s+to\s+shopping$/) || s.match(/^shopping\s*list\s+(?:add|mein add|me add)\s+(.+)$/);
      if (ma) { var its = splitItems(ma[1]); if (its.length) return { k: "shopAdd", items: its }; }
      var mt = s.match(/^(?:tick|mark|check)\s+(.+?)\s+(?:on|in|from)?\s*(?:my |the )?(?:shopping\s*list)?\s*(?:as\s+)?(?:done|bought)?$/);
      if (mt && /tick|mark|check/.test(s) && !/^(?:my |the )?shopping/.test(mt[1])) return { k: "shopTick", items: splitItems(mt[1].replace(shopRe, "")) };
      return { k: "shopShow" };
    }
    // --- v2.1: QR scanner / scan to PDF
    if (/\b(?:qr|q r|barcode|bar code)\b/.test(s) && /\b(?:scan|scanner|karo|kholo|open|read|parho|padho|code)\b/.test(s)) return { k: "qrScan" };
    if (/\b(?:scan\s*(?:to|se)?\s*pdf|pdf\s*(?:banao|bana do|scan|scanner)|document\s*(?:scan|scanner)|scan\s*(?:a\s*)?document|kaghaz scan|kagaz scan|cam ?scanner)\b/.test(s)) return { k: "docScan" };
    // --- call end
    if (/\bcall\s*(?:band karo|kaat do|kaato|khatam karo|cut karo|end karo)\b|\bdisconnect\b|\bend\s*(?:the\s*)?call\b|\bhang\s*up\b|\bphone\s*band karo\b/.test(s)) return { k: "endCall" };
    // --- v2.0.2: wifi / bluetooth (Android 10+ apps cannot switch these; the app opens the system panel)
    var isBt = /\b(?:blue ?tooth|blu ?tooth)\b/.test(s), isWifi = /\b(?:wi ?fi|wai ?fai)\b/.test(s);
    if ((isBt || isWifi) && /\b(?:on|off|band|chalu|jalao|kholo|bujhao|enable|disable|turn|switch|connect|settings?|open|karo|kar do|lagao)\b/.test(s)) {
      var onv = /\b(?:off|band|bujhao|disable)\b/.test(s) ? false : (/\b(?:on|chalu|jalao|enable|connect|lagao)\b/.test(s) ? true : null);
      return { k: isBt ? "bluetooth" : "wifi", on: onv };
    }
    // --- flashlight
    if (/\b(?:light|torch|batti|flash ?light|flash)\s*(?:jalao|on|kholo)\b|\bturn\s*on\s*(?:the\s*)?(?:flash ?light|torch)\b|\b(?:flash ?light|torch)\s*on\b/.test(s)) return { k: "flashOn" };
    if (/\b(?:light|torch|batti|flash ?light|flash)\s*(?:band(?: karo)?|off|bujhao|bujha do)\b|\bturn\s*off\s*(?:the\s*)?(?:flash ?light|torch)\b/.test(s)) return { k: "flashOff" };
    // --- whatsapp voice/video call by contact name
    m = s.match(/^(.+?)\s+ko\s+whatsapp\s+(video\s+)?(?:call|kaal)\s*(?:karo|lagao|milao|kar do|kar)?$/) || s.match(/^(.+?)\s+ko\s+(video\s+)?(?:call|kaal)\s+whatsapp\s+(?:par|pe|se)\s*(?:karo|lagao)?$/);
    if (m) return { k: "waCall", target: m[1].trim(), video: !!m[2] };
    m = s.match(/^(?:make\s+(?:a\s+)?)?whatsapp\s+(video\s+)?call\s+(?:to\s+)?(.+)$/) || s.match(/^(video\s+)?call\s+(.+?)\s+on\s+whatsapp$/);
    if (m) return { k: "waCall", target: m[2].trim(), video: !!m[1] };
    // --- voice → whatsapp (no contact: share sheet, user picks chat + taps send)
    m = s.match(/^whatsapp\s+(?:par|pe|mein|me)\s+(?:likho|bhejo|message\s+likho|msg\s+likho)\s+(.+)$/) || s.match(/^(?:whatsapp\s+(?:message|msg)\s+likho|share on whatsapp|whatsapp this)\s*[:\-]?\s*(.+)$/);
    if (m) return { k: "waShare", text: m[1].trim() };
    // --- my day / briefing
    if (/\b(?:mera din|aaj ka din|din batao|din kaisa|my day|daily briefing|briefing|aaj ka khulasa|aaj kya kya hai|what'?s my day|plan for today|today'?s plan)\b/.test(s)) return { k: "myDay" };
    // --- timer (before reminder/alarm: "5 minute ka timer")
    if (/\btimer\b/.test(s)) {
      if (/\b(?:band|cancel|stop|khatam|off|hatao|delete)\b/.test(s)) return { k: "timerCancel" };
      var dur = JA.parseDuration(s);
      if (dur && dur.sec > 0 && dur.sec <= 86400) return { k: "timerStart", sec: dur.sec };
      if (/\b(?:kitna|kitni|baqi|left|remaining|status|kab)\b/.test(s)) return { k: "timerStatus" };
      return { k: "timerAsk" };
    }
    // --- reminder add
    if (/\b(?:remind me|set (?:a )?reminder|reminder (?:lagao|set|banao|add|karo)|yaad dilao|reminder\b.*\b(?:lagao|set|baje|minute|ghanta|kal|subah|shaam|raat))/.test(s) && !/\b(?:mere|my|sab|list|dikhao|batao)\s*(?:reminders?)\b|\breminders?\s*(?:dikhao|batao|list)\b/.test(s)) {
      var w = JA.parseWhen(s, ctx.now);
      var CMD = /\b(?:remind me(?: to| about| that)?|set (?:a )?reminder(?: to| for)?|reminder (?:lagao|set karo|set|banao|add karo|add|karo)|yaad dilao|ka reminder|ki reminder|reminder)\b/g;
      var daily = /\b(?:roz(?:ana)?|har roz|daily|every ?day|har din)\b/.test(s);
      var txt = cleanText(s.replace(/\b(?:roz(?:ana)?|har roz|daily|every ?day|har din)\b/g, " "), w ? w.spans : [], CMD);
      txt = String(txt || "").replace(/\b(?:baje|bje|jara|zara|maine|mujhe|muje|mjhe|achcha|achha|acha|accha|fir|phir|koi|ok|okay|hello|haan|ji|please|plz|zaroor|to)\b/g, " ").replace(/\s+(?:hai|hay|he|hain)\s*$/, "").replace(/^\s*(?:se|ke|ki|ka|ko)\s+/, "").replace(/\s+/g, " ").trim();
      return { k: "remAdd", text: txt, when: w ? w.ms : null, hasTime: !!(w && w.hasTime), daily: daily };
    }
    // --- alarm (system clock app)
    if (/\balarm\b|\bwake me\b|\bmujhe (?:utha|jaga)/.test(s)) {
      if (/\b(?:dikhao|kholo|list|show|batao)\b/.test(s) && !/\d/.test(JA.numWords(s))) return { k: "openApp", sys: "clock", name: "clock" };
      var aw = JA.parseWhen(s, ctx.now);
      if (!aw || !aw.hasTime) return { k: "alarmAsk" };
      var ad = new Date(aw.ms);
      return { k: "alarm", h: ad.getHours(), m: ad.getMinutes(), ms: aw.ms };
    }
    // --- task list / add
    if (/\b(?:mere|apne|sab|saare|aaj ke|pending|baqi)\s+tasks?\b|\btasks?\s+(?:batao|dikhao|list|kitne)\b|\b(?:my|show(?: me)?(?: my)?|list(?: my)?|what are my)\s+tasks?\b|\bto ?do list\b/.test(s) && !/\b(?:add|lagao|banao|likho)\b/.test(s)) return { k: "taskList" };
    m = s.match(/^(.+?)\s+(?:ka|ki|ko)\s+task\s+(?:add karo|add|banao|lagao|likho|karo)$/) ||
        s.match(/^(?:task|to ?do)\s*(?:add karo|add|banao|lagao|likho|karo)?\s*[:\-]?\s+(.+)$/) ||
        s.match(/\b(?:task\s*(?:add karo|add|banao|lagao|likho)|add (?:a |new )?task(?: to)?|new task|create (?:a )?task|kal ka task|aaj ka task|to ?do mein (?:add|likho))\s+(.+)$/) ||
        s.match(/^(.+?)\s+(?:ka|ki|ko)\s+task\s+(?:add karo|add|banao|lagao|likho|karo)$/) ||
        s.match(/^(.+?)\s+(?:task\s+(?:list\s+)?(?:mein|me)\s+(?:add|likho|daal do|dalo))$/) ||
        s.match(/^add\s+(.+?)\s+to\s+(?:my\s+)?(?:tasks?|to ?do(?: list)?)$/);
    if (m) {
      var tt = m[1].replace(/^(?:for tomorrow|tomorrow|kal)\s+/, "").replace(/\s+(?:karo|add)$/, "").trim();
      var due = /\b(?:kal ka task|for tomorrow|tomorrow)\b/.test(s) ? "tomorrow" : (/\baaj ka task|\btoday\b/.test(s) ? "today" : "");
      if (tt) return { k: "taskAdd", text: tt, due: due };
    }
    // --- reminder list
    if (/\b(?:mere|my|sab|aaj ke|list)\s+reminders?\b|\breminders?\s+(?:batao|dikhao|list|kitne)\b/.test(s)) return { k: "remList" };
    // --- note
    m = s.match(/\b(?:note\s*(?:likho|banao|karo|add karo|add|save karo)|note kar lo|write (?:a )?note|take (?:a )?note|make (?:a )?note|note down)\s*[:\-]?\s+(.+)$/) || s.match(/^note\s*[:\-]\s*(.+)$/);
    if (m) return { k: "noteAdd", text: m[1].trim() };
    // --- weather
    if (/\b(?:mausam|weather|temperature|garmi|sardi|barish|rain|forecast)\b/.test(s)) return { k: "weather" };
    // --- battery
    if (/\bbattery\b|\bcharging\b|\bcharge kitna\b/.test(s)) return { k: "battery" };
    // --- date / time
    if (/\b(?:aaj (?:kya |ki )?tareekh|tareekh kya|date kya|what is (?:the )?date|today'?s date|aaj kaun sa din|kaunsa din|what day is it)\b/.test(s)) return { k: "date" };
    if (/\b(?:time kya hai|kitne baje(?: hain| hai)?|what is the time|what time is it|time batao|waqt kya hai|waqt batao|abhi kya time|current time)\b/.test(s) || s === "time" || s === "waqt") return { k: "time" };
    // --- volume
    if (/\b(?:volume|awaz|sound)\b/.test(s)) {
      var vp = s.match(/(\d{1,3})\s*(?:percent|%|fisad)/);
      if (vp) return { k: "volSet", pct: Math.min(100, +vp[1]) };
      if (/\b(?:full|max|maximum|poori|puri|sab se zyada)\b/.test(s)) return { k: "volSet", pct: 100 };
      if (/\b(?:aadhi|adhi|half|darmiyani)\b/.test(s)) return { k: "volSet", pct: 50 };
      if (/\b(?:unmute|wapas|kholo|on karo|chalu)\b/.test(s)) return { k: "volUnmute" };
      if (/\b(?:mute|band|off|khamosh|zero)\b/.test(s)) return { k: "volMute" };
      if (/\b(?:kam|down|lower|halki|dheemi|decrease|reduce)\b/.test(s)) return { k: "volDown" };
      if (/\b(?:zyada|tez|up|barhao|increase|raise|louder|ooncha|unchi)\b/.test(s)) return { k: "volUp" };
    }
    if (/\b(?:silent karo|silent|khamosh karo|mute karo|mute)\b/.test(s)) return { k: "volMute" };
    // --- whatsapp / sms message to contact
    m = s.match(/^(.+?)\s+ko\s+whatsapp\s+(?:(?:message|msg|mesg|massage)\s+)?(?:(?:karo|bhejo|kar do|bhej do|likho)\s+)?(.+)$/) || s.match(/^whatsapp\s+(.+?)\s+(?:ko|par|to)\s+(.+)$/) || s.match(/^(?:send\s+)?(?:a\s+)?whatsapp\s+(?:message\s+)?to\s+(.+?)\s+(?:saying|that)?\s*(.+)$/);
    if (m) { var wm = m[2].replace(/^(?:karo|bhejo|kar do|bhej do)\b\s*/, "").replace(/^(?:ke|ki|keh|kay|that|saying)\s+/, "").trim(); if (/^(?:karo|bhejo|kar do|message|msg)$/.test(wm)) wm = ""; return { k: "whatsapp", target: m[1].trim(), msg: wm }; }
    m = s.match(/^(.+?)\s+ko\s+(?:sms|message|msg)\s*$/) ? [s, s.match(/^(.+?)\s+ko/)[1], ""] : null;
    if (m) return { k: "sms", target: m[1].trim(), msg: "" };
    m = s.match(/^(.+?)\s+ko\s+(?:sms|message|msg)\s+(?:(?:karo|bhejo|kar do)\s*)?(.*)$/) || s.match(/^(?:send\s+)?(?:an?\s+)?(?:sms|text|message)\s+to\s+(.+?)\s+(?:saying|that)?\s*(.+)$/) || s.match(/^sms\s+(.+?)\s+(.+)$/);
    if (m) return { k: "sms", target: m[1].trim(), msg: m[2].replace(/^(?:karo|bhejo)\s*/, "").replace(/^(?:ke|ki|keh|that|saying)\s+/, "").trim() };
    // --- call
    m = s.match(/^(.+?)\s+ko\s+(?:call|phone|fon)\s*(?:karo|lagao|milao|kar)?$/) || s.match(/^(?:call|phone|dial|ring)\s+(?:karo\s+)?(?:to\s+)?(.+)$/) || s.match(/^(.+?)\s+(?:ko\s+)?call\s+(?:karo|lagao|milao)$/) || s.match(/^call\s*karo\s+(.+)$/);
    if (m) { var tg = m[1].replace(/\s+ko$/, "").trim(); if (tg && !/^(?:band|end|khatam)/.test(tg)) return { k: "call", target: tg }; }
    if (/^(?:call|phone|dialer)\s*(?:kholo|karo)?$/.test(s)) return { k: "openApp", sys: "dialer", name: "phone" };
    // --- email
    if (/\b(?:email|e-?mail|mail)\s*(?:karo|bhejo|likho|kholo|compose)\b|\b(?:send|write|compose)\s+(?:an?\s+)?e-?mail\b/.test(s)) return { k: "email" };
    // --- searches
    m = s.match(/^youtube\s+(?:par|pe|on)?\s*(.+?)\s+(?:search karo|search|chalao|lagao|dhoondo|dikhao)$/) || s.match(/^(?:search|play|find)\s+(.+?)\s+(?:on|par)\s+youtube$/) || s.match(/^(.+?)\s+youtube\s+(?:par|pe)\s+(?:search karo|chalao|lagao|dikhao)$/);
    if (m) return { k: "ytSearch", q: m[1].trim() };
    m = s.match(/^play\s*store\s+(?:par|pe|on)?\s*(.+?)\s+(?:search karo|search|dhoondo)$/) || s.match(/^(?:search|find)\s+(.+?)\s+(?:on|par|pe)\s+play\s*store$/);
    if (m) return { k: "psSearch", q: m[1].trim() };
    m = s.match(/^(.+?)\s+(?:google karo|google par search karo|search karo|dhoondo|talash karo)$/) || s.match(/^(?:google|search(?: for)?|look up)\s+(.+)$/);
    if (m && !/^(?:youtube|play store)$/.test(m[1])) return { k: "gSearch", q: m[1].trim() };
    // --- navigation / maps
    if (/\b(?:ghar ka rasta|ghar jana hai|navigate home|take me home|directions? home|route home)\b/.test(s)) return { k: "navHome" };
    m = s.match(/^(?:navigate to|directions? to|take me to|route to|rasta to)\s+(.+)$/) || s.match(/^(.+?)\s+(?:ka|ki|ke)\s+rasta(?:\s+(?:dikhao|batao|kholo))?$/) || s.match(/^(.+?)\s+(?:jana hai|chalna hai)$/);
    if (m) return { k: "navTo", q: m[1].trim() };
    m = s.match(/^(.+?)\s+kahan hai$/) || s.match(/^(?:where is|find)\s+(.+?)(?:\s+on (?:the )?map)?$/) || s.match(/^(?:maps?|naqsha)\s+(?:par|pe|mein|me)\s+(.+?)\s+(?:dikhao|dhoondo|search karo)$/) || s.match(/^(?:show|find)\s+(.+?)\s+on\s+(?:the\s+)?maps?$/) || s.match(/^(?:nearby|qareeb(?:i)?)\s+(.+)$/);
    if (m) return { k: "mapSearch", q: m[1].trim() };
    // --- camera
    if (/\b(?:photo|selfie|picture|pic)\s*(?:lo|khencho|kheencho|lena|nikalo)\b|\btake (?:a )?(?:photo|selfie|picture|pic)\b/.test(s)) return { k: "photo" };
    // --- open app / tab
    // v2.1.5: "<known app> on karo / chalu karo / chala do / start" -> open that app (device rules above already handled wifi/torch/etc.)
    m = s.match(/^(.+?)\s+(?:jalao|chalu(?:\s+karo)?|on|start(?:\s+karo)?)$/) || s.match(/^(?:turn on|switch on)\s+(.+)$/);
    if (m) {
      var nmo = m[1].replace(/\b(?:app|application|ko|mera|meri|mere)\b/g, "").replace(/\s+/g, " ").trim();
      var ako = appKey(nmo);
      if (nmo && (ako.pkg || (ako.sys && ako.sys !== "settings"))) { ako.k = "openApp"; return ako; }
    }
    m = s.match(/^(?:open|launch|start|run|kholo|chalao)\s+(.+)$/) || s.match(/^(.+?)\s+(?:kholo|chalao|open karo|open|start karo|launch karo|start)$/);
    if (m) {
      var nm = m[1].replace(/\b(?:app|application|ko)\b/g, "").replace(/\s+/g, " ").trim();
      if (nm) {
        if (/^(?:my |mere |apne )?(tasks?|goals|reminders?|notes|guide|ai chat|memory)(?: tab)?$/.test(nm)) { var tb = nm.replace(/^(?:my |mere |apne )/, "").replace(/ tab$/, ""); return { k: "openTab", tab: JA.TABS[tb] || "s-home" }; }
        var tk = nm.replace(/^(?:my |mere |apne )/, "").replace(/ (?:tab|counter|register|log)$/, "");
        if (JA.TABS[tk]) return { k: "openTab", tab: JA.TABS[tk] };
        var ak = appKey(nm); ak.k = "openApp"; return ak;
      }
    }
    // --- currency
    var cm2 = s.match(/(\d+(?:\.\d+)?)\s*(dollars?|usd|euros?|eur|pounds?|gbp|dirhams?|aed|riyals?|reyals?|sar|rupees?|rupay|rupaye|rupaiye|rupaya|pkr|rs)\b/);
    if (cm2 && /\b(?:kitne|kitna|how much|in|to|convert|mein|me|=)\b|\bkitne\b/.test(s)) {
      var C = { rupay: "PKR", rupaye: "PKR", rupaiye: "PKR", rupaya: "PKR", dollar: "USD", usd: "USD", euro: "EUR", eur: "EUR", pound: "GBP", gbp: "GBP", dirham: "AED", aed: "AED", riyal: "SAR", reyal: "SAR", sar: "SAR", rupee: "PKR", pkr: "PKR", rs: "PKR" };
      var key = function (w) { if (C[w]) return C[w]; w = w.replace(/s$/, ""); return C[w] || C[w + "s"] || "PKR"; };
      var from = key(cm2[2]); var rest = s.slice(s.indexOf(cm2[0]) + cm2[0].length);
      var tm2 = rest.match(/\b(dollars?|usd|euros?|eur|pounds?|gbp|dirhams?|aed|riyals?|reyals?|sar|rupees?|rupay|rupaye|rupaiye|rupaya|pkr)\b/);
      return { k: "currency", amt: parseFloat(cm2[1]), from: from, to: tm2 ? key(tm2[1]) : (from === "PKR" ? "USD" : "PKR") };
    }
    // --- calculator
    if (/\b(?:calculate|kitna hota hai|kitne hote hain|hisab|jama|zarb|taqseem|plus|minus|multiply|divided|times)\b/.test(s) || /^[\d\s+\-*/x×÷%.()]+$/.test(s)) {
      var r = JA.calc(s); if (r !== null) return { k: "calc", result: r };
    }
    return null;
  };

  /* safe calculator (no eval) */
  JA.calc = function (raw) {
    var e = " " + JA.numWords(String(raw).toLowerCase()) + " ";
    e = e.replace(/calculate|hisab|kitna hota hai|kitne hote hain|kitna|kitne|brabar|barabar|equals?|what is|hai|karo/g, " ");
    e = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/(\d)\s*x\s*(\d)/g, "$1*$2").replace(/\btimes\b/g, "*");
    e = e.replace(/\b(?:jama|plus|aur|and)\b/g, "+").replace(/\b(?:tafreeq|minus|manfi)\b/g, "-").replace(/\b(?:zarb|guna|multiply|multiplied by|into)\b/g, "*").replace(/\b(?:taqseem|divide|divided by|taqsim|by)\b/g, "/");
    e = e.replace(/\s*(?:percent|fisad|%)\s*(?:of|ka)?\s*/g, "/100*").replace(/\*\s*$/, "");
    e = e.replace(/[^0-9+\-*/().\s]/g, "").trim();
    if (!e || !/[0-9]/.test(e) || !/[+\-*/]/.test(e.replace(/^\s*-/, ""))) return null;
    try {
      var toks = e.match(/\d+\.?\d*|[+\-*/()]/g); if (!toks) return null;
      var out = [], ops = [], prec = { "+": 1, "-": 1, "*": 2, "/": 2 }, prev = null;
      var apply = function () { var op = ops.pop(), b = out.pop(), a = out.pop(); if (a == null || b == null) throw 0; out.push(op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b); };
      for (var i = 0; i < toks.length; i++) {
        var tk = toks[i];
        if (/^\d/.test(tk)) out.push(parseFloat(tk));
        else if (tk === "(") ops.push(tk);
        else if (tk === ")") { while (ops.length && ops[ops.length - 1] !== "(") apply(); ops.pop(); }
        else { if ((tk === "-" || tk === "+") && (prev == null || prev === "(" || "+-*/".indexOf(prev) >= 0)) out.push(0);
          while (ops.length && ops[ops.length - 1] !== "(" && prec[ops[ops.length - 1]] >= prec[tk]) apply(); ops.push(tk); }
        prev = tk;
      }
      while (ops.length) apply();
      if (out.length !== 1 || !isFinite(out[0])) return null;
      return String(Math.round(out[0] * 1e10) / 1e10);
    } catch (_) { return null; }
  };

  /* ================= prayer times (offline astronomical calculation) ================= */
  var DR = Math.PI / 180;
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
  function dsin(d) { return Math.sin(d * DR); } function dcos(d) { return Math.cos(d * DR); } function dtan(d) { return Math.tan(d * DR); }
  function darcsin(x) { return Math.asin(x) / DR; } function darccos(x) { return Math.acos(x) / DR; } function darctan2(y, x) { return Math.atan2(y, x) / DR; } function darccot(x) { return Math.atan(1 / x) / DR; }
  function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12; } var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }
  function sunPos(jd) {
    var D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    var RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15, eqt = q / 15 - fix(RA, 24), decl = darcsin(dsin(e) * dsin(L));
    return { decl: decl, eqt: eqt };
  }
  JA.METHODS = {
    karachi: { name: "Univ. of Islamic Sciences, Karachi", fajr: 18, isha: 18 },
    mwl: { name: "Muslim World League", fajr: 18, isha: 17 },
    isna: { name: "ISNA (North America)", fajr: 15, isha: 15 },
    egypt: { name: "Egyptian Authority", fajr: 19.5, isha: 17.5 },
    makkah: { name: "Umm al-Qura, Makkah", fajr: 18.5, ishaMin: 90 },
    tehran: { name: "Tehran", fajr: 17.7, isha: 14, maghribAngle: 4.5 },
    gulf: { name: "Gulf region", fajr: 19.5, ishaMin: 90 }
  };
  // opts: {lat, lng, method:"karachi", asr:"hanafi"|"shafi", adj:{fajr:0,...}}; date: Date (local calendar day)
  // returns {fajr,sunrise,dhuhr,asr,maghrib,isha} as Date objects (device local time)
  JA.prayerTimes = function (date, opts) {
    var lat = +opts.lat, lng = +opts.lng; var M = JA.METHODS[opts.method] || JA.METHODS.karachi;
    var asrF = opts.asr === "shafi" ? 1 : 2;
    var y = date.getFullYear(), mo = date.getMonth() + 1, d = date.getDate();
    var tz = -new Date(y, mo - 1, d, 12, 0, 0).getTimezoneOffset() / 60;
    var jd = julian(y, mo, d) - lng / (15 * 24);
    function midDay(t) { return fix(12 - sunPos(jd + t).eqt, 24); }
    function angleTime(angle, t, ccw) {
      var dec = sunPos(jd + t).decl, noon = midDay(t);
      var T = darccos((-dsin(angle) - dsin(dec) * dsin(lat)) / (dcos(dec) * dcos(lat))) / 15;
      return noon + (ccw ? -T : T);
    }
    function asrTime(f, t) { var dec = sunPos(jd + t).decl; var a = -darccot(f + dtan(Math.abs(lat - dec))); return angleTime(a, t); }
    var tm = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    for (var it = 0; it < 2; it++) {
      var p = {}; for (var k in tm) p[k] = tm[k] / 24;
      tm = {
        fajr: angleTime(M.fajr, p.fajr, true), sunrise: angleTime(0.833, p.sunrise, true), dhuhr: midDay(p.dhuhr),
        asr: asrTime(asrF, p.asr), sunset: angleTime(0.833, p.sunset), maghrib: M.maghribAngle ? angleTime(M.maghribAngle, p.maghrib) : angleTime(0.833, p.maghrib),
        isha: M.ishaMin ? 0 : angleTime(M.isha, p.isha)
      };
    }
    for (var k2 in tm) tm[k2] += tz - lng / 15;
    if (M.ishaMin) tm.isha = tm.maghrib + M.ishaMin / 60;
    // high-latitude safety (angle-based night portion)
    var night = 24 - (tm.sunset - tm.sunrise);
    if (isNaN(tm.fajr) || (tm.sunrise - tm.fajr) > (M.fajr / 60) * night) tm.fajr = tm.sunrise - (M.fajr / 60) * night;
    if (!M.ishaMin && (isNaN(tm.isha) || (tm.isha - tm.sunset) > (M.isha / 60) * night)) tm.isha = tm.sunset + (M.isha / 60) * night;
    var adj = opts.adj || {};
    var out = {};
    ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].forEach(function (n) {
      var h = tm[n] + (+(adj[n] || 0)) / 60;
      var mins = Math.round(h * 60); // round to nearest minute
      var dt = new Date(y, mo - 1, d, 0, 0, 0, 0); dt.setMinutes(mins);
      out[n] = dt;
    });
    return out;
  };
  JA.PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  JA.PNAME = { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
  JA.PALIAS = { fajr: "fajr", zuhr: "dhuhr", zohar: "dhuhr", dhuhr: "dhuhr", asr: "asr", maghrib: "maghrib", isha: "isha", esha: "isha" };
  // next prayer from now: {key, at:Date}
  JA.nextPrayer = function (opts, nowMs) {
    var now = new Date(nowMs || Date.now());
    for (var dd = 0; dd < 2; dd++) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dd);
      var pt = JA.prayerTimes(day, opts);
      for (var i = 0; i < JA.PRAYERS.length; i++) { var k = JA.PRAYERS[i]; if (pt[k].getTime() > now.getTime()) return { key: k, at: pt[k] }; }
    }
    return null;
  };
  // offline city table (lat, lng) — used when the geocoder is unreachable
  JA.CITIES = {
    multan: [30.1575, 71.5249], lahore: [31.5204, 74.3587], karachi: [24.8607, 67.0011], islamabad: [33.6844, 73.0479], rawalpindi: [33.5651, 73.0169],
    faisalabad: [31.4504, 73.135], peshawar: [34.0151, 71.5249], quetta: [30.1798, 66.975], hyderabad: [25.396, 68.3578], bahawalpur: [29.3956, 71.6836],
    sialkot: [32.4945, 74.5229], gujranwala: [32.1877, 74.1945], sargodha: [32.0836, 72.6711], "dera ghazi khan": [30.0561, 70.6348], "dg khan": [30.0561, 70.6348],
    sukkur: [27.7052, 68.8574], "rahim yar khan": [28.4202, 70.2952], sahiwal: [30.6682, 73.1114], okara: [30.8138, 73.4534], vehari: [30.0452, 72.3489],
    khanewal: [30.3017, 71.9321], lodhran: [29.5339, 71.6324], shujabad: [29.8803, 71.2952], "muzaffargarh": [30.0736, 71.1805], jhang: [31.2681, 72.3181],
    abbottabad: [34.1688, 73.2215], mardan: [34.2012, 72.0397], "mirpur": [33.1484, 73.7518], gujrat: [32.5731, 74.0789], kasur: [31.1187, 74.4507],
    makkah: [21.3891, 39.8579], madinah: [24.5247, 39.5692], riyadh: [24.7136, 46.6753], jeddah: [21.4858, 39.1925], dubai: [25.2048, 55.2708], "abu dhabi": [24.4539, 54.3773],
    doha: [25.2854, 51.531], london: [51.5072, -0.1276]
  };


  /* ================= v2.0.1: language detection ================= */
  var RU_W = /\b(hai|hay|hain|hy|he|ka|ki|ke|ko|mein|mai|main|aap|ap|mera|meri|mere|kal|aaj|baje|bje|bjy|kya|kia|kar|karo|krna|nahi|nai|kab|kaise|kaisa|yaad|batao|btao|kholo|tum|hun|hoon|ho|raha|rahi|sath|saath|wala|wali|dena|jana|jaana|lena|acha|achha|theek|thik|bhai|sahab|dawai|abhi|phir|lekin|aur|se|par|pe|bhi|sirf|bohat|bahut|kuch|koi|kaun|kahan|kyun|banao|chahiye|sakte|sakta|hoga|tha|thi)\b/g;
  var EN_W = /\b(the|is|are|am|i|you|my|what|have|has|at|to|for|please|can|will|of|and|in|on|it|this|that|with|your|was|be|do|does|how|when|where|who|why|tell|show|set|make|an|a)\b/g;
  JA.detectLang = function (t) {
    t = String(t || "");
    if (/[\u0900-\u097F]/.test(t)) return "hi";
    if (/[\u0600-\u06FF]/.test(t)) return /[ٹڈڑںےۓہھگکپچژیۃ]/.test(t) ? "ur" : "ar";
    var l = t.toLowerCase();
    var ru = (l.match(RU_W) || []).length, en = (l.match(EN_W) || []).length;
    return ru > en ? "ru" : (ru && ru === en ? "ru" : "en");
  };
  /* locale for speech by script of the text that will be spoken */
  JA.ttsLocale = function (t) {
    t = String(t || "");
    if (/[\u0900-\u097F]/.test(t)) return "hi-IN";
    if (/[\u0600-\u06FF]/.test(t)) return /[ٹڈڑںےۓہھگکپچژیۃ]/.test(t) ? "ur-PK" : "ar-SA";
    return "en-IN";
  };

  /* ================= v2.0.1: smart event detection ================= */
  var PRE = [
    // Hindi (Devanagari)
    [/मीटिंग/g, " meeting "], [/बैठक/g, " meeting "], [/डॉक्टर|डाक्टर/g, " doctor "], [/इंटरव्यू/g, " interview "], [/क्लास/g, " class "], [/परीक्षा|एग्जाम/g, " exam "],
    [/शादी/g, " shaadi "], [/पार्टी/g, " party "], [/बजे/g, " baje "], [/कल/g, " kal "], [/आज/g, " aaj "], [/परसों/g, " parson "], [/सुबह/g, " subah "], [/शाम/g, " shaam "],
    [/रात/g, " raat "], [/दोपहर/g, " dopahar "], [/है|हैं/g, " hai "], [/जाना/g, " jana "], [/को/g, " ko "], [/के पास/g, " ke paas "], [/साढ़े/g, " saade "],
    [/[०-९]/g, function (d) { return String(d.charCodeAt(0) - 0x966); }],
    // Arabic
    [/اجتماع/g, " meeting "], [/موعد/g, " appointment "], [/الطبيب|طبيب/g, " doctor "], [/مقابلة/g, " interview "], [/حفلة/g, " party "], [/زفاف|عرس/g, " wedding "],
    [/الساعة/g, " at "], [/غدا|غداً/g, " tomorrow "], [/اليوم/g, " today "], [/مساء|المساء/g, " evening "], [/صباحا|صباحاً|الصباح/g, " morning "], [/ليلا|الليل/g, " night "],
    // Urdu script extras
    [/میٹنگ|میٹینگ/g, " meeting "], [/ملاقات/g, " mulaqat "], [/ڈاکٹر/g, " doctor "], [/شادی/g, " shaadi "], [/کلاس/g, " class "], [/امتحان/g, " exam "], [/پیپر/g, " paper "],
    [/انٹرویو/g, " interview "], [/دعوت/g, " dawat "], [/پارٹی/g, " party "], [/جانا/g, " jana "], [/ہسپتال/g, " hospital "], [/اپائنٹمنٹ/g, " appointment "], [/پاس/g, " paas "]
  ];
  var EVK = [
    [/\b(?:zoom|webinar|online meeting|google meet)\b/, "Online meeting"],
    [/\b(?:meeting|meetin|metting|meating|mting|mulaqat|mulakat|milna|milne)\b/, "Meeting"],
    [/\b(?:interview)\b/, "Interview"],
    [/\b(?:appointment|appoinment|apointment)\b/, "Appointment"],
    [/\b(?:doctor|docter|dr|hospital|clinic|checkup|check up)\b/, "Doctor appointment"],
    [/\b(?:class|lecture|tuition|tution)\b/, "Class"],
    [/\b(?:exam|paper|test)\b/, "Exam"],
    [/\b(?:flight)\b/, "Flight"], [/\b(?:train)\b/, "Train"],
    [/\b(?:wedding|shaadi|shadi|barat|baraat|nikah|walima|mehndi)\b/, "Wedding"],
    [/\b(?:party|birthday party)\b/, "Party"], [/\b(?:dawat|dinner|lunch)\b/, "Dawat"],
    [/\b(?:court|hearing|peshi)\b/, "Court hearing"], [/\b(?:presentation)\b/, "Presentation"],
    [/\b(?:function|event|program|programme|mehfil|jalsa)\b/, "Event"],
    [/\b(?:visit)\b/, "Visit"]
  ];
  var DAYPART = /\b(?:am|pm|a\.m|p\.m|subah|morning|savere|raat|night|shaam|evening|dopahar|noon|afternoon|tonight)\b/;
  JA.parseEvent = function (raw, nowMs) {
    var now = nowMs || Date.now(), t = String(raw || "");
    if (!t.trim()) return null;
    var lang = JA.detectLang(t);
    var x = t;
    for (var i = 0; i < PRE.length; i++) x = x.replace(PRE[i][0], PRE[i][1]);
    var s = JA.norm(x)
      .replace(/\b(?:bjy|bjay|bjey|bje|bajy|bajai|bjai|bajain|bajein)\b/g, " baje ")
      .replace(/\b(\d{1,2})\s*(?:o'?clock|oclock)\b/g, "$1 baje")
      .replace(/\s+/g, " ").trim();
    // questions about events are not new events
    if (/\b(?:kab hai|kab he|when is|what time is|kitne baje hai)\b/.test(s) && !/\d/.test(s.replace(/\b(?:kab hai|kab he|when is)\b.*$/, ""))) return null;
    var label = null;
    for (var k = 0; k < EVK.length; k++) if (EVK[k][0].test(s)) { label = EVK[k][1]; break; }
    var going = /\b(?:jana hai|jana he|jaana hai|jana hy|jana|jaana|have to go|need to go|going to)\b/.test(s);
    if (!label && !going) return null;
    if (!label) { var place = s.match(/\b([a-z]+)\s+(?:jana|jaana)\b/); label = place && !/^(?:ko|ne|hai|baje|\d+)$/.test(place[1]) ? cap(place[1]) + " visit" : "Going out"; }
    var w = JA.parseWhen(s, now);
    if (!w || !w.hasTime) return null;
    var ms = w.ms, d = new Date(ms), hasPart = DAYPART.test(s);
    var ambiguous = !hasPart && !w.rel;
    if (ambiguous && d.getHours() >= 1 && d.getHours() <= 6) { ms += 12 * 3600e3; } // "meeting at 2" = 2 PM, not 2 AM
    if (ms <= now) ms += 24 * 3600e3;
    // who with
    var withM = s.match(/\bwith\s+([a-z][a-z ]{1,25}?)(?:\s+(?:at|on|tomorrow|today|kal|aaj)\b|$)/) || s.match(/\b([a-z][a-z]{1,20})\s+(?:ke|ki)\s+(?:sath|saath)\b/) || s.match(/\b([a-z][a-z]{1,20})\s+se\s+(?:milna|mulaqat|meeting)\b/);
    var title = label;
    if (withM && !/^(?:meri|mera|mere|ek|aik|a|an|the|my|ki|ke)$/.test(withM[1].trim())) title += " with " + withM[1].trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    if (label === "Doctor appointment" && /\b(?:dr|doctor)\s+([a-z]{3,15})\b/.test(s)) { var dn = s.match(/\b(?:dr|doctor)\s+([a-z]{3,15})\b/)[1]; if (!/^(?:ke|ki|ka|ko|se|paas|pass|sahab|sahib|appointment|at|on|hai)$/.test(dn)) title = "Doctor appointment (Dr " + cap(dn) + ")"; }
    return { k: "event", title: title, label: label, when: ms, ambiguous: ambiguous, lang: lang, text: t.trim() };
  };
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

  /* ================= v2.0.1: memory + image commands ================= */
  JA.parseMemCmd = function (raw) {
    var t = String(raw || "").trim(), m;
    var u = t.replace(/^(?:hey |ok )?jilan[, ]+/i, "");
    if ((m = u.match(/^(?:please\s+)?remember(?:\s+that|\s+this)?\s*[:,-]?\s+(.{3,})$/i))) return { k: "memAdd", text: m[1].trim() };
    if ((m = u.match(/^(?:ye|yeh|ye baat|yeh baat)?\s*yaad\s*rakh(?:o|na|ein|en|iye|lo)\s*(?:ke|ki|k|keh)?\s*[:,-]?\s+(.{3,})$/i))) return { k: "memAdd", text: m[1].trim() };
    if ((m = u.match(/^(.{3,}?)\s*[,-]?\s*(?:ye|yeh)?\s*yaad\s*rakh(?:o|na|ein|en|iye|lo)$/i))) return { k: "memAdd", text: m[1].trim() };
    if ((m = u.match(/^یاد\s*رکھ(?:و|نا|یں|یے|لو)\s*(?:کہ|کے)?\s*(.{3,})$/))) return { k: "memAdd", text: m[1].trim() };
    if ((m = u.match(/^(.{3,}?)\s*یاد\s*رکھ(?:و|نا|یں|یے|لو)$/))) return { k: "memAdd", text: m[1].trim() };
    if ((m = u.match(/^forget(?:\s+that|\s+about)?\s+(.{2,})$/i))) return { k: "memForget", text: m[1].trim() };
    if ((m = u.match(/^bh?ool\s*ja(?:o|ana|aiye|ayein|ein)\s*(?:ke|ki|k)?\s+(.{2,})$/i))) return { k: "memForget", text: m[1].trim() };
    if ((m = u.match(/^(.{2,}?)\s*(?:wali baat|ki baat|ko)?\s*bh?ool\s*ja(?:o|ana|aiye|ayein|ein)$/i))) return { k: "memForget", text: m[1].trim() };
    if ((m = u.match(/^(.{2,}?)\s*بھول\s*جا(?:ؤ|و|ئیں|یں)$/)) || (m = u.match(/^بھول\s*جا(?:ؤ|و|ئیں|یں)\s+(.{2,})$/))) return { k: "memForget", text: m[1].trim() };
    if (/^(?:what do you (?:remember|know) about me|mere baare (?:mein|me) kya yaad hai|tumhe kya yaad hai|aap ko kya yaad hai)\??$/i.test(u)) return { k: "memList" };
    return null;
  };
  JA.parseImageCmd = function (raw) {
    var t = String(raw || "").trim(), m;
    var u = t.replace(/^(?:hey |ok )?jilan[, ]+/i, "");
    if ((m = u.match(/^(?:please\s+)?(?:create|make|generate|draw|design)\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|photo|pic|drawing|poster|logo|wallpaper)\s+(?:of|for|showing|with)?\s*(.{2,})$/i))) return { k: "imgGen", prompt: m[1].trim() };
    if ((m = u.match(/^(?:ek|aik|1)?\s*(?:tasveer|tasvir|tasweer|image|picture|photo|pic)\s+(?:banao|bana do|banayein|banaen|bnao)\s*[:,-]?\s*(.{2,})$/i))) return { k: "imgGen", prompt: m[1].trim() };
    if ((m = u.match(/^(.{2,}?)\s+(?:ki|ka|ke)\s+(?:ek\s+|aik\s+)?(?:tasveer|tasvir|tasweer|image|picture|photo|pic)\s+(?:banao|bana do|banayein|banaen|bnao)$/i))) return { k: "imgGen", prompt: m[1].trim() };
    if ((m = u.match(/^(.{2,}?)\s*(?:کی|کا)\s*(?:ایک\s*)?تصویر\s*(?:بناؤ|بناو|بنا\s*دو|بنائیں)$/)) || (m = u.match(/^(?:ایک\s*)?تصویر\s*(?:بناؤ|بناو|بنا\s*دو|بنائیں)\s*(.{2,})$/))) return { k: "imgGen", prompt: m[1].trim() };
    if ((m = u.match(/^(.{2,}?)\s+(?:की|का)\s+(?:एक\s+)?(?:तस्वीर|फोटो|चित्र)\s+(?:बनाओ|बना दो)$/))) return { k: "imgGen", prompt: m[1].trim() };
    if (/^(?:create|make|generate)\s+(?:an?\s+)?(?:image|picture)$|^(?:ek\s+)?(?:tasveer|tasvir)\s+banao$/i.test(u)) return { k: "imgGen", prompt: "" };
    if ((m = u.match(/^(?:please\s+)?draw\s+(?:me\s+)?(.{3,})$/i))) return { k: "imgGen", prompt: m[1].trim() };
    // v2.1.4: noun + verb in any order, incl. questions ("kya tum mere liye ek picture create kar sakte ho")
    var NOUN = /(?:^|[^a-z])(?:tasveer|tasvir|tasweer|tasveeren|picture|pictures|pic|photo|image|images|drawing|poster|logo|wallpaper)(?![a-z])|تصویر|تصاویر|پکچر|فوٹو|امیج|तस्वीर|फोटो|चित्र/i;
    var VERB = /(?:^|[^a-z])(?:bana|banao|banado|banaa|banayein|banaen|banaiye|banaye|bnao|bna|create|generate|draw|design|make)(?![a-z])|بنا|बना/i;
    if (NOUN.test(u) && VERB.test(u) && !/\b(?:dikhao|show|send|bhejo|edit|delete|size|kaise banate|how to make an app)\b/i.test(u)) {
      var pr = (" " + u + " ").replace(/[?؟!.,]/g, " ")
        .replace(/\b(?:kya|kia|tum|ap|aap|mere|meri|mera|liye|lie|mujhe|muje|ek|aik|one|kar|kr|karo|sakte|sakti|sakta|skte|ho|hain|hai|please|plz|can|could|would|you|u|for|me|my|a|an|the|of|ki|ka|ke|ko|do|dein|de|bana|banao|banado|banaa|banayein|banaen|banaiye|banaye|bnao|bna|create|generate|draw|design|make|tasveer|tasvir|tasweer|tasveeren|picture|pictures|pic|photo|image|images|jilan|hey|ok)\b/gi, " ")
        .replace(/(?:کیا|تم|آپ|میرے|لیے|ایک|کر|سکتے|ہو|ہیں|کی|کا|کے|بنا|بناؤ|بناو|دو|دیں|تصویر|پکچر|فوٹو)/g, " ")
        .replace(/\s+/g, " ").trim();
      return { k: "imgGen", prompt: pr.length >= 3 ? pr : "" };
    }
    return null;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = JA; else root.JA = JA;
})(this);
