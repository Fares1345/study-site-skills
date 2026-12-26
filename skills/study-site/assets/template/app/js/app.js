// Pages, questions and saved progress. Everything about the course itself comes from data/course.json and data/content.json.
const KEY = "__ID__", main = $("#main");
let K, ALL, C, MARKS = {}, S = { a: {}, task: {}, card: {} };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
const get = f => fetch("data/" + f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
let runs; const traces = () => runs ||= get("traces.json").catch(e => { runs = null; throw e; });

// ---- words. A text is a string, or [text, Arabic explanation]
const one = x => Array.isArray(x) ? x[0] : x ?? "", both = x => md(one(x)) + (Array.isArray(x) && x[1] ? note(md(x[1])) : "");
const WORDS = {
  start: ["Home", "الرئيسية"], practice: ["Practice", "التدريب"], quick: ["Quick quiz (10 questions)", "اختبار سريع (10 أسئلة)"], cont: ["Continue: ", "كمّل: "], progress: ["Your progress", "تقدّمك"], solved: ["solved", "محلول"], lectures: ["Lectures", "المحاضرات"], summary: ["Summary", "الملخص"], slides: ["Slides", "السلايدات"], questions: ["Questions", "الأسئلة"],
  watch: ["Watch the code", "شوف الكود يشتغل"], traps: ["Watch out in the exam", "انتبه في الاختبار"], exams: ["Past exams", "اختبارات سابقة"], finals: ["Past finals", "الفاينلات فقط"], allExams: ["All exams", "كل الاختبارات"], paper: ["Open the original paper (PDF)", "افتح الورقة الأصلية (PDF)"], solve: ["Start", "ابدأ الحل"], wrong: ["My mistakes", "مراجعة الأخطاء"], noWrong: ["No saved mistakes.", "ما عندك أخطاء محفوظة."], leaves: ["Answer a question correctly and it leaves this list the next time you visit.", "جاوب السؤال صح ويطلع من القائمة في زيارتك الجاية."],
  filter: ["Filter questions", "فلتر الأسئلة"], all: ["All types", "كل الأنواع"], out: ["What is the output?", "وش الناتج؟"], theory: ["Theory", "نظري"], hard: ["Hard ones", "الصعبة"], past: ["Past exams", "اختبارات سابقة"], random: ["40 at random", "40 عشوائي"], none: ["Pick none to get them all.", "لا تختار شيء وتطلع كلها."], empty: ["There are no questions here.", "ما فيه أسئلة هنا."],
  q: ["Question", "سؤال"], of: ["of", "من"], prev: ["Previous", "السابق"], next: ["Next question", "السؤال التالي"], correct: ["correct", "صحيحة"], ok: ["Correct.", "صح."], no: ["Not quite.", "مو صح."], chose: ["Why your choice is wrong: ", "ليش اختيارك غلط: "], others: ["Why the others are wrong", "ليش باقي الخيارات غلط"], from: ["From the slides", "من السلايدات"], lec: ["Lecture", "المحاضرة"], page: ["slide", "سلايد"], solution: ["Solution", "الحل"], compare: ["Compare with the solution", "قارن بالحل"], here: ["Write your answer here", "اكتب جوابك هنا"], gotIt: ["I got it right", "جاوبته صح"], gotNot: ["I got it wrong", "جاوبته غلط"], counted: ["Counted as correct", "انحسب صح"], saved: ["Saved to your mistakes", "انحفظ في أخطائك"], before1: ["You got this right before", "حليته صح من قبل"], before0: ["You got this wrong before", "حليته غلط من قبل"],
  again: ["Start again", "من جديد"], retry: ["Retry my mistakes", "أعد أخطائي"], review: ["Review: ", "راجع: "], nothing: ["You have not answered anything yet", "ما جاوبت شيء للحين"], gone: ["Page not found", "الصفحة غير موجودة"], back: ["Back to the start", "ارجع للرئيسية"],
  cards: ["Flashcards", "بطاقات المذاكرة"], flip: ["Show the answer", "ورّني الجواب"], know: ["I know it", "أعرفها"], notYet: ["Not yet", "لسه"], left: ["to learn", "باقي"], done: ["You know every card here.", "عرفت كل البطاقات هنا."], cardsAgain: ["Go through them again", "أعدها من جديد"],
  mock: ["Mock exam", "اختبار تجريبي"], mockAbout: ["Like the real one: no answers until you finish.", "مثل الاختبار الحقيقي: ما تطلع الإجابات إلا إذا خلصت."], count: ["Questions", "عدد الأسئلة"], minutes: ["Minutes", "الدقائق"], begin: ["Begin", "ابدأ"], mark: ["Mark for review", "علّمه للمراجعة"], finish: ["Finish", "إنهاء"], sure: ["unanswered. Finish anyway?", "بدون جواب. تنهي الاختبار؟"], result: ["Your result", "نتيجتك"], byLec: ["By lecture", "حسب المحاضرة"], seeWrong: ["Go over what you missed", "راجع اللي غلطت فيه"], new: ["New exam", "اختبار جديد"],
  run: ["Run your code", "شغّل كودك"], runAbout: ["Write anything and watch it run line by line.", "اكتب أي كود وشوفه يشتغل سطر بسطر."], step: ["Run step by step", "شغّله خطوة خطوة"], write: ["Write the code", "أسئلة كتابة الكود"], writeAbout: ["Write the function and real Python tries it on test cases.", "اكتب الدالة، وبايثون الحقيقي يجربها على حالات اختبار."], check: ["Check my code", "افحص كودي"], reset: ["Start over", "من الصفر"], passed: ["Every test passed", "نجحت كل الاختبارات"], some: ["passed", "نجحت"], want: ["expected", "المطلوب"], yours: ["yours", "جوابك"], load: ["Getting Python ready…", "نجهّز بايثون…"], slow: ["Stopped after 15 seconds. This is probably an endless loop.", "وقفناه بعد 15 ثانية، غالبًا لوب ما ينتهي."], pyBad: ["Python could not start in this browser. Reload the page.", "بايثون ما اشتغل في هذا المتصفح. حدّث الصفحة."], writing: ["Writing code", "كتابة الكود"]
};
const t = k => WORDS[k][K.lang === "ar" ? 1 : 0], arrow = () => K.lang === "ar" ? "back" : "go";

// ---- parts that stay hidden until the admin shows them
const OPEN = {}, seen = x => !x.fold || !!OPEN[x.fold];
const only = () => { C = { ...ALL }; for (const k of ["questions", "tasks", "cards"]) C[k] = (ALL[k] || []).filter(seen); };
window.setFolds = r => {
  let moved = false; for (const k in r.folds || {}) if (OPEN[k] !== r.folds[k]) { OPEN[k] = r.folds[k]; moved = true; try { localStorage.setItem(`${KEY}-fold-${k}`, r.folds[k] ? "1" : "0"); } catch { } }
  if (moved && ALL && ["", "#home", "#start", "#exams", "#write"].includes(location.hash)) route(); // other pages follow at the next click, so nobody loses an answer
};
const U = () => K.units.map(u => u.n), unit = n => K.units.find(u => u.n === +n), name = n => one(unit(n)?.title), paperOf = id => (K.papers || []).find(p => p.id === id);
const isPast = q => q.exam && paperOf(q.exam)?.kind !== "practice", finals = () => C.questions.filter(q => paperOf(q.exam)?.kind === "final").sort((a, b) => a.lec - b.lec);
const srcOf = q => q.exam ? `${one(paperOf(q.exam)?.title)}${q.no ? " · " + q.no : ""}` : "";

// ---- where the student was, in words; empty for pages that do not exist
const placeOf = h => { const [a, b = ""] = h.split(/-(.*)/s);
  return { start: () => t("start"), l: () => name(b.split("-")[0]), quiz: () => b === "10" ? t("quick") : t("practice"), finals: () => t("finals"), exams: () => t("exams"), exam: () => one(paperOf(b)?.title), mock: () => t("mock"), cards: () => t("cards"), wrong: () => t("wrong"), run: () => t("run"), write: () => b ? one(C.tasks.find(x => x.id === b)?.title) : t("write") }[a]?.() || ""; };
const doneOf = q => [q.filter(x => S.a[x.id] === 1).length, q.length];

// ---- entry and home
async function entry() {
  const last = Math.max(...U()), inn = n => U().includes(n), spans = []; for (let i = 1; i <= last; i++) if (inn(i)) spans.at(-1)?.[1] === i - 1 ? spans.at(-1)[1] = i : spans.push([i, i]);
  const demo = C.questions.find(q => q.id === K.demo), links = [["l-" + U()[0], "ملخصات المحاضرات", "book", 1], ["quiz", "التدريب", "quiz", 1], ["cards", "بطاقات المذاكرة", "guess", C.cards.length], ["exams", "اختبارات سابقة", "exam", K.papers?.length], ["mock", "اختبار تجريبي", "exam", 1]].filter(x => x[3]).slice(0, 4);
  main.innerHTML = `<div class="entry-in"><header class="brandline" dir="rtl"><a class="brand" href="#home"><img src="icon.svg" alt="" width="46" height="46"><span><strong dir="ltr">${esc(K.code)}</strong><small dir="auto">${esc(one(K.title))}</small></span></a><button data-theme-btn lang="ar"></button></header>
    <div class="entry-grid"><section class="scope" dir="rtl" lang="ar"><h1>ابدأ المذاكرة</h1><div class="start">${S.last ? `<a class="btn pri" href="#${esc(S.last)}"><span>كمّل: <bdi>${esc(placeOf(S.last))}</bdi></span></a>` : `<a class="btn pri" href="#quiz-10">اختبار سريع من 10 أسئلة</a>`}<a class="btn" href="#start">كل الأقسام</a></div>
      <a class="scard" href="#start" style="--n:${last}"><h2>نطاق المادة</h2><div class="ruler" dir="rtl">${Array.from({ length: last }, (_, i) => `<b class="${inn(i + 1) ? "in" : ""}">${String(i + 1).padStart(2, "0")}</b>`).join("")}</div><div class="srow"><strong>${esc(K.exam || "الاختبار")}</strong><span>المحاضرات <bdi dir="ltr">${spans.map(([a, b]) => a === b ? a : `${a}–${b}`).join(", ")}</bdi></span><span class="arrow">${ic("back")}</span></div><div class="range" dir="rtl">${spans.map(([a, b]) => `<i style="grid-column:${a}/${b + 1}"></i>`).join("")}</div></a></section>
      ${demo ? `<section class="demo" aria-label="${esc(one(demo.q))}"><div class="dbar"><span>${esc(one(demo.q).replace(/`|\*\*/g, ""))}</span></div><div class="stage"></div></section>` : ""}</div>
    <p class="inside" dir="rtl" lang="ar"><span>داخل الموقع</span>${K.scene?.length ? `<span class="tryit">الخلفية مصطلحات المادة، اضغط أي وحدة ويطلع معناها</span>` : ""}</p><nav class="tiles" dir="rtl" lang="ar" aria-label="الأقسام">${links.map(([h, x, i]) => `<a href="#${h}">${ic(i)}<span>${x}</span></a>`).join("")}</nav></div>`;
  if (demo) stage($(".demo .stage", main), demo).catch(() => { });
}
const rowOf = (q, n, href, more = "") => { const [d, k] = doneOf(q); return `<a href="${href}"><b>${n}</b><span><strong>${esc(name(n))}</strong>${more ? `<small>${more}</small>` : ""}</span><small class="ct">${d} / ${k}</small><div class="pg"><i style="width:${k ? d / k * 100 : 0}%"></i></div></a>`; };
const examRow = p => `<a class="hot" href="#exam-${p.id}"><strong>${esc(one(p.title))}</strong><small>${C.questions.filter(q => q.exam === p.id).length} ${t("questions").toLowerCase()}</small><em lang="ar" dir="rtl">${esc(p.tag || "")}</em><span class="go">${t("solve")} ${ic(arrow())}</span></a>`;
function home() {
  const [d, n] = doneOf(C.questions), last = S.last && !["start", "quiz-10"].includes(S.last);
  main.innerHTML = `<section class="lhead"><h1>${esc(K.code)} ${esc(one(K.title))}</h1></section>
    <section class="over"><div><div class="acts2">${last ? `<a class="btn pri" href="#${esc(S.last)}">${t("cont")}${esc(placeOf(S.last))}</a>` : ""}<a class="btn ${last ? "" : "pri"}" href="#quiz-10">${t("quick")}</a></div><div class="seg"><a href="#quiz">${t("practice")}</a>${C.cards.length ? `<a href="#cards">${t("cards")}</a>` : ""}<a href="#mock">${t("mock")}</a>${K.python ? `<a href="#run">${t("run")}</a>` : ""}</div></div>
      <div class="prog"><p><strong>${t("progress")}</strong><span>${d} / ${n} ${t("solved")}</span></p><div class="pg"><i style="width:${n ? d / n * 100 : 0}%"></i></div>${C.cards.length ? `<p><span>${t("cards")}</span><span>${C.cards.filter(c => S.card[c.id]).length} / ${C.cards.length}</span></p>` : ""}${C.tasks.length ? `<p><span>${t("writing")}</span><span>${C.tasks.filter(x => S.task[x.id]).length} / ${C.tasks.length}</span></p>` : ""}</div></section>
    ${K.papers?.length ? `<section><h2>${t("exams")}</h2><div class="hots">${K.papers.slice(0, 4).map(examRow).join("")}</div>${K.papers.length > 4 ? `<p><a href="#exams">${t("allExams")} (${K.papers.length})</a></p>` : ""}</section>` : ""}
    <section><h2>${t("lectures")}</h2><div class="index">${K.units.map(u => { const [a, b] = doneOf(C.questions.filter(q => q.lec === u.n)); return `<div><b>L${String(u.n).padStart(2, "0")}</b><span><strong>${esc(one(u.title))}</strong>${Array.isArray(u.title) ? `<small lang="ar" dir="rtl">${esc(u.title[1])}</small>` : ""}</span><small class="ct">${a} / ${b}</small><a href="#l-${u.n}">${t("summary")}</a>${u.pages ? `<a href="#l-${u.n}-sl">${t("slides")}</a>` : "<span></span>"}<a class="btn" href="#l-${u.n}-ask">${t("practice")}</a></div>`; }).join("")}</div></section>`;
}
function examsPage() {
  main.innerHTML = `<section class="lhead"><h1>${t("exams")}</h1>${K.examsNote ? `<p>${both(K.examsNote)}</p>` : ""}${finals().length ? `<p><a class="btn" href="#finals">${t("finals")}</a></p>` : ""}</section>${[["final", "الفاينل"], ["midterm", "الميد"], ["quiz", "الكويز"], ["practice", "تدريب"]].map(([k, ar]) => [k, ar, (K.papers || []).filter(p => p.kind === k)]).filter(x => x[2].length).map(([k, ar, l]) => `<section><h2>${K.lang === "ar" ? ar : k[0].toUpperCase() + k.slice(1)}</h2><div class="hots">${l.map(examRow).join("")}</div></section>`).join("")}`;
}
function exam(id) {
  const p = paperOf(id); if (!p) return go404(); const tk = (p.tasks || []).map(x => C.tasks.find(y => y.id === x)).filter(Boolean);
  main.innerHTML = `<section class="lhead"><p><a href="#exams">${t("exams")}</a></p><h1>${esc(one(p.title))}</h1>${p.note ? `<p>${both(p.note)}</p>` : ""}${p.pdf ? `<p><a class="btn" href="papers/${esc(p.pdf)}" target="_blank" rel="noopener">${t("paper")}</a></p>` : ""}</section><section><div class="quiz"></div></section>${tk.length ? `<section><h2>${t("writing")}</h2><div class="lecs">${tk.map(taskRow).join("")}</div></section>` : ""}`;
  quiz($(".quiz", main), C.questions.filter(q => q.exam === id));
}

// ---- one lecture: watch, summary, questions, slides
async function lecture(n, sub) {
  const u = unit(n), L = C.lectures[n]; if (!u || !L) return go404(); const ds = (C.demos || []).filter(d => d.lec === n), secs = [ds.length && ["see", t("watch")], ["sum", t("summary")], ["ask", t("questions")], u.pages && ["sl", t("slides")]].filter(Boolean);
  main.innerHTML = `<nav class="seg lecnav" aria-label="${t("lectures")}">${U().map(x => `<a href="#l-${x}" ${x === n ? `aria-current="page"` : ""}>L${x}</a>`).join("")}</nav><section class="lhead"><h1>${esc(one(u.title))}</h1>${Array.isArray(u.title) ? `<p lang="ar" dir="rtl" class="sub">${esc(u.title[1])}</p>` : ""}<div class="chips">${secs.map(([i, x]) => `<button data-to="${i}">${x}</button>`).join("")}</div></section>
    ${ds.length ? `<section id="see"><h2>${t("watch")}</h2><div class="chips tabs">${ds.map((d, i) => `<button data-d="${i}">${md(one(d.title))}</button>`).join("")}</div><p class="note"></p><div class="stage"></div></section>` : ""}
    <section id="sum"><h2>${t("summary")}</h2><div class="cards">${L.cards.map(c => `<article><h3>${md(one(c.t))}</h3><p>${both(c.b)}</p>${c.code ? codeBlock(c.code) : ""}${c.page && u.pages ? `<p><button data-pg="${c.page}">${t("page")} ${c.page}</button></p>` : ""}</article>`).join("")}</div>${L.traps?.length ? `<div class="traps"><h3>${ic("alert")}${t("traps")}</h3><ul>${L.traps.map(x => `<li>${both(x)}</li>`).join("")}</ul></div>` : ""}</section>
    <section id="ask"><h2>${t("questions")}</h2><div class="quiz"></div></section>${u.pages ? `<section id="sl"><h2>${t("slides")}</h2><div class="slides"></div></section>` : ""}`;
  const toPage = u.pages ? slides($(".slides", main), u) : () => { }; quiz($(".quiz", main), C.questions.filter(q => q.lec === n));
  let live; const show = async i => { $$(".tabs button", main).forEach((b, j) => b.setAttribute("aria-pressed", i === j)); $("#see .note", main).innerHTML = both(ds[i].note); live?.stop(); live?.ro?.disconnect(); const d = document.createElement("div"); $("#see .stage", main).replaceChildren(d); try { live = new Player(d, (await traces())[ds[i].id], { auto: true, fig: ds[i].spec ? ds[i] : undefined }); } catch { } };
  if (ds.length) show(0);
  main.onclick = e => { const p = e.target.closest("[data-pg]"), b = e.target.closest("[data-d]"), to = e.target.closest("[data-to]"); if (p) { toPage(+p.dataset.pg); $("#sl").scrollIntoView(); } if (b) show(+b.dataset.d); if (to) $("#" + to.dataset.to).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); };
  if (sub) $("#" + sub)?.scrollIntoView();
}
function slides(el, u) {
  let i = 1; el.innerHTML = `<div class="row"><button data-s="-1">${t("prev")}</button><button data-s="1">${K.lang === "ar" ? "التالي" : "Next"}</button><label><input type="number" min="1" max="${u.pages}" value="1" aria-label="${t("page")}"> / ${u.pages}</label></div><img class="slide" loading="lazy" decoding="async">`;
  const im = $("img", el), inp = $("input", el), set = k => { i = Math.min(u.pages, Math.max(1, k || 1)); im.src = `pages/${u.n}-${i}.webp`; im.alt = `${t("lec")} ${u.n}, ${t("page")} ${i}`; inp.value = i; };
  el.onclick = e => { const b = e.target.closest("[data-s]"); if (b) set(i + +b.dataset.s); }; inp.onchange = () => set(+inp.value); set(1); return set;
}

// ---- after an answer: the run or the picture opens by itself
async function stage(el, q) {
  if (!q.trace && !q.spec) return { stop() { } }; const d = document.createElement("div"); el.replaceChildren(d);
  return q.trace ? new Player(d, (await traces())[q.id], { auto: true, fig: q.spec ? q : undefined }) : Pic.play(d, q);
}
// the slide the answer comes from, with the sentence marked on it
function evidence(q) {
  const f = q.from; if (!f) return ""; const m = MARKS[q.id], u = unit(f.lec ?? q.lec);
  return `<details class="ev"><summary>${t("from")} · ${t("lec")} ${u.n}, ${t("page")} ${f.page}</summary>${u.pages ? `<figure><img src="pages/${u.n}-${f.page}.webp" alt="" loading="lazy">${m ? `<svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">${m.map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="--i:${i}"/>`).join("")}</svg>` : ""}</figure>` : ""}<blockquote dir="auto">${esc(f.quote)}</blockquote></details>`;
}
const why = (q, c) => { const w = q.wrong || {}, rest = q.opts ? q.opts.map((_, i) => i).filter(i => i !== q.right && i !== c && w[i]) : [];
  return `<div class="why">${both(q.why)}</div>${c !== undefined && c !== q.right && w[c] ? `<p class="mine"><b>${t("chose")}</b>${both(w[c])}</p>` : ""}${rest.length ? `<details class="fold"><summary>${t("others")}</summary><ul>${rest.map(i => `<li><b>${esc(one(q.opts[i]))}</b>: ${both(w[i])}</li>`).join("")}</ul></details>` : ""}${evidence(q)}`; };

function quiz(el, list, opt = {}) {
  let i = opt.start ?? Math.max(0, list.findIndex(q => !(q.id in S.a))), ses = {}, live = null;
  const score = () => `${Object.values(ses).filter(x => x.ok).length} ${t("correct")} ${t("of")} ${Object.keys(ses).length}`;
  const open = async q => { const mine = live = { stop() { } }; try { const p = await stage($(".stage", el), q); if (live === mine) live = p; else p.stop(); } catch { live = null; $(".stage", el)?.replaceChildren(); } };
  const draw = () => {
    const q = list[i]; live?.stop(); live?.ro?.disconnect(); live = null; if (!q) { el.innerHTML = `<p class="nil">${t("empty")}</p>`; return; }
    const was = ses[q.id], past = S.a[q.id];
    el.innerHTML = `<article class="q"><header><span>${t("q")} ${i + 1} ${t("of")} ${list.length}</span>${q.exam ? `<span class="src">${esc(srcOf(q))}</span>` : ""}${past !== undefined && !was ? `<span class="src">${t(past ? "before1" : "before0")}</span>` : ""}<button class="rep" data-report="${esc(q.id)}" lang="ar" dir="rtl">أبلغ عن السؤال</button></header>
      <h3 dir="auto">${both(q.q)}</h3>${q.code ? codeBlock(q.code) : ""}${q.img ? `<img class="qimg" src="${esc(q.img)}" alt="${esc(q.alt || "")}">` : ""}
      ${q.opts ? `<div class="opts">${q.opts.map((o, j) => `<button data-c="${j}"><b>${"ABCDEF"[j]}</b><span dir="auto">${md(one(o))}</span></button>`).join("")}</div>` : `<textarea dir="auto" rows="5" spellcheck="false" aria-label="${t("here")}" placeholder="${t("here")}"></textarea><button class="pri" data-q="show">${t("compare")}</button>`}
      <div class="fb" aria-live="polite"></div><div class="stage"></div>
      <footer><button data-q="prev" ${i ? "" : "disabled"}>${t("prev")}</button><span class="score">${score()}</span><button class="pri" data-q="next">${t("next")} ${ic(arrow())}</button></footer></article>`;
    if (was) mark(q, was);
  };
  const mark = (q, r) => {
    const fb = $(".fb", el);
    if (!q.opts) { fb.innerHTML = `<p>${t("solution")}:</p>${q.code || q.codeAnswer ? codeBlock(one(q.answer)) : `<p>${both(q.answer)}</p>`}${why(q)}<div class="row">${r.ok === undefined ? `<button data-q="yes">${t("gotIt")}</button><button data-q="no">${t("gotNot")}</button>` : `<b class="${r.ok ? "ok" : "bad"}">${t(r.ok ? "counted" : "saved")}</b>`}</div>`; if (!live) open(q); return; }
    $$("[data-c]", el).forEach((b, j) => { b.disabled = true; b.classList.toggle("yes", j === q.right); b.classList.toggle("no", j === r.c && j !== q.right); if (j === q.right || j === r.c) b.insertAdjacentHTML("beforeend", ic(j === q.right ? "ok" : "no"));
      if (r.c === j && !calm.matches) b.animate(r.ok ? [{ transform: "scale(.96)" }, { transform: "scale(1.025)" }, { transform: "none" }] : [{ transform: "none" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "none" }], 320); });
    fb.innerHTML = `<p><b class="${r.ok ? "ok" : "bad"}">${t(r.ok ? "ok" : "no")}</b></p>${why(q, r.c)}`; open(q);
  };
  const save = (q, r, sent) => { ses[q.id] = r; S.a[q.id] = +r.ok; keep(); window.track?.answer(q.id, sent); mark(q, r); $(".score", el).textContent = score(); };
  el.onclick = e => {
    const b = e.target.closest("[data-c],[data-q]"); if (!b) return; const q = list[i], a = b.dataset.q;
    if (b.dataset.c) save(q, { c: +b.dataset.c, ok: +b.dataset.c === q.right }, +b.dataset.c);
    else if (a === "show") { b.remove(); mark(q, {}); } else if (a === "yes" || a === "no") save(q, { ok: a === "yes" }, a);
    else if (a === "prev") { i--; draw(); top(); } else if (a === "next") { if (i < list.length - 1) { i++; draw(); } else end(); top(); }
  };
  // a new question starts at its own top, and the keyboard goes with it
  const top = () => { const h = $("h3", el); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } if (el.getBoundingClientRect().top < 0) el.scrollIntoView(); };
  const end = () => {
    live?.stop(); const v = Object.values(ses), bad = list.filter(q => ses[q.id] && !ses[q.id].ok);
    el.innerHTML = `<article class="q end"><h3>${v.length ? score() : t("nothing")}</h3>${bad.length ? `<p>${t("review")}${[...new Set(bad.map(q => q.lec))].sort((a, b) => a - b).map(l => `<a href="#l-${l}">${esc(name(l))}</a>`).join(", ")}</p><button class="pri" data-r="bad">${t("retry")}</button> ` : ""}<button data-r="all">${t("again")}</button></article>`;
    $$("[data-r]", el).forEach(b => b.onclick = ev => { ev.stopPropagation(); quiz(el, b.dataset.r === "bad" ? bad : list, { start: 0 }); });
  };
  draw();
}
const mix = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), choice = () => C.questions.filter(q => q.opts);
const lecChips = on => `<div class="chips" data-ls>${U().map(l => `<button type="button" data-l="${l}" title="${esc(name(l))}" aria-pressed="${on.includes(l)}">L${l}</button>`).join("")}</div>`;
const pickLec = (b, on) => { const l = +b.dataset.l, r = on.includes(l) ? on.filter(x => x !== l) : [...on, l]; b.setAttribute("aria-pressed", r.includes(l)); return r; };

// ---- the filter beside the questions; "Practice" and "Past finals" share it
function practise(s, pool, head, after) {
  const types = [["all", 1], ["out", pool.some(q => q.kind === "out")], ["theory", pool.some(q => q.opts && !q.code)], ["hard", pool.some(q => q.level === "hard")], ["past", !after && pool.some(isPast)], ["random", pool.length > 40]].filter(x => x[1]).map(x => x[0]); if (!types.includes(s.t)) s.t = "all";
  main.innerHTML = `<section class="lhead">${head}</section><section class="qgrid"><details class="filter" ${innerWidth > 980 ? "open" : ""}><summary><h3>${t("filter")} <small></small></h3>${ic("more")}</summary><div class="vseg">${types.map(k => `<button data-t="${k}" aria-pressed="${s.t === k}">${t(k)}</button>`).join("")}</div><h4 role="presentation">${t("lectures")}</h4>${lecChips(s.l)}<p class="nil">${t("none")}</p></details><div class="quiz"></div></section><div class="after"></div>`;
  const go = () => {
    let q = pool.filter(x => !s.l.length || s.l.includes(x.lec)); if (after) $(".after", main).innerHTML = after(s.l);
    q = { all: x => x, out: x => x.filter(y => y.kind === "out"), theory: x => x.filter(y => y.opts && !y.code), hard: x => x.filter(y => y.level === "hard"), past: x => x.filter(isPast), random: x => mix(x.filter(y => y.opts)).slice(0, 40) }[s.t](q);
    $(".filter small", main).textContent = q.length; quiz($(".quiz", main), q, s.t === "random" ? { start: 0 } : {});
  };
  $(".filter", main).onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.l) s.l = pickLec(b, s.l); else { s.t = b.dataset.t; $$(".vseg button", main).forEach(x => x.setAttribute("aria-pressed", x === b)); } keep(); go(); };
  go();
}
function quizPage(b) {
  if (b === "10") { main.innerHTML = `<section class="lhead"><h1>${t("quick")}</h1></section><section><div class="quiz"></div></section>`; return quiz($(".quiz", main), mix(choice()).slice(0, 10), { start: 0 }); }
  practise(S.f ||= { l: [], t: "all" }, C.questions, `<h1>${t("practice")}</h1>`);
}
function finalsPage(b) {
  if (!finals().length || b && !unit(b)) return go404(); const s = S.ff ||= { l: [...K.focus || []], t: "all" }; if (b) s.l = [+b];
  const ids = K.papers.filter(p => p.kind === "final").flatMap(p => p.tasks || []);
  practise(s, finals(), `<h1>${t("finals")}</h1>${K.finalsNote ? `<p>${both(K.finalsNote)}</p>` : ""}`, ls => { const tk = C.tasks.filter(x => ids.includes(x.id) && (!ls.length || ls.includes(x.lec))); return tk.length ? `<section><h2>${t("writing")}</h2><div class="lecs">${tk.map(taskRow).join("")}</div></section>` : ""; });
}
function wrong() {
  const q = C.questions.filter(x => S.a[x.id] === 0); main.innerHTML = `<section class="lhead"><h1>${t("wrong")}</h1><p>${t("leaves")}</p></section><section><div class="quiz"></div></section>`;
  if (q.length) quiz($(".quiz", main), q, { start: 0 }); else $(".quiz", main).innerHTML = `<p class="nil">${t("noWrong")} <a href="#quiz">${t("practice")}</a></p>`;
}

// ---- flashcards: say the answer first, then turn the card
function cardsPage() {
  if (!C.cards.length) return go404(); const s = S.fc ||= { l: [] };
  main.innerHTML = `<section class="lhead"><h1>${t("cards")}</h1></section><section>${lecChips(s.l)}<div class="fcards"></div></section>`; const box = $(".fcards", main);
  let i = 0, turned = false; const pool = () => C.cards.filter(c => !s.l.length || s.l.includes(c.lec)), rest = () => pool().filter(c => !S.card[c.id]);
  const draw = how => {
    const l = rest(), c = l[i %= Math.max(1, l.length)]; if (!c) { box.innerHTML = `<p class="nil">${t("done")}</p><button data-k="reset">${t("cardsAgain")}</button>`; return; }
    box.innerHTML = `<p class="nil">${l.length} ${t("left")}</p><article class="fcard ${turned ? "back" : ""}" dir="auto"><small>L${c.lec}</small>${turned ? `<div>${Array.isArray(c.a[0]) || c.list ? `<ul>${c.a.map(x => `<li>${both(x)}</li>`).join("")}</ul>` : both(c.a)}</div>` : `<h3>${both(c.q)}</h3>`}</article><div class="row">${turned ? `<button class="pri" data-k="yes">${t("know")}</button><button data-k="no">${t("notYet")}</button>` : `<button class="pri" data-k="turn">${t("flip")}</button>`}</div>`;
    if (how && !calm.matches) $(".fcard", box).animate(how === "turn" ? [{ transform: "perspective(1100px) rotateX(-82deg)", opacity: .35 }, { transform: "none", opacity: 1 }] : [{ transform: "translateX(28px)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: how === "turn" ? 380 : 260, easing: "cubic-bezier(.2,.7,.2,1)" });
    if (how) $(".pri", box).focus({ preventScroll: true });
  };
  $("[data-ls]", main).onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; s.l = pickLec(b, s.l); keep(); i = 0; turned = false; draw(); };
  box.onclick = e => { const k = e.target.closest("[data-k]")?.dataset.k; if (!k) return; const c = rest()[i];
    if (k === "turn") { turned = true; return draw("turn"); } if (k === "yes") S.card[c.id] = 1; if (k === "no") i++; if (k === "reset") { for (const x of pool()) delete S.card[x.id]; i = 0; } keep(); turned = false; draw("next"); };
  draw();
}

// ---- mock exam: survives a reload; answers stay hidden until the end
let clock;
function mockPage() {
  clearInterval(clock); const m = S.mock, list = m ? m.ids.map(id => C.questions.find(q => q.id === id)).filter(Boolean) : [];
  if (!m || !list.length) {
    const d = { n: 40, min: 60, ...K.mock }; let l = [...K.focus || []];
    main.innerHTML = `<section class="lhead"><h1>${t("mock")}</h1><p>${t("mockAbout")}</p></section><section><form class="mk">${lecChips(l)}<p class="nil">${t("none")}</p><div class="row"><label>${t("count")}<input name="n" type="number" min="5" max="100" value="${Math.min(d.n, choice().length)}"></label><label>${t("minutes")}<input name="min" type="number" min="5" max="240" value="${d.min}"></label><button class="pri">${t("begin")}</button></div></form></section>`;
    const f = $(".mk", main); $("[data-ls]", f).onclick = e => { const b = e.target.closest("[data-l]"); if (b) l = pickLec(b, l); };
    f.onsubmit = e => { e.preventDefault(); const q = mix(choice().filter(x => !l.length || l.includes(x.lec))).slice(0, +f.elements.n.value); S.mock = { ids: q.map(x => x.id), a: {}, flag: [], i: 0, end: Date.now() + f.elements.min.value * 60000 }; keep(); mockPage(); }; return;
  }
  if (m.done) {
    const ok = q => m.a[q.id] === q.right, bad = list.filter(q => !ok(q)), n = list.length - bad.length;
    main.innerHTML = `<section class="lhead"><h1>${t("result")}: ${n} / ${list.length}</h1><p><button class="pri" data-m="new">${t("new")}</button></p></section><section><h2>${t("byLec")}</h2><div class="lecs">${[...new Set(list.map(q => q.lec))].sort((a, b) => a - b).map(l => { const x = list.filter(q => q.lec === l), g = x.filter(ok).length; return `<a href="#l-${l}"><b>${l}</b><span><strong>${esc(name(l))}</strong></span><small class="ct">${g} / ${x.length}</small><div class="pg"><i style="width:${g / x.length * 100}%"></i></div></a>`; }).join("")}</div></section>${bad.length ? `<section><h2>${t("seeWrong")}</h2><div class="quiz"></div></section>` : ""}`;
    $("[data-m=new]", main).onclick = () => { delete S.mock; keep(); mockPage(); }; if (bad.length) quiz($(".quiz", main), bad, { start: 0 }); return;
  }
  const finish = () => { clearInterval(clock); m.done = 1; for (const q of list) if (m.a[q.id] !== undefined) { S.a[q.id] = +(m.a[q.id] === q.right); window.track?.answer(q.id, m.a[q.id]); } keep(); if (location.hash === "#mock") { mockPage(); scrollTo(0, 0); } };
  const draw = () => {
    const q = list[m.i];
    main.innerHTML = `<section class="mkbar"><strong>${t("mock")}</strong><output class="clock" dir="ltr"></output><button data-m="end">${t("finish")}</button></section><section><nav class="mkn" aria-label="${t("questions")}">${list.map((x, j) => `<button data-j="${j}" class="${m.a[x.id] !== undefined ? "has" : ""} ${m.flag.includes(x.id) ? "flag" : ""}"${j === m.i ? ` aria-current="step"` : ""}>${j + 1}</button>`).join("")}</nav><article class="q"><header><span>${t("q")} ${m.i + 1} ${t("of")} ${list.length}</span></header><h3 dir="auto">${both(q.q)}</h3>${q.code ? codeBlock(q.code) : ""}${q.img ? `<img class="qimg" src="${esc(q.img)}" alt="${esc(q.alt || "")}">` : ""}<div class="opts">${q.opts.map((o, j) => `<button data-c="${j}" aria-pressed="${m.a[q.id] === j}"><b>${"ABCDEF"[j]}</b><span dir="auto">${md(one(o))}</span></button>`).join("")}</div><footer><button data-m="prev" ${m.i ? "" : "disabled"}>${t("prev")}</button><button data-m="flag" aria-pressed="${m.flag.includes(q.id)}">${t("mark")}</button><button class="pri" data-m="next">${m.i < list.length - 1 ? `${t("next")} ${ic(arrow())}` : t("finish")}</button></footer></article></section>`; time();
  };
  const time = () => { const s = Math.max(0, Math.round((m.end - Date.now()) / 1000)), c = $(".clock", main); if (c) { c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; c.classList.toggle("bad", s < 60); } if (!s) finish(); };
  const askEnd = b => { const n = list.filter(q => m.a[q.id] === undefined).length; if (n && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = `${n} ${t("sure")}`; } else finish(); };
  main.onclick = e => { const b = e.target.closest("[data-c],[data-m],[data-j]"); if (!b || m.done) return; const q = list[m.i], k = b.dataset.m;
    if (k === "end" || k === "next" && m.i === list.length - 1) return askEnd(b);
    if (b.dataset.c) m.a[q.id] = +b.dataset.c; if (b.dataset.j) m.i = +b.dataset.j; if (k === "prev") m.i--; if (k === "next") m.i++; if (k === "flag") m.flag = m.flag.includes(q.id) ? m.flag.filter(x => x !== q.id) : [...m.flag, q.id]; keep(); draw(); };
  clock = setInterval(time, 1000); draw();
}

// ---- Python in the browser (programming courses only)
const Py = {
  n: 0, jobs: {}, w: null, state: "",
  boot() {
    if (this.w) return; this.w = new Worker("pyworker.js", { type: "module" });
    this.up = new Promise((ok, no) => { this.w.onmessage = ({ data: d }) => { if (d.ready) { this.state = "ready"; ok(); } else if (d.dead) { this.w = null; no(Error(d.dead)); } else if (this.jobs[d.id]) { const j = this.jobs[d.id]; delete this.jobs[d.id]; d.fail ? j.no(Error(d.fail)) : j.ok(d.res); } }; this.w.onerror = e => { this.w = null; no(Error(e.message || "worker")); }; }); this.up.catch(() => { });
  },
  async run(job, say = () => { }) {
    if (this.state !== "ready") say(t("load")); this.boot(); await this.up; say("…");
    return new Promise((ok, no) => { const id = ++this.n, w = setTimeout(() => { delete this.jobs[id]; this.w.terminate(); this.w = null; this.state = ""; no(Error("slow")); }, 15000); this.jobs[id] = { ok: r => { clearTimeout(w); ok(r); }, no: e => { clearTimeout(w); no(e); } }; this.w.postMessage({ id, job }); });
  }
};
const runFail = e => `<p class="bad">${t(e.message === "slow" ? "slow" : "pyBad")}</p>`, errLine = r => `<p><b class="bad">${code(r.t)}</b> (${r.l || "?"}): ${esc(errText(r))}. <small dir="ltr">${esc(r.m)}</small></p>`;
const needEditor = () => needEditor.p ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/codemirror.js"; s.onload = ok; s.onerror = () => { needEditor.p = null; s.remove(); no(Error("editor")); }; document.head.append(s); });
const taskRow = x => `<a href="#write-${x.id}"><b class="${S.task[x.id] ? "ok" : ""}">${ic(S.task[x.id] ? "ok" : "write")}</b><span><strong class="mono">${esc(one(x.title))}</strong><small>L${x.lec}${x.src ? " · " + esc(x.src) : ""}</small></span></a>`;
function writePage(id) {
  if (!id) { if (!C.tasks.length) return go404(); main.innerHTML = `<section class="lhead"><h1>${t("write")}</h1><p>${t("writeAbout")}</p></section>${U().map(l => [l, C.tasks.filter(x => x.lec === l)]).filter(x => x[1].length).map(([l, x]) => `<section><h2>${esc(name(l))}</h2><div class="lecs wide">${x.map(taskRow).join("")}</div></section>`).join("")}`; return; }
  const x = C.tasks.find(y => y.id === id); if (!x) return go404(); S.draft ||= {};
  main.innerHTML = `<section class="lhead"><p><a href="#write">${t("write")}</a></p><h1 class="mono">${esc(one(x.title))}</h1><p>${both(x.prompt)}</p></section><section><div class="ed" dir="ltr"></div><div class="row"><button class="pri" data-w="run">${t("check")}</button><button data-w="sol">${t("solution")}</button><button data-w="reset">${t("reset")}</button></div><div class="res" aria-live="polite"></div></section>`;
  const res = $(".res", main), go = async () => { try {
    const r = await Py.run({ src: ed.get(), tests: x.tests }, s => res.innerHTML = `<p class="load">${s}</p>`); if (r.err) { res.innerHTML = errLine(r.err); return; }
    const n = r.rows.filter(y => y.ok).length, ok = n === r.rows.length; if (ok) { S.task[id] = 1; keep(); }
    res.innerHTML = `<h3 class="${ok ? "ok" : "bad"}">${ok ? t("passed") : `${n} / ${r.rows.length} ${t("some")}`}</h3>${r.rows.map(y => `<div class="case ${y.ok ? "ok" : "bad"}" dir="ltr"><pre>${esc(y.e)}</pre><p><span>${t("want")}</span> ${esc(y.w)}</p>${y.ok ? "" : `<p><span>${t("yours")}</span> ${esc(y.g)}</p>`}</div>`).join("")}`;
  } catch (e) { res.innerHTML = runFail(e); } };
  const ed = CM.editor($(".ed", main), S.draft[id] || x.start, go, s => { S.draft[id] = s; keep(); });
  main.onclick = e => { const a = e.target.closest("[data-w]")?.dataset.w; if (a === "run") go(); if (a === "reset") ed.set(x.start); if (a === "sol") res.innerHTML = `<h3>${t("solution")}</h3>${codeBlock(x.sol)}`; };
}
function runPage() {
  main.innerHTML = `<section class="lhead"><h1>${t("run")}</h1><p>${t("runAbout")}</p></section><section><div class="ed" dir="ltr"></div><label class="in" for="stdin"><code>input()</code></label><textarea id="stdin" rows="2" dir="ltr"></textarea><div class="row"><button class="pri" data-w="run">${t("step")}</button></div><div class="res" aria-live="polite"></div><div class="stage"></div></section>`;
  const res = $(".res", main); let p; const go = async () => { p?.stop(); p?.ro.disconnect(); p = null; $(".stage", main).replaceChildren(); try { const r = await Py.run({ src: ed.get(), stdin: $("#stdin").value.split("\n").filter(Boolean) }, s => res.innerHTML = `<p class="load">${s}</p>`); res.innerHTML = ""; const d = document.createElement("div"); $(".stage", main).replaceChildren(d); p = new Player(d, r, { auto: true }); } catch (e) { res.innerHTML = runFail(e); } };
  const ed = CM.editor($(".ed", main), S.code || K.starter || "print('hello')\n", go, s => { S.code = s; keep(); }); $("[data-w=run]", main).onclick = go; Py.boot();
}

// ---- shell
const dark = () => { const x = document.documentElement.dataset.theme; return x ? x === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
const themeBtns = () => $$("[data-theme-btn]").forEach(b => { b.innerHTML = ic(dark() ? "sun" : "moon") + `<span>${dark() ? "الوضع الفاتح" : "الوضع الداكن"}</span>`; });
const go404 = () => { main.innerHTML = `<section class="lhead"><h1>${t("gone")}</h1><p><a href="#start">${t("back")}</a></p></section>`; };
if (S.theme) document.documentElement.dataset.theme = S.theme;
document.addEventListener("click", e => {
  if (e.target.closest("[data-theme-btn]")) { S.theme = document.documentElement.dataset.theme = dark() ? "light" : "dark"; keep(); themeBtns(); }
  const m = e.target.closest("#menu"), open = m && m.getAttribute("aria-expanded") !== "true"; if (m || e.target.closest("#nav a")) { $("#menu").setAttribute("aria-expanded", !!open); $(".side").classList.toggle("open", !!open); }
});
function shell() {
  const has = (x, ...l) => l.filter(() => x), nav = [["", [["start", "الرئيسية", "home"]]], ["افهم", [["l-" + U()[0], "ملخصات المحاضرات", "book"], ...has(K.python, ["run", "شغّل كودك", "run"])]], ["راجع", [...has(ALL.cards?.length, ["cards", "بطاقات المذاكرة", "guess"]), ["wrong", "مراجعة الأخطاء", "wrong"]]], ["اختبر نفسك", [["quiz", "التدريب", "quiz"], ["mock", "اختبار تجريبي", "exam"], ...has(finals().length, ["finals", "الفاينلات فقط", "exam"]), ...has(K.papers?.length, ["exams", "اختبارات سابقة", "exam"]), ...has(K.python && ALL.tasks?.length, ["write", "أسئلة كتابة", "write"])]]];
  const extra = $(".tk-open"); // the "send a note" button may have arrived first
  $("#nav").innerHTML = nav.map(([g, l], n) => `<div class="navg" ${g ? `role="group" aria-labelledby="ng${n}"><span id="ng${n}">${g}</span>` : ">"}${l.map(([h, x, i]) => `<a href="#${h}">${ic(i)}<span>${x}</span></a>`).join("")}</div>`).join("") + `<button class="side-theme" data-theme-btn></button>`; if (extra) $("#nav").append(extra);
  $("#menu").innerHTML = ic("menu") + "<span>القائمة</span>"; main.dir = K.lang === "ar" ? "rtl" : "ltr"; main.lang = K.lang; document.documentElement.classList.toggle("arabic", K.lang === "ar"); document.documentElement.classList.toggle("words", !K.python);
}
function route() {
  const h = location.hash.slice(1) || "home", [a, b] = h.split(/-(.*)/s); if (h === "main") return; clearInterval(clock);
  only(); if (S.last && !placeOf(S.last)) { delete S.last; keep(); }
  if ((a === "run" || a === "write" && b) && K.python && !window.CM) { main.innerHTML = `<p class="load">…</p>`; document.body.className = ""; needEditor().then(() => { if ((location.hash.slice(1) || "home") === h) route(); }, () => { main.innerHTML = runFail(Error("")); }); return; }
  const place = placeOf(h); if (place && !["start", "exams", "wrong"].includes(a)) { S.last = h; keep(); }
  document.title = place ? `${place} | ${K.code}` : `${K.code} ${one(K.title)}`; main.onclick = null; const [l, sub] = (b || "").split("-");
  document.body.className = a === "home" ? "entry" : ["quiz", "exam", "finals", "wrong", "mock", "cards"].includes(a) ? "calm" : "";
  ({ home: entry, start: home, l: () => lecture(+l, sub), quiz: () => quizPage(b), finals: () => finalsPage(b), exams: examsPage, exam: () => exam(b), mock: mockPage, cards: cardsPage, wrong, ...(K.python ? { run: runPage, write: () => writePage(b) } : {}) }[a] || go404)();
  const on = { l: "l-" + U()[0], exam: "exams" }[a] || a; $$("#nav a").forEach(x => x.getAttribute("href") === "#" + on ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  themeBtns(); if (!sub) scrollTo(0, 0); if (route.on) main.focus({ preventScroll: true }); route.on = true;
}
Promise.all([get("course.json"), get("content.json"), get("marks.json").catch(() => ({}))]).then(([k, c, m]) => {
  K = k; ALL = c; MARKS = m; for (const x of [...c.questions, ...c.demos || []]) x.spec = x.pic; // a picture written in the content file
  for (const f of K.folds || []) try { OPEN[f.id] = localStorage.getItem(`${KEY}-fold-${f.id}`) === "1"; } catch { }
  only(); shell(); route(); addEventListener("hashchange", route); if (K.scene?.length) startScene(K.scene);
}).catch(e => { console.error(e); main.innerHTML = `<p class="load bad">The lessons did not load. Reload the page.</p>`; });
