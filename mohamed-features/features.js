/* My tools — Mohamed Ouellabi (4413332), team UxDeVo, AI 418.
   Three features added on top of a copy of myCalendar 3.1:
   1. Next exam countdown  2. Focus timer  3. Final exam calculator.
   This file only adds to the copy in this folder. It does not change the team's main app. */
(function () {
  "use strict";
  var KEY = "mycal-mo-tools-v1";
  var store = load();
  var timer = { left: 25 * 60, mode: "study", run: false, id: null };
  var tick = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }
  function tr(en, ar) { return S.lang === "ar" ? ar : en; }
  function h(s) { return esc(String(s)); }
  function num(n) { return S.lang === "ar" ? String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }) : String(n); }
  function todayKey() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function isStudentScreen() { return S.role === "student" && S.view === "home"; }

  /* ---------- 1. Next exam countdown ---------- */
  function nextTest() {
    var now = new Date();
    var list = (typeof mine === "function" ? mine() : []).filter(function (e) { return (e.k === "exam" || e.k === "quiz") && e.d > now; });
    return list[0] || null;
  }
  function left(d) {
    var ms = d - new Date(); if (ms < 0) ms = 0;
    var dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / 6e4);
    return { d: dd, h: hh, m: mm };
  }
  function countText(e) {
    if (!e) return tr("No exam or quiz coming in your courses.", "لا يوجد اختبار قادم في مقرراتك.");
    var l = left(e.d);
    return tr(l.d + (l.d === 1 ? " day " : " days ") + l.h + " h " + l.m + " min", num(l.d) + " يوم " + num(l.h) + " ساعة " + num(l.m) + " دقيقة");
  }
  function testName(e) { return e.c + " · " + (S.lang === "ar" ? e.n[1] : e.n[0]); }

  /* ---------- card on Home ---------- */
  function card() {
    var e = nextTest();
    return '<section class="mo-card" aria-labelledby="mo-h">' +
      '<div class="mo-row"><h2 id="mo-h">' + tr("My tools", "أدواتي") + '</h2>' +
      '<span class="mo-tag">' + tr("Mohamed's version", "نسخة محمد") + '</span></div>' +
      '<p class="mo-next">' + (e ? tr("Next test: ", "الاختبار القادم: ") + '<b>' + h(testName(e)) + '</b>' : "") + '</p>' +
      '<p class="mo-count" id="mo-count" aria-live="off">' + h(countText(e)) + '</p>' +
      '<div class="mo-btns">' +
      '<button type="button" class="mo-b" data-mo="focus">' + tr("Focus timer", "مؤقت المذاكرة") + '</button>' +
      '<button type="button" class="mo-b" data-mo="calc">' + tr("Final exam calculator", "حاسبة الاختبار النهائي") + '</button>' +
      '</div></section>';
  }
  function inject() {
    var old = document.querySelector(".mo-card"); if (old) old.remove();
    clearInterval(tick); tick = null;
    if (!isStudentScreen()) return;
    var main = document.querySelector("#app main"); if (!main) return;
    var h1 = main.querySelector("h1");
    var box = document.createElement("div"); box.innerHTML = card();
    var el = box.firstChild;
    if (h1 && h1.parentNode === main) h1.insertAdjacentElement("afterend", el); else main.insertBefore(el, main.firstChild);
    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-mo]"); if (!b) return;
      openTool(b.getAttribute("data-mo"), b);
    });
    tick = setInterval(function () {
      var c = document.getElementById("mo-count"); if (!c) { clearInterval(tick); return; }
      c.textContent = countText(nextTest());
    }, 30000);
  }

  /* ---------- dialog ---------- */
  var lastBtn = null;
  function openTool(which, btn) {
    lastBtn = btn || null;
    closeTool();
    var d = document.createElement("div");
    d.className = "mo-back"; d.id = "mo-dlg";
    d.innerHTML = '<div class="mo-dlg" role="dialog" aria-modal="true" aria-labelledby="mo-dt">' +
      (which === "focus" ? focusHtml() : calcHtml()) +
      '<button type="button" class="mo-x" data-x="1">' + tr("Close", "إغلاق") + '</button></div>';
    document.body.appendChild(d);
    d.addEventListener("click", function (ev) {
      if (ev.target === d || ev.target.closest("[data-x]")) { closeTool(); return; }
      var a = ev.target.closest("[data-f]"); if (a) focusAction(a.getAttribute("data-f"));
      if (ev.target.closest("[data-calc]")) runCalc();
    });
    d.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeTool(); });
    var f = d.querySelector("h2"); if (f) { f.setAttribute("tabindex", "-1"); f.focus(); }
  }
  function closeTool() {
    var d = document.getElementById("mo-dlg"); if (!d) return;
    d.remove(); if (lastBtn && document.body.contains(lastBtn)) lastBtn.focus();
  }

  /* ---------- 2. Focus timer ---------- */
  function mmss(s) { var m = Math.floor(s / 60), x = s % 60; return num((m < 10 ? "0" : "") + m) + ":" + num((x < 10 ? "0" : "") + x); }
  function doneToday() { return (store.focus && store.focus[todayKey()]) || 0; }
  function focusHtml() {
    var opts = S.my.map(function (c) { return '<option' + (store.course === c ? " selected" : "") + '>' + h(c) + '</option>'; }).join("");
    return '<h2 id="mo-dt">' + tr("Focus timer", "مؤقت المذاكرة") + '</h2>' +
      '<p class="mo-help">' + tr("Study 25 minutes, then rest 5 minutes.", "ذاكر ٢٥ دقيقة، ثم ارتح ٥ دقائق.") + '</p>' +
      '<label class="mo-l" for="mo-crs">' + tr("Course", "المقرر") + '</label>' +
      '<select id="mo-crs" class="mo-in">' + opts + '</select>' +
      '<p class="mo-mode" id="mo-mode">' + (timer.mode === "study" ? tr("Study time", "وقت المذاكرة") : tr("Rest time", "وقت الراحة")) + '</p>' +
      '<p class="mo-clock" id="mo-clock" role="timer">' + mmss(timer.left) + '</p>' +
      '<div class="mo-btns">' +
      '<button type="button" class="mo-b mo-p" data-f="go" id="mo-go">' + (timer.run ? tr("Pause", "إيقاف مؤقت") : tr("Start", "ابدأ")) + '</button>' +
      '<button type="button" class="mo-b" data-f="reset">' + tr("Reset", "إعادة") + '</button></div>' +
      '<p class="mo-help" id="mo-done">' + tr("Study sessions done today: ", "جلسات المذاكرة اليوم: ") + num(doneToday()) + '</p>';
  }
  function paintTimer() {
    var c = document.getElementById("mo-clock"); if (c) c.textContent = mmss(timer.left);
    var g = document.getElementById("mo-go"); if (g) g.textContent = timer.run ? tr("Pause", "إيقاف مؤقت") : tr("Start", "ابدأ");
    var m = document.getElementById("mo-mode"); if (m) m.textContent = timer.mode === "study" ? tr("Study time", "وقت المذاكرة") : tr("Rest time", "وقت الراحة");
    var n = document.getElementById("mo-done"); if (n) n.textContent = tr("Study sessions done today: ", "جلسات المذاكرة اليوم: ") + num(doneToday());
  }
  function focusAction(a) {
    var sel = document.getElementById("mo-crs"); if (sel) { store.course = sel.value; save(); }
    if (a === "reset") { stopTimer(); timer.mode = "study"; timer.left = 25 * 60; paintTimer(); return; }
    if (timer.run) { stopTimer(); paintTimer(); return; }
    timer.run = true;
    timer.id = setInterval(function () {
      timer.left--;
      if (timer.left <= 0) {
        if (timer.mode === "study") {
          store.focus = store.focus || {}; store.focus[todayKey()] = doneToday() + 1; save();
          timer.mode = "rest"; timer.left = 5 * 60;
          if (typeof announce === "function") announce(tr("Good work. Rest for 5 minutes.", "أحسنت. ارتح ٥ دقائق."));
        } else {
          timer.mode = "study"; timer.left = 25 * 60; stopTimer();
          if (typeof announce === "function") announce(tr("Rest is over. Ready to study again.", "انتهت الراحة. جاهز للمذاكرة."));
        }
      }
      paintTimer();
    }, 1000);
    paintTimer();
  }
  function stopTimer() { timer.run = false; clearInterval(timer.id); timer.id = null; }

  /* ---------- 3. Final exam calculator ---------- */
  function calcHtml() {
    var c = store.calc || { got: "", out: "60", target: "70" };
    function row(id, en, ar, v) {
      return '<label class="mo-l" for="' + id + '">' + tr(en, ar) + '</label><input class="mo-in" id="' + id + '" inputmode="decimal" value="' + h(v) + '">';
    }
    return '<h2 id="mo-dt">' + tr("Final exam calculator", "حاسبة الاختبار النهائي") + '</h2>' +
      '<p class="mo-help">' + tr("See what you need in the final exam to reach your goal.", "اعرف كم تحتاج في النهائي لتصل لهدفك.") + '</p>' +
      row("mo-got", "Marks you have now", "درجاتك الآن", c.got) +
      row("mo-out", "Out of (marks before the final)", "من كم (درجات ما قبل النهائي)", c.out) +
      row("mo-tg", "Your goal for the course (out of 100)", "هدفك في المقرر (من ١٠٠)", c.target) +
      '<div class="mo-btns"><button type="button" class="mo-b mo-p" data-calc="1">' + tr("Calculate", "احسب") + '</button></div>' +
      '<p class="mo-res" id="mo-res" role="status"></p>';
  }
  function val(id) { var v = (document.getElementById(id).value || "").trim().replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }); return v === "" ? NaN : Number(v); }
  function runCalc() {
    var got = val("mo-got"), out = val("mo-out"), tg = val("mo-tg"), r = document.getElementById("mo-res");
    store.calc = { got: document.getElementById("mo-got").value, out: document.getElementById("mo-out").value, target: document.getElementById("mo-tg").value }; save();
    r.className = "mo-res";
    if (isNaN(got) || isNaN(out) || isNaN(tg)) { r.className += " mo-err"; r.textContent = tr("Please write a number in all three boxes.", "اكتب رقمًا في الخانات الثلاث."); return; }
    if (out <= 0 || out >= 100) { r.className += " mo-err"; r.textContent = tr("\"Out of\" must be between 1 and 99.", "خانة \"من كم\" لازم تكون بين ١ و٩٩."); return; }
    if (got < 0 || got > out) { r.className += " mo-err"; r.textContent = tr("Your marks can't be more than \"Out of\".", "درجاتك ما تكون أكثر من \"من كم\"."); return; }
    if (tg <= 0 || tg > 100) { r.className += " mo-err"; r.textContent = tr("The goal must be between 1 and 100.", "الهدف لازم يكون بين ١ و١٠٠."); return; }
    var fin = 100 - out, need = tg - got, pct = Math.ceil(need / fin * 100);
    if (need <= 0) { r.className += " mo-ok"; r.textContent = tr("You already reached your goal. Any final mark keeps it.", "وصلت هدفك من الآن، وأي درجة في النهائي تحافظ عليه."); return; }
    if (pct > 100) { r.className += " mo-err"; r.textContent = tr("Even full marks in the final (" + num(fin) + ") will not reach " + num(tg) + ". Try a lower goal.", "حتى الدرجة الكاملة في النهائي (" + num(fin) + ") ما توصلك " + num(tg) + ". جرّب هدفًا أقل."); return; }
    r.className += " mo-ok";
    r.textContent = tr("You need " + num(need) + " out of " + num(fin) + " in the final (" + num(pct) + "%).", "تحتاج " + num(need) + " من " + num(fin) + " في النهائي (" + num(pct) + "٪).");
  }

  /* ---------- hook into the app's draw ---------- */
  var baseDraw = window.draw;
  window.draw = function () { baseDraw.apply(this, arguments); try { inject(); } catch (e) {} };
  inject();
})();
