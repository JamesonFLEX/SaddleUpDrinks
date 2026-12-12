/* Google Analytics 4 for saddleupdrinks.com (loaded through Google tag / GTM container below)
   Events:
   - generate_lead  once per confirmed quote request: the form sets a one-time token after
                    Formspree answers OK, then opens thank-you.html?sent=1. Reloads, back/forward
                    and direct visits to the thank-you page never count.
   - form_start     first real interaction with the quote form (choice, typing), once per page.
   - call_click / email_click / social_click / review_click  link taps, with repeat taps of the
                    same link inside 2 seconds ignored. Links still open normally.
   Ad features are off. No personal details (name, phone, email) are ever sent. */
(function () {
  var ID = "GTM-NLS8BPPJ";
  if (!/^(G|GT|GTM)-[A-Z0-9]{6,}$/.test(ID)) return;
  if (!/(^|\.)saddleupdrinks\.com$/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false });
  if (ID.indexOf("G-") === 0) gtag("config", ID);

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);

  function ev(name, params) { try { gtag("event", name, params || {}); } catch (e) {} }

  /* ---- generate_lead: only after a confirmed submission, exactly once ---- */
  if (/\/thank-you(\.html)?$/.test(location.pathname)) {
    var flagged = /(^|[?&])sent=1(&|$)/.test(location.search.slice(1));
    var lead = null, storageOk = true;
    try {
      lead = JSON.parse(sessionStorage.getItem("su_lead") || "null");
      sessionStorage.removeItem("su_lead");                       // one-time token
    } catch (e) { storageOk = false; }
    if (flagged) { try { history.replaceState(history.state, "", location.pathname + location.hash); } catch (e) {} }
    var fresh = lead && typeof lead.t === "number" && Date.now() - lead.t < 30 * 60 * 1000;
    if (fresh || (flagged && !storageOk)) {                       // storage blocked: fall back to the one-time URL flag
      window.suConfirmedLead = { event_type: (fresh && lead.event_type) || "", service: (fresh && lead.service) || "" };  // read by pixel.js
      ev("generate_lead", {
        form_name: "quote_request",
        event_type: (fresh && lead.event_type) || "",
        service: (fresh && lead.service) || ""
      });
    }
  }

  /* ---- link taps (one listener, repeat taps of the same link ignored for 2s) ---- */
  var lastTap = {};
  function once(key) {
    var now = Date.now();
    if (lastTap[key] && now - lastTap[key] < 2000) return false;
    lastTap[key] = now; return true;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = (a.getAttribute("href") || "").trim();
    var box = a.closest("header,footer,section,nav,.mcta,.sticky");
    var where = { link_location: (box && (box.id || String(box.className).split(" ")[0])) || "page", page_path: location.pathname };
    var name = null;
    if (/^tel:\+?[0-9().\-\s]{7,}$/i.test(h)) name = "call_click";
    else if (/^mailto:[^@\s?]+@[^@\s?]+/i.test(h)) name = "email_click";
    else if (/instagram\.com|facebook\.com|yelp\./.test(h)) { name = "social_click"; where.network = (h.match(/instagram|facebook|yelp/) || [""])[0]; }
    else if (/g\.page|google\.com\/maps|maps\.app\.goo\.gl/.test(h)) name = "review_click";
    if (name && once(name + "|" + h)) ev(name, where);
  }, true);

  /* ---- form_start: first real interaction with the quote form ---- */
  var started = false;
  function start(e) {
    if (started || !e.target.closest) return;
    var form = e.target.closest(".book .fun");
    if (!form) return;
    if (e.type === "click" && !e.target.closest("button,a,input,select,textarea,label,[role=button]")) return;
    started = true; ev("form_start", { form_name: "quote_request" });
  }
  document.addEventListener("click", start, true);
  document.addEventListener("input", start, true);
  document.addEventListener("change", start, true);
})();
