/* Meta Pixel for saddleupdrinks.com (pixel 536682988819877)
   Events:
   - PageView  every page
   - Lead      once per confirmed quote request (same one-time check ga.js uses on thank-you.html)
   - Contact   tap on the phone number, repeat taps inside 2 seconds ignored
   No names, phone numbers or emails are sent to Meta (no advanced matching). */
(function () {
  var ID = "536682988819877";
  if (!/(^|\.)saddleupdrinks\.com$/.test(location.hostname)) return;

  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq("init", ID);
  fbq("track", "PageView");

  /* Lead: ga.js (loaded first) confirms the one-time lead token and leaves the details here */
  var lead = window.suConfirmedLead;
  if (lead) {
    fbq("track", "Lead", { content_name: "quote_request", content_category: lead.event_type || "" });
  }

  var last = 0;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a) return;
    var now = Date.now(); if (now - last < 2000) return; last = now;
    fbq("track", "Contact", { content_name: "call_click" });
  }, true);
})();
