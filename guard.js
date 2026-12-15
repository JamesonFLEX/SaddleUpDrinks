/* Stops other sites from loading saddleupdrinks.com inside a hidden frame (clickjacking).
   GitHub Pages cannot send X-Frame-Options or frame-ancestors headers, so this runs first on every page:
   a framed copy is blanked, then the visitor is sent to the real page when the browser allows it. */
(function () {
  if (window.top === window.self) return;
  document.documentElement.style.display = "none";
  try { window.top.location.replace(window.self.location.href); } catch (e) {}
})();
