/* Jilan Apps Official — direct message form (jilanapps.com contact section).
   PC/mobile visitor bina WhatsApp login ke message bhej sakta hai.
   Message Firestore (jilan-chat, free Spark) website_messages me save hota hai,
   Dr Asif inbox.html par Google login se dekhta hai. Spam: honeypot + time + rate limit. */
(function(){
  "use strict";
  var btn=document.getElementById("qDirect"); if(!btn) return;
  var KEY="AIzaSyCRSugFDu9Uvf85Qr9aprHsxD40aSjdJn0", STORE_WA="923007379385", loadedAt=Date.now();
  function v(id){var e=document.getElementById(id);return e?e.value.trim():"";}
  function status(t,ok){var e=document.getElementById("qStatus");if(e){e.textContent=t;e.style.color=ok?"#7ee2a8":"#ffb4a2";}}
  btn.addEventListener("click",function(){
    var name=v("qName"),phone=v("qPhone"),type=v("qType"),message=v("qMsg");
    if(v("qWebsite")){status("Message sent. Shukriya!",true);return;} /* honeypot = bot */
    if(Date.now()-loadedAt<3000){status("Please wait a moment and try again.");return;}
    if(name.length<2){status("Please write your name.");return;}
    if(phone.replace(/[^0-9]/g,"").length<7){status("Please write your mobile / WhatsApp number.");return;}
    if(message.length<3){status("Please write your message.");return;}
    try{
      var now=Date.now(),log=JSON.parse(localStorage.getItem("ja-msg-log")||"[]").filter(function(t){return now-t<3600000;});
      if(log.length>=3){status("Too many messages. Please try after some time, or WhatsApp us.");return;}
      log.push(now);localStorage.setItem("ja-msg-log",JSON.stringify(log));
    }catch(e){}
    btn.disabled=true;status("Sending…",true);
    var id="m"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    var body={writes:[{update:{name:"projects/jilan-chat/databases/(default)/documents/website_messages/"+id,
      fields:{name:{stringValue:name.slice(0,80)},phone:{stringValue:phone.slice(0,25)},
      business:{stringValue:type.slice(0,60)},message:{stringValue:message.slice(0,1500)},
      source:{stringValue:"jilanapps.com"},read:{booleanValue:false}}},
      updateTransforms:[{fieldPath:"createdAt",setToServerValue:"REQUEST_TIME"}],
      currentDocument:{exists:false}}]};
    fetch("https://firestore.googleapis.com/v1/projects/jilan-chat/databases/(default)/documents:commit?key="+KEY,
      {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.json();})
    .then(function(){
      status("✅ Message sent! Dr Asif ko mil gaya hai. Hum jald rabta karenge, In sha Allah.",true);
      var wa=document.createElement("a");
      wa.href="https://wa.me/"+STORE_WA+"?text="+encodeURIComponent("Assalam-o-Alaikum! Main "+name+" ("+phone+"). "+message);
      wa.target="_blank";wa.rel="noopener";wa.textContent=" WhatsApp par bhi copy bhejein →";
      wa.style.cssText="color:#7ee2a8;font-weight:700";
      document.getElementById("qStatus").appendChild(wa);
      ["qName","qPhone","qMsg"].forEach(function(i){var e=document.getElementById(i);if(e)e.value="";});
    })
    .catch(function(){status("Message nahi gaya. Internet check karke dobara try karein, ya WhatsApp button use karein.");})
    .then(function(){btn.disabled=false;});
  });
})();
