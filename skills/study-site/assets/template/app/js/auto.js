// Draws a picture for any program, from its recorded run: loop table, map/filter items, regex rows, function calls.
const autoPic = t => {
  const S = t.steps, B = [], src = t.src.split("\n"), N = S.length; if (!N) return null;
  const cut = (s, n = 36) => s.length > n ? s.slice(0, n - 1) + "…" : s, tick = s => "`" + String(s).replace(/`/g, "'") + "`";
  const top = st => st.s.at(-1), get = (f, n) => (f.v.find(x => x[0] === n) || [])[1], show = (v, st, n) => v === undefined ? "" : cut(plain(v, st.h), n);
  const plainVar = (v, st) => typeof v !== "number" ? v[0] !== "other" : st.h[v] && !INLINE[st.h[v].k] && !["obj", "file", "gen", "exc"].includes(st.h[v].k);
  const info = Object.entries(t.info).map(([l, d]) => ({ l: +l, ...d }));
  const inside = (a, b) => b.b && a.l >= b.b[0] && a.l <= b.b[1];

  // ---- items through a lambda
  const lam = {};
  S.forEach((st, i) => { if (st.e === "return" && st.fn === "<lambda>") { const bool = st.r[0] === "bool", k = st.l + (bool ? "b" : "v"); (lam[k] ||= []).push({ i, bool, x: top(st).v.map(([, v]) => show(v, st, 22)).join(", "), r: show(st.r, st, 22) }); } });
  for (const k in lam) {
    const g = lam[k]; if (g.length < 2 || g.length > 24) continue;
    const m = /lambda[^:]*:\s*(.+?)(?:,\s*[\w[({"'].*)?\)*$/.exec(src[parseInt(k) - 1].trim());
    B.push({ k: "pick", h: (src[parseInt(k) - 1].match(/lambda/g) || []).length > 1 ? g[0].bool ? ["filter: True or False?", "filter: صح أو غلط؟"] : ["map: the new value", "map: القيمة الجديدة"] : [cut(m ? m[1] : "lambda", 44)], i: g.map(x => x.x), at: g.map(x => [x.i, 0, 1]), ...(g[0].bool ? { y: g.map(x => +(x.r === "True")), o: g.filter(x => x.r === "True").map(x => x.x) } : { m: g.map(x => x.r), o: g.map(x => x.r) }) });
  }

  // ---- comprehensions: every item, tested and turned into a value
  const comp = {};
  S.forEach((st, i) => (st.w ? st.w.m : []).forEach((m, j) => {
    const is = /^(.+?): is `(.+?)` true\? (Yes|No)/.exec(m.e), put = /^(`.+?): (?:`.*?` gives|put) (`.*`)(?:\. Put it)? in the result|^(`.+?): `.*?` gives (`.*?`)\. Put it/.exec(m.e);
    if (!is && !put) return; const C = comp[st.l] ||= [], at = [i, j, st.w.m.length], who = (is ? is[1] : put[1] || put[3]).replace(/`/g, "").replace(/ and /g, ", "), last = C.at(-1);
    if (is) { if (last && last.x === who && last.r === undefined && last.y) last.y = is[3] === "Yes"; else C.push({ x: who, y: is[3] === "Yes", at }); }
    else { const r = (put[2] || put[4]).slice(1, -1); if (last && last.x === who && last.y && last.r === undefined) last.r = r; else C.push({ x: who, r, at }); }
  }));
  for (const l in comp) {
    const g = comp[l]; if (g.length < 2 || g.length > 24) continue; const test = g.some(x => x.y !== undefined);
    B.push({ k: "pick", h: [cut(src[l - 1].trim(), 60)], i: g.map(x => cut(/, \w+ = /.test(x.x) ? x.x : x.x.replace(/^\w+ = /, ""), 22)), at: g.map(x => x.at), ...(test ? { y: g.map(x => +(x.y !== false)), o: g.filter(x => x.r !== undefined).map(x => cut(x.r, 22)) } : { m: g.map(x => cut(x.r, 22)), o: g.map(x => cut(x.r, 22)) }) });
  }

  // ---- regular expressions: each text once, with what matched
  const rx = [];
  S.forEach((st, i) => {
    if (!st.w) return; const mine = st.w.m.filter(m => m.v !== undefined && st.w.v[m.v].k && st.w.v[m.v].c); if (!mine.length) return;
    const end = mine.at(-1), text = st.w.v[end.v].c.join(""), ok = !/None/.test(end.e), bad = !ok && mine.slice(0, -1).reverse().find(m => (m.h || []).some(h => h[2] === "no"));
    rx.push([[text, ok ? end.h || [] : bad ? bad.h.filter(h => h[2] !== "old") : [], +ok], [i, 0, 1]]);
  });
  if (rx.length && rx.length <= 12) B.push({ k: "rx", h1: ["Does the text match?", "هل النص يطابق؟"], r: rx.map(x => x[0]), at: rx.map(x => x[1]) });

  // ---- loops: one row for every turn of the innermost loop
  const loops = info.filter(d => (d.k === "For" || d.k === "While") && S.some(s => s.l === d.l)).filter(d => !info.some(e => (e.k === "For" || e.k === "While") && e.l !== d.l && inside(e, d) && S.some(s => s.l === e.l)));
  let turned = false;
  for (const L of loops.slice(0, 3)) {
    const outer = info.filter(d => d.k === "For" && d.l !== L.l && inside(L, d)), names = [...outer, L].filter(d => d.k === "For").flatMap(d => d.v.replace(/[()]/g, "").split(",").map(x => x.trim()));
    const ifs = info.filter(d => d.k === "If" && inside(d, L)).slice(0, 2), turns = []; let cur = null;
    S.forEach((st, i) => {
      const deep = st.s.length;
      if (cur && st.l === L.l && st.e === "line" && deep === cur.deep) { cur.end = i - 1; cur = null; }
      if (st.l === L.l && st.e === "line" && L.b && st.nx >= L.b[0] && st.nx <= L.b[1]) { cur = { from: i, end: N - 1, deep, ifs: {}, vars: names.map(n => show(get(top(st), n), st, 26)) }; turns.push(cur); }
      else if (cur) {
        const d = ifs.find(x => x.l === st.l); if (d && st.e === "line" && deep === cur.deep) cur.ifs[d.l] = st.nx >= d.b[0] && st.nx <= d.b[1] ? "✓" : "✗";
        if (deep < cur.deep || deep === cur.deep && st.e === "line" && !(st.l >= L.b[0] && st.l <= L.b[1])) { cur.end = i - 1; cur = null; }
        else if (deep === cur.deep && st.e === "line" && st.nx !== undefined && st.nx !== L.l && !(st.nx >= L.b[0] && st.nx <= L.b[1])) { cur.end = i; cur = null; }
      }
    });
    if (!turns.length) continue;
    // which names change while it runs
    const seen = new Set(); turns.forEach(T => { const a = S[T.from], b = S[Math.min(T.end, N - 1)], f = b.s[T.deep - 1]; if (f) f.v.forEach(([n, v]) => { if (!names.includes(n) && plainVar(v, b) && show(v, b, 999) !== show(get(a.s[T.deep - 1], n), a, 999)) seen.add(n); }); });
    const vars = [...seen].slice(0, 3), out = T => t.out.slice(S[T.from].o, S[Math.min(T.end, N - 1)].o), prints = turns.some(T => out(T).trim()), rows = turns.slice(0, 20);
    if (!names.length && !vars.length && !prints) continue;
    turned = true;
    B.push({ k: "tab", cap: turns.length > 20 ? [`The first 20 of ${turns.length} turns`, `أول 20 لفة من ${turns.length}`] : 0,
      h: [["turn", "اللفة"], ...names.map(n => [n]), ...ifs.map(d => [tick(cut(d.t, 26)) + " ?"]), ...vars.map(n => [n, "بعد اللفة"]), ...(prints ? [["prints", "يطبع"]] : [])],
      r: rows.map((T, k) => { const b = S[Math.min(T.end, N - 1)], f = b.s[T.deep - 1]; return [[String(k + 1)], ...T.vars.map(x => [x]), ...ifs.map(d => [T.ifs[d.l] || "–"]), ...vars.map(n => [f ? show(get(f, n), b, 40) : ""]), ...(prints ? [[cut(out(T).replace(/\n$/, "").replace(/\n/g, " ⏎ "), 34)]] : [])]; }), at: rows.map(T => [Math.min(T.end, N - 1), 0, 1]) });
  }

  // ---- functions: what goes in, what comes out
  const open = [], calls = [];
  S.forEach((st, i) => {
    if (st.e === "call") open.push({ i, fn: st.fn, a: top(st).v.filter(([n]) => n !== "self").map(([n, v]) => `${n} = ${show(v, st, 20)}`).join(", ") });
    else if (st.e === "return" || st.e === "up") { const c = open.pop(); if (c && st.e === "return" && /^[a-z]/i.test(c.fn)) calls.push({ ...c, i, r: show(st.r, st, 34) }); }
  });
  if (calls.length && calls.length <= 14) { calls.sort((a, b) => a.i - b.i); B.push({ k: "tab", cap: ["Function calls, in the order they finish", "نداءات الدوال بترتيب انتهائها"], h: [["function", "الدالة"], ["gets", "يدخل لها"], ["returns", "ترجّع"]], r: calls.map(c => [[c.fn], [cut(c.a, 44) || "–"], [c.r]]), at: calls.map(c => [c.i, 0, 1]) }); }

  // ---- nothing special: the values after every line
  if (!B.length) {
    const rows = [], at = [];
    S.forEach((st, i) => {
      if (st.e === "exc") { rows.push([[cut(src[st.l - 1].trim(), 40)], [`✗ ${st.x[0]}`]]); at.push([i, 0, 1]); return; }
      if (st.e !== "line") return; const pv = S[i - 1], d = diff(pv, st), o = t.out.slice(pv ? pv.o : 0, st.o).trim();
      const ch = d.vars.filter(x => plainVar(x.v, st)).map(x => `${x.n} = ${show(x.v, st, 40)}`); d.heap.filter(x => !x.isNew).forEach(x => { const n = st.s.flatMap(f => f.v).find(([, v]) => v === x.id); if (n && plainVar(x.id, st)) ch.push(`${n[0]} = ${show(x.id, st, 40)}`); });
      const why = st.w && st.w.m.at(-1); if (!ch.length && !o && why && why.e.length < 110) { rows.push([[cut(src[st.l - 1].trim(), 40)], [why.e, why.a]]); at.push([i, 0, 1]); return; }
      if (!ch.length && !o) return; rows.push([[cut(src[st.l - 1].trim(), 40)], [[...new Set(ch)].slice(0, 2).join(", ") || `prints ${cut(o.replace(/\n/g, " ⏎ "), 40)}`]]); at.push([i, 0, 1]);
    });
    if (!rows.length || rows.length > 40) return null;
    B.push({ k: "tab", h: [["line", "السطر"], ["what it did", "وش سوّى"]], r: rows, at });
  }
  const res = t.out.replace(/\s+$/, "") + (t.err ? `${t.out.trim() ? "\n" : ""}${t.err.t}` : ""), kinds = new Set(B.map(b => b.k));
  const title = turned ? ["What happens on every turn", "وش يصير في كل لفة"] : kinds.has("pick") ? ["Every item, one by one", "كل عنصر لحاله"] : kinds.has("rx") ? ["Letter by letter", "حرف حرف"] : calls.length ? ["What goes in, and what comes out", "وش يدخل ووش يطلع"] : ["What every line did", "وش سوّى كل سطر"];
  return { t: title, b: B.slice(0, 4), l: 1, ...(res && res.length <= 160 ? { a: [1, res] } : {}) };
};
