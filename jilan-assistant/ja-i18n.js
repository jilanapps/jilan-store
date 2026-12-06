/* ===== Jilan Assistant v2.0.1 — UI translations. English is the source text; other languages map
   English → translated. Missing strings fall back to English. User content (tasks, notes, chat) is never translated. ===== */
(function (root) {
  "use strict";
  // [English, Urdu, Roman Urdu, Hindi, Arabic]  (empty = fall back to English)
  var T = [
    ["Home", "ہوم", "Home", "होम", "الرئيسية"], ["Tasks", "کام", "Kaam", "काम", "المهام"], ["Remind", "یاد دہانی", "Yaad", "याद", "تذكير"],
    ["AI", "AI", "AI", "AI", "AI"], ["Notes", "نوٹس", "Notes", "नोट्स", "ملاحظات"], ["Voice", "آواز", "Awaz", "आवाज़", "الصوت"], ["More", "مزید", "Mazeed", "और", "المزيد"],
    ["Your personal AI assistant", "آپ کا ذاتی AI اسسٹنٹ", "Aap ka zaati AI assistant", "आपका निजी AI असिस्टेंट", "مساعدك الشخصي بالذكاء الاصطناعي"],
    ["Tap the orb to talk", "بات کرنے کے لیے گولے کو چھوئیں", "Baat karne ke liye gole ko chhuein", "बात करने के लिए गोले को छुएँ", "المس الدائرة للتحدث"],
    ["Tap the orb to speak", "بولنے کے لیے گولے کو چھوئیں", "Bolne ke liye gole ko chhuein", "बोलने के लिए गोले को छुएँ", "المس الدائرة للتحدث"],
    ["Listening… speak now", "سن رہا ہوں… اب بولیں", "Sun raha hun… ab bolein", "सुन रहा हूँ… अब बोलें", "أستمع… تحدث الآن"],
    ["Listening… (tap to stop)", "سن رہا ہوں… (روکنے کے لیے چھوئیں)", "Sun raha hun… (rokne ke liye chhuein)", "सुन रहा हूँ… (रोकने के लिए छुएँ)", "أستمع… (المس للإيقاف)"],
    ["Speaking…", "بول رہا ہوں…", "Bol raha hun…", "बोल रहा हूँ…", "أتحدث…"], ["Speaking… (tap to interrupt)", "بول رہا ہوں… (روکنے کے لیے چھوئیں)", "Bol raha hun… (rokne ke liye chhuein)", "बोल रहा हूँ…", "أتحدث…"],
    ["Thinking…", "سوچ رہا ہوں…", "Soch raha hun…", "सोच रहा हूँ…", "أفكر…"],
    ["Weather", "موسم", "Mausam", "मौसम", "الطقس"], ["Loading…", "لوڈ ہو رہا ہے…", "Load ho raha hai…", "लोड हो रहा है…", "جارٍ التحميل…"],
    ["Pending tasks", "باقی کام", "Baqi kaam", "बाकी काम", "مهام معلقة"], ["Today's reminders", "آج کی یاد دہانیاں", "Aaj ke reminders", "आज के रिमाइंडर", "تذكيرات اليوم"],
    ["Goals", "اہداف", "Goals", "लक्ष्य", "الأهداف"], ["My Day", "میرا دن", "Mera din", "मेरा दिन", "يومي"],
    ["Tell me my day", "میرا دن بتائیں", "Mera din batayein", "मेरा दिन बताओ", "أخبرني عن يومي"], ["Quick actions", "فوری کام", "Foran kaam", "तुरंत काम", "إجراءات سريعة"],
    ["Add task", "کام شامل کریں", "Task add karein", "काम जोड़ें", "أضف مهمة"], ["Reminder", "یاد دہانی", "Reminder", "रिमाइंडर", "تذكير"],
    ["5-min timer", "5 منٹ ٹائمر", "5 minute timer", "5 मिनट टाइमर", "مؤقت 5 دقائق"], ["Create image", "تصویر بنائیں", "Tasveer banayein", "तस्वीर बनाएँ", "إنشاء صورة"],
    ["AI chat", "AI چیٹ", "AI chat", "AI चैट", "دردشة AI"], ["Note", "نوٹ", "Note", "नोट", "ملاحظة"], ["Memory", "یادداشت", "Yaadasht", "याददाश्त", "الذاكرة"],
    ["All tools", "تمام ٹولز", "Sab tools", "सभी टूल", "كل الأدوات"],
    ["New task", "نیا کام", "Naya task", "नया काम", "مهمة جديدة"], ["What do you need to do?", "آپ کو کیا کرنا ہے؟", "Aap ko kya karna hai?", "आपको क्या करना है?", "ماذا تريد أن تفعل؟"],
    ["Due date is optional.", "تاریخ لازمی نہیں۔", "Tareekh zaroori nahi.", "तारीख ज़रूरी नहीं।", "التاريخ اختياري."],
    ["Pending", "باقی", "Baqi", "बाकी", "معلقة"], ["Due today", "آج کے", "Aaj ke", "आज के", "اليوم"], ["Done", "مکمل", "Mukammal", "पूरा", "تم"], ["All", "سب", "Sab", "सब", "الكل"],
    ["Clear completed", "مکمل شدہ ہٹائیں", "Mukammal hatayein", "पूरे हटाएँ", "مسح المكتملة"], ["New goal", "نیا ہدف", "Naya goal", "नया लक्ष्य", "هدف جديد"], ["Add goal", "ہدف شامل کریں", "Goal add karein", "लक्ष्य जोड़ें", "أضف هدفًا"],
    ["New reminder", "نئی یاد دہانی", "Naya reminder", "नया रिमाइंडर", "تذكير جديد"], ["Remind me to…", "مجھے یاد دلائیں…", "Mujhe yaad dilayein…", "मुझे याद दिलाएँ…", "ذكّرني بـ…"],
    ["Tonight 9 PM", "آج رات 9 بجے", "Aaj raat 9 baje", "आज रात 9 बजे", "الليلة 9 مساءً"], ["Tomorrow 9 AM", "کل صبح 9 بجے", "Kal subah 9 baje", "कल सुबह 9 बजे", "غدًا 9 صباحًا"],
    ["Once", "ایک بار", "Aik baar", "एक बार", "مرة واحدة"], ["Daily", "روزانہ", "Rozana", "रोज़ाना", "يوميًا"], ["Add reminder", "یاد دہانی شامل کریں", "Reminder add karein", "रिमाइंडर जोड़ें", "أضف تذكيرًا"],
    ["Timer", "ٹائمر", "Timer", "टाइमर", "مؤقت"], ["Cancel timer", "ٹائمر بند کریں", "Timer band karein", "टाइमर बंद करें", "إلغاء المؤقت"], ["Minutes", "منٹ", "Minute", "मिनट", "دقائق"],
    ["Label (optional)", "نام (اختیاری)", "Naam (optional)", "नाम (वैकल्पिक)", "التسمية (اختياري)"], ["Start", "شروع", "Shuru", "शुरू", "ابدأ"],
    ["AI Chat", "AI چیٹ", "AI Chat", "AI चैट", "دردشة AI"], ["Ask anything… or paste text", "کچھ بھی پوچھیں… یا متن پیسٹ کریں", "Kuch bhi poochein… ya text paste karein", "कुछ भी पूछें…", "اسأل أي شيء…"],
    ["Speak", "بولیں", "Bolein", "बोलें", "تحدث"], ["Send", "بھیجیں", "Bhejein", "भेजें", "إرسال"], ["Photo", "فوٹو", "Photo", "फोटो", "صورة"], ["Gallery", "گیلری", "Gallery", "गैलरी", "المعرض"],
    ["Summarize", "خلاصہ", "Khulasa", "सारांश", "تلخيص"], ["Quick reply", "فوری جواب", "Foran jawab", "तुरंत जवाब", "رد سريع"], ["Clear chat", "چیٹ صاف کریں", "Chat saaf karein", "चैट साफ़ करें", "مسح الدردشة"],
    ["Change key", "کی بدلیں", "Key badlein", "की बदलें", "تغيير المفتاح"], ["New note", "نیا نوٹ", "Naya note", "नया नोट", "ملاحظة جديدة"], ["Write a note…", "نوٹ لکھیں…", "Note likhein…", "नोट लिखें…", "اكتب ملاحظة…"],
    ["Save note", "نوٹ محفوظ کریں", "Note save karein", "नोट सेव करें", "حفظ الملاحظة"], ["Search notes…", "نوٹس تلاش کریں…", "Notes talash karein…", "नोट्स खोजें…", "ابحث في الملاحظات…"],
    ["Guide", "رہنمائی", "Guide", "गाइड", "الدليل"], ["Voice commands", "آواز کے احکامات", "Voice commands", "वॉइस कमांड", "الأوامر الصوتية"], ["Tap the mic…", "مائیک کو چھوئیں…", "Mic ko chhuein…", "माइक को छुएँ…", "المس الميكروفون…"],
    ["…or type a command", "…یا حکم لکھیں", "…ya command likhein", "…या कमांड लिखें", "…أو اكتب أمرًا"], ["Go", "چلیں", "Chalein", "चलें", "اذهب"], ["Results appear here.", "نتیجہ یہاں آئے گا۔", "Nateeja yahan aayega.", "नतीजा यहाँ आएगा।", "تظهر النتائج هنا."],
    ["Hands-free mode", "ہینڈز فری موڈ", "Hands-free mode", "हैंड्स-फ्री मोड", "وضع بدون استخدام اليدين"], ["Turn hands-free ON", "ہینڈز فری آن کریں", "Hands-free ON karein", "हैंड्स-फ्री चालू करें", "تشغيل بدون يدين"],
    ["Off", "بند", "Band", "बंद", "متوقف"], ["What you can say", "آپ کیا کہہ سکتے ہیں", "Aap kya keh sakte hain", "आप क्या कह सकते हैं", "ما يمكنك قوله"], ["Offline", "آف لائن", "Offline", "ऑफ़लाइन", "دون اتصال"],
    ["Tools", "ٹولز", "Tools", "टूल्स", "الأدوات"], ["Birthdays", "سالگرہ", "Salgirah", "जन्मदिन", "أعياد الميلاد"], ["Medicine", "دوائی", "Dawai", "दवाई", "الدواء"],
    ["Voice → WhatsApp", "آواز ← واٹس ایپ", "Awaz → WhatsApp", "आवाज़ → WhatsApp", "صوت ← واتساب"], ["Backup", "بیک اپ", "Backup", "बैकअप", "نسخ احتياطي"], ["Settings", "ترتیبات", "Settings", "सेटिंग्स", "الإعدادات"],
    ["Add a date", "تاریخ شامل کریں", "Tareekh add karein", "तारीख जोड़ें", "أضف تاريخًا"], ["Name", "نام", "Naam", "नाम", "الاسم"], ["Birthday", "سالگرہ", "Salgirah", "जन्मदिन", "عيد ميلاد"],
    ["Anniversary", "شادی کی سالگرہ", "Shadi ki salgirah", "सालगिरह", "ذكرى سنوية"], ["Save", "محفوظ کریں", "Save karein", "सेव करें", "حفظ"],
    ["Add medicine", "دوائی شامل کریں", "Dawai add karein", "दवाई जोड़ें", "أضف دواءً"], ["Medicine name", "دوائی کا نام", "Dawai ka naam", "दवाई का नाम", "اسم الدواء"], ["Save medicine", "دوائی محفوظ کریں", "Dawai save karein", "दवाई सेव करें", "حفظ الدواء"],
    ["Dictate a WhatsApp message", "واٹس ایپ پیغام بول کر لکھیں", "WhatsApp message bol kar likhein", "WhatsApp संदेश बोलकर लिखें", "أملِ رسالة واتساب"], ["Open WhatsApp", "واٹس ایپ کھولیں", "WhatsApp kholein", "WhatsApp खोलें", "افتح واتساب"],
    ["Save to Downloads", "ڈاؤن لوڈز میں محفوظ کریں", "Downloads me save karein", "डाउनलोड में सेव करें", "حفظ في التنزيلات"], ["Share", "شیئر", "Share", "शेयर", "مشاركة"], ["Restore", "بحال کریں", "Restore", "रीस्टोर", "استعادة"],
    ["Choose backup file", "بیک اپ فائل چنیں", "Backup file chunein", "बैकअप फ़ाइल चुनें", "اختر ملف النسخ"], ["General", "عمومی", "Aam", "सामान्य", "عام"],
    ["Your name", "آپ کا نام", "Aap ka naam", "आपका नाम", "اسمك"], ["Google account", "گوگل اکاؤنٹ", "Google account", "Google खाता", "حساب Google"], ["Language", "زبان", "Zuban", "भाषा", "اللغة"],
    ["Reply language", "جواب کی زبان", "Jawab ki zuban", "जवाब की भाषा", "لغة الرد"], ["Auto (same as I speak)", "خودکار (جس زبان میں بولوں)", "Auto (jis zuban me bolun)", "ऑटो (जिस भाषा में बोलूँ)", "تلقائي (بنفس لغتي)"],
    ["Same as app language", "ایپ کی زبان", "App ki zuban", "ऐप की भाषा", "مثل لغة التطبيق"], ["Event heads-up", "پروگرام سے پہلے اطلاع", "Event se pehle alert", "इवेंट से पहले अलर्ट", "تنبيه قبل الموعد"],
    ["5 minutes before", "5 منٹ پہلے", "5 minute pehle", "5 मिनट पहले", "قبل 5 دقائق"], ["10 minutes before", "10 منٹ پہلے", "10 minute pehle", "10 मिनट पहले", "قبل 10 دقائق"], ["15 minutes before", "15 منٹ پہلے", "15 minute pehle", "15 मिनट पहले", "قبل 15 دقيقة"],
    ["30 minutes before", "30 منٹ پہلے", "30 minute pehle", "30 मिनट पहले", "قبل 30 دقيقة"], ["1 hour before", "1 گھنٹہ پہلے", "1 ghanta pehle", "1 घंटा पहले", "قبل ساعة"],
    ["City (weather)", "شہر (موسم)", "Shehar (mausam)", "शहर (मौसम)", "المدينة (الطقس)"], ["Snooze length", "اسنوز کا وقت", "Snooze ka waqt", "स्नूज़ समय", "مدة الغفوة"],
    ["Start listening on open", "کھلتے ہی سننا شروع کریں", "Khulte hi sunna shuru", "खुलते ही सुनना शुरू", "ابدأ الاستماع عند الفتح"], ["Save settings", "ترتیبات محفوظ کریں", "Settings save karein", "सेटिंग्स सेव करें", "حفظ الإعدادات"],
    ["Natural voice", "قدرتی آواز", "Qudrati awaz", "प्राकृतिक आवाज़", "الصوت الطبيعي"], ["Sample", "نمونہ", "Namoona", "नमूना", "عينة"], ["Permissions", "اجازتیں", "Ijazatein", "अनुमतियाँ", "الأذونات"],
    ["Refresh", "تازہ کریں", "Refresh", "रीफ़्रेश", "تحديث"], ["AI key", "AI کی", "AI key", "AI की", "مفتاح AI"], ["Manage key", "کی کا انتظام", "Key manage karein", "की प्रबंधन", "إدارة المفتاح"],
    ["Your data", "آپ کا ڈیٹا", "Aap ka data", "आपका डेटा", "بياناتك"], ["Run setup again", "سیٹ اپ دوبارہ", "Setup dobara", "सेटअप दोबारा", "إعادة الإعداد"], ["Erase all data", "تمام ڈیٹا مٹائیں", "Sab data mitayein", "सारा डेटा मिटाएँ", "مسح كل البيانات"],
    ["Check for update", "اپ ڈیٹ چیک کریں", "Update check karein", "अपडेट जाँचें", "التحقق من التحديث"], ["Privacy Policy", "پرائیویسی پالیسی", "Privacy Policy", "गोपनीयता नीति", "سياسة الخصوصية"],
    ["Allow", "اجازت دیں", "Ijazat dein", "अनुमति दें", "سماح"], ["Later", "بعد میں", "Baad me", "बाद में", "لاحقًا"], ["Cancel", "منسوخ", "Cancel", "रद्द करें", "إلغاء"], ["Delete", "حذف", "Delete", "हटाएँ", "حذف"],
    ["OK", "ٹھیک ہے", "Theek hai", "ठीक है", "حسنًا"], ["Not now", "ابھی نہیں", "Abhi nahi", "अभी नहीं", "ليس الآن"], ["Use key", "کی استعمال کریں", "Key lagayein", "की लगाएँ", "استخدم المفتاح"],
    ["Edit", "ترمیم", "Edit", "बदलें", "تعديل"], ["Add", "شامل", "Add", "जोड़ें", "أضف"], ["Delete all memories", "تمام یادیں حذف کریں", "Sab yaadein delete karein", "सारी यादें हटाएँ", "حذف كل الذكريات"],
    ["Conversation history", "گفتگو کی تاریخ", "Guftagu ki history", "बातचीत का इतिहास", "سجل المحادثات"], ["Search conversations…", "گفتگو تلاش کریں…", "Guftagu talash karein…", "बातचीत खोजें…", "ابحث في المحادثات…"],
    ["last 30 days", "پچھلے 30 دن", "pichle 30 din", "पिछले 30 दिन", "آخر 30 يومًا"], ["Upcoming events", "آنے والے پروگرام", "Aane wale events", "आने वाले इवेंट", "المواعيد القادمة"],
    ["Snooze", "اسنوز", "Snooze", "स्नूज़", "غفوة"], ["Dismiss", "ہٹائیں", "Hatayein", "हटाएँ", "تجاهل"], ["Remove", "ہٹائیں", "Hatayein", "हटाएँ", "إزالة"], ["Keep", "رکھیں", "Rakhein", "रखें", "إبقاء"],
    ["Settings saved", "ترتیبات محفوظ ہو گئیں", "Settings save ho gayin", "सेटिंग्स सेव हो गईं", "تم حفظ الإعدادات"], ["Task added", "کام شامل ہو گیا", "Task add ho gaya", "काम जुड़ गया", "تمت إضافة المهمة"],
    ["Note saved", "نوٹ محفوظ ہو گیا", "Note save ho gaya", "नोट सेव हो गया", "تم حفظ الملاحظة"], ["Copied", "کاپی ہو گیا", "Copy ho gaya", "कॉपी हो गया", "تم النسخ"], ["Deleted", "حذف ہو گیا", "Delete ho gaya", "हट गया", "تم الحذف"],
    ["Welcome to Jilan Assistant", "جیلان اسسٹنٹ میں خوش آمدید", "Jilan Assistant me khush aamdeed", "जीलान असिस्टेंट में स्वागत है", "مرحبًا بك في مساعد جيلان"],
    ["Continue", "آگے چلیں", "Aage chalein", "आगे बढ़ें", "متابعة"], ["Skip", "چھوڑیں", "Chhorein", "छोड़ें", "تخطي"],
    ["Phone voice (works offline)", "فون کی آواز (بغیر انٹرنیٹ)", "Phone ki awaz (offline)", "फ़ोन की आवाज़ (ऑफ़लाइन)", "صوت الهاتف (دون اتصال)"],
    ["Natural AI voice (Gemini, uses your key + internet)", "قدرتی AI آواز (Gemini، آپ کی کی + انٹرنیٹ)", "Qudrati AI awaz (Gemini, aap ki key + internet)", "प्राकृतिक AI आवाज़ (Gemini)", "صوت AI طبيعي (Gemini)"],
    ["Offline — AI chat, weather and currency need internet. Everything else works.", "آف لائن — AI، موسم اور کرنسی کے لیے انٹرنیٹ چاہیے۔ باقی سب چلتا ہے۔", "Offline — AI, mausam aur currency ke liye internet chahiye. Baqi sab chalta hai.", "", ""],
    ["Good morning", "صبح بخیر", "Subah bakhair", "सुप्रभात", "صباح الخير"], ["Voice input language", "آواز سے لکھنے کی زبان", "Awaz ki zaban", "आवाज़ की भाषा", "لغة الإدخال الصوتي"], ["Auto (English + Urdu)", "خودکار (انگریزی + اردو)", "Auto (English + Urdu)", "ऑटो (English + Urdu)", "تلقائي (الإنجليزية + الأردية)"], ["Good afternoon", "السلام علیکم", "Assalam-o-Alaikum", "नमस्ते", "مساء الخير"], ["Hello!", "السلام علیکم!", "Assalam-o-Alaikum!", "नमस्ते!", "مرحبًا!"], ["Good evening", "شام بخیر", "Shaam bakhair", "शुभ संध्या", "مساء الخير"], ["Good night", "شب بخیر", "Shab bakhair", "शुभ रात्रि", "تصبح على خير"],
    ["Assalam-o-Alaikum", "السلام علیکم", "Assalam-o-Alaikum", "अस्सलाम अलैकुम", "السلام عليكم"], ["\"What's my day\"", "\"میرا دن کیسا ہے\"", "\"Mera din batao\"", "\"मेरा दिन कैसा है\"", "\"كيف يومي\""],
    ["5 minutes", "5 منٹ", "5 minute", "5 मिनट", "5 دقائق"], ["10 minutes", "10 منٹ", "10 minute", "10 मिनट", "10 دقائق"], ["15 minutes", "15 منٹ", "15 minute", "15 मिनट", "15 دقيقة"], ["30 minutes", "30 منٹ", "30 minute", "30 मिनट", "30 دقيقة"],
    ["Opening the app starts voice mode right away", "ایپ کھلتے ہی وائس موڈ شروع", "App khulte hi voice mode shuru", "", ""], ["Home address (for \"navigate home\")", "گھر کا پتہ", "Ghar ka pata", "घर का पता", "عنوان المنزل"],
    ["Cancelled", "منسوخ ہو گیا", "Cancel ho gaya", "रद्द हो गया", "تم الإلغاء"], ["Upcoming events", "آنے والے پروگرام", "Aane wale events", "आने वाले इवेंट", "المواعيد القادمة"],
    ["Your data was restored from the app's safe copy", "آپ کا ڈیٹا ایپ کی محفوظ کاپی سے بحال ہو گیا", "Aap ka data app ki safe copy se wapas aa gaya", "", ""]
  ];
  var IDX = { ur: 1, ru: 2, hi: 3, ar: 4 };
  var MAP = {}; T.forEach(function (r) { MAP[r[0]] = r; });
  var I18N = { lang: "en" };
  I18N.add = function (rows) { (rows || []).forEach(function (r) { if (r && r[0]) MAP[r[0]] = r; }); }; // web 2.2.5: later files add their own strings
  I18N.t = function (s) {
    if (I18N.lang === "en" || s == null) return s;
    var r = MAP[s]; if (!r) return s; var v = r[IDX[I18N.lang]]; return v || s;
  };
  var SKIP = { chat: 1, noteList: 1, taskList: 1, goalList: 1, remList: 1, voiceOut: 1, convoOut: 1, memList: 1, histList: 1, briefOut: 1, guideList: 1, bdList: 1, medList: 1, evList: 1 };
  var RE = /^(\s*[^A-Za-z0-9]*?\s*)([A-Za-z0-9][\s\S]*?)(\s*)$/;
  function skip(el) { for (var e = el; e && e !== document.body; e = e.parentElement) { if (e.id && SKIP[e.id]) return true; if (e.tagName === "SCRIPT" || e.tagName === "STYLE" || e.tagName === "TEXTAREA") return true; } return false; }
  function trText(n) {
    if (n.__src == null) { if (n.__tr != null && n.nodeValue === n.__tr) return; n.__src = n.nodeValue; }
    else if (n.nodeValue !== n.__tr) n.__src = n.nodeValue; // app changed the text since
    var m = n.__src.match(RE); var out = n.__src;
    if (m) {
      var t = I18N.t(m[2]);
      if (t !== m[2]) out = m[1] + t + m[3];
      else { var m2 = m[2].match(/^([\s\S]*?[A-Za-z0-9.)?…!"”])(\s*[^\sA-Za-z0-9]+)$/); if (m2) { var t2 = I18N.t(m2[1]); if (t2 !== m2[1]) out = m[1] + t2 + m2[2] + m[3]; } }
    }
    n.__tr = out; if (n.nodeValue !== out) n.nodeValue = out;
  }
  function trAttrs(el) {
    ["placeholder", "title", "aria-label"].forEach(function (a) {
      if (!el.hasAttribute || !el.hasAttribute(a)) return;
      var k = "__src_" + a, cur = el.getAttribute(a);
      if (el[k] == null || (cur !== el["__tr_" + a])) el[k] = cur;
      var v = I18N.t(el[k]); el["__tr_" + a] = v; if (cur !== v) el.setAttribute(a, v);
    });
  }
  var busy = false;
  I18N.apply = function (rootEl) {
    if (busy) return; busy = true;
    try {
      rootEl = rootEl || document.body;
      var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null), n;
      while ((n = w.nextNode())) { if (!n.nodeValue || !/[A-Za-z]/.test(n.nodeValue) && n.__src == null) continue; if (skip(n.parentElement)) continue; trText(n); }
      if (rootEl.querySelectorAll) { if (rootEl.nodeType === 1 && !skip(rootEl)) trAttrs(rootEl); rootEl.querySelectorAll("[placeholder],[title],[aria-label]").forEach(function (el) { if (!skip(el)) trAttrs(el); }); }
    } finally { busy = false; }
  };
  I18N.set = function (lang) {
    I18N.lang = IDX[lang] ? lang : "en";
    var rtl = I18N.lang === "ur" || I18N.lang === "ar";
    document.documentElement.setAttribute("dir", rtl ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", I18N.lang);
    I18N.apply(document.body);
  };
  var pend = null;
  I18N.observe = function () {
    try {
      new MutationObserver(function (muts) {
        if (busy || I18N.lang === "en") return;
        if (pend) return; pend = setTimeout(function () { pend = null; I18N.apply(document.body); }, 30);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  };
  root.I18N = I18N;
})(this);
