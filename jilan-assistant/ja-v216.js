/* ===== Jilan Assistant v2.1.4 web: Urdu voice, screen-on during long jobs, Report =====
 * 1) Phone has no Urdu voice → Urdu-script text is turned into Hindi letters (Devanagari) and read
 *    by the phone's Hindi voice, which sounds like natural Urdu. Roman Urdu is read by the Hindi
 *    voice too (the English voice mangles it). If neither voice exists → Gemini natural voice if the
 *    key allows, else the old English fallback.
 * 2) Screen stays on while a picture / picture video is being made or voice chat is on.
 * 3) "⚑ Report" under every AI reply and image → Offensive / Wrong / Other → e-mail to the developer.
 */
(function () {
  const UD = {"SPECIAL":{"نماز":"नमाज़","وقت":"वक़्त","جیلان":"Jeelan","جگایا":"जगाया","ابو":"अब्बू","امی":"अम्मी","بیٹا":"बेटा","بیٹی":"बेटी","اللہ":"अल्लाह","رسول":"रसूल","صلی":"सल्ला","علیہ":"अलैहि","وسلم":"वसल्लम","دین":"दीन","ستون":"सुतून","وضو":"वुज़ू","فجر":"फ़ज्र","صبح":"सुबह","حدیث":"हदीस","قرآن":"क़ुरआन","دعا":"दुआ","ایمان":"ईमान","اسلام":"इस्लाम","مسلمان":"मुसलमान","جنت":"जन्नत","نبی":"नबी","صحابہ":"सहाबा","سلام":"सलाम","بسم":"बिस्मिल्लाह","شکریہ":"शुक्रिया","اچھا":"अच्छा","اچھی":"अच्छी","اچھے":"अच्छे","ہم":"हम","تم":"तुम","اس":"इस","ان":"इन","اگر":"अगर","لیکن":"लेकिन","پھر":"फिर","ساتھ":"साथ","کر":"कर","کریں":"करें","کرتے":"करते","کرتا":"करता","ہو":"हो","گیا":"गया","گئی":"गई","گئے":"गए","تھا":"था","تھی":"थी","تھے":"थे","ہوتا":"होता","ہوتی":"होती","ہوتے":"होते","سکتے":"सकते","سکتا":"सकता","سکتی":"सकती","اپنے":"अपने","اپنی":"अपनी","اپنا":"अपना","کسی":"किसी","کچھ":"कुछ","سب":"सब","یہاں":"यहाँ","وہاں":"वहाँ","کیسے":"कैसे","کہ":"कि","کہا":"कहा","دیکھیں":"देखें","فون":"फ़ोन","موبائل":"मोबाइल","ایپ":"ऐप","سیٹنگز":"सेटिंग्ज़","سیٹنگ":"सेटिंग","انٹرنیٹ":"इंटरनेट","کمپیوٹر":"कंप्यूटर","کوڈ":"कोड","ویب":"वेब","سائٹ":"साइट","قیمت":"क़ीमत","روپے":"रुपये","معیار":"मेयार","خوبصورت":"ख़ूबसूरत","آرڈر":"ऑर्डर","واٹس":"वॉट्स","ایپ،":"ऐप,","کتاب":"किताब","صفحہ":"सफ़्हा","عقیدہ":"अक़ीदा","ختم":"ख़त्म","نبوت":"नुबुव्वत","حضرت":"हज़रत","علم":"इल्म","عمل":"अमल","الٹراساؤنڈ":"अल्ट्रासाउंड","مریض":"मरीज़","ڈاکٹر":"डॉक्टर","بیماری":"बीमारी","علاج":"इलाज","مشورہ":"मशवरा","ہمیشہ":"हमेशा","آج":"आज","کل":"कल","دن":"दिन","رات":"रात","زندگی":"ज़िंदगी","دل":"दिल","خوش":"ख़ुश","یا":"या","ایسے":"ऐसे","ایسا":"ऐसा","ایسی":"ऐसी","پہلے":"पहले","بعد":"बाद","ہمارے":"हमारे","ہماری":"हमारी","ہمارا":"हमारा","آپکا":"आपका","میں":"में","ہے":"है","یہ":"यह","وہ":"वह","نہیں":"नहीं","کیا":"क्या","ہیں":"हैं","ہوں":"हूँ","کا":"का","کی":"की","کے":"के","کو":"को","سے":"से","پر":"पर","میری":"मेरी","میرا":"मेरा","آپ":"आप","اور":"और","بھی":"भी","تو":"तो","جو":"जो","جب":"जब","اب":"अब","السلام":"अस्सलाम","علیکم":"अलैकुम","علی":"अली","وٹامن":"विटामिन","کیوں":"क्यों","بہت":"बहुत","ضروری":"ज़रूरी","دوا":"दवा","استعمال":"इस्तेमाल","آرنیکا":"आर्निका","مونٹانا":"मोंटाना","نکس":"नक्स","وومیکا":"वोमिका","او":"ओ","آر":"आर","ایس":"एस","چھینک":"छींक","دودھ":"दूध","اجوائن":"अजवाइन","قہوہ":"क़हवा","قہوے":"क़हवे","گیس":"गैस","نسخہ":"नुस्ख़ा","کھانسی":"खांसी","کھیل":"खेल","کود":"कूद","ایک":"एक","نمبر":"नंबर","ٹوٹ":"टूट","ری":"री","سیٹ":"सेट","کانٹیکٹس":"कॉन्टैक्ट्स","کانٹیکٹ":"कॉन्टैक्ट","فوٹوز":"फ़ोटोज़","فوٹو":"फ़ोटो","بیک":"बैक","اپ":"अप","آن":"ऑन","آف":"ऑफ़","گوگل":"गूगल","اکاؤنٹ":"अकाउंट","محفوظ":"महफ़ूज़","سسٹم":"सिस्टम","ٹیپ":"टैप","ناؤ":"नाउ","دفعہ":"दफ़ा","وائی":"वाई","فائی":"फ़ाई","نئے":"नए","نیا":"नया","نئی":"नई","لگائیں":"लगाएं","ایپس":"ऐप्स","بہتر":"बेहतर","جائے":"जाए","جائیں":"जाएं","آئے":"आए","چاہیے":"चाहिए","لیے":"लिए","آپشن":"ऑप्शन","بٹن":"बटन","اسکرین":"स्क्रीन","سکرین":"स्क्रीन","پاس":"पास","ورڈ":"वर्ड","پاسورڈ":"पासवर्ड","ڈاؤن":"डाउन","لوڈ":"लोड","اپڈیٹ":"अपडेट","ڈیٹ":"डेट","بیٹری":"बैटरी","چارج":"चार्ज","چارجنگ":"चार्जिंग","کیمرہ":"कैमरा","مائیک":"माइक","مائیکروفون":"माइक्रोफ़ोन","لوکیشن":"लोकेशन","پرمیشن":"परमिशन","پرائیویسی":"प्राइवेसी","سیکیورٹی":"सिक्योरिटी","ڈیٹا":"डेटा","فائل":"फ़ाइल","فائلز":"फ़ाइल्ज़","فولڈر":"फ़ोल्डर","میموری":"मेमोरी","اسٹوریج":"स्टोरेज","براؤزر":"ब्राउज़र","کروم":"क्रोम","یوٹیوب":"यूट्यूब","فیس":"फ़ेस","بک":"बुक","ٹرک":"ट्रिक","ٹپ":"टिप","بورڈ":"बोर्ड","کرسر":"कर्सर","اسپیس":"स्पेस","بار":"बार","کیو":"क्यू","شاٹ":"शॉट","اسکرولنگ":"स्क्रोलिंग","ٹائپ":"टाइप","ٹائپنگ":"टाइपिंग","لیول":"लेवल","ایچ":"एच","ٹی":"टी","ایم":"एम","ایل":"एल","سی":"सी","جاوا":"जावा","اسکرپٹ":"स्क्रिप्ट","پروگرام":"प्रोग्राम","پروگرامنگ":"प्रोग्रामिंग","لنک":"लिंक","سرچ":"सर्च","ای":"ई","میل":"मेल","نوٹیفکیشن":"नोटिफ़िकेशन","نوٹیفیکیشن":"नोटिफ़िकेशन","سوال":"सवाल","جواب":"जवाब","صحیح":"सही","غلط":"ग़लत","کون":"कौन","کونسا":"कौनसा","سال":"साल","کمپنی":"कंपनी","چاہیں":"चाहें","رکھیں":"रखें","رکھنا":"रखना","کھولیں":"खोलें","دبائیں":"दबाएं","سیکھیں":"सीखें","سیکھنا":"सीखना","دیکھتے":"देखते","دیکھا":"देखा","ٹھیک":"ठीक","تیز":"तेज़","آسان":"आसान","مشکل":"मुश्किल","مفت":"मुफ़्त","ضرور":"ज़रूर","گم":"गुम","واپس":"वापस","وہی":"वही","یہی":"यही","پہلی":"पहली","دوسری":"दूसरी","تیسری":"तीसरी","مضبوط":"मज़बूत","کمزور":"कमज़ोर","وائرس":"वायरस","ہیکر":"हैकर","ہیک":"हैक","اسکیم":"स्कैम","فراڈ":"फ्रॉड","خون":"ख़ून","عطیہ":"अतिया","بچائیں":"बचाएं","مریضوں":"मरीज़ों","حمل":"हमल","بچہ":"बच्चा","بچے":"बच्चे","جگر":"जिगर","گردہ":"गुर्दा","گردے":"गुर्दे","پتہ":"पित्ता","رحم":"रहम","بیضہ":"बैज़ा","دانی":"दानी","پتھری":"पथरी","سکین":"स्कैन","اسکین":"स्कैन","رپورٹ":"रिपोर्ट","ٹیسٹ":"टेस्ट","گولی":"गोली","گولیاں":"गोलियाँ","شربت":"शरबत","درد":"दर्द","بخار":"बुख़ार","نزلہ":"नज़ला","زکام":"ज़ुकाम","معدہ":"मेदा","سر":"सर","پیٹ":"पेट","جسم":"जिस्म","صحت":"सेहत","ہومیوپیتھک":"होम्योपैथिक","ہومیو":"होम्यो","ٹنکچر":"टिंक्चर","پوٹینسی":"पोटेंसी","قطرے":"क़तरे","خوبصورتی":"ख़ूबसूरती","کوالٹی":"क्वालिटी","ڈلیوری":"डिलीवरी","ڈیلیوری":"डिलीवरी","پاکستان":"पाकिस्तान","بھر":"भर","صرف":"सिर्फ़","کمبل":"कंबल","جیکٹ":"जैकेट","سوٹ":"सूट","کپڑا":"कपड़ा","کپڑے":"कपड़े","نرم":"नर्म","گرم":"गर्म","آئٹم":"आइटम","ابھی":"अभी","منگوائیں":"मंगवाएं","نیند":"नींद","اٹھایا":"उठाया","پڑھی":"पढ़ी","پڑھیں":"पढ़ें","پڑھنا":"पढ़ना","پڑھو":"पढ़ो","دونوں":"दोनों","عادت":"आदत","حضور":"हुज़ूर","اکرم":"अकरम","صحابی":"सहाबी","رضی":"रज़ि","عنہ":"अन्हु","عنہا":"अन्हा","تعالی":"तआला","تعالیٰ":"तआला","شخص":"शख़्स","لوگ":"लोग","لوگوں":"लोगों","بات":"बात","باتیں":"बातें","سچ":"सच","جھوٹ":"झूठ","دنیا":"दुनिया","آخرت":"आख़िरत","اینڈرائیڈ":"एंड्रॉइड","آئی":"आई","کلک":"क्लिक","سیو":"सेव","شیئر":"शेयर","کاپی":"कॉपी","پیسٹ":"पेस्ट","ٹیک":"टेक","نشان":"निशान","لینز":"लेंस","فوراً":"फ़ौरन","تحریر":"तहरीर","زبان":"ज़बान","ٹرائی":"ट्राई","پہچان":"पहचान","پودا":"पौधा","تصویر":"तस्वीर","اشارہ":"इशारा","جگہ":"जगह","کیمرے":"कैमरे","پروجیکٹ":"प्रोजेक्ट","پروجیکٹس":"प्रोजेक्ट्स","ریسپانسیو":"रिस्पॉन्सिव","لینڈنگ":"लैंडिंग","پیج":"पेज","پیجز":"पेजेज़","حصہ":"हिस्सा","حصے":"हिस्से","ہوور":"हॉवर","فلیکس":"फ़्लेक्स","پوزیشن":"पोज़ीशन","ویب سائٹ":"वेबसाइट","کوڈنگ":"कोडिंग","فنکشن":"फ़ंक्शन","فنکشنز":"फ़ंक्शंस","ویری ایبل":"वेरिएबल","ایچ ٹی ایم ایل":"एच टी एम एल","سی ایس ایس":"सी एस एस","جاوا اسکرپٹ":"जावास्क्रिप्ट","کلاس":"क्लास","اسٹائل":"स्टाइल","لے آؤٹ":"ले आउट","گرڈ":"ग्रिड","ٹیگ":"टैग","سبق":"सबक़","کورس":"कोर्स","پروفائل":"प्रोफ़ाइल","کارڈ":"कार्ड","نیو بار":"नेव बार","بڑا":"बड़ा","بڑی":"बड़ी","بڑے":"बड़े","ڈیزائن":"डिज़ाइन","سیکشن":"सेक्शन","ہیڈر":"हेडर","فوٹر":"फ़ुटर","امیج":"इमेज","ٹیکسٹ":"टेक्स्ट","فونٹ":"फ़ॉन्ट","کلر":"कलर","مارجن":"मार्जिन","پیڈنگ":"पैडिंग","لوپ":"लूप","لائیک":"लाइक","فالو":"फ़ॉलो","چینل":"चैनल","ویڈیو":"वीडियो","ویڈیوز":"वीडियोज़","معلومات":"मालूमात","مفید":"मुफ़ीद","روایتی":"रिवायती","نسخے":"नुस्ख़े","ٹو":"टू","ریڈی":"रेडी","پروڈکٹس":"प्रोडक्ट्स","کیش":"कैश","مناسب":"मुनासिब","جس":"जिस","جن":"जिन","کس":"किस","کن":"किन","ملا":"मिला","ملی":"मिली","ملے":"मिले","ملتا":"मिलता","ملتی":"मिलती","پورا":"पूरा","پوری":"पूरी","پورے":"पूरे","لئے":"लिए","کام":"काम","مگر":"मगर","یعنی":"यानी","کرنا":"करना","دیں":"दें","لیں":"लें","مزید":"मज़ीद","چلیے":"चलिए","سن":"सुन","یاد":"याद","روزانہ":"रोज़ाना","اگلی":"अगली","اگلے":"अगले","پہلا":"पहला","دوسرا":"दूसरा","دہرا":"दोहरा","قدم":"क़दम","فرق":"फ़र्क़","اسے":"उसे","انہیں":"उन्हें","انہوں":"उन्होंने","اُس":"उस","اُن":"उन","طرح":"तरह","مثلاً":"मसलन","مثال":"मिसाल","شروع":"शुरू","تحفظ":"तहफ़्फ़ुज़","عقیدے":"अक़ीदे","موضوع":"मौज़ू","موضوعات":"मौज़ूआत","خاتم":"ख़ातम","النبیین":"उन-नबिय्यीन","الانبیاء":"उल-अंबिया","اجماع":"इज्मा-ए","امت":"उम्मत","روایت":"रिवायत","روایات":"रिवायात","ذکر":"ज़िक्र","مکمل":"मुकम्मल","موجود":"मौजूद","چوتھے":"चौथे","چوتھا":"चौथा","پچھلے":"पिछले","پچھلا":"पिछला","ہوا":"हुआ","ہوئی":"हुई","ہوئے":"हुए","تفصیل":"तफ़सील","تفسیر":"तफ़सीर","قتادہ":"क़तादा","آیت":"आयत","آیات":"आयात","کرام":"किराम","علماء":"उलमा","احادیث":"अहादीस","کافر":"काफ़िर","فتنہ":"फ़ित्ना","قادیانیت":"क़ादियानियत","قادیانی":"क़ादियानी","مرزا":"मिर्ज़ा","دعوی":"दावा","دعویٰ":"दावा","ثابت":"साबित","دلیل":"दलील","فرمایا":"फ़रमाया","ارشاد":"इरशाद","مبارک":"मुबारक","صفحے":"सफ़्हे","سمجھیں":"समझें","گے":"गे","گی":"गी","آخری":"आख़िरी","تکمیل":"तकमील","موسم":"मौसम","دہانی":"दिहानी","مجھے":"मुझे","تمہیں":"तुम्हें","آپ کو":"आप को","کیجیے":"कीजिए","کیجئے":"कीजिए","بتائیں":"बताइए","ٹائم":"टाइम","منٹ":"मिनट","بجے":"बजे"},"CONS":{"ب":"ब","پ":"प","ت":"त","ٹ":"ट","ث":"स","ج":"ज","چ":"च","ح":"ह","خ":"ख़","د":"द","ڈ":"ड","ذ":"ज़","ر":"र","ڑ":"ड़","ز":"ज़","ژ":"झ़","س":"स","ش":"श","ص":"स","ض":"ज़","ط":"त","ظ":"ज़","ع":"अ","غ":"ग़","ف":"फ़","ق":"क़","ک":"क","گ":"ग","ل":"ल","م":"म","ہ":"ह","ھ":"ह"},"ASP":{"ب":"भ","پ":"फ","ت":"थ","ٹ":"ठ","ج":"झ","چ":"छ","د":"ध","ڈ":"ढ","ک":"ख","گ":"घ","ڑ":"ढ़"}};
  const SP = UD.SPECIAL, CONS = UD.CONS, ASP = UD.ASP;
  Object.assign(SP, { "اسسٹنٹ": "असिस्टेंट", "حافظ": "हाफ़िज़", "مدد": "मदद", "ریمائنڈر": "रिमाइंडर", "الارم": "अलार्म", "ٹاسک": "टास्क" });
  const VS = { "\u064E": "", "\u0650": "\u093F", "\u064F": "\u0941", "\u0652": "", "\u064B": "\u0902", "\u064D": "\u0902", "\u064C": "\u0902" };
  const MATRA = "\u093E\u093F\u0940\u0941\u0942\u0943\u0947\u0948\u094B\u094C";
  const NOT_N = new Set(["ا", "آ", "ی", "ے", "و", "ہ", "ھ", "ں", " ", "،", "۔"]);
  function word(w) {
    if (SP[w] !== undefined) return SP[w];
    const out = [], n = w.length, skip = new Set();
    for (let i = 0; i < n; i++) {
      if (skip.has(i)) continue;
      const ch = w[i], nxt = i + 1 < n ? w[i + 1] : "", prev = i > 0 ? w[i - 1] : "";
      if (nxt === "ھ" && ASP[ch]) { out.push(ASP[ch]); skip.add(i + 1); continue; }
      if (ch === "ع" && i === 0 && nxt === "ا") { out.push("आ"); skip.add(i + 1); continue; }
      if (ch === "ہ" && i === n - 1 && n > 2 && !["ا", "و", "ی"].includes(prev)) { out.push("\u093E"); continue; }
      if (ch === "ی" && nxt === "ں" && i === n - 2 && n > 2 && !["ا", "و", "ئ"].includes(prev)) { out.push("\u0947\u0902"); skip.add(i + 1); continue; }
      if (ch === "ئ" && nxt === "ے") { out.push("ए"); skip.add(i + 1); continue; }
      if (ch === "ؤ") { out.push("उ"); continue; }
      if (ch === "ئ" && nxt === "ی" && i + 2 === n) { out.push("ई"); skip.add(i + 1); continue; }
      if (ch === "ئ" && nxt === "ی") { out.push("इ"); skip.add(i + 1); if (i + 2 < n && w[i + 2] === "ے") { out.push("ए"); skip.add(i + 2); } continue; }
      if (ch === "ی" && ["ا", "و"].includes(prev) && ["ا", "ے", "و"].includes(nxt)) { out.push("य"); continue; }
      if (ch === "\u0651") { if (out.length) out.push(out[out.length - 1]); continue; }
      if (VS[ch] !== undefined) { if (VS[ch]) out.push(VS[ch]); continue; }
      if (ch === "آ") out.push("आ");
      else if (ch === "ا") {
        if (i === 0 && nxt === "ی") { out.push("ई"); skip.add(i + 1); }
        else if (i === 0 && nxt === "و") { out.push("ओ"); skip.add(i + 1); }
        else out.push(i === 0 ? "अ" : "\u093E");
      } else if (ch === "ے") out.push(out.length && MATRA.includes(out[out.length - 1]) ? "ए" : "\u0947");
      else if (ch === "ی") {
        if (i === 0) out.push("य"); else if (nxt === "ں" && i === n - 2) out.push("\u0940");
        else if (["و", "ا", "ے"].includes(nxt)) out.push("\u093F"); else out.push("\u0940");
      } else if (ch === "و") {
        if (i === 0) out.push("व"); else if (prev === "ا") out.push("\u094C");
        else if (prev === "ی") out.push(nxt === "ں" ? "यो" : "य");
        else if (nxt === "ں") out.push("\u094B");
        else if (["ا", "آ", "ی", "ے"].includes(nxt)) out.push("व");
        else if (CONS[prev] || prev === "ی" || prev === "ے") out.push("\u094B"); else out.push("व");
      } else if (ch === "ں") out.push("\u0902");
      else if (ch === "ن") out.push(i > 0 && nxt && !NOT_N.has(nxt) ? "\u0902" : "न");
      else if (ch === "ء") out.push("अ");
      else if (ch === "ئ") out.push(i === 0 ? "य" : "ए");
      else if (CONS[ch]) out.push(CONS[ch]);
      else out.push(ch);
    }
    return out.join("");
  }
  const PUN = new Set(["،", "۔", ",", ".", ";", ":", "!", "?", "؟", "\"", "(", ")"]);
  function urToDeva(text) {
    const parts = String(text || "").split(/(\s+|[،۔,.;:!?؟"()])/);
    // "میں" = "I" (मैं) at sentence start or before نے / ہوں / تو / بھی / آپ ; otherwise "in" (में)
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] !== "میں") continue;
      let j = i - 1; while (j >= 0 && /^\s*$/.test(parts[j])) j--;
      let k = i + 1; while (k < parts.length && /^\s*$/.test(parts[k])) k++;
      const start = j < 0 || ["۔", "؟", "!", "?", ".", "،", ","].includes(parts[j]);
      if (start || ["نے", "ہوں", "تو", "بھی"].includes(parts[k])) parts[i] = "\u0001";
    }
    let r = parts.map(p => p === "\u0001" ? "मैं" : (p.trim() && !PUN.has(p) && /[\u0600-\u06FF]/.test(p) ? word(p) : p)).join("");
    r = r.replace(/۔/g, "।").replace(/،/g, ",").replace(/؟/g, "?");
    r = r.replace(/क्या(?=\s*[।,])/g, "किया").replace(/क्या(\s+)(था|थी|थे|है|हैं|गया|गई|जाता|जाती|जाए)/g, "किया$1$2");
    return r.replace(/[\u064B-\u065F\u0670]/g, "");
  }
  window.jaUrToDeva = urToDeva;
  JA.urToDeva = urToDeva;

  /* ---- which voice reads Urdu on this phone ---- */
  const V = { ur: null, hi: null }, PR = { ur: false, hi: false }; // V = last known (shown in Settings); PR = probed in this app session
  try { const s = JSON.parse(localStorage.getItem("ja_voices") || "{}"); if (typeof s.ur === "boolean") V.ur = s.ur; if (typeof s.hi === "boolean") V.hi = s.hi; } catch (e) {}
  const saveV = () => { try { localStorage.setItem("ja_voices", JSON.stringify(V)); } catch (e) {} showVoiceLine(); };
  function setLoc(loc) {
    if (!hasBridge() || !N.fn("setTtsLang")) return true;
    if (loc === curTtsLoc) return true;
    const r = N.call("setTtsLang", loc); curTtsLoc = loc;
    const ok = r !== "fallback";
    if (loc === "ur-PK") { PR.ur = true; if (V.ur !== ok) { V.ur = ok; saveV(); } }
    if (loc === "hi-IN") { PR.hi = true; if (V.hi !== ok) { V.hi = ok; saveV(); } }
    return ok;
  }
  function isUrduScript(t) { return /[\u0600-\u06FF]/.test(t) && /[ٹڈڑںےۓہھگکپچژیۃ]/.test(t); }
  function isRomanUrdu(t) { return !/[\u0600-\u06FF\u0900-\u097F]/.test(t) && JA.detectLang && JA.detectLang(t) === "ru"; }
  window.jaUrduVoice = function () {
    if (V.ur) return "Phone Urdu voice";
    if (V.hi) return "Hindi voice reading Urdu (sounds like Urdu)";
    if (V.ur === false && V.hi === false) return localStorage.getItem(LS_KEY) ? "Natural AI voice (Gemini) — or add Hindi/Urdu in phone Text-to-speech" : "No Urdu/Hindi voice on this phone — install it in Settings → Text-to-speech (Google)";
    return "Checks the first time it speaks Urdu";
  };
  function speakRaw(t, ch) {
    if (hasBridge()) { try { if (ch === "chat" && N.fn("speakChat")) { Assistant.speakChat(t); return true; } Assistant.speak(t); return true; } catch (e) {} }
    return false;
  }
  function natFallback(t, ch) { // phone has neither Urdu nor Hindi voice
    if (!localStorage.getItem(LS_KEY) || !navigator.onLine || Date.now() < natDownUntil) return false;
    natStop(); const g = natGen; natPending = true;
    natTTS(t.slice(0, 900), null, 15000).then(wav => {
      if (g !== natGen) return; natPending = false;
      const a = new Audio("data:audio/wav;base64," + wav); natAudio = a; N.call("ttsBusy", true);
      a.onended = a.onerror = () => { if (natAudio === a) { natAudio = null; N.call("ttsBusy", false); speakDone(ch); } };
      a.play().catch(() => { natAudio = null; N.call("ttsBusy", false); setLoc("en-IN"); speakRaw(t, ch); });
    }).catch(e => { if (g !== natGen) return; natPending = false; if (e && (e.kind === "quota" || e.status === 403 || e.status === 400)) natDownUntil = Date.now() + 10 * 60000; setLoc("en-IN"); speakRaw(t, ch); });
    return true;
  }
  const oldPhoneSpeak = phoneSpeak;
  phoneSpeak = function (t, ch) {
    try {
      const urdu = isUrduScript(t), roman = !urdu && isRomanUrdu(t);
      if ((urdu || roman) && hasBridge() && N.fn("setTtsLang")) {
        if (urdu && (V.ur !== false || !PR.ur) && setLoc("ur-PK")) return speakRaw(t, ch);
        if ((V.hi !== false || !PR.hi) && setLoc("hi-IN")) return speakRaw(urdu ? urToDeva(t) : t, ch);
        if (urdu) { if (natFallback(t, ch)) return true; }
        setLoc("en-IN"); return speakRaw(t, ch);
      }
      if ((urdu || roman) && !hasBridge() && "speechSynthesis" in window) {
        const vs = speechSynthesis.getVoices(); const hasUr = vs.some(v => /^ur/i.test(v.lang)), hasHi = vs.some(v => /^hi/i.test(v.lang));
        if (!(urdu && hasUr) && hasHi) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(urdu ? urToDeva(t) : t); u.lang = "hi-IN"; if (ch === "chat") u.onend = () => onTtsDone(); speechSynthesis.speak(u); return true; }
      }
    } catch (e) {}
    return oldPhoneSpeak(t, ch);
  };
  function showVoiceLine() {
    try {
      const card = $("voiceNote"); if (!card) return;
      let el = $("urVoiceLine");
      if (!el) { el = document.createElement("div"); el.id = "urVoiceLine"; el.className = "note"; el.style.marginTop = "6px"; card.parentNode.insertBefore(el, card.nextSibling); }
      el.textContent = "Urdu is spoken with: " + window.jaUrduVoice();
    } catch (e) {}
  }
  showVoiceLine(); setTimeout(showVoiceLine, 1500);

  /* ---- keep the screen on during long jobs ---- */
  let holds = 0, wl = null, convoHold = false;
  async function wlOn() { try { if (navigator.wakeLock && !wl && document.visibilityState === "visible") { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch (e) { wl = null; } }
  function apply() {
    const on = holds > 0 || convoHold;
    try { if (hasBridge() && N.fn("keepScreenOn")) Assistant.keepScreenOn(on); } catch (e) {}
    if (on) wlOn(); else if (wl) { try { wl.release(); } catch (e) {} wl = null; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && (holds > 0 || convoHold)) wlOn(); });
  window.jaScreenHold = function (on, note) {
    holds = Math.max(0, holds + (on ? 1 : -1)); apply();
    if (on && note && holds === 1) toast(L("App khuli rakhein — kaam khatam hone tak screen on rahegi", "Keep the app open — screen will stay on until it's done"), "ok");
  };
  setInterval(() => { const c = typeof convo !== "undefined" && convo.on; if (c !== convoHold) { convoHold = c; apply(); } }, 1500);
  const wrapAsync = fn => async function () { jaScreenHold(true, true); try { return await fn.apply(this, arguments); } finally { jaScreenHold(false); } };
  if (window.jaVidGenerate) window.jaVidGenerate = wrapAsync(window.jaVidGenerate);
  if (window.jaFreeImage) window.jaFreeImage = wrapAsync(window.jaFreeImage);
  if (typeof imgGenerate === "function") imgGenerate = wrapAsync(imgGenerate);

  /* ---- ⚑ Report on AI replies and images ---- */
  const REPORT_TO = "jilanappsofficial@gmail.com";
  async function report(m) {
    const why = await dialog(L("Report karein", "Report this reply"), L("Is jawab me kya masla hai?", "What is wrong with this AI reply?"),
      [{ label: L("Ghalat / nuqsan deh", "Offensive / harmful"), v: "Offensive" }, { label: L("Ghalat maloomat", "Wrong information"), v: "Wrong" }, { label: L("Kuch aur", "Other"), v: "Other" }, { label: L("Cancel", "Cancel"), cls: "ghost", v: null }]);
    if (!why) return;
    const kind = m.gimg ? "AI image" : (m.gvid ? "Picture video" : "AI reply");
    const body = "Report type: " + why + "\nContent: " + kind + "\nApp: Jilan Assistant " + "2.1.4" + "\n\n--- Reported " + kind.toLowerCase() + " ---\n" + String(m.t || "").slice(0, 1500) + "\n\n(Optional: write more details here)";
    const url = "mailto:" + REPORT_TO + "?subject=" + encodeURIComponent("Jilan Assistant report: " + why) + "&body=" + encodeURIComponent(body);
    if (hasBridge()) N.call("openUrl", url); else location.href = url;
    toast(L("Shukriya — email app khul rahi hai", "Thanks — opening your email app"), "ok");
  }
  window.jaReport = report;
  const oldRender = renderChat;
  renderChat = function () {
    const r = oldRender.apply(this, arguments);
    try {
      const a = getChat(), nodes = $("chat").querySelectorAll(":scope > .msg");
      if (nodes.length === a.length) a.forEach((m, i) => {
        if (m.r === "u" || m.err || !String(m.t || "").trim() && !m.gimg && !m.gvid) return;
        const b = document.createElement("button"); b.className = "jaRep"; b.type = "button"; b.textContent = "⚑ Report";
        b.setAttribute("aria-label", "Report this reply"); b.onclick = e => { e.stopPropagation(); report(m); };
        nodes[i].appendChild(b);
      });
    } catch (e) {}
    return r;
  };
  const st = document.createElement("style");
  st.textContent = ".jaRep{display:block;margin:6px 0 0 auto;background:none;border:0;padding:2px 4px;font-size:11px;color:var(--muted,#888);opacity:.8;cursor:pointer}";
  document.head.appendChild(st);
  try { renderChat(); } catch (e) {}
})();
