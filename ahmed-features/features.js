/* My tools — Ahmed Aloufi (4410062), team UxDeVo, AI 418.
   Three features added on top of a copy of myCalendar 3.1:
   1. This week  2. Course notes  3. Share an exam date.
   This file only adds to the copy in this folder. It does not change the team's main app. */
(function () {
  "use strict";
  var KEY = "mycal-ah-tools-v1";
  var store = load();

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  function tr(en, ar) { return S.lang === "ar" ? ar : en; }
  function h(s) { return esc(String(s)); }
  function num(n) { return S.lang === "ar" ? String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }) : String(n); }
  function name(e) { return S.lang === "ar" ? e.n[1] : e.n[0]; }
  function kind(e) {
    return e.k === "exam" ? tr("Exam", "اختبار") : e.k === "quiz" ? tr("Quiz", "اختبار قصير") : tr("Due", "تسليم");
  }
  function when(d) {
    try {
      return d.toLocaleString(S.lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB",
        { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    } catch (x) { return d.toString(); }
  }
  function soon() {
    var now = new Date(), end = new Date(now.getTime() + 7 * 864e5);
    return (typeof mine === "function" ? mine() : []).filter(function (e) { return e.d >= now && e.d <= end; });
  }
  function nextAll() {
    var now = new Date();
    return (typeof mine === "function" ? mine() : []).filter(function (e) { return e.d >= now; });
  }

  /* ---------- card on Home: 1. This week ---------- */
  function card() {
    var w = soon();
    var ex = w.filter(function (e) { return e.k === "exam"; }).length,
        qz = w.filter(function (e) { return e.k === "quiz"; }).length,
        du = w.filter(function (e) { return e.k === "due"; }).length;
    var list = w.slice(0, 4).map(function (e) {
      return '<li><span class="ah-k ah-' + h(e.k) + '">' + h(kind(e)) + '</span> <b>' + h(e.c) + '</b> · ' + h(name(e)) +
        '<br><span class="ah-when">' + h(when(e.d)) + '</span></li>';
    }).join("");
    return '<section class="ah-card" aria-labelledby="ah-h">' +
      '<div class="ah-row"><h2 id="ah-h">' + tr("This week", "هذا الأسبوع") + '</h2>' +
      '<span class="ah-tag">' + tr("Ahmed's version", "نسخة أحمد") + '</span></div>' +
      '<div class="ah-stats">' +
      stat(ex, tr("exams", "اختبارات")) + stat(qz, tr("quizzes", "اختبارات قصيرة")) + stat(du, tr("due", "تسليمات")) +
      '</div>' +
      (w.length ? '<ul class="ah-list">' + list + '</ul>'
                : '<p class="ah-help">' + tr("Nothing in your courses in the next 7 days.", "لا شيء في مقرراتك خلال ٧ أيام القادمة.") + '</p>') +
      '<div class="ah-btns">' +
      '<button type="button" class="ah-b" data-ah="notes">' + tr("Course notes", "ملاحظات المقرر") + '</button>' +
      '<button type="button" class="ah-b" data-ah="share">' + tr("Share an exam date", "شارك موعد اختبار") + '</button>' +
      '</div></section>';
  }
  function stat(n, label) { return '<div class="ah-stat"><b>' + num(n) + '</b><span>' + h(label) + '</span></div>'; }

  function inject() {
    var old = document.querySelector(".ah-card"); if (old) old.remove();
    if (!(S.role === "student" && S.view === "home")) return;
    var main = document.querySelector("#app main"); if (!main) return;
    var h1 = main.querySelector("h1");
    var box = document.createElement("div"); box.innerHTML = card();
    var el = box.firstChild;
    if (h1 && h1.parentNode === main) h1.insertAdjacentElement("afterend", el); else main.insertBefore(el, main.firstChild);
    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-ah]"); if (b) openTool(b.getAttribute("data-ah"), b);
    });
  }

  /* ---------- dialog ---------- */
  var lastBtn = null;
  function openTool(which, btn) {
    lastBtn = btn || null; closeTool();
    var d = document.createElement("div"); d.className = "ah-back"; d.id = "ah-dlg";
    d.innerHTML = '<div class="ah-dlg" role="dialog" aria-modal="true" aria-labelledby="ah-dt">' +
      (which === "notes" ? notesHtml() : shareHtml()) +
      '<button type="button" class="ah-x" data-x="1">' + tr("Close", "إغلاق") + '</button></div>';
    document.body.appendChild(d);
    d.addEventListener("click", function (ev) {
      if (ev.target === d || ev.target.closest("[data-x]")) { closeTool(); return; }
      if (ev.target.closest("[data-save]")) saveNote();
      if (ev.target.closest("[data-copy]")) copyShare();
      if (ev.target.closest("[data-send]")) sendShare();
    });
    d.addEventListener("change", function (ev) {
      if (ev.target.id === "ah-crs") showNote();
      if (ev.target.id === "ah-ex") showShare();
    });
    d.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeTool(); });
    if (which === "notes") showNote(); else showShare();
    var f = d.querySelector("h2"); if (f) { f.setAttribute("tabindex", "-1"); f.focus(); }
  }
  function closeTool() {
    var d = document.getElementById("ah-dlg"); if (!d) return;
    d.remove(); if (lastBtn && document.body.contains(lastBtn)) lastBtn.focus();
  }
  function msg(text, ok) {
    var r = document.getElementById("ah-res"); if (!r) return;
    r.className = "ah-res " + (ok ? "ah-ok" : "ah-err"); r.textContent = text;
    if (typeof announce === "function") announce(text);
  }

  /* ---------- 2. Course notes ---------- */
  function notesHtml() {
    var opts = S.my.map(function (c) { return '<option' + (store.last === c ? " selected" : "") + '>' + h(c) + '</option>'; }).join("");
    return '<h2 id="ah-dt">' + tr("Course notes", "ملاحظات المقرر") + '</h2>' +
      '<p class="ah-help">' + tr("Write what you must remember for each course, like which chapters are hard. Notes stay on this phone.",
                                "اكتب ما تريد تذكره لكل مقرر، مثل الفصول الصعبة. الملاحظات تبقى في هذا الجوال.") + '</p>' +
      '<label class="ah-l" for="ah-crs">' + tr("Course", "المقرر") + '</label>' +
      '<select id="ah-crs" class="ah-in">' + opts + '</select>' +
      '<label class="ah-l" for="ah-note">' + tr("My note", "ملاحظتي") + '</label>' +
      '<textarea id="ah-note" class="ah-in ah-ta" maxlength="500" rows="5"></textarea>' +
      '<p class="ah-count" id="ah-cnt"></p>' +
      '<div class="ah-btns"><button type="button" class="ah-b ah-p" data-save="1">' + tr("Save note", "احفظ الملاحظة") + '</button></div>' +
      '<p class="ah-res" id="ah-res" role="status"></p>';
  }
  function showNote() {
    var c = document.getElementById("ah-crs").value, ta = document.getElementById("ah-note");
    ta.value = (store.notes && store.notes[c]) || "";
    var cnt = document.getElementById("ah-cnt");
    var up = function () { cnt.textContent = tr(num(ta.value.length) + " of 500 letters", num(ta.value.length) + " من ٥٠٠ حرف"); };
    ta.oninput = up; up();
    var r = document.getElementById("ah-res"); if (r) { r.textContent = ""; r.className = "ah-res"; }
  }
  function saveNote() {
    var c = document.getElementById("ah-crs").value, v = document.getElementById("ah-note").value.trim();
    store.notes = store.notes || {}; store.last = c;
    if (v) store.notes[c] = v; else delete store.notes[c];
    save();
    msg(v ? tr("Saved. Your note for " + c + " is kept.", "تم الحفظ. ملاحظتك لمقرر " + c + " محفوظة.")
          : tr("The note for " + c + " is now empty.", "ملاحظة مقرر " + c + " صارت فاضية."), true);
  }

  /* ---------- 3. Share an exam date ---------- */
  function shareHtml() {
    var all = nextAll();
    if (!all.length) {
      return '<h2 id="ah-dt">' + tr("Share an exam date", "شارك موعد اختبار") + '</h2>' +
        '<p class="ah-help">' + tr("No coming dates in your courses to share.", "لا توجد مواعيد قادمة في مقرراتك.") + '</p>';
    }
    var opts = all.map(function (e) { return '<option value="' + h(e.id) + '">' + h(e.c + " · " + name(e)) + '</option>'; }).join("");
    return '<h2 id="ah-dt">' + tr("Share an exam date", "شارك موعد اختبار") + '</h2>' +
      '<p class="ah-help">' + tr("Send the date to your classmates so nobody misses it.", "أرسل الموعد لزملائك حتى لا يفوت أحدًا.") + '</p>' +
      '<label class="ah-l" for="ah-ex">' + tr("Which one", "أي موعد") + '</label>' +
      '<select id="ah-ex" class="ah-in">' + opts + '</select>' +
      '<label class="ah-l" for="ah-txt">' + tr("Message", "الرسالة") + '</label>' +
      '<textarea id="ah-txt" class="ah-in ah-ta" rows="4"></textarea>' +
      '<div class="ah-btns">' +
      '<button type="button" class="ah-b ah-p" data-send="1">' + tr("Share", "شارك") + '</button>' +
      '<button type="button" class="ah-b" data-copy="1">' + tr("Copy", "انسخ") + '</button></div>' +
      '<p class="ah-res" id="ah-res" role="status"></p>';
  }
  function showShare() {
    var sel = document.getElementById("ah-ex"); if (!sel) return;
    var e = (typeof ex === "function") ? ex(sel.value) : null; if (!e) return;
    var ch = e.ch && e.ch.length ? tr(" · Chapters " + e.ch.join(", "), " · الفصول " + num(e.ch.join("، "))) : "";
    document.getElementById("ah-txt").value =
      tr("Reminder: ", "تذكير: ") + e.c + " · " + name(e) + "\n" + when(e.d) + ch + "\n" + tr("(from myCalendar)", "(من تقويمي)");
    var r = document.getElementById("ah-res"); if (r) { r.textContent = ""; r.className = "ah-res"; }
  }
  function copyShare() {
    var t = document.getElementById("ah-txt").value;
    var done = function () { msg(tr("Copied. Paste it in your class group.", "تم النسخ. الصقه في قروب المادة."), true); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, fallback); }
      else fallback();
    } catch (x) { fallback(); }
    function fallback() {
      var ta = document.getElementById("ah-txt"); ta.select();
      try { document.execCommand("copy"); done(); } catch (y) { msg(tr("Copy did not work. Select the text and copy it.", "ما نجح النسخ. حدد النص وانسخه."), false); }
    }
  }
  function sendShare() {
    var t = document.getElementById("ah-txt").value;
    if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener");
  }

  /* ---------- hook into the app's draw ---------- */
  var baseDraw = window.draw;
  window.draw = function () { baseDraw.apply(this, arguments); try { inject(); } catch (e) {} };
  inject();
})();
