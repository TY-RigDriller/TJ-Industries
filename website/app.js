/* TJ Industries website — talks to the same Google Apps Script backend as the mobile app. */
(function () {
  "use strict";

  /* ============================== helpers ============================== */

  var C = window.TJ_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function h(t, a) {
    var e = document.createElement(t);
    Object.keys(a || {}).forEach(function (n) {
      var v = a[n];
      if (v === null || v === undefined || v === false) return;
      if (n === "class") e.className = v;
      else if (n.indexOf("on") === 0) e.addEventListener(n.slice(2), v);
      else e.setAttribute(n, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      [].concat(arguments[i]).forEach(function (c) {
        if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
      });
    }
    return e;
  }
  var digits = function (s) { return String(s || "").replace(/\D/g, "").replace(/^00/, ""); };
  var isEmail = function (s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim()); };
  var days = function (t) { return t ? Math.floor((Date.now() - t) / 864e5) : null; };
  var isDue = function (c) { return !c.lastReminded || days(c.lastReminded) >= 30; };
  var fillName = function (tpl, name) { return tpl.split("{name}").join(name || "there"); };
  var newId = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); };
  var waLink = function (num, text) { return "https://wa.me/" + digits(num) + (text ? "?text=" + encodeURIComponent(text) : ""); };
  var mailLink = function (to, subject, body) { return "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body); };
  var say = function (el, text, kind) { el.hidden = !text; el.textContent = text || ""; el.className = "note" + (kind ? " " + kind : ""); };
  function fmt(t) {
    var d = new Date(t), m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var p = function (n) { return ("0" + n).slice(-2); };
    return d.getDate() + " " + m[d.getMonth()] + " " + d.getFullYear() + ", " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (x) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) { /* private mode */ } }
  };
  function openLink(href, newTab) {
    var a = h("a", { href: href, target: newTab ? "_blank" : null, rel: "noopener" });
    document.body.append(a); a.click(); a.remove();
  }
  function toast(text, kind) {
    var el = h("div", { class: "toast " + (kind || "") }, text);
    $("#toasts").append(el);
    setTimeout(function () { el.remove(); }, kind === "err" ? 5000 : 3200);
  }

  /* ============================== language ============================== */

  var STR = {
    en: {
      home: "Home", services: "Services", projectGallery: "Project gallery", enquiry: "Enquiry",
      sendEnquiry: "Send an enquiry", seeProjects: "See our projects", recentWork: "Recent work",
      recentWorkSub: "A few photos from our completed projects.", viewGallery: "View full gallery",
      whatWeDo: "What we do", projectGallerySub: "Photos of work TJ Industries has completed. Tap a project to see all its photos.",
      noProjects: "Our completed projects will appear here soon.", noServices: "Our services will appear here soon.",
      photos: "{n} photos", photoOf: "{i} of {n}", previous: "Previous", next: "Next", close: "Close",
      yourName: "Your name", phoneLabel: "Phone / WhatsApp number (with country code)", emailOptional: "Email (optional)",
      whatDoYouNeed: "What do you need?", optin: "Save my number so TJ Industries can send me a monthly update. I can opt out any time.",
      sendEnquiryBtn: "Send enquiry", sending: "Sending…",
      thanks: "Thank you, {name}. We received your enquiry and will contact you soon.",
      alsoWhatsApp: "Also send on WhatsApp", alsoEmail: "Also send by email", sendWhatsApp: "Send on WhatsApp", sendEmail: "Send by email",
      offlineSaved: "No internet right now. Your enquiry is saved in this browser and will be sent automatically when you are back online. You can also send it now:",
      failedSaved: "We could not reach our server. Your enquiry is saved and we will keep trying. You can also send it now:",
      queuedSent: "Your saved enquiry has been sent.",
      errName: "Please enter your name.", errPhone: "Enter your number with the country code.", errEmail: "The email address does not look right.", errMessage: "Please tell us what you need.",
      enquiryTab: "Enquiry", quoteTab: "Request a quote", quoteTitle: "Request a quote", serviceNeeded: "Service needed",
      siteLocation: "Site location", preferredDate: "Preferred start date", budget: "Approximate budget (optional)", details: "Job details", sendQuote: "Request quote",
      contact: "Contact", callUs: "Call us", whatsappUs: "WhatsApp us", emailUs: "Email",
      aboutUs: "About us", reviews: "What customers say", beforeAfter: "Before and after", before: "Before", after: "After", dragToCompare: "Drag to compare.",
      faq: "Questions and answers", findUs: "Find us", directions: "Get directions", profilePdf: "Download company profile (PDF)",
      privacy: "Privacy note", privacyTitle: "Your privacy",
      privacyBody: "When you send an enquiry we store your name, phone number, email (if given) and message so we can reply. If you tick “monthly update”, we also keep your number to send you one message a month.\n\nYour details are kept in TJ Industries’ private Google account and are never sold or shared.\n\nTo stop the monthly update, reply STOP to any message or tell us by phone or email and we will delete your number.",
      offlineBanner: "You are offline. Showing saved content.", getApp: "Download our app", getAppSub: "Send enquiries and see our latest projects on your phone.", apk: "Download APK (Android)",
      langBtn: "العربية", other: "Other"
    },
    ar: {
      home: "الرئيسية", services: "الخدمات", projectGallery: "معرض المشاريع", enquiry: "استفسار",
      sendEnquiry: "أرسل استفسارًا", seeProjects: "شاهد مشاريعنا", recentWork: "أعمال حديثة",
      recentWorkSub: "صور من مشاريعنا المنجزة.", viewGallery: "عرض المعرض كاملًا",
      whatWeDo: "ماذا نقدم", projectGallerySub: "صور الأعمال التي أنجزتها TJ Industries. اضغط على مشروع لرؤية كل صوره.",
      noProjects: "ستظهر مشاريعنا المنجزة هنا قريبًا.", noServices: "ستظهر خدماتنا هنا قريبًا.",
      photos: "{n} صور", photoOf: "{i} من {n}", previous: "السابق", next: "التالي", close: "إغلاق",
      yourName: "اسمك", phoneLabel: "رقم الهاتف / واتساب (مع رمز الدولة)", emailOptional: "البريد الإلكتروني (اختياري)",
      whatDoYouNeed: "ماذا تحتاج؟", optin: "احفظ رقمي لتتمكن TJ Industries من إرسال تحديث شهري لي. يمكنني إلغاء الاشتراك في أي وقت.",
      sendEnquiryBtn: "إرسال الاستفسار", sending: "جارٍ الإرسال…",
      thanks: "شكرًا لك يا {name}. استلمنا استفسارك وسنتواصل معك قريبًا.",
      alsoWhatsApp: "أرسل أيضًا عبر واتساب", alsoEmail: "أرسل أيضًا بالبريد", sendWhatsApp: "أرسل عبر واتساب", sendEmail: "أرسل بالبريد",
      offlineSaved: "لا يوجد اتصال بالإنترنت. تم حفظ استفسارك وسيُرسل تلقائيًا عند عودة الاتصال. يمكنك أيضًا إرساله الآن:",
      failedSaved: "تعذّر الوصول إلى الخادم. تم حفظ استفسارك وسنحاول مجددًا. يمكنك أيضًا إرساله الآن:",
      queuedSent: "تم إرسال استفسارك المحفوظ.",
      errName: "يرجى إدخال اسمك.", errPhone: "أدخل رقمك مع رمز الدولة.", errEmail: "عنوان البريد الإلكتروني غير صحيح.", errMessage: "يرجى إخبارنا بما تحتاجه.",
      enquiryTab: "استفسار", quoteTab: "طلب عرض سعر", quoteTitle: "طلب عرض سعر", serviceNeeded: "الخدمة المطلوبة",
      siteLocation: "موقع العمل", preferredDate: "تاريخ البدء المفضل", budget: "الميزانية التقريبية (اختياري)", details: "تفاصيل العمل", sendQuote: "اطلب عرض السعر",
      contact: "تواصل معنا", callUs: "اتصل بنا", whatsappUs: "راسلنا واتساب", emailUs: "البريد",
      aboutUs: "من نحن", reviews: "آراء العملاء", beforeAfter: "قبل وبعد", before: "قبل", after: "بعد", dragToCompare: "اسحب للمقارنة.",
      faq: "أسئلة وأجوبة", findUs: "موقعنا", directions: "احصل على الاتجاهات", profilePdf: "تنزيل ملف الشركة (PDF)",
      privacy: "ملاحظة الخصوصية", privacyTitle: "خصوصيتك",
      privacyBody: "عند إرسال استفسار نحفظ اسمك ورقم هاتفك وبريدك (إن وُجد) ورسالتك لنتمكن من الرد. إذا اخترت “التحديث الشهري” نحتفظ برقمك لإرسال رسالة واحدة شهريًا.\n\nتُحفظ بياناتك في حساب Google الخاص بـ TJ Industries ولا تُباع أو تُشارك أبدًا.\n\nلإيقاف التحديث الشهري، أرسل STOP ردًا على أي رسالة أو أخبرنا هاتفيًا أو بالبريد وسنحذف رقمك.",
      offlineBanner: "أنت غير متصل. يتم عرض المحتوى المحفوظ.", getApp: "حمّل تطبيقنا", getAppSub: "أرسل استفساراتك وشاهد أحدث مشاريعنا على هاتفك.", apk: "تنزيل APK (أندرويد)",
      langBtn: "English", other: "أخرى"
    }
  };
  var lang = LS.get("tj.lang", "en");
  function t(k, vars) {
    var s = (STR[lang] && STR[lang][k]) || STR.en[k] || k;
    Object.keys(vars || {}).forEach(function (v) { s = s.split("{" + v + "}").join(String(vars[v])); });
    return s;
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(function (e) { e.textContent = t(e.dataset.i18n); });
    $("#langBtn").textContent = t("langBtn");
    $("#privBody").textContent = t("privacyBody");
    setMode(MODE);
    renderSite();
  }
  $("#langBtn").addEventListener("click", function () { lang = lang === "ar" ? "en" : "ar"; LS.set("tj.lang", lang); applyLang(); });

  /* ============================== theme ============================== */

  var theme = LS.get("tj.theme", "system");
  function applyTheme() {
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
    $("#themeLbl").textContent = theme === "system" ? "Auto" : theme === "dark" ? "Dark" : "Light";
  }
  $("#themeBtn").addEventListener("click", function () {
    theme = theme === "system" ? "dark" : theme === "dark" ? "light" : "system";
    LS.set("tj.theme", theme); applyTheme();
  });
  applyTheme();

  /* ============================== backend ============================== */

  function ApiError(code, message, retryAfter) { this.code = code; this.message = message; this.retryAfter = retryAfter; }
  ApiError.prototype = Object.create(Error.prototype);
  var backendUrl = function () { return LS.get("tj.backend", "") || C.BACKEND_URL || ""; };
  var PIN = "";

  function call(action, params, opts) {
    opts = opts || {};
    var url = opts.url || backendUrl();
    if (!url) return Promise.reject(new ApiError("not_configured", "The website is not connected to the backend yet. Put the Apps Script URL in config.js."));
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, opts.timeout || 30000);
    var body = Object.assign({ action: action }, params || {});
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined, redirect: "follow" })
      .catch(function (e) {
        throw e && e.name === "AbortError"
          ? new ApiError("timeout", "The server took too long to answer. Check your internet and try again.")
          : new ApiError("network", "No internet connection. Connect to the internet and try again.");
      })
      .then(function (res) {
        return res.json().catch(function () {
          throw new ApiError("bad_reply", "The server sent an unexpected reply. Check that the backend URL ends with /exec and the web app access is “Anyone”.");
        });
      })
      .then(function (json) {
        clearTimeout(timer);
        if (!json.ok) throw new ApiError(json.error || "server_error", json.message || "Server error. Please try again.", json.retryAfter);
        return json;
      }, function (e) { clearTimeout(timer); throw e; });
  }
  var owner = function (action, params, opts) { return call(action, Object.assign({}, params || {}, { pin: PIN }), opts); };
  var msgOf = function (e) { return (e && e.message) || "Something went wrong. Please try again."; };
  var isNet = function (e) { return e && (e.code === "network" || e.code === "timeout"); };

  /* ============================== site content ============================== */

  var DEFAULT_FEATURES = { about: true, reviews: true, beforeAfter: true, quote: true, map: true, arabic: true, profilePdf: false, faq: true, privacy: true };
  var S = {
    site: { settings: { tagline: C.tagline, sub: C.sub, phone: C.phone, whatsapp: C.whatsapp, email: C.email, address: "", mapsQuery: "TJ Industries", about: "", features: DEFAULT_FEATURES, faq: [], reviews: [] }, services: [], projects: [] },
    loaded: false, owner: false, enq: [], con: [], tpl: "", cfg: null
  };
  function normalise(s) {
    var st = Object.assign({}, S.site.settings, s.settings || {});
    st.features = Object.assign({}, DEFAULT_FEATURES, (s.settings && s.settings.features) || {});
    st.faq = Array.isArray(st.faq) ? st.faq : [];
    st.reviews = Array.isArray(st.reviews) ? st.reviews : [];
    st.whatsapp = digits(st.whatsapp) || C.whatsapp;
    return { settings: st, services: s.services || [], projects: s.projects || [] };
  }
  function loadSite() {
    var cached = LS.get("tj.site", null);
    if (cached && !S.loaded) { S.site = normalise(cached); renderSite(); }
    return call("getSite", {}, { timeout: 20000 }).then(function (s) {
      S.site = normalise(s); S.loaded = true; LS.set("tj.site", S.site); $("#offline").hidden = true; renderSite();
    }, function (e) {
      $("#offline").hidden = !isNet(e);
      if (!isNet(e)) console.warn("TJ Industries backend:", e.message);
      renderSite();
    });
  }

  function renderSite() {
    var s = S.site.settings, f = s.features;
    $("#tag").textContent = s.tagline || C.tagline;
    $("#sub").textContent = s.sub || C.sub;
    $("#addr").textContent = s.address || "";
    $("#ph").textContent = "Phone: " + s.phone;
    $("#em").textContent = "Email: " + s.email;
    $("#callb").href = "tel:+" + s.whatsapp;
    $("#wab").href = waLink(s.whatsapp);
    $("#fab").href = waLink(s.whatsapp);
    $("#emb").href = mailLink(s.email, "Enquiry for TJ Industries", "");
    $("#langBtn").hidden = !f.arabic;
    if (!f.arabic && lang === "ar") { lang = "en"; LS.set("tj.lang", "en"); applyLang(); return; }
    $$(".privLink").forEach(function (a) { a.hidden = !f.privacy; });

    // services
    var svc = $("#svc"); svc.replaceChildren();
    if (!S.site.services.length) svc.append(h("div", { class: "empty" }, t("noServices")));
    S.site.services.forEach(function (x) { svc.append(h("div", {}, h("h3", {}, x.title), x.description ? h("p", {}, x.description) : null)); });

    renderProjects();

    // before / after
    var ba = f.beforeAfter ? S.site.projects.filter(function (p) { return p.beforeAfter && p.photos.length >= 2; })[0] : null;
    $("#baSec").hidden = !ba;
    if (ba) {
      var box = h("div", { class: "ba", style: "--pos:50%" },
        h("img", { src: ba.photos[1].url, alt: t("after") + " — " + ba.title, loading: "lazy" }),
        h("img", { class: "before", src: ba.photos[0].url, alt: t("before") + " — " + ba.title, loading: "lazy" }),
        h("span", { class: "lab", style: "left:8px" }, t("before")), h("span", { class: "lab", style: "right:8px" }, t("after")),
        h("span", { class: "handle" }),
        h("input", { type: "range", min: "0", max: "100", value: "50", "aria-label": t("beforeAfter") + ": " + ba.title, oninput: function (e) { box.style.setProperty("--pos", e.target.value + "%"); } }));
      $("#baBox").replaceChildren(box, h("p", { style: "color:var(--mute)" }, ba.title + " — " + t("dragToCompare")));
    }

    // about, reviews, faq
    $("#aboutSec").hidden = !(f.about && s.about);
    $("#about").textContent = s.about || "";
    $("#revSec").hidden = !(f.reviews && s.reviews.length);
    $("#revList").replaceChildren.apply($("#revList"), s.reviews.map(function (r) {
      var n = Math.max(1, Math.min(5, Number(r.rating) || 5));
      return h("figure", { class: "review", style: "margin:0" }, h("div", { class: "stars", "aria-label": n + " out of 5 stars" }, "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n)),
        h("blockquote", { style: "margin:8px 0 0" }, "“" + r.text + "”"), r.name ? h("figcaption", { class: "who" }, "— " + r.name) : null);
    }));
    $("#faqSec").hidden = !(f.faq && s.faq.length);
    $("#faqList").replaceChildren.apply($("#faqList"), s.faq.map(function (q) { return h("details", {}, h("summary", {}, q.q), h("p", {}, q.a)); }));

    // map + profile
    var showPdf = f.profilePdf && s.profilePdfUrl;
    $("#mapSec").hidden = !(f.map || showPdf);
    $("#mapFrame").hidden = !f.map;
    $("#mapCol").querySelector("h2").hidden = !f.map;
    $("#dirBtn").hidden = !f.map;
    $("#mapAddr").textContent = f.map ? s.address || "" : "";
    var q = s.mapsQuery || s.address || "TJ Industries";
    $("#dirBtn").href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(q);
    var src = "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&output=embed";
    if (f.map && $("#mapFrame").getAttribute("src") !== src) $("#mapFrame").setAttribute("src", src);
    $("#pdfBtn").hidden = !showPdf;
    if (showPdf) $("#pdfBtn").href = s.profilePdfUrl;

    // download the app
    $("#playBtn").hidden = !s.playUrl; $("#playBtn").href = s.playUrl || "#";
    $("#iosBtn").hidden = !s.appStoreUrl; $("#iosBtn").href = s.appStoreUrl || "#";
    $("#apkBtn").hidden = !s.apkUrl; $("#apkBtn").href = s.apkUrl || "#";
    $("#appSec").hidden = !(s.playUrl || s.appStoreUrl || s.apkUrl);

    // quote form
    $("#modeSeg").hidden = !f.quote;
    if (!f.quote && MODE === "quote") setMode("enquiry");
    renderChips();
    if (S.owner) renderManageProjects();
  }

  function renderProjects() {
    var L = $("#projList"); L.replaceChildren();
    var P = S.site.projects;
    if (!P.length) L.append(h("div", { class: "empty" }, t("noProjects")));
    P.forEach(function (p) {
      L.append(h("article", { class: "proj" },
        h("button", { class: "cover", type: "button", "aria-label": "View photos of " + p.title, onclick: function () { openLb(p, 0); } },
          h("img", { src: p.photos[0].url, alt: p.title, loading: "lazy" }),
          p.photos.length > 1 ? h("span", { class: "cnt" }, t("photos", { n: p.photos.length })) : null),
        h("div", { class: "b" }, h("h3", {}, p.title), p.description ? h("p", {}, p.description) : null)));
    });
    // Recent work: the first photo of each project, then the second of each, up to 6.
    var pics = [];
    for (var r = 0; pics.length < 6; r++) {
      var any = false;
      P.forEach(function (p) { if (pics.length < 6 && p.photos[r]) { pics.push({ p: p, i: r }); any = true; } });
      if (!any) break;
    }
    var R = $("#recentList"); R.replaceChildren();
    $("#recent").hidden = !pics.length;
    pics.forEach(function (x) {
      R.append(h("button", { type: "button", "aria-label": "View photo from " + x.p.title, onclick: function () { openLb(x.p, x.i); } },
        h("img", { src: x.p.photos[x.i].thumb, alt: x.p.title, loading: "lazy" })));
    });
  }

  /* ============================== lightbox ============================== */

  var LB = { p: null, i: 0 };
  function openLb(p, i) { LB = { p: p, i: i }; drawLb(); var d = $("#lb"); if (!d.open) d.showModal(); }
  function drawLb() {
    var p = LB.p, n = p.photos.length, img = $("#lbi");
    img.classList.remove("zoom");
    img.src = p.photos[LB.i].url; img.alt = p.title;
    $("#lbt").textContent = p.title;
    $("#lbd").textContent = p.description || "";
    $("#lbc").textContent = n > 1 ? t("photoOf", { i: LB.i + 1, n: n }) : "";
    $("#lbc").hidden = n < 2;
    $("#lbp").hidden = $("#lbn").hidden = n < 2;
  }
  function step(d) { var n = LB.p.photos.length; LB.i = (LB.i + d + n) % n; drawLb(); }
  $("#lbp").onclick = function () { step(lang === "ar" ? 1 : -1); };
  $("#lbn").onclick = function () { step(lang === "ar" ? -1 : 1); };
  $("#lbx").onclick = function () { $("#lb").close(); };
  $("#lbi").onclick = function (e) { e.target.classList.toggle("zoom"); };
  $("#lb").addEventListener("click", function (e) { if (e.target.id === "lb") $("#lb").close(); });
  $("#lb").addEventListener("keydown", function (e) {
    if (!LB.p || LB.p.photos.length < 2) return;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });
  (function () {
    var x0 = null;
    $("#lbwrap").addEventListener("touchstart", function (e) { x0 = e.touches.length === 1 && !$("#lbi").classList.contains("zoom") ? e.touches[0].clientX : null; }, { passive: true });
    $("#lbwrap").addEventListener("touchend", function (e) {
      if (x0 === null || !LB.p || LB.p.photos.length < 2) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });
  })();

  /* ============================== dialogs ============================== */

  function dialog(o) {
    return new Promise(function (resolve) {
      var d = $("#dlg"), pw = $("#dpw"), err = $("#de"), ok = $("#dok"), busy = false;
      $("#dt").hidden = !o.title; $("#dt").textContent = o.title || "";
      $("#dm").textContent = o.message;
      $("#dpl").hidden = !o.password; pw.value = ""; err.hidden = true;
      ok.textContent = o.okLabel || "OK";
      ok.className = "btn" + (o.danger ? " danger" : "");
      $("#dno").hidden = !!o.infoOnly;
      $("#dno").textContent = o.cancelLabel || "Cancel";
      var finish = function (v) { cleanup(); if (d.open) d.close(); resolve(v); };
      var onSubmit = function (e) {
        e.preventDefault();
        if (busy) return;
        if (!o.password) return finish(true);
        busy = true; ok.disabled = true;
        Promise.resolve(o.onSubmit(pw.value)).then(function (problem) {
          busy = false; ok.disabled = false;
          if (problem) { err.textContent = problem; err.hidden = false; pw.value = ""; pw.focus(); return; }
          finish(true);
        });
      };
      var onCancel = function (e) { if (e) e.preventDefault(); if (!busy) finish(false); };
      function cleanup() { $("#dlgForm").removeEventListener("submit", onSubmit); $("#dno").removeEventListener("click", onCancel); d.removeEventListener("cancel", onCancel); }
      $("#dlgForm").addEventListener("submit", onSubmit);
      $("#dno").addEventListener("click", onCancel);
      d.addEventListener("cancel", onCancel);
      d.showModal();
      if (o.password) pw.focus(); else ok.focus();
    });
  }
  var confirmBox = function (message, okLabel, danger) { return dialog({ message: message, okLabel: okLabel, danger: danger }); };
  var askPassword = function (message, okLabel, onSubmit) { return dialog({ message: message, okLabel: okLabel, password: true, onSubmit: onSubmit }); };

  function sheet(title, message, options) {
    var d = $("#sheet");
    $("#st").textContent = title; $("#sm").textContent = message || "";
    $("#so").replaceChildren.apply($("#so"), options.map(function (o) {
      return h("button", { class: "opt", type: "button", onclick: function () { d.close(); o.run(); } },
        h("span", { "aria-hidden": "true", style: "font-size:22px;color:var(--acc);width:28px;text-align:center" }, o.icon),
        h("span", {}, h("b", {}, o.label), h("small", {}, o.description)));
    }));
    $("#sx").onclick = function () { d.close(); };
    d.showModal();
  }

  /* ============================== enquiry form ============================== */

  var MODE = "enquiry", SERVICE = "";
  function setMode(m) {
    MODE = m;
    $$("#modeSeg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
    $("#quoteFields").hidden = m !== "quote";
    $("#formTitle").textContent = m === "quote" ? t("quoteTitle") : t("sendEnquiry");
    $("#msgLbl").textContent = m === "quote" ? t("details") : t("whatDoYouNeed");
    $("#send").textContent = m === "quote" ? t("sendQuote") : t("sendEnquiryBtn");
  }
  $$("#modeSeg button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.mode); }); });
  function renderChips() {
    var titles = S.site.services.map(function (x) { return x.title; }).concat([t("other")]);
    $("#svcChips").replaceChildren.apply($("#svcChips"), titles.map(function (title) {
      return h("button", { type: "button", role: "radio", "aria-pressed": String(SERVICE === title), "aria-checked": String(SERVICE === title), onclick: function () { SERVICE = SERVICE === title ? "" : title; renderChips(); } }, title);
    }));
  }

  var enquiryText = function (v) {
    return "New enquiry from " + v.name + " (+" + v.phone + ")" + (v.email ? " " + v.email : "") + ": " + v.message + " | Monthly updates: " + (v.optin ? "Yes" : "No");
  };
  function offer(kind, v) {
    var s = S.site.settings, text = enquiryText(v), subject = (v.type === "quote" ? "Quote request from " : "Enquiry from ") + v.name;
    say($("#fmsg"), kind === "sent" ? t("thanks", { name: v.name }) : kind === "offline" ? t("offlineSaved") : t("failedSaved"), kind === "sent" ? "ok" : "");
    $("#after").replaceChildren(
      h("a", { class: "btn sm" + (kind === "sent" ? " alt" : ""), target: "_blank", rel: "noopener", href: waLink(s.whatsapp, text) }, kind === "sent" ? t("alsoWhatsApp") : t("sendWhatsApp")),
      h("a", { class: "btn alt sm", href: mailLink(s.email, subject, text) }, kind === "sent" ? t("alsoEmail") : t("sendEmail")));
    $("#after").hidden = false;
  }

  var queue = function () { return LS.get("tj.queue", []); };
  function enqueue(p) { var q = queue(); if (!q.some(function (x) { return x.clientId === p.clientId; })) q.push(p); LS.set("tj.queue", q); }
  var flushing = false;
  function flushQueue() {
    var q = queue();
    if (flushing || !q.length || !backendUrl()) return;
    flushing = true;
    var left = [], sent = 0;
    q.reduce(function (pr, p) {
      return pr.then(function () {
        return call("submitEnquiry", p).then(function () { sent++; }, function (e) { if (e.code !== "invalid") left.push(p); });
      });
    }, Promise.resolve()).then(function () {
      LS.set("tj.queue", left); flushing = false;
      if (sent) toast(t("queuedSent"), "ok");
    });
  }
  window.addEventListener("online", function () { $("#offline").hidden = true; flushQueue(); loadSite(); });
  window.addEventListener("offline", function () { $("#offline").hidden = false; });
  setInterval(flushQueue, 60000);

  $("#enquiry").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, b = $("#send"), m = $("#fmsg");
    var name = f.elements.name.value.trim(), num = f.elements.phone.value.trim(), email = f.elements.email.value.trim(), msg = f.elements.message.value.trim();
    var phone = num.charAt(0) === "+" ? digits(num) : digits(f.elements.cc.value) + digits(num).replace(/^0+/, "");
    $("#after").hidden = true;
    if (!name) return say(m, t("errName"), "err");
    if (digits(num).length < 5 || phone.length < 7 || phone.length > 15) return say(m, t("errPhone"), "err");
    if (email && !isEmail(email)) return say(m, t("errEmail"), "err");
    var quote = MODE === "quote";
    if (!msg && !(quote && SERVICE)) return say(m, t("errMessage"), "err");
    var body = quote ? ["Quote request", SERVICE && "Service: " + SERVICE, f.elements.location.value.trim() && "Site location: " + f.elements.location.value.trim(),
      f.elements.when.value.trim() && "Preferred start: " + f.elements.when.value.trim(), f.elements.budget.value.trim() && "Budget: " + f.elements.budget.value.trim(), msg && "\nDetails: " + msg].filter(Boolean).join("\n") : msg;
    var v = { name: name, phone: phone, email: email, message: body, optin: f.elements.optin.checked, type: quote ? "quote" : "enquiry", clientId: newId(), website: f.elements.website.value };
    if (!navigator.onLine) { enqueue(v); return offer("offline", v); }
    b.disabled = true; say(m, t("sending"));
    call("submitEnquiry", v).then(function () {
      f.reset(); f.elements.cc.value = "+91"; f.elements.optin.checked = true; SERVICE = ""; renderChips();
      offer("sent", v);
    }, function (err) {
      if (err.code === "invalid") return say(m, err.message, "err");
      enqueue(v); offer(isNet(err) ? "offline" : "failed", v);
    }).then(function () { b.disabled = false; });
  });

  /* ============================== routing ============================== */

  var VIEWS = { home: "home", services: "services", "project-gallery": "projects", enquiry: "enquiry", privacy: "privacy", owner: "owner" };
  var asking = false;
  function route() {
    var k = location.hash.slice(1);
    if (k === "projects") k = "project-gallery";
    if (!VIEWS[k]) k = "home";
    if (k === "owner" && !S.owner) {
      k = "home";
      if (!asking) ownerLogin();
    }
    var v = VIEWS[k];
    $$("[data-view]").forEach(function (e) { e.classList.toggle("off", e.dataset.view !== v); });
    $("[data-view=owner]").hidden = !S.owner;
    $$("nav a[data-v]").forEach(function (a) { a.setAttribute("aria-current", a.dataset.v === k ? "page" : "false"); });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* ============================== owner login ============================== */

  (function () {
    var taps = [];
    $("#logo").addEventListener("click", function () {
      var now = Date.now();
      taps = taps.filter(function (x) { return now - x < 3000; }).concat(now);
      if (taps.length >= 5) { taps = []; if (S.owner) location.hash = "owner"; else ownerLogin(); }
    });
  })();

  function ownerLogin() {
    asking = true;
    return askPassword("Enter the owner password to open the Owner panel.", "Open", function (pw) {
      var lk = LS.get("tj.lockout", { fails: 0, until: 0 });
      if (Date.now() < lk.until) return "Too many wrong tries. Try again in " + Math.ceil((lk.until - Date.now()) / 1000) + " seconds.";
      if (!pw) return "Enter the password.";
      return call("login", { pin: pw }).then(function (r) {
        LS.set("tj.lockout", { fails: 0, until: 0 });
        PIN = pw; S.owner = true; setUnread(r.unread);
        return null;
      }, function (e) {
        if (e.code === "wrong_pin") {
          var fails = lk.fails + 1;
          if (fails >= 5) { LS.set("tj.lockout", { fails: 0, until: Date.now() + 60000 }); return "Too many wrong tries. Try again in 60 seconds."; }
          LS.set("tj.lockout", { fails: fails, until: 0 });
          return "Wrong password. Try again.";
        }
        if (e.code === "locked") { LS.set("tj.lockout", { fails: 0, until: Date.now() + (e.retryAfter || 60) * 1000 }); return e.message; }
        return msgOf(e);
      });
    }).then(function (ok) {
      asking = false;
      if (ok) { showOwner(); location.hash = "owner"; route(); }
      else if (location.hash === "#owner") location.hash = "home";
    });
  }

  var poll = null;
  function showOwner() {
    $("#vbar").hidden = !S.owner; $("#ownLink").hidden = !S.owner;
    if (!S.owner) { clearInterval(poll); return; }
    loadEnq(); loadCon(); loadCfg(); renderManageProjects(); renderSvcEdit();
    clearInterval(poll);
    poll = setInterval(function () { if (!document.hidden) loadEnq(true); }, 60000);
  }
  $("#logout").addEventListener("click", function () {
    PIN = ""; S.owner = false; S.enq = []; S.con = []; S.cfg = null;
    showOwner(); location.hash = "home"; route();
  });

  $("#tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    $$("#tabs button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    $$("[data-p]").forEach(function (p) { p.hidden = p.dataset.p !== b.dataset.t; });
  });

  function setUnread(n) { $("#ec").textContent = n || ""; $("#ec0").textContent = n || ""; }

  /* ============================== owner: enquiries ============================== */

  function loadEnq(quiet) {
    return owner("getEnquiries").then(function (r) {
      var newOnes = quiet && S.enq.length && r.enquiries.filter(function (e) { return !S.enq.some(function (o) { return o.id === e.id; }); }).length;
      S.enq = r.enquiries; renderEnq();
      if (newOnes) toast(newOnes + " new " + (newOnes > 1 ? "enquiries" : "enquiry"), "ok");
    }, function (e) { if (!quiet) $("#enqList").replaceChildren(h("div", { class: "errbox" }, msgOf(e), " ", h("button", { class: "btn sm", type: "button", onclick: function () { loadEnq(); } }, "Retry"))); });
  }
  $("#enqRefresh").addEventListener("click", function () { loadEnq(); });

  function renderEnq() {
    var L = $("#enqList"); L.replaceChildren();
    setUnread(S.enq.filter(function (e) { return !e.read; }).length);
    if (!S.enq.length) { L.append(h("div", { class: "empty" }, "No enquiries yet. New enquiries from the app and website will appear here.")); return; }
    S.enq.forEach(function (e) {
      L.append(h("div", { class: "item" + (e.read ? "" : " new"), id: "enq-" + e.id },
        h("div", { class: "m" }, h("strong", {}, e.name), e.read ? null : h("span", { class: "tag" }, "New"), e.type === "quote" ? h("span", { class: "tag" }, "Quote") : null,
          h("div", { class: "s" }, "+" + e.phone + (e.email ? " · " + e.email : "") + " · " + fmt(e.createdAt) + (e.source === "manual" ? " · added by you" : "")),
          h("div", { class: "msg" }, e.message)),
        h("div", { class: "acts" },
          h("a", { class: "btn sm", href: waLink(e.phone, "Hello " + e.name + ", thank you for your enquiry to TJ Industries. "), target: "_blank", rel: "noopener" }, "Reply on WhatsApp"),
          h("a", { class: "btn alt sm", href: "tel:+" + e.phone }, "Call"),
          e.email ? h("a", { class: "btn alt sm", href: mailLink(e.email, "Your enquiry to TJ Industries", "Hello " + e.name + ",\n\n") }, "Email") : null,
          e.read ? null : h("button", { class: "btn alt sm", type: "button", onclick: function () { markRead(e); } }, "Mark as read"),
          h("button", { class: "btn alt sm", type: "button", onclick: function () { delEnq(e); } }, "Delete"))));
    });
  }
  function markRead(e) {
    e.read = true; renderEnq();
    owner("markRead", { id: e.id }).catch(function (x) { e.read = false; renderEnq(); toast(msgOf(x), "err"); });
  }
  function delEnq(e) {
    confirmBox("Delete the enquiry from " + e.name + "? This cannot be undone.", "Delete", true).then(function (ok) {
      if (!ok) return;
      owner("deleteEnquiry", { id: e.id }).then(function () {
        S.enq = S.enq.filter(function (x) { return x.id !== e.id; }); renderEnq(); toast("Enquiry deleted.", "ok");
      }, function (x) { toast(msgOf(x), "err"); });
    });
  }

  // Paste box: "New enquiry from NAME (+NUMBER) EMAIL: MESSAGE | Monthly updates: Yes/No", or plain text.
  function parsePaste(raw) {
    var text = raw.trim(); if (!text) return null;
    var m = text.match(/New (?:enquiry|quote request) from\s+(.+?)\s*\(\+?([\d\s-]{6,})\)\s*(?:(\S+@\S+)\s*)?:\s*([\s\S]*?)(?:\s*\|\s*Monthly updates:\s*(Yes|No))?\s*$/i);
    if (m) return { name: m[1].trim(), phone: "+" + digits(m[2]), email: m[3] || "", message: m[4].trim(), optin: m[5] ? /yes/i.test(m[5]) : undefined };
    var em = text.match(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i), pm = text.match(/(\+?\d[\d\s().-]{6,}\d)/);
    var email = em ? em[0] : "", pd = pm ? digits(pm[1]) : "", phone = pd.length >= 7 ? "+" + pd : "";
    if (!phone && !email) return null;
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean), name = "";
    var named = text.match(/(?:^|\n)\s*(?:name|from)\s*[:\-]\s*(.+)/i);
    if (named) name = named[1].replace(email, "").replace(pm ? pm[1] : "", "").replace(/[<>()]/g, "").trim();
    else if (lines.length > 1 && lines[0].length <= 50 && !/\d{5,}|@/.test(lines[0])) name = lines[0];
    var rest = lines.filter(function (l) { return l !== name && !/^(name|from|phone|mobile|whatsapp|email|e-mail)\s*[:\-]/i.test(l); })
      .map(function (l) { return l.replace(/^(message|msg|details)\s*[:\-]\s*/i, ""); })
      .filter(function (l) { return l && l !== email && digits(l) !== pd; }).join("\n").trim();
    return { name: name, phone: phone, email: email, message: rest };
  }
  $("#paste").addEventListener("input", function (e) {
    var r = parsePaste(e.target.value); if (!r) return;
    var f = $("#enqForm");
    if (r.name) f.elements.name.value = r.name;
    if (r.phone) f.elements.phone.value = r.phone;
    f.elements.email.value = r.email;
    if (r.message) f.elements.message.value = r.message;
    if (r.optin !== undefined) f.elements.optin.checked = r.optin;
  });
  $("#enqForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, m = $("#emsg"), ph = digits(f.elements.phone.value), name = f.elements.name.value.trim(), opt = f.elements.optin.checked, email = f.elements.email.value.trim();
    if (!name || ph.length < 7) return say(m, "Enter the name and the number with the country code.", "err");
    if (email && !isEmail(email)) return say(m, "The email address does not look right.", "err");
    owner("addEnquiry", { name: name, phone: ph, email: email, message: f.elements.message.value.trim() || "(no message)", optin: opt }).then(function () {
      f.reset(); f.elements.optin.checked = true; $("#paste").value = "";
      say(m, "Saved. It now shows in your enquiries list" + (opt ? " and your customer list." : "."));
      loadEnq(); loadCon();
    }, function (x) { say(m, msgOf(x), "err"); });
  });

  /* ============================== owner: customers ============================== */

  var FILTER = "all";
  function loadCon() {
    return owner("getCustomers").then(function (r) {
      S.con = r.customers; S.tpl = r.template || S.tpl;
      $("#tpl").value = S.tpl; $("#saveTpl").hidden = true; renderCon();
    }, function (e) { $("#conList").replaceChildren(h("div", { class: "errbox" }, msgOf(e))); });
  }
  function remindedText(c) {
    var d = days(c.lastReminded);
    return d === null ? "never reminded" : d === 0 ? "last reminded today" : "last reminded " + d + (d === 1 ? " day ago" : " days ago");
  }
  function markReminded(phones) {
    if (!phones.length) return;
    var now = Date.now();
    S.con.forEach(function (c) { if (phones.indexOf(c.phone) >= 0) c.lastReminded = now; });
    renderCon();
    owner("markReminded", { phones: phones }).catch(function (e) { toast("The reminder date could not be saved: " + msgOf(e), "err"); });
  }
  function renderCon() {
    var L = $("#conList"), due = S.con.filter(isDue), q = $("#conSearch").value.trim().toLowerCase(), qd = digits(q);
    $("#due").textContent = S.con.length ? due.length + " of " + S.con.length + " customers are due for this month’s reminder." : "";
    $$("#conFilter button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.f === FILTER));
      b.textContent = b.dataset.f === "all" ? "All (" + S.con.length + ")" : "Due only (" + due.length + ")";
    });
    var list = S.con.filter(function (c) {
      return (FILTER === "all" || isDue(c)) && (!q || c.name.toLowerCase().indexOf(q) >= 0 || (qd && c.phone.indexOf(qd) >= 0) || c.email.toLowerCase().indexOf(q) >= 0);
    });
    L.replaceChildren();
    if (!S.con.length) { L.append(h("div", { class: "empty" }, "No customer numbers yet. Numbers from the enquiry form are saved here automatically, or add one above.")); return; }
    if (!list.length) { L.append(h("div", { class: "empty" }, "No customers match.")); return; }
    list.forEach(function (c) {
      L.append(h("div", { class: "item" + (isDue(c) ? " new" : "") },
        h("div", { class: "m" }, h("strong", {}, c.name || "No name"), isDue(c) ? h("span", { class: "tag" }, "Due") : null,
          h("div", { class: "s" }, "+" + c.phone + (c.email ? " · " + c.email : "") + " · " + (c.source === "enquiry" ? "from enquiry form" : "added by you") + " · " + remindedText(c))),
        h("div", { class: "acts" },
          h("a", { class: "btn sm", target: "_blank", rel: "noopener", href: waLink(c.phone, fillName($("#tpl").value, c.name)), onclick: function () { markReminded([c.phone]); } }, "Send reminder"),
          h("button", { class: "btn alt sm", type: "button", onclick: function () { removeCon(c); } }, "Remove"))));
    });
  }
  function removeCon(c) {
    confirmBox("Remove " + (c.name || "+" + c.phone) + " from your customer list?", "Remove", true).then(function (ok) {
      if (!ok) return;
      owner("removeCustomer", { phone: c.phone }).then(function () {
        S.con = S.con.filter(function (x) { return x.phone !== c.phone; }); renderCon(); toast("Customer removed.", "ok");
      }, function (e) { toast(msgOf(e), "err"); });
    });
  }
  $("#conSearch").addEventListener("input", renderCon);
  $$("#conFilter button").forEach(function (b) { b.addEventListener("click", function () { FILTER = b.dataset.f; renderCon(); }); });
  $("#tpl").addEventListener("input", function () { $("#saveTpl").hidden = $("#tpl").value === S.tpl; });
  $("#tpl").addEventListener("change", renderCon);
  $("#saveTpl").addEventListener("click", function () {
    var v = $("#tpl").value.trim();
    owner("saveTemplate", { template: v }).then(function () { S.tpl = v; $("#saveTpl").hidden = true; toast("Reminder message saved.", "ok"); }, function (e) { toast(msgOf(e), "err"); });
  });
  $("#conForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, ph = digits(f.elements.phone.value), m = $("#conMsg");
    if (ph.length < 7) return say(m, "Enter the number with the country code.", "err");
    if (f.elements.email.value.trim() && !isEmail(f.elements.email.value)) return say(m, "The email address does not look right.", "err");
    owner("addCustomer", { name: f.elements.name.value.trim(), phone: ph, email: f.elements.email.value.trim() }).then(function () {
      f.reset(); say(m, "Customer added."); loadCon();
    }, function (x) { say(m, msgOf(x), "err"); });
  });

  var Q = { l: [], i: 0 };
  function qShow() {
    var n = Q.l.length, done = Q.i >= n, nx = done ? null : Q.l[Q.i], nm = nx ? nx.name || "+" + nx.phone : "";
    $("#queue").hidden = false;
    $("#qt").textContent = done ? "Done. WhatsApp was opened for all " + n + " customers. Press send in any chat you have not sent yet."
      : "Opened " + Q.i + " of " + n + ". Press send in WhatsApp, then come back and tap Next for " + nm + ".";
    $("#qn").hidden = done; $("#qn").textContent = "Next: " + nm;
    $("#qx").textContent = done ? "Close" : "Stop";
  }
  function qNext() {
    var c = Q.l[Q.i]; if (!c) return;
    openLink(waLink(c.phone, fillName($("#tpl").value, c.name)), true);
    markReminded([c.phone]); Q.i++; qShow();
  }
  $("#qn").addEventListener("click", qNext);
  $("#qx").addEventListener("click", function () { $("#queue").hidden = true; Q = { l: [], i: 0 }; });

  $("#sendAll").addEventListener("click", function () {
    var due = S.con.filter(isDue), tpl = $("#tpl").value;
    if (!S.con.length) return toast("No customer numbers yet.", "info");
    sheet("Send Reminder to All", due.length + " of " + S.con.length + " customers are due. Choose how to send:", [
      { icon: "✉", label: "SMS", description: "Opens your messaging app with all due numbers and the message. Press Send once. (Works on a phone.)", run: function () {
        if (!due.length) return toast("Nobody is due for a reminder this month.", "info");
        var ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
        var nums = due.map(function (c) { return "+" + c.phone; }).join(",");
        openLink((ios ? "sms://open?addresses=" + nums + "&body=" : "sms:" + nums + "?body=") + encodeURIComponent(fillName(tpl, "there")));
        markReminded(due.map(function (c) { return c.phone; }));
        toast("Messaging app opened with " + due.length + " numbers. Marked as reminded today.", "ok");
      } },
      { icon: "@", label: "Email", description: "Opens your mail app with all customer emails in BCC.", run: function () {
        var withEmail = S.con.filter(function (c) { return c.email; });
        if (!withEmail.length) return toast("None of your customers has an email address yet.", "info");
        openLink("mailto:?bcc=" + withEmail.map(function (c) { return c.email; }).join(",") + "&subject=" + encodeURIComponent("Monthly update from TJ Industries") + "&body=" + encodeURIComponent(fillName(tpl, "there")));
        markReminded(withEmail.map(function (c) { return c.phone; }));
        toast("Email opened for " + withEmail.length + " customers. Marked as reminded today.", "ok");
      } },
      { icon: "☏", label: "WhatsApp", description: "Opens each chat in turn with the message filled in (WhatsApp does not allow one-tap bulk sending).", run: function () {
        if (!due.length) return toast("Nobody is due for a reminder this month.", "info");
        Q = { l: due, i: 0 }; qNext();
      } }
    ]);
  });

  $("#csv").addEventListener("click", function () {
    var q = function (s) { return '"' + String(s || "").replace(/"/g, '""') + '"'; };
    var data = ["name,phone,email,source,last_reminded"].concat(S.con.map(function (c) {
      return [q(c.name), q("+" + c.phone), q(c.email), q(c.source === "enquiry" ? "enquiry form" : "added by you"), c.lastReminded ? new Date(c.lastReminded).toISOString().slice(0, 10) : ""].join(",");
    })).join("\n");
    var url = URL.createObjectURL(new Blob(["﻿" + data], { type: "text/csv;charset=utf-8" }));
    var a = h("a", { href: url, download: "tj-industries-customers.csv" });
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });

  /* ============================== owner: add project ============================== */

  var MAXB = 3 * 1024 * 1024, PICK = [];
  function drawPick() {
    var L = $("#picked"); L.replaceChildren();
    $("#pn").textContent = PICK.length ? PICK.length + (PICK.length > 1 ? " files" : " file") + " added" : "No file added yet";
    $("#pb").textContent = PICK.length ? "Add another file" : "Add file";
    $("#baWrap").hidden = PICK.length < 2;
    PICK.forEach(function (f, i) {
      var u = ""; try { u = URL.createObjectURL(f); } catch (x) { /* ignore */ }
      L.append(h("div", {}, h("img", { src: u, alt: f.name }), h("span", {}, f.name),
        h("button", { type: "button", "aria-label": "Remove " + f.name, onclick: function () { PICK.splice(i, 1); drawPick(); } }, "×")));
    });
  }
  function addPicked(list) {
    var same = function (a, b) { return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified; };
    var bad = [];
    Array.prototype.forEach.call(list || [], function (f) {
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name)) bad.push(f.name);
      else if (!PICK.some(function (p) { return same(p, f); })) PICK.push(f);
    });
    drawPick();
    say($("#pnote"), bad.length ? "“" + bad.join("”, “") + "” is not a photo and was not added." : "", bad.length ? "err" : "");
  }
  ["#pick", "#cam"].forEach(function (id) {
    $(id).addEventListener("change", function (e) { addPicked(e.target.files); try { e.target.value = ""; } catch (x) { /* ignore */ } });
  });

  function toB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(",")[1]); };
      r.onerror = function () { rej(new ApiError("read_error", "Could not read the photo “" + (blob.name || "") + "”.")); };
      r.readAsDataURL(blob);
    });
  }
  // JPG/PNG up to 3 MB are sent as they are; anything bigger is resized to 1600 px and saved as JPEG 85 → 70 → 50.
  function prepare(file) {
    if (/^image\/(jpeg|png)$/.test(file.type) && file.size <= MAXB) {
      return toB64(file).then(function (d) { return { data: d, mime: file.type, name: file.name }; });
    }
    return (window.createImageBitmap ? createImageBitmap(file) : Promise.reject()).then(function (bmp) {
      var s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
      var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      var tryQ = function (qs) {
        if (!qs.length) throw new ApiError("too_large", "“" + file.name + "” is still larger than 3 MB after shrinking. Please choose a smaller photo.");
        return new Promise(function (r) { c.toBlob(r, "image/jpeg", qs[0]); }).then(function (b) {
          if (b && b.size <= MAXB) return toB64(b).then(function (d) { return { data: d, mime: "image/jpeg", name: file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg" }; });
          return tryQ(qs.slice(1));
        });
      };
      return tryQ([0.85, 0.7, 0.5]);
    }, function () {
      throw new ApiError("unsupported_type", "“" + file.name + "” is not a supported photo format in this browser. Please use JPG or PNG photos.");
    });
  }
  function uploadError(e) {
    if (isNet(e)) return "No internet connection, or it is too slow. Connect and tap Retry.";
    if (e.code === "too_large" || e.code === "unsupported_type" || e.code === "not_configured" || e.code === "read_error") return e.message;
    if (e.code === "wrong_pin" || e.code === "locked") return "Your owner session has expired. Log out and log in again, then tap Retry.";
    return "The server had a problem: " + msgOf(e) + " Tap Retry.";
  }
  function upload() {
    var f = $("#projForm"), m = $("#pmsg"), b = $("#padd"), title = f.elements.title.value.trim(), files = PICK.slice(), ids = [];
    $("#pretry").hidden = true;
    if (b.disabled) return;
    if (!title) return say(m, "Enter the project name.", "err");
    if (!files.length) return say(m, "Add at least one file.", "err");
    if (!navigator.onLine) { say(m, "No internet connection. Connect and tap Retry.", "err"); $("#pretry").hidden = false; return; }
    b.disabled = true;
    files.reduce(function (pr, file, i) {
      return pr.then(function () {
        say(m, "Uploading photo " + (i + 1) + " of " + files.length + "…");
        return prepare(file).then(function (p) { return owner("uploadPhoto", { name: p.name, mimeType: p.mime, data: p.data }, { timeout: 120000 }); })
          .then(function (r) { ids.push(r.photo.id); });
      });
    }, Promise.resolve()).then(function () {
      say(m, "Saving project…");
      return owner("addProject", { title: title, description: f.elements.desc.value.trim(), photoIds: ids, beforeAfter: f.elements.ba.checked && ids.length >= 2 });
    }).then(function () {
      f.reset(); PICK = []; drawPick();
      say(m, "Project added. It is now live in the project gallery.", "ok");
      loadSite();
    }, function (e) {
      if (ids.length) owner("deletePhotos", { ids: ids }).catch(function () { /* ignore */ });
      say(m, uploadError(e), "err"); $("#pretry").hidden = false;
    }).then(function () { b.disabled = false; });
  }
  $("#projForm").addEventListener("submit", function (e) { e.preventDefault(); upload(); });
  $("#pretryBtn").addEventListener("click", upload);

  /* ============================== owner: manage ============================== */

  $$("#manSeg button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$("#manSeg button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      $$("[data-mp]").forEach(function (p) { p.hidden = p.dataset.mp !== b.dataset.m; });
    });
  });

  function renderManageProjects() {
    var L = $("#manProjects"); L.replaceChildren();
    if (!S.site.projects.length) { L.append(h("div", { class: "empty" }, "No projects yet. Add one in “Add project photos”.")); return; }
    S.site.projects.forEach(function (p) {
      var keep = p.photos.slice();
      var editor = h("form", { hidden: true, style: "margin-top:12px;max-width:620px" });
      var photosBox = h("div", { class: "picked" });
      function drawPhotos() {
        photosBox.replaceChildren.apply(photosBox, keep.map(function (ph, i) {
          return h("div", {}, h("img", { src: ph.thumb, alt: "" }), h("button", { type: "button", "aria-label": "Remove photo", onclick: function () { keep.splice(i, 1); drawPhotos(); } }, "×"));
        }));
      }
      drawPhotos();
      var title = h("input", { value: p.title, maxlength: "100" }), desc = h("textarea", { maxlength: "500" }), ba = h("input", { type: "checkbox" }), note = h("p", { class: "note", hidden: true });
      desc.value = p.description; ba.checked = p.beforeAfter;
      editor.append(h("label", {}, "Project name", title), h("label", {}, "Short description (optional)", desc),
        h("span", { style: "font-size:14px;font-weight:600" }, "Photos (× removes a photo)"), photosBox,
        h("label", { class: "chk", style: "margin-top:12px" }, ba, h("span", {}, "The first two photos are a before / after pair")),
        h("p", { class: "acts" }, h("button", { class: "btn sm", type: "submit" }, "Save changes"), h("button", { class: "btn alt sm", type: "button", onclick: function () { editor.hidden = true; } }, "Cancel")), note);
      editor.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!title.value.trim()) return say(note, "Enter the project name.", "err");
        if (!keep.length) return say(note, "A project needs at least one photo.", "err");
        owner("updateProject", { id: p.id, title: title.value.trim(), description: desc.value.trim(), photoIds: keep.map(function (x) { return x.id; }), beforeAfter: ba.checked })
          .then(function () { toast("Project saved.", "ok"); loadSite(); }, function (x) { say(note, msgOf(x), "err"); });
      });
      L.append(h("div", { class: "item" },
        h("div", { class: "m" }, h("div", { style: "display:flex;gap:12px;align-items:center" }, h("img", { src: p.photos[0].thumb, alt: "", style: "width:64px;height:48px;object-fit:cover;border-radius:3px;background:var(--line)" }),
          h("div", {}, h("strong", {}, p.title), h("div", { class: "s" }, p.photos.length + " photo" + (p.photos.length > 1 ? "s" : "") + (p.beforeAfter ? " · before/after" : "")))), editor),
        h("div", { class: "acts" },
          h("button", { class: "btn alt sm", type: "button", onclick: function () { editor.hidden = !editor.hidden; } }, "Edit"),
          h("button", { class: "btn alt sm", type: "button", onclick: function () { delProject(p); } }, "Delete project"))));
    });
  }
  function delProject(p) {
    askPassword("Delete “" + p.title + "” and all its photos? Enter the password to confirm.", "Delete", function (pw) {
      if (!pw) return "Enter the password.";
      return owner("deleteProject", { id: p.id, confirmPin: pw }).then(function () { return null; }, function (e) {
        return e.code === "wrong_pin" ? "Wrong password. Try again." : msgOf(e);
      });
    }).then(function (ok) { if (ok) { toast("Project deleted.", "ok"); loadSite(); } });
  }

  // Small list editor (services, FAQ, reviews).
  function listEditor(box, items, fields, blank, addLabel) {
    var data = items.map(function (x) { return Object.assign({}, x); });
    function draw() {
      box.replaceChildren();
      data.forEach(function (it, i) {
        var card = h("div", { class: "le" });
        fields.forEach(function (f) {
          var input = f.multi ? h("textarea", { maxlength: String(f.max) }) : h("input", { maxlength: String(f.max), inputmode: f.num ? "numeric" : null });
          input.value = it[f.key] === undefined ? "" : it[f.key];
          input.addEventListener("input", function () { it[f.key] = f.num ? input.value.replace(/\D/g, "") : input.value; });
          card.append(h("label", {}, f.label, input));
        });
        card.append(h("p", { class: "acts", style: "margin:0" },
          h("button", { class: "btn alt sm", type: "button", disabled: i === 0, onclick: function () { data.splice(i - 1, 0, data.splice(i, 1)[0]); draw(); } }, "Up"),
          h("button", { class: "btn alt sm", type: "button", disabled: i === data.length - 1, onclick: function () { data.splice(i + 1, 0, data.splice(i, 1)[0]); draw(); } }, "Down"),
          h("button", { class: "btn alt sm", type: "button", onclick: function () { data.splice(i, 1); draw(); } }, "Remove")));
        box.append(card);
      });
      box.append(h("button", { class: "btn alt sm", type: "button", onclick: function () { data.push(Object.assign({}, blank)); draw(); } }, "+ " + addLabel));
    }
    draw();
    return function () { return data; };
  }

  var getSvc = function () { return []; };
  function renderSvcEdit() {
    getSvc = listEditor($("#svcEdit"), S.site.services, [{ key: "title", label: "Service name", max: 80 }, { key: "description", label: "Description", max: 400, multi: true }], { title: "", description: "" }, "Add a service");
  }
  $("#saveSvc").addEventListener("click", function () {
    owner("saveServices", { services: getSvc().filter(function (s) { return String(s.title).trim(); }) })
      .then(function () { toast("Services saved.", "ok"); loadSite(); }, function (e) { toast(msgOf(e), "err"); });
  });

  var FEATURES = { about: "About us", reviews: "Customer reviews", beforeAfter: "Before / after photo slider", quote: "Request a quote form", map: "Google Maps with directions", arabic: "English / Arabic switch", profilePdf: "Company profile PDF download", faq: "FAQ", privacy: "Privacy note" };
  var getFaq = function () { return []; }, getRev = function () { return []; };
  function loadCfg() {
    return owner("getOwnerSettings").then(function (r) {
      var c = S.cfg = r.settings, cf = $("#contentForm"), xf = $("#extrasForm");
      ["tagline", "sub", "about", "address", "mapsQuery", "phone", "whatsapp", "email", "ownerEmail"].forEach(function (k) { cf.elements[k].value = c[k] || ""; });
      ["profilePdfUrl", "playUrl", "appStoreUrl", "apkUrl"].forEach(function (k) { xf.elements[k].value = c[k] || ""; });
      var feats = Object.assign({}, DEFAULT_FEATURES, c.features || {});
      $("#featList").replaceChildren.apply($("#featList"), Object.keys(FEATURES).map(function (k) {
        return h("label", { class: "sw" }, FEATURES[k], h("input", { type: "checkbox", name: "f_" + k, checked: !!feats[k] }));
      }));
      getFaq = listEditor($("#faqEdit"), c.faq || [], [{ key: "q", label: "Question", max: 200 }, { key: "a", label: "Answer", max: 1000, multi: true }], { q: "", a: "" }, "Add a question");
      getRev = listEditor($("#revEdit"), c.reviews || [], [{ key: "name", label: "Customer name", max: 80 }, { key: "text", label: "Review", max: 600, multi: true }, { key: "rating", label: "Stars (1–5)", max: 1, num: true }], { name: "", text: "", rating: 5 }, "Add a review");
    }, function (e) { toast("Could not load settings: " + msgOf(e), "err"); });
  }
  $("#contentForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, body = {};
    ["tagline", "sub", "about", "address", "mapsQuery", "phone", "whatsapp", "email", "ownerEmail"].forEach(function (k) { body[k] = f.elements[k].value.trim(); });
    owner("saveContent", body).then(function () { toast("Saved. The app and website now show the changes.", "ok"); loadSite(); }, function (x) { toast(msgOf(x), "err"); });
  });
  $("#extrasForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, features = {};
    Object.keys(FEATURES).forEach(function (k) { features[k] = f.elements["f_" + k].checked; });
    var body = { features: features, faq: getFaq(), reviews: getRev().map(function (r) { return { name: r.name, text: r.text, rating: Number(r.rating) || 5 }; }) };
    ["profilePdfUrl", "playUrl", "appStoreUrl", "apkUrl"].forEach(function (k) { body[k] = f.elements[k].value.trim(); });
    owner("saveContent", body).then(function () { toast("Saved. The app and website now show the changes.", "ok"); loadSite(); }, function (x) { toast(msgOf(x), "err"); });
  });

  /* ============================== owner: settings ============================== */

  $("#pwForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, m = $("#pwMsg");
    if (f.elements.p1.value.length < 4) return say(m, "The new password must be at least 4 characters.", "err");
    if (f.elements.p1.value !== f.elements.p2.value) return say(m, "The two passwords are not the same.", "err");
    owner("changePin", { newPin: f.elements.p1.value }).then(function () {
      PIN = f.elements.p1.value; f.reset();
      say(m, "Password changed. Use the new password next time, in the app and on the website.", "ok");
    }, function (x) { say(m, msgOf(x), "err"); });
  });
  $("#urlForm").elements.url.value = LS.get("tj.backend", "") || C.BACKEND_URL || "";
  $("#urlTest").addEventListener("click", function () {
    call("getSite", {}, { url: $("#urlForm").elements.url.value.trim() }).then(function () { say($("#urlMsg"), "Connected. The backend is working.", "ok"); }, function (e) { say($("#urlMsg"), msgOf(e), "err"); });
  });
  $("#urlForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = e.target.elements.url.value.trim();
    if (v && !/^https:\/\/script\.google(usercontent)?\.com\//.test(v)) return say($("#urlMsg"), "This does not look like an Apps Script web app URL.", "err");
    LS.set("tj.backend", v); say($("#urlMsg"), "Saved for this browser.", "ok"); loadSite();
  });
  $("#urlReset").addEventListener("click", function () { LS.set("tj.backend", ""); $("#urlForm").elements.url.value = C.BACKEND_URL || ""; say($("#urlMsg"), "Using the URL from config.js.", "ok"); loadSite(); });

  /* ============================== start ============================== */

  applyLang();
  route();
  loadSite().then(flushQueue);
})();
