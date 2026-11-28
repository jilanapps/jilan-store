/* ===== SHOP CONFIG — change shop name / number here only ===== */
window.SHOP = {
  name: "Mobile Hub",
  tagline: "Mobiles & Accessories",
  whatsapp: "923007379385",          // international format, no +
  whatsappShow: "0300-7379385",
  city: "Multan",
  address: "Main Bazaar, Multan",
  hours: "Open daily 10:00 AM – 10:00 PM",
  credit: "Designed & Developed by Jilan Apps Official"
};

window.CATS = [
  { id: "mobiles",   name: "Mobiles",               icon: "phone" },
  { id: "chargers",  name: "Chargers",              icon: "charger" },
  { id: "cables",    name: "Cables",                icon: "cable" },
  { id: "covers",    name: "Covers & Cases",        icon: "case" },
  { id: "audio",     name: "Earbuds & Handsfree",   icon: "buds" },
  { id: "power",     name: "Power Banks",           icon: "power" },
  { id: "watches",   name: "Smart Watches",         icon: "watch" },
  { id: "glass",     name: "Screen Protectors",     icon: "glass" }
];

/* price = base price; old = price before discount (optional); options for phones */
window.PRODUCTS = [
  { id: 1,  cat: "mobiles", name: "Nova X12 Pro", price: 64999, old: 69999, rating: 4.7, tag: "Hot",
    colors: [["Midnight Black","#1d2333"],["Ocean Blue","#2563eb"],["Mist Green","#5fae8f"]],
    storage: [["8GB / 128GB",0],["8GB / 256GB",6000]],
    specs: ["6.7\" AMOLED 120Hz display","50MP main + 8MP ultra-wide camera","5000mAh battery, 45W fast charging","Octa-core processor","Dual SIM, Android 14","PTA approved, 1 year warranty"] },
  { id: 2,  cat: "mobiles", name: "Spark 20 Lite", price: 28499, rating: 4.4, tag: "Budget",
    colors: [["Starry Black","#22262f"],["Sunset Gold","#d4a24c"]],
    storage: [["4GB / 64GB",0],["4GB / 128GB",3000]],
    specs: ["6.6\" HD+ 90Hz display","13MP AI dual camera","5000mAh battery","Face unlock + side fingerprint","Dual SIM, Android 14 Go","PTA approved, 1 year warranty"] },
  { id: 3,  cat: "mobiles", name: "Zenith S9 5G", price: 109999, old: 119999, rating: 4.8, tag: "New",
    colors: [["Graphite","#2b2f3a"],["Lavender","#9b8fd6"],["Pearl White","#e8e6e1"]],
    storage: [["12GB / 256GB",0],["12GB / 512GB",15000]],
    specs: ["6.78\" curved AMOLED 144Hz","108MP OIS main camera","5G ready, Wi-Fi 6","4800mAh battery, 67W charging","Stereo speakers, IP54","PTA approved, 1 year warranty"] },
  { id: 4,  cat: "mobiles", name: "Pulse A15", price: 39999, rating: 4.5,
    colors: [["Jet Black","#1b1e26"],["Sky Blue","#5aa9e6"],["Rose Pink","#e58fa9"]],
    storage: [["6GB / 128GB",0],["8GB / 128GB",3500]],
    specs: ["6.5\" FHD+ display","48MP triple camera","5000mAh battery, 25W charging","Octa-core processor","Dual SIM, Android 14","PTA approved, 1 year warranty"] },
  { id: 5,  cat: "mobiles", name: "Orbit Note 8", price: 54999, old: 57999, rating: 4.6,
    colors: [["Titan Grey","#4a4f5c"],["Emerald","#1f8a6a"]],
    storage: [["8GB / 128GB",0],["8GB / 256GB",5000]],
    specs: ["6.7\" AMOLED display","64MP main camera, 4K video","5500mAh battery, 33W charging","Under-display fingerprint","Dual SIM, Android 14","PTA approved, 1 year warranty"] },
  { id: 6,  cat: "mobiles", name: "Titan Max 5G", price: 149999, rating: 4.9, tag: "Premium",
    colors: [["Obsidian","#15171d"],["Desert Titan","#b9a184"]],
    storage: [["12GB / 256GB",0],["16GB / 512GB",22000]],
    specs: ["6.8\" LTPO AMOLED 120Hz","200MP main + 3x periscope zoom","5000mAh battery, 100W charging","Flagship 4nm processor","IP68 water & dust resistant","PTA approved, 1 year warranty"] },
  { id: 7,  cat: "mobiles", name: "Lite Q3", price: 21999, rating: 4.2,
    colors: [["Black","#20232b"],["Aqua","#3fb8b0"]],
    storage: [["3GB / 64GB",0],["4GB / 64GB",2000]],
    specs: ["6.5\" HD+ display","13MP rear camera","5000mAh battery","Dual SIM, Android 14 Go","Big loud speaker","PTA approved, 1 year warranty"] },

  { id: 8,  cat: "chargers", name: "25W Fast Charger (Type-C)", price: 1850, old: 2200, rating: 4.6, color: "#f4f5f7",
    specs: ["25W USB-C PD fast charging","Charges 0–50% in about 30 min","Over-heat & short-circuit protection","Works with all Type-C phones","6 months warranty"] },
  { id: 9,  cat: "chargers", name: "45W Dual Port PD Charger", price: 3200, rating: 4.8, tag: "Hot", color: "#1f232c",
    specs: ["45W super fast charging","USB-C + USB-A dual ports","Charge 2 devices together","Smart power distribution","6 months warranty"] },
  { id: 10, cat: "chargers", name: "18W QC Charger with Cable", price: 950, rating: 4.3, color: "#f4f5f7",
    specs: ["18W quick charge 3.0","Micro USB / Type-C cable included","Compact travel size","Overload protection"] },
  { id: 11, cat: "chargers", name: "30W Car Charger", price: 1450, rating: 4.5, color: "#2a2e38",
    specs: ["Dual port USB-C + USB-A","30W fast charging in car","Blue LED indicator","Metal body, fits all sockets"] },

  { id: 12, cat: "cables", name: "Type-C to Type-C 60W Cable (1m)", price: 650, rating: 4.6, color: "#f2f2f2",
    specs: ["60W PD fast charging","480Mbps data transfer","Strong TPE body","1 metre length"] },
  { id: 13, cat: "cables", name: "Braided Type-C Cable (2m)", price: 950, old: 1100, rating: 4.7, color: "#2b6cb0",
    specs: ["Nylon braided, tangle-free","3A fast charging","10,000+ bend tested","2 metre length"] },
  { id: 14, cat: "cables", name: "3-in-1 Charging Cable", price: 750, rating: 4.4, color: "#1f232c",
    specs: ["Type-C + Micro USB + Lightning-style tips","Charge 3 phones at once","Braided 1.2m cable","Perfect for family use"] },

  { id: 15, cat: "covers", name: "Liquid Silicone Back Cover", price: 699, rating: 4.5, color: "#e56b6f",
    specs: ["Soft-touch liquid silicone","Micro-fibre lining inside","Raised camera protection","Available for all popular models"] },
  { id: 16, cat: "covers", name: "Shockproof Clear Case", price: 550, rating: 4.6, tag: "Best Seller", color: "#cfe3f5",
    specs: ["Crystal clear, anti-yellow","Air-cushion corners","Drop protection up to 2m","Slim fit, wireless charging friendly"] },
  { id: 17, cat: "covers", name: "Leather Flip Cover", price: 1200, rating: 4.4, color: "#7a4b2a",
    specs: ["Premium PU leather","Card slots inside","Stand mode for videos","Magnetic closure"] },

  { id: 18, cat: "audio", name: "AirBeat ANC Earbuds", price: 4999, old: 5999, rating: 4.7, tag: "Hot", color: "#f4f5f7",
    specs: ["Active noise cancellation","Bluetooth 5.3, low latency game mode","30 hours with case","Touch controls, IPX4"] },
  { id: 19, cat: "audio", name: "SoundPods Lite TWS", price: 2499, rating: 4.4, color: "#1f232c",
    specs: ["Bluetooth 5.3","20 hours with case","Clear calls with mic","Auto pairing"] },
  { id: 20, cat: "audio", name: "Wired Handsfree (3.5mm)", price: 450, rating: 4.2, color: "#f4f5f7",
    specs: ["Deep bass sound","In-line mic & button","3.5mm jack","1.2m tangle-free cable"] },
  { id: 21, cat: "audio", name: "Bass Neckband Wireless", price: 1999, rating: 4.5, color: "#c0392b",
    specs: ["Magnetic earbuds","25 hours playtime","Vibration call alert","Sweat resistant"] },

  { id: 22, cat: "power", name: "10000mAh Slim Power Bank", price: 3499, rating: 4.6, color: "#f4f5f7",
    specs: ["10000mAh real capacity","22.5W fast charging","Type-C input/output","Digital battery display"] },
  { id: 23, cat: "power", name: "20000mAh PD Power Bank", price: 5999, old: 6799, rating: 4.8, tag: "New", color: "#1f232c",
    specs: ["20000mAh high capacity","20W PD + 22.5W QC","Charge 3 devices together","Charges a phone 4–5 times"] },

  { id: 24, cat: "watches", name: "FitWatch S2", price: 4499, rating: 4.4, color: "#1f232c",
    specs: ["1.85\" HD touch display","Heart rate & SpO2 monitor","Bluetooth calling","7 days battery, IP67"] },
  { id: 25, cat: "watches", name: "ProWatch Ultra X", price: 8999, old: 10499, rating: 4.7, tag: "Hot", color: "#e67e22",
    specs: ["2.0\" AMOLED always-on display","Titanium-look body","100+ sports modes","Wireless charging, 10 days battery"] },

  { id: 26, cat: "glass", name: "9H Tempered Glass", price: 299, rating: 4.3, color: "#8ab4f8",
    specs: ["9H hardness","Full glue, full screen","Oleophobic anti-fingerprint","Free fitting at shop"] },
  { id: 27, cat: "glass", name: "Privacy Glass Protector", price: 650, rating: 4.5, tag: "New", color: "#3a3f4b",
    specs: ["Side-view privacy filter","Screen visible only to you","9H hardness","Free fitting at shop"] }
];

window.BANNERS = [
  { title: "Mega Mobile Week", sub: "Up to Rs 10,000 off on 5G phones", cta: "Shop Mobiles", go: "cat:mobiles", grad: ["#2563eb","#7c3aed"], art: "phone" },
  { title: "Accessories Fest", sub: "Chargers, cables & cases from Rs 299", cta: "Explore", go: "cat:chargers", grad: ["#0ea5a4","#2563eb"], art: "buds" },
  { title: "Cash on Delivery", sub: "All over Pakistan — order on WhatsApp", cta: "How it works", go: "more", grad: ["#f97316","#e11d48"], art: "power" }
];
