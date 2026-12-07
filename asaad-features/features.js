/* myCalendar add-on features
   1. Study plan   : tick studied chapters, see what to study today
   2. Phone export : download exams as a .ics file, with reminders
   3. Date poll    : instructor asks, students vote, instructor decides
   Loaded after the main script in index.html. It wraps the existing screens
   and does not rewrite them. */
"use strict";
(() => {
const KEY = "mycal-study-v1";
const F = {done:{}, exported:{}, polls:[], lastClosed:[], pollId:null, draft:null, err:null};
try { const d = JSON.parse(localStorage.getItem(KEY) || "{}"); if (d && typeof d === "object") F.done = d; } catch (e) {}
const saveStudy = () => { try { localStorage.setItem(KEY, JSON.stringify(F.done)); } catch (e) {} };

/* insert extra HTML before an anchor; if the anchor is missing, add it at the end of <main> */
function put(html, anchor, extra){
  let i = anchor ? html.indexOf(anchor) : -1;
  if (i < 0) i = html.lastIndexOf("</main>");
  return html.slice(0, i) + extra + html.slice(i);
}
const refocus = id => { const el = document.getElementById(id); if (el) el.focus({preventScroll:true}); };
const addDays = n => { const d = new Date(TODAY); d.setDate(d.getDate() + n); return d; };
const bar = (n, total, label) => `<div class="bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${total ? Math.round(n / total * 100) : 0}%"></i></div>`;

/* ================= 1. study plan ================= */
const studyable = e => e && e.k !== "due" && e.ch.length > 0 && e.d >= TODAY;

/* Spread the chapters over the days before the exam, keeping the last day for review.
   Chapters ticked today stay in today's slot, so the plan does not jump while you study. */
function planOf(e){
  const done = F.done[e.id] || {}, today = isoD(TODAY), left = daysLeft(e), days = left >= 2 ? left - 1 : 1;
  const earlier = e.ch.filter(c => done[c] && done[c] !== today);
  const pool = e.ch.filter(c => done[c] === today).concat(e.ch.filter(c => !done[c]));
  const rows = pool.map((c, i) => ({c, off:Math.floor(i * days / pool.length), done:!!done[c]}))
    .concat(earlier.map(c => ({c, off:null, done:true}))).sort((a, b) => a.c - b.c);
  return {rows, n:e.ch.filter(c => done[c]).length, total:e.ch.length, review:left >= 2 ? left - 1 : null};
}
const whenTxt = off => off === 0 ? t("Today","اليوم") : off === 1 ? t("Tomorrow","غدًا") : fD(addDays(off));

function task(e, row, sub, prefix){
  const id = `${prefix}_${e.id}_${row.c}`;
  return `<button class="task" id="${id}" role="checkbox" aria-checked="${row.done}" onclick="myTick('${e.id}',${row.c},'${id}')"><span class="bx" aria-hidden="true">${ic("check",18)}</span><span class="bd">${chName(e.c, row.c)}<small>${sub}</small></span></button>`;
}
window.myTick = (eid, c, focusId) => {
  const m = F.done[eid] || (F.done[eid] = {});
  const on = !m[c];
  if (on) m[c] = isoD(TODAY); else delete m[c];
  saveStudy(); draw(); refocus(focusId);
  const p = planOf(ex(eid));
  announce((on ? t("Marked as studied. ","تمت مذاكرته. ") : t("Unmarked. ","أُلغيت العلامة. ")) + t(`${p.n} of ${p.total} studied.`, `ذاكرت ${N(p.n)} من ${N(p.total)}.`));
};

function planBox(e){
  const p = planOf(e), sum = t(`${p.n} of ${p.total} studied`, `ذاكرت ${N(p.n)} من ${N(p.total)}`);
  const added = pendingAlert(e.id) ? pendingAlert(e.id).to.ch.filter(x => !pendingAlert(e.id).fr.ch.includes(x)) : [];
  return `<section class="plan" aria-labelledby="plh">
  <div class="row"><h2 id="plh">${t("Study plan","خطة المذاكرة")}</h2><span class="chip" data-say>${sum}</span></div>
  ${bar(p.n, p.total, sum)}
  ${p.rows.map(r => task(e, r, (r.done ? t("Studied","تمت مذاكرته") : whenTxt(r.off)) + (added.includes(r.c) ? " · " + t("added by the instructor","أضافه أستاذ المقرر") : ""), "pl")).join("")}
  ${p.n === p.total ? `<p class="sm" style="margin-top:8px;color:var(--ok);font-weight:700">${t("All chapters studied. Use the days left to review.","ذاكرت كل الفصول. استغل الأيام الباقية في المراجعة.")}</p>`
    : p.review !== null ? `<p class="sm" style="margin-top:8px"><b>${whenTxt(p.review)}</b>: ${t("review day","يوم المراجعة")}</p>` : ""}
  <p class="note">${t("A suggestion only: chapters are spread evenly over the days left. It does not know which one is harder for you.","اقتراح فقط: الفصول موزعة بالتساوي على الأيام الباقية، ولا نعرف أيها أصعب عليك.")}</p></section>`;
}

function todayBox(){
  const list = upcoming().filter(e => studyable(e) && daysLeft(e) <= 14)
    .map(e => ({e, rows:planOf(e).rows.filter(r => r.off === 0)})).filter(x => x.rows.length).slice(0, 3);
  if (!list.length) return "";
  const open = list.reduce((s, x) => s + x.rows.filter(r => !r.done).length, 0);
  return `<h2>${t("Study today","مذاكرة اليوم")}</h2><section class="plan" style="margin-top:0">
  ${list.map(x => x.rows.map(r => task(x.e, r, `${cd(x.e.c)} · ${esc(L(x.e.n))} · ${inDays(x.e.d)}`, "td")).join("")).join("")}
  ${open ? "" : `<p class="sm" style="margin-top:8px;color:var(--ok);font-weight:700">${t("Done for today.","خلصت مذاكرة اليوم.")}</p>`}</section>`;
}

/* ================= 2. export to phone calendar (.ics) ================= */
const two = n => String(n).padStart(2, "0");
const utc = d => d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()) + "T" + two(d.getUTCHours()) + two(d.getUTCMinutes()) + two(d.getUTCSeconds()) + "Z";
const icsText = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/* the file format limits a line to 75 bytes; Arabic letters take 2 bytes each */
function fold(line){
  const enc = new TextEncoder(); let out = "", len = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (len + b > 75) { out += "\r\n "; len = 1; } out += ch; len += b; }
  return out;
}
function makeICS(items){
  const x = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//UxDeVo//myCalendar//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  items.forEach(e => {
    const title = `${e.c} - ${L(e.n)}`;
    const info = ctitleTxt(e.c) + (e.ch.length ? "\n" + chShort(e.c, e.ch) : "");
    x.push("BEGIN:VEVENT", `UID:${e.id}@mycalendar`, `DTSTAMP:${utc(nowD())}`, `SEQUENCE:${Math.floor(e.upd.getTime() / 1000)}`,
      `DTSTART:${utc(e.d)}`, `DTEND:${utc(new Date(e.d.getTime() + (e.dur || 1) * 60000))}`,
      `SUMMARY:${icsText(title)}`, `DESCRIPTION:${icsText(info)}`);
    const r = S.rem[e.id] || {};
    [["d1","-P1D"],["h2","-PT2H"],["m10","-PT10M"]].forEach(([k, trig]) => {
      if (r[k]) x.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(title)}`, `TRIGGER:${trig}`, "END:VALARM");
    });
    x.push("END:VEVENT");
  });
  x.push("END:VCALENDAR");
  return x.map(fold).join("\r\n") + "\r\n";
}
const stamp = e => e.d.getTime() + "|" + e.ch.join(",");
const isStale = e => F.exported[e.id] && F.exported[e.id] !== stamp(e);

function download(items, name){
  if (!items.length) { act(t("Nothing to add yet.","لا توجد مواعيد لإضافتها.")); return; }
  const url = URL.createObjectURL(new Blob([makeICS(items)], {type:"text/calendar;charset=utf-8"}));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  items.forEach(e => { F.exported[e.id] = stamp(e); });
  draw(); act(t("Calendar file downloaded. Open it to add the dates.","نزل ملف التقويم. افتحه لإضافة المواعيد."));
}
window.myExport = id => download([ex(id)], `${ex(id).c.replace(/\s/g, "")}-${id}.ics`);
window.myExportAll = () => download(upcoming(), "myCalendar.ics");

const staleBox = e => `<div class="stale" role="alert"><p>${ic("alert",20)}<span>${t("This exam changed after you added it. Your phone calendar still has the old details.","تغيّر هذا الاختبار بعد ما أضفته. تقويم جوالك ما زال على البيانات القديمة.")}</span></p>
  <button class="btn" onclick="myExport('${e.id}')">${t("Add the new details","أضف البيانات الجديدة")}</button>
  <p class="sm" style="margin-top:6px;font-weight:500">${t("If the old event is still there, delete it.","إذا بقي الموعد القديم، احذفه.")}</p></div>`;

/* ================= 3. exam date poll ================= */
function nextWorkDay(d){ const x = new Date(d); do { x.setDate(x.getDate() + 1); } while (x.getDay() === 5 || x.getDay() === 6); return x; }
function seedPolls(){
  const e = ex("e7"); if (!e) return [];
  const a = nextWorkDay(e.d), b = nextWorkDay(a);
  /* d:null means "keep the current date"; base = sample votes */
  return [{id:"p1", exam:"e7", open:true, mine:null, result:null, sample:true, opts:[{d:null, base:6}, {d:a, base:11}, {d:b, base:4}]}];
}
F.polls = seedPolls();
const pollBy = id => F.polls.find(p => p.id === id);
const openPoll = eid => F.polls.find(p => p.exam === eid && p.open);
const votes = (p, i) => p.opts[i].base + (p.mine === i ? 1 : 0);
const total = p => p.opts.reduce((s, _, i) => s + votes(p, i), 0);
const optLabel = (p, i) => p.opts[i].d ? fDT(p.opts[i].d) : t("Keep the current date","يبقى الموعد الحالي") + " (" + fDT(ex(p.exam).d) + ")";
const voteTxt = n => pl(n, "vote", "votes", "صوت");

function pollCard(p){
  const e = ex(p.exam);
  return `<button class="card" onclick="myOpenPoll('${p.id}')" data-say><span class="bd"><span class="chip">${ic("users",14)} ${t("Date poll","تصويت على موعد")}</span><b style="margin-top:6px">${cd(e.c)} ${esc(L(e.n))}</b><small>${p.mine === null ? t("Your instructor asks which date suits you","أستاذ المقرر يسأل: أي موعد يناسبك؟") : t("You voted. Tap to see or change.","صوّتّ. اضغط للعرض أو التغيير.")}</small></span>${ic("chev",20,"flip")}</button>`;
}
window.myOpenPoll = id => { F.pollId = id; go("poll", {push:true}); };
window.myVote = i => {
  const p = pollBy(F.pollId), prev = p.mine;
  if (prev === i) return;
  p.mine = i; draw(); refocus("vo" + i);
  act(t("Vote saved.","تم حفظ صوتك."), () => { p.mine = prev; });
};

V.poll = () => {
  const p = pollBy(F.pollId);
  if (!p || !p.open) return `<main><h1>${t("This poll is closed","التصويت مغلق")}</h1><p class="mut">${t("The instructor has made the decision.","أستاذ المقرر اتخذ القرار.")}</p><div class="btns"><button class="btn p" onclick="tabGo('home')">${t("Back to Home","رجوع للرئيسية")}</button></div></main>`;
  const e = ex(p.exam), voted = p.mine !== null, all = total(p);
  return `<main><h1 id="poh">${t("Which date suits you?","أي موعد يناسبك؟")}</h1>
  <p class="mut">${cd(e.c)} · ${esc(L(e.n))}</p>
  <p class="sm" style="margin-top:6px" data-say>${t("The date changes only if the instructor publishes it.","لا يتغير الموعد إلا إذا نشره أستاذ المقرر.")}</p>
  <div role="radiogroup" aria-labelledby="poh">${p.opts.map((o, i) => `<button id="vo${i}" class="card opt" role="radio" aria-checked="${p.mine === i}" onclick="myVote(${i})"><span class="rd" aria-hidden="true"></span><span class="bd"><b>${optLabel(p, i)}</b>${voted ? `<span class="res"><small>${voteTxt(votes(p, i))}</small>${bar(votes(p, i), all, voteTxt(votes(p, i)))}</span>` : ""}</span></button>`).join("")}</div>
  <p class="note">${voted ? t("You can change your vote until the poll closes.","تقدر تغيّر صوتك قبل إغلاق التصويت.") : t("Results show after you vote, so other choices do not push yours.","تظهر النتائج بعد تصويتك، حتى لا تتأثر باختيار غيرك.")}${p.sample ? " " + t("The other votes are sample data.","أصوات الآخرين تجريبية.") : ""}</p></main>`;
};

/* instructor side */
function instructorPolls(){
  const open = F.polls.filter(p => p.open && ex(p.exam) && ex(p.exam).c === MYC);
  return `<h2>${t("Date polls","تصويت المواعيد")}</h2>
  ${open.map(p => { const e = ex(p.exam), all = total(p); return `<div class="pollbox"><b>${esc(L(e.n))}</b><p class="sm mut">${voteTxt(all)}${p.sample ? " · " + t("sample data","بيانات تجريبية") : ""}</p>
    ${p.opts.map((o, i) => `<div class="pollrow"><span class="bd"><span class="sm">${optLabel(p, i)}</span>${bar(votes(p, i), all, voteTxt(votes(p, i)))}<span class="sm mut">${voteTxt(votes(p, i))}</span></span><button class="btn sm2" onclick="myDecide('${p.id}',${i})" aria-label="${t("Choose","اعتمد")}: ${optLabel(p, i)}">${t("Choose","اعتمد")}</button></div>`).join("")}</div>`; }).join("")}
  <div class="btns" style="margin-top:10px"><button class="btn" onclick="myNewPoll()">${ic("users",20)} ${t("Ask students about a new date","اسأل الطلاب عن موعد جديد")}</button></div>`;
}
/* choosing a new date goes through the app's own "Publish this change?" sheet, with undo */
window.myDecide = (pid, i) => {
  const p = pollBy(pid), e = ex(p.exam), d = p.opts[i].d;
  if (!d) {
    p.open = false; p.result = "kept"; draw();
    act(t("Poll closed. The date stays.","أُغلق التصويت، ويبقى الموعد."), () => { p.open = true; p.result = null; });
    return;
  }
  if (d <= nowD()) { act(t("That date has passed. Choose another one.","هذا الموعد فات. اختر غيره.")); return; }
  S.edit = {id:e.id, date:isoD(d), time:two(d.getHours()) + ":" + two(d.getMinutes()), ch:e.ch.slice(), note:""};
  S.editErr = null; reviewEdit();
};
const pollable = () => E.filter(e => e.c === MYC && e.ch.length && e.d >= TODAY && !openPoll(e.id)).sort((a, b) => a.d - b.d);
window.myNewPoll = () => {
  const x = pollable();
  F.draft = {exam:x.length ? x[0].id : null, d1:"", t1:"10:00", d2:"", t2:"10:00"}; F.err = null;
  go("ipoll", {push:true});
};
V.ipoll = () => {
  const d = F.draft, x = pollable();
  if (!d || !x.length) return `<main><h1>${t("New date poll","تصويت جديد على موعد")}</h1><p class="box">${t("Every upcoming exam already has an open poll.","كل الاختبارات القادمة لها تصويت مفتوح.")}</p><div class="btns"><button class="btn p" onclick="back()">${t("Back","رجوع")}</button></div></main>`;
  const field = (n, optional) => `<fieldset style="border:0;padding:0;margin:16px 0 0"><legend class="lbl">${t("New date","موعد جديد")} ${N(n)}${optional ? " " + t("(optional)","(اختياري)") : ""}</legend>
    <div class="srow"><input class="inp" type="date" aria-label="${t("Date","التاريخ")} ${N(n)}" id="pd${n}" min="${isoD(TODAY)}" value="${d["d" + n]}" onchange="myDraft('d${n}',this.value)"><input class="inp" style="flex:0 0 40%" type="time" aria-label="${t("Time","الوقت")} ${N(n)}" value="${d["t" + n]}" onchange="myDraft('t${n}',this.value)"></div></fieldset>`;
  return `<main><h1>${t("New date poll","تصويت جديد على موعد")}</h1>
  <label class="field"><span>${t("Exam","الاختبار")}</span><select class="inp" onchange="myDraft('exam',this.value)">${x.map(e => `<option value="${e.id}"${d.exam === e.id ? " selected" : ""}>${esc(L(e.n))} · ${fD(e.d)}</option>`).join("")}</select></label>
  ${field(1, false)}${field(2, true)}
  <p class="note">${t("“Keep the current date” is added for you.","خيار «يبقى الموعد الحالي» يضاف تلقائيًا.")}</p>
  ${F.err ? `<div class="err" role="alert">${ic("alert",18)}<span>${F.err}</span></div>` : ""}
  <div class="sp"></div><div class="btns"><button class="btn p" onclick="mySendPoll()">${t("Send to students","أرسل للطلاب")}</button><button class="btn" onclick="back()">${t("Cancel","إلغاء")}</button></div></main>`;
};
window.myDraft = (k, v) => { F.draft[k] = v; };
window.mySendPoll = () => {
  const d = F.draft, e = ex(d.exam);
  const parse = (day, time) => { if (!day || !time) return null; const a = day.split("-"), b = time.split(":"); return new Date(+a[0], +a[1] - 1, +a[2], +b[0], +b[1]); };
  const a = parse(d.d1, d.t1), b = parse(d.d2, d.t2), list = [a, b].filter(Boolean);
  const err = !a ? t("Pick the first new date and time.","اختر التاريخ والوقت للموعد الجديد الأول.")
    : list.some(x => x <= nowD()) ? t("Pick a time in the future.","اختر وقتًا في المستقبل.")
    : list.some(x => x.getDay() === 5 || x.getDay() === 6) ? t("That is a Friday or Saturday. Choose a working day.","هذا يوم جمعة أو سبت. اختر يوم دوام.")
    : list.some(x => x.getTime() === e.d.getTime()) ? t("That is the current date. Choose a different one.","هذا هو الموعد الحالي. اختر موعدًا مختلفًا.")
    : a && b && a.getTime() === b.getTime() ? t("The two dates are the same.","الموعدان متطابقان.") : null;
  if (err) { F.err = err; draw(); announce(err); return; }
  const p = {id:"p" + Date.now(), exam:e.id, open:true, mine:null, result:null, sample:false, opts:[{d:null, base:0}].concat(list.map(x => ({d:x, base:0})))};
  F.polls.push(p); F.err = null; F.draft = null; back();
  act(t("Poll sent to students.","أُرسل التصويت للطلاب."), () => { F.polls = F.polls.filter(x => x !== p); });
};

/* ================= connect to the existing screens ================= */
const base = {home:V.home, exam:V.exam, saved:V.saved, cal:V.cal, ihome:V.ihome};
V.home = () => {
  let h = base.home();
  const polls = F.polls.filter(p => p.open && ex(p.exam) && S.my.includes(ex(p.exam).c) && ex(p.exam).d >= TODAY);
  h = put(h, '<div class="hrow">', polls.map(pollCard).join(""));
  return put(h, `<h2>${t("Coming up","المواعيد القادمة")}</h2>`, todayBox());
};
V.exam = () => {
  const e = ex(S.exam); let h = base.exam(); if (!e) return h;
  const p = openPoll(e.id), kept = F.polls.find(x => x.exam === e.id && x.result === "kept");
  h = put(h, '<div class="box" data-say', (isStale(e) ? staleBox(e) : "") + (p ? pollCard(p) : kept ? `<p class="note">${t("Poll closed: the instructor kept the date.","أُغلق التصويت: أستاذ المقرر أبقى الموعد.")}</p>` : ""));
  if (studyable(e)) h = put(h, '<h2 id="rmh">', planBox(e));
  return put(h, '<button class="btn" onclick="listen(this.dataset.t)"', `<button class="btn" onclick="myExport('${e.id}')">${ic("cal",20)} ${t("Add to my phone calendar","أضف إلى تقويم جوالي")}</button>`);
};
V.saved = () => {
  const h = base.saved(), e = S.savedInfo && ex(S.savedInfo.id);
  return e && isStale(e) ? put(h, '<button class="btn" onclick="undoSaved()"', `<button class="btn" onclick="myExport('${e.id}')">${ic("dl",20)} ${t("Update my phone calendar too","حدّث تقويم جوالي أيضًا")}</button>`) : h;
};
V.cal = () => put(base.cal(), null, `<div class="btns"><button class="btn" onclick="myExportAll()">${ic("dl",20)} ${t("Add all my dates to my phone calendar","أضف كل مواعيدي إلى تقويم جوالي")}</button></div>
  <p class="note">${t("The copy on your phone does not update by itself.","النسخة في جوالك لا تتحدث من نفسها.")}</p>`);
V.ihome = () => put(base.ihome(), '<div class="btns"><button class="btn" onclick="go(\'iimport\'', instructorPolls());

/* keep the right bottom tab highlighted on the two new screens */
const baseTabs = tabs;
tabs = () => { const v = S.view; if (v === "poll") S.view = "exam"; if (v === "ipoll") S.view = "iedit"; const h = baseTabs(); S.view = v; return h; };

/* publishing a date closes that exam's poll; undo opens it again */
const basePublish = publish;
publish = () => { const id = S.edit.id; basePublish(); const x = F.polls.filter(p => p.exam === id && p.open); x.forEach(p => { p.open = false; p.result = "changed"; }); F.lastClosed = x.map(p => p.id); };
const baseUnpublish = unpublish;
unpublish = () => { F.polls.forEach(p => { if (F.lastClosed.includes(p.id)) { p.open = true; p.result = null; } }); F.lastClosed = []; baseUnpublish(); };

/* the team's "Reset for next participant" button also resets these features */
const baseReset = nextParticipant;
nextParticipant = lang => { F.done = {}; saveStudy(); F.exported = {}; F.lastClosed = []; F.polls = seedPolls(); baseReset(lang); };

draw();
})();
