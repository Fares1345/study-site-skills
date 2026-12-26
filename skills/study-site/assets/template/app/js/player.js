// The code stage: plays a recorded run line by line, with memory, files and output.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const code = s => `<code dir="ltr">${esc(s)}</code>`;
const md = s => esc(s).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>').replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));

// ---- Python colouring for read-only code
const KW = new Set("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
const BI = new Set("print len range list dict set tuple str int float sum min max map filter zip open input type sorted enumerate super bool abs isinstance reversed".split(" "));
function paint(src) {
  const re = /("""[\s\S]*?"""|'''[\s\S]*?'''|[rfb]?"(?:\\.|[^"\\\n])*"|[rfb]?'(?:\\.|[^'\\\n])*')|(#[^\n]*)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|([\s\S])/g;
  let out = "", m, prev = "";
  while ((m = re.exec(src))) {
    const t = m[0];
    let c = "";
    if (m[1]) c = "str"; else if (m[2]) c = "com"; else if (m[3]) c = "int";
    else if (m[4]) {
      c = KW.has(t) ? "kw" : t === "True" || t === "False" || t === "None" ? "bool" : t === "self" ? "self" : prev === "def" || prev === "class" ? "fn" : BI.has(t) ? "bi" : "";
      prev = t;
    }
    // multi-line strings must not break the per-line markup
    out += c ? t.split("\n").map(x => `<i class="${c}">${esc(x)}</i>`).join("\n") : esc(t);
  }
  return out;
}
const codeBlock = src => `<pre class="code" dir="ltr" tabindex="0">${paint(src)}</pre>`;

// ---- unpack traces made by make.py (pooled) or by the worker (plain)
function unpack(t) {
  if (!t.pool) return t;
  const p = t.pool;
  return { ...t, steps: t.steps.map(s => ({ ...s, s: s.s.map(i => p[i]), h: Object.fromEntries(Object.entries(s.h).map(([k, v]) => [k, p[v]])), f: s.f === undefined ? undefined : p[s.f] })) };
}

// ---- errors, in plain words (English first, Arabic as a note)
const ERR = {
  ZeroDivisionError: "Dividing by zero", NameError: "This name was never defined: a typo, or used before it was created", UnboundLocalError: "The variable became local in this function and was used before it had a value",
  TypeError: "Wrong type for this operation, or the wrong number of arguments", ValueError: "Right type, but the value does not work", IndexError: "The index is outside the list", KeyError: "The key is not in the dictionary or set",
  AttributeError: "The object has no such attribute or method", FileNotFoundError: "The file does not exist", SyntaxError: "The statement is written wrong, so Python never started", IndentationError: "The indentation is wrong, so Python never started",
  TabError: "Tabs and spaces are mixed", JSONDecodeError: "The text is not valid JSON", EOFError: "The program asked for input and found none", ModuleNotFoundError: "The library is not available", RecursionError: "The function keeps calling itself",
  RuntimeError: "This can't be done here", AssertionError: "The expected condition was not true", StopIteration: "No values left"
};
const ERR_AR = {
  ZeroDivisionError: "قسمة على صفر", NameError: "اسم ما له تعريف: يا إملاء غلط، يا استخدمته قبل ما تعرّفه", UnboundLocalError: "المتغير صار محلي داخل الدالة واستخدمته قبل ما ياخذ قيمة",
  TypeError: "نوع البيانات ما يناسب العملية أو عدد القيم غلط", ValueError: "النوع صح لكن القيمة ما تنفع", IndexError: "الفهرس برا حدود القائمة", KeyError: "المفتاح مو موجود في القاموس أو المجموعة",
  AttributeError: "الكائن ما عنده هذي الصفة أو الدالة", FileNotFoundError: "الملف مو موجود", SyntaxError: "الجملة مكتوبة غلط، فبايثون ما بدأ التشغيل أصلاً", IndentationError: "المسافات في بداية السطر غلط، فبايثون ما بدأ التشغيل أصلاً",
  TabError: "خلطت بين Tab والمسافات", JSONDecodeError: "النص مو JSON صحيح", EOFError: "البرنامج طلب إدخال وما لقى", ModuleNotFoundError: "المكتبة مو موجودة", RecursionError: "الدالة تنادي نفسها بدون توقف",
  RuntimeError: "العملية ما تنفع هنا", AssertionError: "الشرط المتوقع ما تحقق", StopIteration: "خلصت القيم"
};
const errText = e => ERR[e.t] || "An error while running";
const note = s => s ? `<span class="ar" dir="rtl" lang="ar">${s}</span>` : "";

// ---- values
const INLINE = { fn: o => `ƒ ${o.n}(${o.v})`, class: o => `class ${o.n}` };
const KIND = { list: "list", tuple: "tuple", set: "set", frozenset: "frozenset", dict: "dict", file: "file", gen: "generator", exc: "exception" };
// every box has its own colour; its arrows and the names that point to it share it
const TINT = ["--c-ref", "--c-int", "--c-self", "--c-str", "--c-bool", "--c-kw"], tint = id => `var(${TINT[id % TINT.length]})`;
function val(v, h) {
  if (typeof v === "number") {
    const o = h[v];
    if (!o) return `<span class="v other">…</span>`;
    if (INLINE[o.k]) return `<span class="v fn">${esc(INLINE[o.k](o))}</span>`;
    return `<span class="ref" data-to="${v}" style="--w:${tint(v)}">${esc(KIND[o.k] || o.n)}</span>`;
  }
  return `<span class="v ${esc(v[0])}">${esc(v[1])}</span>`;
}
function plain(v, h, d = 0) {
  if (typeof v !== "number") return v[1];
  const o = h[v];
  if (!o || d > 2) return "…";
  const f = x => plain(x, h, d + 1);
  if (INLINE[o.k]) return INLINE[o.k](o);
  if (o.k === "list") return "[" + o.v.map(f).join(", ") + "]";
  if (o.k === "tuple") return "(" + o.v.map(f).join(", ") + (o.v.length === 1 ? "," : "") + ")";
  if (o.k === "set" || o.k === "frozenset") return o.v.length ? "{" + o.v.map(f).join(", ") + "}" : "set()";
  if (o.k === "dict") return "{" + o.v.map(([a, b]) => f(a) + ": " + f(b)).join(", ") + "}";
  if (o.k === "file") return `file ${o.n}`;
  if (o.k === "exc") return `${o.n}: ${o.v}`;
  return `<${o.n}>`;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- what changed between two steps
function diff(a, b) {
  const vars = [], heap = [];
  const ps = a ? a.s : [];
  b.s.forEach((f, i) => {
    const was = ps[i] && ps[i].n === f.n ? Object.fromEntries(ps[i].v) : {};
    f.v.forEach(([n, v]) => { if (!(n in was)) vars.push({ f: i, n, v, isNew: true }); else if (!same(was[n], v)) vars.push({ f: i, n, v, old: was[n] }); });
  });
  for (const k in b.h) if (!a || !a.h[k]) heap.push({ id: +k, isNew: true }); else if (!same(a.h[k], b.h[k])) heap.push({ id: +k });
  return { vars, heap };
}

// ---- one sentence per step
function narrate(t, i) {
  const st = t.steps[i], pv = t.steps[i - 1], h = st.h, I = t.info[st.l] || {}, d = diff(pv, st), c = code;
  const out = t.out.slice(pv ? pv.o : 0, st.o), V = v => c(plain(v, h)), nm = st.fn === "<lambda>" ? "The lambda" : c(st.fn);
  const inBody = I.b && st.nx >= I.b[0] && st.nx <= I.b[1], L = t.src.split("\n")[st.l - 1].trim(), list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  const yes = `<b class="ok">True</b>`, no = `<b class="bad">False</b>`;
  switch (st.e) {
    case "call": { const a = st.s.at(-1).v; return `${st.fn === "<lambda>" ? "The lambda" : c(st.fn)} is called${a.length ? " with " + list(a.map(([n, v]) => c(n + " = " + plain(v, h)))) : ""}. It gets its own frame.`; }
    case "resume": return `Back inside ${c(st.fn)}, right after its last ${c("yield")}.`;
    case "yield": return `${c("yield")} hands out ${V(st.r)} and pauses the function.`;
    case "return": return st.r[0] === "NoneType" ? `${nm} is done and returns ${c("None")}. Its frame disappears.` : `${nm} returns ${V(st.r)}. Its frame disappears.`;
    case "exc": return `<b class="bad">${c(st.x[0])}</b> ${esc(ERR[st.x[0]] || "An error")}. Python skips the rest and looks for an ${c("except")}.`;
    case "up": return `The function did not handle ${c(st.x[0])}, so the error goes back to the line that called it.`;
  }
  const one = x => {
    if (typeof x.v === "number" && h[x.v] && !INLINE[h[x.v].k]) {
      const twin = st.s.flatMap(f => f.v).find(([n, v]) => v === x.v && n !== x.n);
      if (twin && !d.heap.some(y => y.id === x.v && y.isNew)) return `${c(x.n)} points to the same box as ${c(twin[0])}. Nothing was copied.`;
      return `${c(x.n)} now points to ${V(x.v)}.`;
    }
    return x.isNew ? `${c(x.n)} gets the value ${V(x.v)}.` : `${c(x.n)} goes from ${c(plain(x.old, pv.h))} to ${V(x.v)}.`;
  };
  const changed = d.heap.filter(x => !x.isNew && !["file", "gen"].includes(h[x.id].k)).map(x => {
    const o = h[x.id], who = [...new Set(st.s.flatMap(f => f.v).filter(([, v]) => v === x.id).map(([n]) => n))], n = who.length ? list(who.map(c)) : "The box";
    return o.k === "obj" ? `${who.length ? "The object " + n : "An object"} changed: ${o.v.map(([a, b]) => c(a + " = " + plain(b, h))).join(", ")}.` : `${n} ${who.length > 1 ? "both become" : "becomes"} ${c(plain(x.id, h))}.`;
  }).join(" ");
  switch (I.k) {
    case "If": return inBody ? `${c(I.t)} is ${yes}, so we enter the block.` : `${c(I.t)} is ${no}, so we skip the block.`;
    case "While": return inBody ? `${c(I.t)} is ${yes}, so the loop runs again.` : `${c(I.t)} is now ${no}, so the loop ends.`;
    case "For": {
      if (!inBody) return "No items left, so the loop ends.";
      const names = I.v.replace(/[()]/g, "").split(",").map(x => x.trim()), f = st.s.at(-1).v;
      return `Next iteration: ${list(names.map(n => { const x = f.find(y => y[0] === n); return x ? c(n + " = " + plain(x[1], h)) : c(n); }))}.`;
    }
    case "FunctionDef": case "AsyncFunctionDef": return `${c(I.n)} is defined. It does not run until it is called.`;
    case "ClassDef": return `The class ${c(I.n)} is defined. It is only the blueprint; no object exists yet.`;
    case "Import": case "ImportFrom": return "The library is imported.";
    case "Try": return `Entering ${c("try")}. If an error happens we jump to ${c("except")}.`;
    case "ExceptHandler": return inBody ? "The error type matches, so this block runs." : "The type does not match, so we try the next one.";
    case "Break": return "Leave the loop right now.";
    case "Continue": return "Skip the rest of this iteration and go to the next one.";
    case "Global": return "From here on, the global variable itself is changed.";
    case "Pass": return "Does nothing.";
    case "Delete": return `Deleted. ${changed}`;
  }
  const self = d.vars.filter(x => I.v && I.v.split(", ").includes(x.n));
  if (I.v && st.nx === st.l && !self.length && d.vars.length) return `Inside this line: ${list(d.vars.map(x => c(x.n + " = " + plain(x.v, h))))}.`;
  let s = d.vars.filter(x => !(I.v && st.nx === st.l) || self.includes(x)).slice(0, 3).map(one).join(" ");
  if (changed) s += " " + changed;
  if (out) s += ` Prints ${c(out.replace(/\n$/, "") || "an empty line")}.`;
  const fl = d.heap.find(x => h[x.id].k === "file"), o = fl && h[fl.id];
  if (!s.trim() && fl) return o.pos === "closed" ? `${c(o.n)} is closed, and everything is saved.` : `The pointer in ${c(o.n)} is now at byte ${c(o.pos)}.`;
  if (fl && o.pos !== "closed") s += ` The pointer is at byte ${c(o.pos)}.`;
  return s.trim() || `Runs ${c(L.length > 60 ? L.slice(0, 58) + "…" : L)}.`;
}
// the same step in Arabic, shown when Arabic notes are on
function narrateAr(t, i) {
  const st = t.steps[i], pv = t.steps[i - 1], h = st.h, I = t.info[st.l] || {}, d = diff(pv, st);
  const out = t.out.slice(pv ? pv.o : 0, st.o), c = code;
  const V = v => c(plain(v, h));
  const oldV = x => c(plain(x.old, pv.h));
  const inBody = I.b && st.nx >= I.b[0] && st.nx <= I.b[1];
  const L = t.src.split("\n")[st.l - 1].trim();
  const printed = out ? ` انطبع ${c(out.replace(/\n$/, "") || "سطر فاضي")}` : "";
  if (st.e === "call") {
    const a = st.s.at(-1).v;
    const nm = st.fn === "<lambda>" ? "الـ lambda" : c(st.fn);
    return `نادينا ${nm}${a.length ? " ومعها " + a.map(([n, v]) => c(n + " = " + plain(v, h))).join(" و") : ""}. انفتح لها إطار جديد.`;
  }
  if (st.e === "resume") return `رجعنا نكمل ${c(st.fn)} من عند آخر ${c("yield")}.`;
  if (st.e === "yield") return `${c("yield")} أعطت ${V(st.r)} ووقّفت الدالة مؤقتاً.`;
  if (st.e === "return") {
    const none = st.r[0] === "NoneType";
    const nm = st.fn === "<lambda>" ? "الـ lambda" : c(st.fn);
    return none ? `${nm} خلصت ورجّعت ${c("None")}، وإطارها بيختفي.` : `${nm} رجّعت ${V(st.r)}، وإطارها بيختفي.`;
  }
  if (st.e === "exc") return `<b class="bad">${c(st.x[0])}</b> ${esc(ERR_AR[st.x[0]] || "صار خطأ")}. بايثون يترك الباقي ويدوّر ${c("except")}.`;
  if (st.e === "up") return `الدالة ما عالجت ${c(st.x[0])}، فرجع الخطأ للسطر اللي ناداها.`;
  const V1 = x => {
    if (typeof x.v === "number" && h[x.v] && !INLINE[h[x.v].k]) {
      const twin = st.s.flatMap(f => f.v).find(([n, v]) => v === x.v && n !== x.n);
      if (twin && !d.heap.some(y => y.id === x.v && y.isNew)) return `${c(x.n)} يأشر على نفس الصندوق حق ${c(twin[0])}. ما انتسخ شيء.`;
      return `${c(x.n)} صار يأشر على ${V(x.v)}.`;
    }
    return x.isNew ? `${c(x.n)} أخذ القيمة ${V(x.v)}.` : `${c(x.n)} كان ${oldV(x)} وصار ${V(x.v)}.`;
  };
  const changed = d.heap.filter(x => !x.isNew && !["file", "gen"].includes(h[x.id].k)).map(x => {
    const o = h[x.id], who = st.s.flatMap(f => f.v).filter(([, v]) => v === x.id).map(([n]) => n);
    const uniq = [...new Set(who)];
    const nm = uniq.length ? uniq.map(c).join(" و") : "الصندوق";
    return o.k === "obj" ? `تغيّر الكائن ${nm}: ${o.v.map(([a, b]) => c(a + " = " + plain(b, h))).join("، ")}.` : `${nm} صار ${c(plain(x.id, h))}.`;
  }).join(" ");
  switch (I.k) {
    case "If": return inBody ? `الشرط ${c(I.t)} <b class="ok">صحيح</b>، ندخل البلوك.` : `الشرط ${c(I.t)} <b class="bad">غير صحيح</b>، نتخطى البلوك.`;
    case "While": return inBody ? `الشرط ${c(I.t)} <b class="ok">صحيح</b>، ندخل لفة.` : `الشرط ${c(I.t)} صار <b class="bad">غير صحيح</b>، نطلع من الحلقة.`;
    case "For": {
      if (!inBody) return "خلصت العناصر، نطلع من الحلقة.";
      const names = I.v.replace(/[()]/g, "").split(",").map(x => x.trim()), f = st.s.at(-1).v;
      return `لفة جديدة: ${names.map(n => { const x = f.find(y => y[0] === n); return x ? c(n + " = " + plain(x[1], h)) : c(n); }).join(" و")}.`;
    }
    case "FunctionDef": case "AsyncFunctionDef": return `تعرّفت الدالة ${c(I.n)}. ما تشتغل لين تناديها.`;
    case "ClassDef": return `تعرّف الكلاس ${c(I.n)}. هذا المخطط، وما فيه كائن للحين.`;
    case "Import": case "ImportFrom": return "استوردنا المكتبة.";
    case "Try": return `دخلنا ${c("try")}. إذا صار خطأ بنقفز لـ${c("except")}.`;
    case "ExceptHandler": return inBody ? "نوع الخطأ يطابق، ندخل هنا." : "النوع ما يطابق، نجرّب اللي بعده.";
    case "Break": return "نطلع من الحلقة فوراً.";
    case "Continue": return "نترك باقي هذي اللفة ونروح للي بعدها.";
    case "Global": return "من الحين التعديل على المتغير العام نفسه.";
    case "Pass": return "ما يسوي شيء.";
    case "Delete": return `انحذف. ${changed}`;
  }
  const self = d.vars.filter(x => I.v && I.v.split(", ").includes(x.n));
  if (I.v && st.nx === st.l && !self.length && d.vars.length) return `داخل السطر نفسه: ${d.vars.map(x => c(x.n + " = " + plain(x.v, h))).join(" و")}.`;
  let s = d.vars.filter(x => !(I.v && st.nx === st.l) || self.includes(x)).slice(0, 3).map(V1).join(" ");
  if (changed) s += " " + changed;
  s += printed && printed + ".";
  const fl = d.heap.find(x => h[x.id].k === "file");
  if (!s.trim() && fl) { const o = h[fl.id]; return o.pos === "closed" ? `تقفّل الملف ${c(o.n)}، وانحفظ كل شيء.` : `المؤشر في ${c(o.n)} صار عند البايت ${c(o.pos)}.`; }
  if (fl && h[fl.id].pos !== "closed") s += ` المؤشر عند البايت ${c(h[fl.id].pos)}.`;
  return s.trim() || `نفّذنا ${c(L.length > 60 ? L.slice(0, 58) + "…" : L)}.`;
}

// ---- how the answer was worked out: one small step at a time
const say2 = s => s.split("`").map((x, i) => i % 2 ? code(x) : esc(x)).join("");
const MEAN = { yes: "fits", no: "does not fit", now: "looking here", old: "already passed" };
const howText = m => say2(m.e) + note(say2(m.a));
function howStep(w, j, short) {
  const m = w.m[j], v = m.v === undefined ? {} : w.v[m.v];
  const x = m.x ? `<div class="hx" dir="ltr" tabindex="0">${m.x.split(/[\x01\x02]/).map((s, i) => i % 2 ? `<mark>${paint(s)}</mark>` : paint(s)).join("")}</div>` : "";
  const pat = v.p ? `<div class="hp${v.d ? " open" : ""}" dir="ltr">${v.p.map((s, i) => `<div class="${m.p === i ? "on" : ""}"><code>${esc(s)}</code>${v.d ? `<span>${say2(v.d[i][0])}${note(say2(v.d[i][1]))}</span>` : ""}</div>`).join("")}</div>` : "";
  let cells = "";
  if (v.c) {
    const cls = v.c.map((_, i) => { let k = ""; for (const [a, b, c] of m.h || []) if (i >= a && i < b) k = c; return k; }), gap = (m.h || []).filter(h => h[0] === h[1]).map(h => h[0]);
    const mark = i => gap.includes(i) ? `<b class="gap" aria-hidden="true"></b>` : "";
    cells = `<div class="hc${v.s ? " ch" : ""}" dir="ltr" role="group" aria-label="Values">${v.c.map((c, i) => `${mark(i)}<div class="${cls[i]}"${cls[i] ? ` title="${MEAN[cls[i]]}"` : ""}>${v.n ? "" : `<small>${i}</small>`}<span>${c === " " ? "␣" : c === "\n" ? "↵" : esc(c)}</span></div>`).join("")}${mark(v.c.length)}</div>`;
  }
  return `${x}${pat}${cells}${short ? "" : `<p>${howText(m)}</p>`}${m.o !== undefined ? `<div class="ho" dir="ltr"><small>So far</small><code>${esc(m.o)}</code></div>` : ""}`;
}

// ---- the stage itself
class Player {
  constructor(el, trace, opt = {}) {
    this.t = unpack(trace); this.el = el; this.opt = opt; this.i = -1; this.timer = 0; this.speed = opt.speed || 1;
    // a run without its own picture gets one drawn from what really happened
    if (!opt.fig && !opt.mini) { try { const spec = autoPic(this.t); if (spec) this.opt = opt = { ...opt, fig: { spec } }; } catch (e) { console.warn("no picture:", e.message); } }
    const lines = paint(this.t.src.replace(/\n$/, "")).split("\n"), n = this.t.steps.length;
    el.className = "player" + (opt.mini ? " mini" : "") + (opt.fig ? " withfig" : ""); el.dir = "ltr";
    el.innerHTML = `
      <div class="say" aria-live="polite"></div>${opt.fig ? `<div class="figin"></div>` : ""}
      <div class="col"><section class="how" aria-label="How Python got it" aria-live="polite" hidden></section>
      <div class="pmem" dir="ltr" role="group" aria-label="Memory"><svg class="wires" aria-hidden="true"></svg><div class="frames"></div><div class="heap"></div>${opt.mini ? "" : `<p class="tip">Tap a name to see where it points.<span dir="rtl" lang="ar">اضغط على أي اسم يبيّن لك وين يأشر.</span></p>`}</div></div>
      <div class="pl">
      <div class="pcode" dir="ltr" tabindex="0" role="group" aria-label="Code"><div class="bar"></div><svg class="jump" aria-hidden="true"></svg>${lines.map((l, i) => `<div class="ln" data-l="${i + 1}"><b>${i + 1}</b><span>${l || " "}</span></div>`).join("")}</div>
      <div class="pout"><div class="files" dir="ltr"></div><h4 role="presentation">Output</h4><pre dir="ltr" class="o"></pre></div>
      </div>
      <form class="guess" hidden></form>
      <div class="ctl" dir="ltr"><button data-a="first" aria-label="Start again" title="Start again">${ic("first")}</button><button data-a="prev" aria-label="Previous step" title="Previous">${ic("prev")}</button><button data-a="play" class="go" aria-label="Play">${ic("play")}</button><button data-a="next" aria-label="Next step" title="Next">${ic("next")}</button>
        <input type="range" min="0" max="${Math.max(0, n - 1)}" value="0" aria-label="Step"><output></output>
        <button data-a="cycle" class="txt" aria-label="Speed">1×</button>${opt.mini ? "" : `<button data-a="quiz" class="txt" aria-pressed="false">Guess<span class="wd">&nbsp;first</span></button>`}</div>`;
    el.onclick = e => { if (this.timer && !opt.mini && !e.target.closest(".ctl")) this.stop(); const b = e.target.closest("[data-a],[data-j]"); if (!b) return; if (b.dataset.a) return this[b.dataset.a](); this.stop(); this.work ? this.think(this.work.i, +b.dataset.j) : this.how(this.t.steps[this.i].w, +b.dataset.j); };
    this.range = $("input[type=range]", el);
    if (opt.fig) {
      Pic.show($(".figin", el), opt.fig, s => { this.stop(); this.hideAsk(); this.go(s); }).then(() => { if (this.range && n) this.reserve(); this.pic(); }).catch(() => { });
    }
    this.range.oninput = () => { this.stop(); this.go(+this.range.value); };
    el.onkeydown = e => {
      if (e.target.matches("input:not([type=range]),textarea")) return;
      const k = { ArrowLeft: "prev", ArrowRight: "next", " ": "play" }[e.key];
      if (k && !(e.key === " " && e.target.matches("button"))) { e.preventDefault(); this[k](); }
    };
    const mem = $(".pmem", el), look = (id, keep) => { if ((this.look || null) === id) { if (!keep) return; id = null; } this.look = id; this.wires(id ? "draw" : ""); };
    const whose = e => { const x = e.target.closest(".ref"), v = e.target.closest(".var"), b = e.target.closest(".heap>.box"); return x ? x.dataset.to : v && $(".ref", v) ? $(".ref", v).dataset.to : b ? b.dataset.id : null; };
    mem.addEventListener("click", e => look(whose(e), true)); mem.addEventListener("pointerover", e => { if (e.pointerType === "mouse") look(whose(e)); }); mem.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") look(null); });
    if (n) this.reserve();
    this.ro = new ResizeObserver(() => { if (n && el.clientWidth !== this.wide) this.reserve(); this.wires(); }); this.ro.observe($(".pmem", el)); this.ro.observe(el);
    if (n && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if (el.isConnected) this.reserve(); });
    if (n) this.start(); else this.fail();
    if (n && opt.auto && !calm.matches) { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); if (this.i <= 0 && !this.timer) this.play(); } }, { threshold: .3 }); io.observe(el); }
  }
  // Every panel gets the height of its fullest step before the run starts, so nothing below it moves while it plays.
  reserve() {
    const el = this.el, T = this.t.steps, was = [this.i, this.work], box = [".say", ".how", ".pmem", ".pout"].map(s => $(s, el)); this.wide = el.clientWidth; if (!this.wide) return;
    let max; const see = () => { this.fit(); box.forEach((b, k) => { if (!b.hidden) max[k] = Math.max(max[k], Math.ceil(b.getBoundingClientRect().height)); }); }, hop = Math.max(1, Math.ceil(T.length / 120));
    this.quiet = true; this.room = 0;
    for (let turn = 0; turn < 2; turn++) {
      const wide = el.classList.contains("wmem"); max = [0, 0, 0, 0]; box.forEach(b => b.style.minHeight = b.style.marginBottom = "");
      for (let i = 0; i < T.length; i = i < T.length - 1 ? Math.min(i + hop, T.length - 1) : T.length) { if (this.hasWork(i)) for (let j = 0; j < T[i].w.m.length - 1; j++) { this.think(i, j); see(); } this.go(i); see(); }
      if (wide === el.classList.contains("wmem")) break;
    }
    this.room = max[1]; box.forEach((b, k) => { if (max[k] && k !== 1) b.style.minHeight = max[k] + "px"; });
    [this.i, this.work] = was; if (was[1]) this.think(was[1].i, was[1].j); else if (was[0] >= 0) this.go(was[0]);
    this.quiet = false;
  }
  // memory that does not fit beside the code gets the whole width, and keeps it
  fit() { const m = $(".pmem", this.el); m.classList.toggle("norefs", !$(".ref", m)); if (this.opt.fig && m.scrollWidth > m.clientWidth + 2) this.el.classList.add("wmem"); }
  fail() {
    const e = this.t.err;
    $(".say", this.el).innerHTML = e ? this.errLine(e) : "There are no steps to show.";
    $(".o", this.el).textContent = this.t.out || "";
    if (e && e.l) this.mark(e.l, "err");
    $(".ctl", this.el).hidden = true; $(".pmem", this.el).hidden = true;
  }
  errLine(e) { return `<b class="bad">${code(e.t)}</b> on line ${e.l || "?"}: ${esc(errText(e))}. <small dir="ltr">${esc(e.m)}</small>`; }
  mark(l, c) {
    const ln = $(`.ln[data-l="${l}"]`, this.el), bar = $(".bar", this.el), box = $(".pcode", this.el);
    if (!ln) return;
    bar.className = "bar " + (c || ""); bar.style.transform = `translateY(${ln.offsetTop}px)`; bar.style.height = ln.offsetHeight + "px";
    if (box.scrollHeight > box.clientHeight + 24 ? ln.offsetTop < box.scrollTop + 4 || ln.offsetTop + ln.offsetHeight > box.scrollTop + box.clientHeight - 4 : box.scrollTop) box.scrollTo({ top: ln.offsetTop - box.clientHeight / 2, behavior: calm.matches || this.quiet ? "auto" : "smooth" });
  }
  // the working of step i, before its result is shown. Memory still shows the state before the line.
  think(i, j) {
    const st = this.t.steps[i], n = st.w.m.length;
    if (j >= n - 1) return this.go(i);
    this.work = { i, j }; this.el.classList.add("think"); this.mark(st.l, st.e === "exc" ? "err" : st.e === "return" ? "ret" : "");
    $$(".stamp", this.el).forEach(x => x.remove()); $(".jump", this.el).innerHTML = ""; $$(".ln", this.el).forEach(x => x.classList.remove("nx"));
    if (this.opt.fig) $(".say", this.el).innerHTML = howText(st.w.m[j]); else $(".say", this.el).innerHTML = `Line ${st.l}: how does Python get the answer?${note(`السطر ${st.l}: كيف يوصل بايثون للجواب؟`)}`;
    this.look = null; this.using(st); this.how(st.w, j); this.wires(j ? "" : "draw"); this.pic(i, (j + 1) / n, st.w, j);
    $("output", this.el).textContent = `${i + 1} / ${this.t.steps.length}`;
  }
  // the picture fills up together with the run
  pic(i, p, w, j) {
    if (i !== undefined) { const m = w && w.m[j], v = m && m.v !== undefined && w.v[m.v]; this.at = [i, this.t.steps.length, p, v && v.c && v.s ? { c: v.c, h: m.h || [] } : null]; }
    if (this.opt.fig) Pic.sync($(".figin", this.el), ...this.at, this.quiet); this.spare($(".how", this.el)); }
  how(w, j) {
    const box = $(".how", this.el); box.classList.toggle("idle", !w); if (this.opt.mini || !w) { box.hidden = !this.room; box.innerHTML = ""; this.spare(box); return; }
    const n = w.m.length; box.hidden = false;
    box.innerHTML = howStep(w, j, this.opt.fig) + (n > 1 ? `<nav class="hd" aria-label="Small steps">${n > 9 ? `<span class="hn">${j + 1} / ${n}</span>` : w.m.map((_, k) => `<button data-j="${k}" aria-label="Small step ${k + 1} of ${n}"${k === j ? ` aria-current="step"` : ""}${k > j && this.work ? " disabled" : ""}><i></i></button>`).join("")}${this.work ? `<button class="hs" data-a="skip">Show the result</button>` : ""}</nav>` : "");
    this.spare(box);
    if (!calm.matches && !this.quiet) $$(".hc,.hx,.hp", box).forEach(x => x.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 400, easing: "ease-out" }));
  }
  // the room the longest working needs stays free under a shorter one
  spare(box) { box.style.marginBottom = this.room ? Math.max(0, this.room - box.offsetHeight) + "px" : ""; }
  skip() { this.stop(); if (this.work) this.go(this.work.i); }
  hasWork(i) { const s = this.t.steps[i]; return !this.opt.mini && s && s.w && s.w.m.length > 1; }
  // one move forward: the next small step, or the next line
  forward() {
    const k = this.work; if (k) return this.think(k.i, k.j + 1);
    this.hasWork(this.i + 1) ? this.think(this.i + 1, 0) : this.go(this.i + 1);
  }
  go(i, anim) {
    const T = this.t.steps, st = T[i]; if (!st) return;
    this.work = null; this.el.classList.remove("think"); this.how(st.w, st.w ? st.w.m.length - 1 : 0);
    const pv = T[i - 1], d = diff(pv, st), el = this.el, forward = i === this.i + 1; this.i = i;
    this.mark(st.l, st.e === "exc" || st.e === "up" ? "err" : st.e === "return" || st.e === "yield" ? "ret" : "");
    $$(".ln", el).forEach(x => x.classList.toggle("nx", +x.dataset.l === st.nx && st.nx !== st.l));
    const go0 = !calm.matches && !this.quiet && (anim || forward);
    let say = narrate(this.t, i);
    if (i === T.length - 1) say += this.t.err ? ` <b class="bad">The program stops here.</b>` : this.t.cut ? ` <b class="bad">Stopped after ${T.length} steps. This may be an endless loop.</b>` : ` <b class="ok">Program finished.</b>`;
    const lastW = this.opt.fig && st.w && st.w.m.at(-1);
    $(".say", el).innerHTML = (lastW ? say2(lastW.e) + " " : "") + say + note((lastW ? say2(lastW.a) + " " : "") + narrateAr(this.t, i));
    this.jump(st, go0); this.stamp(st, go0); this.reads(st);
    // memory
    const before = new Map($$(".pmem [data-k]", el).map(x => [x.dataset.k, x.getBoundingClientRect()]));
    const cv = new Set(d.vars.map(x => x.f + ":" + x.n)), ch = new Set(d.heap.filter(x => !x.isNew).map(x => x.id));
    $(".frames", el).innerHTML = st.s.map((f, k) => `<section class="frame ${k === st.s.length - 1 ? "top" : ""}" data-k="f${k}"><h4 role="presentation">${f.n === "Global" ? "Global" : esc(f.n)}</h4>${f.v.map(([n, v]) => `<div class="var ${cv.has(k + ":" + n) ? "chg" : (k === st.s.length - 1 || f.n === "Global") && this.readNow.has(n) && st.e === "line" ? "read" : ""}" data-k="v${k}${esc(n)}"><span>${esc(n)}</span>${val(v, st.h)}</div>`).join("") || `<p class="nil">empty</p>`}${k === st.s.length - 1 && st.r ? `<div class="var ret" data-k="r"><span>return</span>${val(st.r, st.h)}</div>` : ""}</section>`).join("");
    const pvH = pv ? pv.h : {};
    $(".heap", el).innerHTML = this.boxes(st, id => ch.has(id) ? pvH[id] : null);
    // put every box level with the first name that points to it, when there is room: most arrows become straight
    const rows = $$(".frame .ref", el), first = new Map(); rows.forEach(x => first.has(x.dataset.to) || first.set(x.dataset.to, x));
    $$(".heap>.box", el).forEach(b => { const x = first.get(b.dataset.id); if (!x) return; const q = x.getBoundingClientRect(), d = (q.top + q.bottom) / 2 - b.getBoundingClientRect().top - 12; if (d > 0.5) b.style.marginTop = d + "px"; });
    // files on disk
    const open = Object.values(st.h).filter(o => o.k === "file" && typeof o.pos === "number");
    $(".files", el).innerHTML = Object.entries(st.f || {}).map(([n, f]) => {
      const o = open.find(x => x.n.endsWith(n)), p = o ? o.pos : -1;
      const cell = (x, j, c) => (j === p ? `<em class="cur"></em>` : "") + `<i class="${c}">${x}</i>`;
      const body = f.b ? f.b.map((b, j) => cell(b > 31 && b < 127 ? esc(String.fromCharCode(b)) : b, j, b > 31 && b < 127 ? "ch" : "by")).join("") + (p >= f.b.length ? `<em class="cur"></em>` : "")
        : [...f.t].map((x, j) => cell(x === "\n" ? "↵\n" : esc(x), j, "")).join("") + (p >= f.t.length ? `<em class="cur"></em>` : "");
      return `<div class="paper ${f.b ? "bytes" : ""}"><h4 role="presentation">${esc(n)}${o ? ` · ${esc(o.mode)} · tell() = ${o.pos}` : ""}</h4><pre>${body || `<span class="nil">empty</span>`}</pre></div>`;
    }).join("");
    const o = $(".o", el), was = pv ? pv.o : 0;
    o.innerHTML = esc(this.t.out.slice(0, was)) + (st.o > was ? `<mark>${esc(this.t.out.slice(was, st.o))}</mark>` : "") + (i === T.length - 1 && this.t.err ? `\n<b class="bad">${esc(this.t.err.t + ": " + this.t.err.m)}</b>` : "");
    o.scrollTop = 1e6;
    this.range.value = i; $("output", el).textContent = `${i + 1} / ${T.length}`;
    // motion: boxes glide to their new place and new ones fade in, nothing else moves
    const go = go0;
    if (go) {
      $$(".pmem [data-k]", el).forEach(x => {
        const r = before.get(x.dataset.k), q = x.getBoundingClientRect();
        if (!r) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
        else if (!x.parentElement.closest("[data-k]") && (Math.abs(r.x - q.x) > 1 || Math.abs(r.y - q.y) > 1)) x.animate([{ transform: `translate(${r.x - q.x}px,${r.y - q.y}px)` }, { transform: "none" }], { duration: 450, easing: "ease-in-out" });
      });
    }
    const t0 = performance.now(), me = i, end = () => { if (this.i === me && !this.work) this.wires("draw"); }, loop = () => { if (this.i !== me || this.work) return; if (performance.now() - t0 < 470) { this.wires("move"); requestAnimationFrame(loop); } }; this.look = null; if (!go) { this.wires(); } else { setTimeout(end, 490);
    loop(); }
    this.pic(i, 1);
  }
  // A box that only one other box points to is drawn inside it, with no arrow.
  // The rest stand alone, in the order the names on the left mention them, so arrows do not cross.
  boxes(st, old) {
    const h = st.h, n = {}, names = [...st.s.flatMap(f => f.v.map(([, v]) => v)), st.r].filter(v => typeof v === "number" && h[v] && !INLINE[h[v].k]);
    const kids = o => o.k === "dict" || o.k === "obj" ? o.v.flat() : ["list", "tuple", "set", "frozenset"].includes(o.k) ? o.v : [];
    names.forEach(v => n[v] = (n[v] || 0) + 9); for (const id in h) kids(h[id]).forEach(v => { if (typeof v === "number") n[v] = (n[v] || 0) + 1; });
    const line = [...new Set(names)], seen = new Set(line), out = [];
    this.inner = (v, d) => { if (typeof v !== "number" || !h[v] || INLINE[h[v].k]) return ""; if (n[v] === 1 && d < 3) { seen.add(v); return this.box(v, h[v], h, old(v), d + 1); } if (!seen.has(v)) { seen.add(v); line.push(v); } return ""; };
    for (let i = 0; i < line.length; i++) out.push(this.box(line[i], h[line[i]], h, old(line[i]), 0));
    for (const id in h) if (!seen.has(+id) && !INLINE[h[id].k]) out.push(this.box(+id, h[id], h, old(+id), 0));
    return out.join("");
  }
  box(id, o, h, old, deep = 0) {
    const f = v => this.inner(v, deep) || val(v, h), was = old && Array.isArray(old.v) ? old.v : null;
    const chg = (v, j) => was && !same(was[j], v) ? "chg" : "";
    let b;
    if (o.k === "list" || o.k === "tuple") b = `<div class="cells">${o.v.map((v, j) => `<div class="${chg(v, j)}"><small>${j}</small>${f(v)}</div>`).join("") || `<p class="nil">empty</p>`}</div>`;
    else if (o.k === "set" || o.k === "frozenset") b = `<div class="bag">${o.v.map(v => `<div class="${was && !was.some(w => same(w, v)) ? "chg" : ""}">${f(v)}</div>`).join("") || `<p class="nil">empty</p>`}</div>`;
    else if (o.k === "dict" || o.k === "obj") {
      const w = was ? new Map(was.map(([a, c]) => [JSON.stringify(a), c])) : null;
      b = `<div class="rows">${o.v.map(([a, c]) => `<div class="${w && !same(w.get(JSON.stringify(a)), c) ? "chg" : ""}">${o.k === "obj" ? `<span class="at">${esc(a.startsWith("_" + o.n + "__") ? a.slice(o.n.length + 1) : a)}</span>` : f(a)}<s></s>${f(c)}</div>`).join("") || `<p class="nil">empty</p>`}</div>`;
    } else if (o.k === "file") b = `<p class="nil">${esc(o.n)} · ${esc(o.mode)} · ${o.pos === "closed" ? "closed" : "tell " + o.pos}</p>`;
    else b = `<p class="nil">${esc(o.n)} ${esc(o.v)}</p>`;
    return `<section class="box k-${esc(o.k)} ${old ? "hit" : ""}${deep ? " in" : ""}" data-k="h${id}" data-id="${id}" style="--w:${tint(id)}"><h4 role="presentation">${esc(o.k === "obj" ? o.n : KIND[o.k] || o.k)}</h4>${b}${o.more ? `<p class="nil">+${o.more}</p>` : ""}</section>`;
  }
  // a drawn arrow whenever execution does not simply go to the next line
  jump(st, go) {
    const svg = $(".jump", this.el), from = $(`.ln[data-l="${st.l}"]`, this.el), to = st.nx && st.nx !== st.l && $(`.ln[data-l="${st.nx}"]`, this.el);
    svg.innerHTML = ""; if (!to || st.e !== "line" || st.nx === st.l + 1) return;
    const back = st.nx < st.l, between = !back && this.t.src.split("\n").slice(st.l, st.nx - 1).every(x => !x.trim() || x.trim()[0] === "#"); if (between) return;
    const y1 = from.offsetTop + from.offsetHeight / 2, y2 = to.offsetTop + to.offsetHeight / 2, x = 42, w = Math.min(30, 12 + Math.abs(y2 - y1) / 9);
    svg.setAttribute("height", 1);
    svg.innerHTML = `<path class="${back ? "back" : ""}" pathLength="1" d="M${x} ${y1}C${x - w} ${y1},${x - w} ${y2},${x - 3} ${y2}"/><path class="tip ${back ? "back" : ""}" d="M${x - 8} ${y2 - 5}L${x - 1} ${y2}L${x - 8} ${y2 + 5}"/>`;
    if (go) { svg.firstChild.animate([{ strokeDasharray: "0 1" }, { strokeDasharray: "1 0" }], { duration: 700, easing: "ease-out" }); svg.lastChild.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 800); }
  }
  // True / False lands on the condition that was just tested
  stamp(st, go) {
    $$(".stamp", this.el).forEach(x => x.remove());
    const I = this.t.info[st.l] || {}; if (st.e !== "line" || !I.b || !["If", "While"].includes(I.k)) return;
    const yes = st.nx >= I.b[0] && st.nx <= I.b[1], e = document.createElement("em"); e.className = "stamp " + (yes ? "yes" : "no"); e.textContent = yes ? "True" : "False";
    $(`.ln[data-l="${st.l}"]`, this.el).append(e);
    if (go) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
  }
  // variables this line reads get a ring
  reads(st) {
    const words = new Set((this.t.src.split("\n")[st.l - 1] || "").replace(/(["'])(?:(?!\1).)*\1/g, "").match(/[A-Za-z_]\w*/g) || []);
    this.readNow = words;
  }
  // Only the arrows this step uses are strong and moving; the others stay faint. Pointing at a name or a box shows its own.
  // how: "move" while boxes glide, "draw" when they have arrived, nothing for a plain redraw
  wires(how) {
    const m = $(".pmem", this.el), svg = $(".wires", this.el); if (this.quiet || !m || !m.clientWidth) return; m.classList.toggle("looking", !!this.look);
    this.fit();
    const M = m.getBoundingClientRect(), sx = m.scrollLeft, sy = m.scrollTop, at = e => { const q = e.getBoundingClientRect(); return { l: q.left - M.left + sx, r: q.right - M.left + sx, t: q.top - M.top + sy, b: q.bottom - M.top + sy }; };
    svg.setAttribute("width", 1); svg.setAttribute("height", 1); // drawn outside its own box, so it never adds scrollbars
    // all arrows to one box share one path; paths are laid out so that they do not cross
    const tops = $$(".heap>.box", m), B = tops.map(at); if (!B.length) { svg.innerHTML = ""; return; }
    const left = Math.min(...B.map(b => b.l)), right = Math.max(...B.map(b => b.r)), gap = left - Math.max(0, ...$$(".frame", m).map(f => at(f).r));
    const refs = $$(".ref", m).map(e => ({ e, i: tops.findIndex(t => t.dataset.id === e.dataset.to), a: at(e), side: !!e.closest(".box"), on: this.look ? e.dataset.to === this.look : !!e.closest(".var.chg,.var.read,.chg") })).filter(x => x.i >= 0), mid = x => (x.a.t + x.a.b) / 2, group = k => { const g = new Map(); refs.filter(x => x.side === k).forEach(x => g.set(x.i, [...(g.get(x.i) || []), x])); return [...g].sort((p, q) => p[0] - q[0]); };
    const turn = (x, y, X, Y) => { const q = Math.min(7, Math.abs(Y - y) / 2), v = Y > y ? 1 : -1; return Math.abs(Y - y) < 2 ? "" : `H${x - Math.sign(x - X.from) * q}Q${x} ${y} ${x} ${y + v * q}V${Y - v * q}Q${x} ${Y} ${x + X.end * q} ${Y}`; };
    refs.forEach(x => (x.e.closest(".var") || x.e).classList.toggle("mine", x.on));
    let faint = "", html = ""; const aim = new Set();
    const paint1 = (i, list, tip, end) => {
      const w = tint(+tops[i].dataset.id), now = list.filter(x => x.on);
      faint += list.filter(x => !x.on).map(x => `<path class="faint" style="--w:${w}" d="${x.d}"/>`).join(""); if (!now.length) return "";
      aim.add(i); return `<g class="on ${how || ""}" style="--w:${w}">${now.map(x => `<path class="halo" d="${x.d}"/><path class="line" pathLength="1" d="${x.d}"/><path class="flow" d="${x.d}"/>`).join("")}<path class="head" d="M${tip[0]} ${tip[1]}l${-end * 9} -5v10Z"/></g>`;
    };
    // names on the left: going down, the first name turns last; going up, the other way round
    const L = group(false), up = L.filter(([i, l]) => B[i].t + 12 < mid(l[0]) - 2), down = L.filter(g => !up.includes(g)), slots = [...down, ...up.slice().reverse()], step = Math.max(3, Math.min(9, (gap - 26) / Math.max(1, slots.length - 1)));
    slots.forEach(([i, l], k) => { const X = B[i].l - 3, Y = B[i].t + 12, lane = left - 15 - k * step; l.forEach(x => { const y = mid(x), from = x.a.r + 2; x.d = `M${from} ${y}${turn(lane, y, { from, end: 1 }, Y)}H${X}`; }); html += paint1(i, l, [X, Math.abs(mid(l[0]) - Y) < 2 ? mid(l[0]) : Y], 1); });
    // boxes that share something: down out of the cell, along the free strip under the box, round the right side
    const R = group(true), used = {};
    R.forEach(([i, l], k) => { const X = B[i].r + 3, Y = B[i].t + 12, lane = right + 12 + k * 7; l.forEach(x => {
      const home = tops.indexOf(x.e.closest(".heap>.box")), row = !x.e.closest(".cells,.bag") && !x.e.closest(".box.in");
      if (row) { const y = mid(x), from = x.a.r + 2; x.d = `M${from} ${y}${turn(lane, y, { from, end: -1 }, Y)}H${X}`; return; }
      const c = (x.a.l + x.a.r) / 2, u = used[home] = (used[home] || 0) + 1, low = B[home].b + 7 + (u - 1) % 4 * 5; x.d = `M${c} ${x.a.b + 1}V${low - 5}Q${c} ${low} ${c + 5} ${low}${turn(lane, low, { from: c, end: -1 }, Y)}H${X}`;
    }); html += paint1(i, l, [X, Y], -1); });
    svg.innerHTML = faint + html;
    tops.forEach((b, i) => b.classList.toggle("aim", aim.has(i) && how !== "move"));
  }
  // the names this line uses light up before its result appears
  using(st) { this.reads(st); $$(".frame", this.el).forEach((f, i, all) => { if (i === all.length - 1 || !i) $$(".var", f).forEach(v => { v.classList.remove("chg"); v.classList.toggle("read", this.readNow.has(v.firstElementChild.textContent)); }); }); }
  async next() { this.stop(); if (this.work) return this.forward(); if (this.ask && this.i + 1 < this.t.steps.length && await this.question()) return; if (this.i + 1 < this.t.steps.length) this.forward(); else this.stop(); }
  prev() { this.stop(); this.hideAsk(); const k = this.work; if (k) return k.j || this.i < 0 ? this.think(k.i, Math.max(0, k.j - 1)) : this.go(this.i, true); this.go(Math.max(0, this.i - 1), true); }
  first() { this.stop(); this.hideAsk(); this.start(); }
  start() { this.go(0, true); if (this.hasWork(0)) { this.i = -1; this.think(0, 0); } }
  // long enough to read what is on screen
  pause() { const text = $$(".say,.how p", this.el).map(x => { const c = x.cloneNode(true); $$(".ar", c).forEach(y => y.remove()); return c.textContent; }).join(" "); return Math.min(9000, Math.max(3500, 2200 + text.trim().split(/\s+/).length * 230)) / this.speed; }
  play() {
    if (this.timer) return this.stop();
    if (this.i >= this.t.steps.length - 1) this.start();
    const b = $(".go", this.el); b.innerHTML = ic("pause"); b.setAttribute("aria-label", "Pause");
    const tick = () => {
      if (!this.el.isConnected) return this.stop();
      if (this.i >= this.t.steps.length - 1) { if (this.opt.loop) { this.timer = setTimeout(() => { this.go(0, true); tick(); }, 3200); return; } return this.stop(); }
      this.timer = setTimeout(() => { if (!this.el.isConnected || document.hidden && this.opt.loop) { if (this.el.isConnected) tick(); return; } this.forward(); tick(); }, this.pause());
    };
    tick();
  }
  stop() { clearTimeout(this.timer); this.timer = 0; const b = $(".go", this.el); if (b) { b.innerHTML = ic("play"); b.setAttribute("aria-label", "Play"); } }
  async toEnd() { this.stop(); this.go(this.t.steps.length - 1); }
  setSpeed(x) { this.speed = x; $("[data-a=cycle]", this.el).textContent = x + "×"; }
  quiz() { this.stop(); this.ask = !this.ask; const b = $("[data-a=quiz]", this.el); b.setAttribute("aria-pressed", this.ask); if (this.work && this.i >= 0) this.go(this.i, true); if (!this.ask) this.hideAsk(); else if (this.i >= this.t.steps.length - 1) this.go(0, true); }
  hideAsk() { const g = $(".guess", this.el); g.hidden = true; this.pending = false; }
  // "guess first": ask for the value before revealing the step
  async question() {
    if (this.pending) { this.hideAsk(); return false; }
    const a = this.t.steps[this.i], b = this.t.steps[this.i + 1], I = this.t.info[b.l] || {}, d = diff(a, b), out = this.t.out.slice(a.o, b.o).trim();
    let q, right;
    const v = d.vars.find(x => (I.v || "").split(", ").includes(x.n) || b.e === "return");
    if (b.e === "line" && out && out.length < 40 && !out.includes("\n")) { q = `Line ${b.l}: what will it print?`; right = out; }
    else if (b.e === "line" && (I.k === "If" || I.k === "While")) { q = `Line ${b.l}: is ${code(I.t)} True or False?`; right = I.b && b.nx >= I.b[0] && b.nx <= I.b[1] ? "True" : "False"; }
    else if (b.e === "line" && v && I.k !== "For" && typeof v.v !== "number") { q = `Line ${b.l}: what will ${code(v.n)} be?`; right = v.v[1]; }
    else if (b.e === "return" && typeof b.r !== "number" && b.r[0] !== "NoneType") { q = `What will ${code(b.fn)} return?`; right = b.r[1]; }
    else return false;
    this.pending = true; this.stop();
    const g = $(".guess", this.el); g.hidden = false;
    g.innerHTML = `<label for="gs">${q}</label><input id="gs" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="pri">Check</button>`;
    $("input", g).focus({ preventScroll: true });
    const norm = s => s.replace(/['"\s]/g, "").toLowerCase();
    g.onsubmit = e => {
      e.preventDefault(); const u = $("input", g).value, ok = norm(u) === norm(right); this.hideAsk(); this.go(this.i + 1);
      $(".say", this.el).insertAdjacentHTML("afterbegin", u ? (ok ? `<b class="ok">Correct.</b> ` : `<b class="bad">No, it is ${code(right)}.</b> `) : "");
      $(".pcode", this.el).focus({ preventScroll: true });
    };
    return true;
  }
}
Player.prototype.cycle = function () { this.setSpeed({ 1: 1.5, 1.5: 2, 2: .5, .5: 1 }[this.speed] || 1); };

const ICONS = { book: "M5 3h12a2 2 0 012 2v16H7a2 2 0 01-2-2zM8 7v2h8V7zM8 11v2h8v-2z", write: "M3 5h18v12H3zM6 8v2h2V8zM11 8v2h2V8zM16 8v2h2V8zM7 13v2h10v-2z", exam: "M12 3a9 9 0 100 18 9 9 0 000-18zm-1 4h2v5l4 2-1 2-5-3z", wrong: "M12 3a9 9 0 100 18 9 9 0 000-18zM8.500 7L12 10.500 15.500 7 17 8.500 13.500 12 17 15.500 15.500 17 12 13.500 8.500 17 7 15.500 10.500 12 7 8.500z", moon: "M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z", sun: "M12 7a5 5 0 100 10 5 5 0 000-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4z", play: "M8 5v14l11-7z", pause: "M7 5h4v14H7zM13 5h4v14h-4z", next: "M6 5l9 7-9 7zM16 5h2.5v14H16z", prev: "M18 5l-9 7 9 7zM5.500 5H8v14H5.500z", first: "M19 5l-7 7 7 7zM12 5l-7 7 7 7z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", run: "M4 5h16v11H4zM2 18h20v2H2z", fix: "M15 4l5 5L9 20H4v-5z", lab: "M9 3h6v2l-.5.500V10l5 9a1.500 1.500 0 01-1.300 2H5.800a1.500 1.500 0 01-1.300-2l5-9V5.500L9 5z", quiz: "M5 3h14v18H5zM8 7h8v2H8zM8 11h8v2H8zM8 15h5v2H8z" };
// the site's own set: one line weight, drawn for what each page does. The transport buttons above stay solid.
const LINES = { home: "M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z", book: "M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10M9 8h5", run: "M4 5h16v14H4zM8 9.500l3 2.500-3 2.500M13 15h3", gym: "M4 20v-4h5v-5h5V6h6M4 20h16", write: "M5 19l1-4L16 5l3 3L9 18zM13.500 7.500l3 3", guess: "M12 3a9 9 0 100 18 9 9 0 000-18zM9.500 9.500a2.500 2.500 0 113.700 2.200c-.8.5-1.200 1-1.200 1.900M12 16.900v.1", fix: "M4 7h16M4 12h7M4 17h5M13 16l2.500 2.500L21 13", quiz: "M5 7h.01M5 12h.01M5 17h.01M9 7h11M9 12h11M9 17h11", exam: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4", wrong: "M4 4v5h5M4.600 9A8 8 0 114 13", moon: "M20 14A8 8 0 0110 4a8 8 0 1010 10z", sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19", ok: "M5 12.500l4.500 4.500L19 7.500", no: "M6 6l12 12M18 6L6 18", menu: "M4 7h16M4 12h16M4 17h16", go: "M5 12h14M13 6l6 6-6 6", back: "M19 12H5M11 6l-6 6 6 6", more: "M9 6l6 6-6 6", alert: "M12 4l9 16H3zM12 10v4M12 17v.1" };
function ic(n) { return `<svg class="ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${LINES[n] ? `<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${LINES[n]}"/>` : `<path fill="currentColor" d="${ICONS[n]}"/>`}</svg>`; }
