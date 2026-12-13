// Recovery when a JavaScript chunk fails to load.
//
// Why: every page's content (hero, forms, FAQ) sits in client components, so a single
// /_next/static/chunks/*.js file failing (flaky mobile network, a fetch error in Google's
// renderer, or HTML from an older deployment asking for chunks that the new deployment no
// longer serves) makes React throw away the server-rendered HTML and show Next's blank
// "Application error" page. Google's live test of /no-licence on 2026-12-13 saw exactly
// that and called the page a Soft 404.
//
// What this does (plain inline script, runs in <head> before any Next.js chunk, so it
// still works when the chunk that failed is one React needed):
//   1. Notices a failed /_next/static/*.js request while the page is still being taken
//      over by React (or a ChunkLoadError reported by app/global-error.tsx). After the page
//      is interactive, chunk errors (e.g. a failed Link prefetch) are left to Next.js.
//   2. Reloads the page ONCE per path per 5 minutes (guard kept in sessionStorage; no
//      storage, no reload). The URL, so gclid/utm parameters, is kept as is. Anything
//      typed into the forms is kept in sessionStorage for the reload (by field position;
//      the hero form's inputs have no names) and put back once React has taken over the
//      page, then deleted. Crawlers are never reloaded: they keep the server-rendered page.
//   3. If it can't reload (already retried, crawler, storage blocked) the visitor keeps the
//      server-rendered page and a banner appears at once ("Part of this page did not load.
//      Reload the page or call ..."). Webpack can take up to 120 s to give up on a failed
//      chunk; when React then gives up too, app/global-error.tsx shows a copy of the page
//      taken before React replaced it (or re-fetched), with head metadata and fonts put
//      back, and the same banner. The call links keep working throughout.
//   4. Forms: a form React hasn't taken over would submit natively (a GET to this URL with
//      the phone number in the query string). That is always stopped, and the banner says
//      why, so a submit never fails silently. On every load, values typed before React took
//      over (slow connections) are handed to React once it does; before this they showed in
//      the field but the hero form sent them empty.
//
// It never posts a lead and never calls gtag, so it cannot create a conversion.

import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/content";

export const CHUNK_RECOVERY_SCRIPT = `(function () {
  if (window.__blRecovery) return;
  var RETRY_KEY = "bl_chunk_retry", FORM_KEY = "bl_chunk_form";
  var RETRY_WINDOW = 5 * 60 * 1000, FORM_TTL = 10 * 60 * 1000;
  var CRAWLER = /bot|crawl|spider|slurp|Google-InspectionTool|Chrome-Lighthouse/i.test(navigator.userAgent || "");
  var st = { failed: null, reloading: false, snapshot: null, snapPath: null, head: null, headPath: null, htmlClass: "", listeners: [] };

  function store() { try { var s = window.sessionStorage; s.setItem("bl_probe", "1"); s.removeItem("bl_probe"); return s; } catch (e) { return null; } }
  function isChunk(u) { return typeof u === "string" && u.indexOf("/_next/static/") !== -1 && /\\.js(\\?|$)/.test(u); }
  // React marks every DOM node it has hydrated; <main> is rendered by each page.
  function pageHydrated() {
    var m = document.querySelector("main");
    if (m) for (var k in m) if (k.indexOf("__reactFiber$") === 0) return true;
    return false;
  }
  function isChunkError(err) { return !!err && (err.name === "ChunkLoadError" || /Loading (CSS )?chunk [^ ]+ failed/i.test(String(err.message || ""))); }

  // Scroll-reveal blocks are server-rendered at opacity 0 and only shown by JavaScript:
  // without it most of the page text would stay invisible. Show them.
  function unhide(root) {
    var els = root.querySelectorAll("[style*='opacity']");
    for (var i = 0; i < els.length; i++) if (els[i].style.opacity === "0") { els[i].style.opacity = "1"; els[i].style.transform = "none"; }
  }
  // A copy of the server-rendered body, without executable scripts. JSON-LD stays (inert).
  function clean(body) {
    var c = body.cloneNode(true);
    unhide(c);
    var bad = c.querySelectorAll("script:not([type='application/ld+json']),noscript,iframe,#bl-recovery-banner,#bl-recovery-banner-plain");
    for (var i = 0; i < bad.length; i++) bad[i].parentNode.removeChild(bad[i]);
    // Inert copy only: no inline handlers, no javascript: URLs (the server HTML has none today).
    var all = c.querySelectorAll("*");
    for (var j = 0; j < all.length; j++) {
      for (var a = all[j].attributes.length - 1; a >= 0; a--) {
        var at = all[j].attributes[a];
        if (/^on/i.test(at.name) || (/^(href|src|action|formaction|xlink:href)$/i.test(at.name) && /^\s*javascript:/i.test(at.value))) all[j].removeAttribute(at.name);
      }
    }
    return c.innerHTML;
  }
  function usable(body) { return !!body && !!body.querySelector("footer") && !!body.querySelector("main"); }
  // Head metadata (title, canonical, description, robots, Open Graph) and the font classes
  // on <html> are part of the page too: the error boundary renders a new <html> without
  // them, so keep copies and put them back.
  var HEAD_SEL = "title,link[rel='canonical'],meta[name='description'],meta[name='robots'],meta[property^='og:'],meta[name^='twitter:']";
  function takeHead() {
    if (st.head || !document.head || !document.head.querySelector("link[rel='canonical']")) return;
    var els = document.head.querySelectorAll(HEAD_SEL), out = [];
    for (var i = 0; i < els.length; i++) out.push(els[i].cloneNode(true));
    st.head = out;
    st.headPath = location.pathname;
    st.htmlClass = document.documentElement.className;
  }
  function restoreHead() {
    // Never put one route's title/canonical on another (e.g. after a client-side navigation).
    if (!st.head || st.headPath !== location.pathname) return;
    if (st.htmlClass && document.documentElement.className.indexOf(st.htmlClass) === -1) document.documentElement.className += " " + st.htmlClass;
    if (st.failed) document.documentElement.setAttribute("data-chunk-error", "1");
    for (var i = 0; i < st.head.length; i++) {
      var el = st.head[i], sel = el.tagName === "TITLE" ? "title" : el.tagName === "LINK" ? "link[rel='canonical']" :
        el.getAttribute("name") ? "meta[name='" + el.getAttribute("name") + "']" : "meta[property='" + el.getAttribute("property") + "']";
      if (!document.head.querySelector(sel)) document.head.appendChild(el.cloneNode(true));
    }
  }
  // React can leave the layout's JSON-LD in <body> while the snapshot brings its own copy.
  function dedupeLd() {
    var seen = {}, els = document.querySelectorAll("script[type='application/ld+json']");
    for (var i = 0; i < els.length; i++) {
      var t = els[i].textContent;
      if (seen[t]) els[i].parentNode.removeChild(els[i]); else seen[t] = 1;
    }
  }
  function takeSnapshot() {
    takeHead();
    if (!st.snapshot && usable(document.body) && document.readyState !== "loading") {
      st.snapshot = clean(document.body);
      st.snapPath = location.pathname;
    }
  }
  function getSnapshot() {
    // Copies belong to the route they were taken on; drop them if the URL has moved on.
    if (st.snapPath && st.snapPath !== location.pathname) { st.snapshot = null; st.snapPath = null; }
    if (st.headPath && st.headPath !== location.pathname) { st.head = null; st.headPath = null; }
    takeSnapshot();
    if (st.snapshot) return Promise.resolve(st.snapshot);
    // React already replaced the page: ask the server for the same HTML again.
    return fetch(location.href, { credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      var d = new DOMParser().parseFromString(t, "text/html");
      if (!st.head && d.head.querySelector("link[rel='canonical']")) {
        var els = d.head.querySelectorAll(HEAD_SEL); st.head = [];
        for (var i = 0; i < els.length; i++) st.head.push(document.importNode(els[i], true));
        st.headPath = location.pathname;
        st.htmlClass = d.documentElement.className;
      }
      if (usable(d.body)) { st.snapshot = clean(d.body); st.snapPath = location.pathname; }
      return st.snapshot;
    }).catch(function () { return null; });
  }

  // Form values survive the one reload (never the honeypot, never files). Keyed by form and
  // field position, not name: the hero form's inputs have no name attribute. The reloaded
  // page is the same server markup, so positions match; the type is checked as well.
  function formFields() {
    var out = [], forms = document.querySelectorAll("form");
    for (var f = 0; f < forms.length; f++) {
      var els = forms[f].elements;
      for (var i = 0; i < els.length; i++) {
        var el = els[i], t = (el.type || "").toLowerCase();
        if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.name === "company") continue;
        if (/^(hidden|file|password|submit|button|reset|image)$/.test(t)) continue;
        out.push({ k: f + ":" + i + ":" + t, el: el });
      }
    }
    return out;
  }
  function saveForms() {
    var s = store(); if (!s) return;
    var all = formFields(), v = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i].el, t = (el.type || "").toLowerCase();
      if ((t === "checkbox" || t === "radio") ? !el.checked : (!el.value || el.value === el.defaultValue)) continue;
      v.push([all[i].k, el.value]);
    }
    if (!v.length) return;
    try { s.setItem(FORM_KEY, JSON.stringify({ p: location.pathname, t: Date.now(), v: v })); } catch (e) {}
  }
  // Puts a value into a field so React's onChange sees it. React tracks the last value it
  // knows of; resetting that (assignment through the element) and then writing the real
  // value with the native setter makes the input event register as a change.
  function setValue(el, value) {
    try { el.value = ""; } catch (e) {}
    var proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, "value");
    if (d && d.set) d.set.call(el, value); else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  // Values typed (or autofilled) before React took over are shown in the field but are not
  // in React's state, so the form would send them empty. Hand them to React once it is up.
  function changed(el) {
    var t = (el.type || "").toLowerCase();
    if (t === "checkbox" || t === "radio") return el.checked !== el.defaultChecked;
    if (el.tagName === "SELECT") return el.selectedIndex >= 0 && !el.options[el.selectedIndex].defaultSelected;
    return !!el.value && el.value !== el.defaultValue;
  }
  function onHydrated() {
    // Read every value first: each onChange re-renders, and React then resets the other
    // controlled fields to its (still empty) state.
    var all = formFields(), byKey = {}, pending = [];
    for (var i = 0; i < all.length; i++) {
      byKey[all[i].k] = all[i].el;
      var t = (all[i].el.type || "").toLowerCase();
      if (t !== "checkbox" && t !== "radio" && changed(all[i].el)) pending.push([all[i].el, all[i].el.value]);
    }
    for (var p = 0; p < pending.length; p++) setValue(pending[p][0], pending[p][1]);
    // After a recovery reload: put back what was typed before it (then forget it).
    var s = store(), raw = s && s.getItem(FORM_KEY);
    if (!raw) return;
    s.removeItem(FORM_KEY);
    var saved; try { saved = JSON.parse(raw); } catch (e) { return; }
    if (!saved || saved.p !== location.pathname || Date.now() - saved.t > FORM_TTL) return;
    for (var j = 0; j < saved.v.length; j++) { var el = byKey[saved.v[j][0]]; if (el && !changed(el)) setValue(el, saved.v[j][1]); }
  }
  // Page stuck without React after the reload: show what was typed before it (plain DOM
  // values; kept in storage for a manual reload, expires after FORM_TTL).
  function fillFromSaved() {
    var s = store(), raw = s && s.getItem(FORM_KEY), saved;
    if (!raw) return;
    try { saved = JSON.parse(raw); } catch (e) { return; }
    if (!saved || saved.p !== location.pathname || Date.now() - saved.t > FORM_TTL) return;
    var all = formFields(), byKey = {};
    for (var i = 0; i < all.length; i++) byKey[all[i].k] = all[i].el;
    for (var j = 0; j < saved.v.length; j++) { var el = byKey[saved.v[j][0]]; if (el && !changed(el)) el.value = saved.v[j][1]; }
  }
  function watchHydration() {
    var tries = 0;
    (function wait() {
      if (pageHydrated()) onHydrated();
      else if (!st.failed && ++tries < 600) setTimeout(wait, 200);
    })();
  }

  function retryAllowed() {
    var s = store(); if (!s || CRAWLER) return false;
    try {
      var r = JSON.parse(s.getItem(RETRY_KEY) || "null");
      if (r && r.p === location.pathname && Date.now() - r.t < RETRY_WINDOW) return false;
      s.setItem(RETRY_KEY, JSON.stringify({ p: location.pathname, t: Date.now() }));
      return true;
    } catch (e) { return false; }
  }
  // Plain-DOM banner for the time before React has given up (it can't render anything
  // itself then). Fixed position, so it doesn't move the page.
  var BANNER_CSS = "position:fixed;top:0;left:0;right:0;z-index:2147483646;background:#e7ac40;color:#0c0c0c;padding:10px 16px;font:600 15px/1.4 system-ui,sans-serif;text-align:center";
  function bannerHtml(msg, loading) {
    var call = '<a href="tel:${PHONE_TEL}" style="color:inherit;text-decoration:underline">${PHONE_DISPLAY}</a>';
    return loading ? msg + " Please try again in a moment, or call " + call + "."
      : msg + ' <a href="" data-bl-reload style="color:inherit;text-decoration:underline">Reload the page</a> or call ' + call + ".";
  }
  function showBanner(msg, loading) {
    if (!document.body) { document.addEventListener("DOMContentLoaded", function () { showBanner(msg, loading); }); return; }
    if (document.getElementById("bl-recovery-banner")) return; // React's banner (global-error) is up
    var b = document.getElementById("bl-recovery-banner-plain");
    if (!b) {
      b = document.createElement("div");
      b.id = "bl-recovery-banner-plain";
      b.setAttribute("role", "alert");
      b.setAttribute("style", BANNER_CSS);
      document.body.appendChild(b);
      b.addEventListener("click", function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-bl-reload")) { e.preventDefault(); reloadNow(); } });
      watchBanner();
    }
    b.innerHTML = bannerHtml(msg || "Part of this page did not load.", loading);
  }
  // Remove the plain banner once React's own banner is up, or if the page turns out to have
  // loaded after all.
  function watchBanner() {
    var n = 0, t = setInterval(function () {
      var b = document.getElementById("bl-recovery-banner-plain");
      if (!b) { clearInterval(t); return; }
      if (document.getElementById("bl-recovery-banner") || pageHydrated()) { b.parentNode.removeChild(b); clearInterval(t); }
      else if (++n > 300) clearInterval(t);
    }, 500);
  }
  function reloadNow() { saveForms(); st.reloading = true; location.reload(); }

  function notify() { for (var i = 0; i < st.listeners.length; i++) try { st.listeners[i](); } catch (e) {} }

  function fail(what) {
    if (st.failed) return;
    st.failed = String(what || "unknown");
    document.documentElement.setAttribute("data-chunk-error", "1");
    takeSnapshot();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", takeSnapshot);
    if (retryAllowed()) {
      st.reloading = true;
      saveForms();
      location.reload();
    } else {
      showBanner();
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { unhide(document); fillFromSaved(); });
      else { unhide(document); fillFromSaved(); }
    }
    notify();
    setTimeout(plainFallback, 2500);
  }

  // Leaving the page aborts chunk downloads still in flight, and those fire "error" too:
  // not a failure. (Reset after 3 s in case the navigation was cancelled, e.g. a tel: link.)
  var leaving = false, leaveTimer;
  function markLeaving() { leaving = true; clearTimeout(leaveTimer); leaveTimer = setTimeout(function () { leaving = false; }, 3000); }
  window.addEventListener("beforeunload", markLeaving);
  window.addEventListener("pagehide", markLeaving);

  // Resource errors don't bubble, but window sees them in the capture phase, before
  // webpack's own handler turns them into a ChunkLoadError.
  window.addEventListener("error", function (e) {
    if (leaving || pageHydrated()) return;
    var t = e.target;
    if (t && t.tagName === "SCRIPT" && isChunk(t.src)) fail(t.src);
    else if (isChunkError(e.error)) fail(e.error.message);
  }, true);
  window.addEventListener("unhandledrejection", function (e) { if (!leaving && !pageHydrated() && isChunkError(e.reason)) fail(e.reason.message); });

  // A form that React hasn't taken over would submit natively: a GET to this URL with the
  // phone number in the query string. Stop that, and say why (never a silent failure).
  window.addEventListener("submit", function (e) {
    var f = e.target;
    if (e.defaultPrevented || !f || f.tagName !== "FORM" || f.getAttribute("action")) return;
    e.preventDefault();
    if (st.failed) { saveForms(); showBanner("This form could not load."); }
    else showBanner("This form is still loading.", true);
  });

  // Last resort if app/global-error.tsx itself could not load: Next's own error page is
  // up. Put the page back with plain DOM.
  function plainFallback() {
    if (!st.failed || st.reloading || document.getElementById("bl-recovery")) return;
    if (!document.body || document.querySelector("main")) return;
    getSnapshot().then(function (html) {
      if (!html || document.getElementById("bl-recovery")) return;
      restoreHead();
      document.body.innerHTML = '<div id="bl-recovery">' + html + "</div>";
      dedupeLd();
      fillFromSaved();
      showBanner();
    });
  }
  window.addEventListener("load", function () { setTimeout(plainFallback, 1500); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", takeHead); else takeHead();

  window.__blRecovery = {
    state: st, fail: fail, isChunkError: isChunkError, getSnapshot: getSnapshot, restoreHead: restoreHead, dedupeLd: dedupeLd, fillFromSaved: fillFromSaved,
    reloadNow: reloadNow,
    subscribe: function (fn) { st.listeners.push(fn); }
  };
  // Saved form values are only for the reload right after a failure: drop old ones.
  (function () {
    var s = store(), raw = s && s.getItem(FORM_KEY);
    if (!raw) return;
    try { if (Date.now() - JSON.parse(raw).t > FORM_TTL) s.removeItem(FORM_KEY); } catch (e) { s.removeItem(FORM_KEY); }
  })();
  watchHydration();
})();`;
