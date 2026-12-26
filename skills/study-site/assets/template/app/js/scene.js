// The living background: the course's own terms drift by. Move over them and they light up; click one and its meaning is written out.
// Kept light: every line and letter is painted once into a bitmap, then only copied. Terms must be Latin text (letters are drawn one by one).
window.startScene = DATA => {
  const cv = document.getElementById("scene"), g = cv.getContext("2d"), root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)"), nightQ = matchMedia("(prefers-color-scheme: dark)");
  const DAY = { bg: "#f6f0e7", base: "#6b4a2c", dim: .17, kw: "#b0431a", str: "#3d6b2c", num: "#9a5200", bi: "#1c6c7d", id: "#443528", term: "#2b1d12", out: "#ffd9a0", line: "#e0702a" };
  const NIGHT = { bg: "#211b16", base: "#e6cfae", dim: .13, kw: "#ee9a76", str: "#a5d08f", num: "#f4b766", bi: "#7fcbd9", id: "#f1e5d4", term: "#0d0906", out: "#ffd9a0", line: "#f0a03c" };
  const F = "15px JB,Consolas,monospace", RH = 38, R = 165, GAP = 6, CH = 28, CW = 14;
  const KW = /^(for|in|if|lambda|not|and|or|True|False|None)$/, BI = /^(sorted|sum|range|len|list|map|filter|max|type|bool|zip|set|dict|all|int|str|round|tuple)$/;
  const ink = s => { const o = []; for (const m of s.matchAll(/("[^"]*")|(\d+)|([A-Za-z_]\w*)|([\s\S])/g)) { const k = m[1] ? "str" : m[2] ? "num" : m[3] ? KW.test(m[3]) ? "kw" : BI.test(m[3]) ? "bi" : "id" : "id"; for (const c of m[0]) o.push([c, k]); } return o; };
  const SN = DATA.map(([s, out]) => ({ s, out, ink: ink(s) }));
  let W, H, K, C, cw = 9, rows = [], runs = [], holes = [], raf = 0, last = 0, t = 0, mx = -999, my = -999, sx = -999, sy = -999, power = 0, bare = false, auto = 2.5, hot = null, dirty = true, atlas, ag, cells, seen = null, seenOpen = false;

  const calm = () => document.body.classList.contains("calm");
  const sheet = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w * K); c.height = Math.ceil(h * K); const x = c.getContext("2d"); x.scale(K, K); x.font = F; x.textBaseline = "middle"; return [c, x]; };
  function bake() { // paint everything once for this theme and size
    for (const s of SN) { const [c, x] = sheet(s.s.length * cw + 4, CH); x.fillStyle = C.base; x.fillText(s.s, 2, CH / 2); s.img = c; s.w = s.s.length * cw; }
    [atlas, ag] = sheet(CW * 32, CH * 16); cells = new Map();
  }
  function glyph(c, key, x, y) { // x,y: left edge and middle of the letter
    const id = key + c; let n = cells.get(id); if (n === undefined) { n = cells.size; cells.set(id, n); ag.fillStyle = C[key]; ag.fillText(c, n % 32 * CW + 2, (n / 32 | 0) * CH + CH / 2); }
    const w = CW * K | 0, h = CH * K | 0; g.drawImage(atlas, n % 32 * CW * K, (n / 32 | 0) * CH * K, w, h, x - 2, y - CH / 2, w / K, h / K);
  }

  // page text that sits straight on the background keeps a clear space behind it; measured only when the page changes
  let due = 0;
  function measure() {
    due = 0; const q = document.createRange(); dirty = true;
    holes = [...document.querySelectorAll("h1,h2,.lhead p,.lhead .sub,.note,.topbar>div,.brandline .brand,.load")].filter(e => !e.closest(".scard,.side,.fixer,.q,.lab,.filter,.traps")).map(e => { q.selectNodeContents(e); const r = q.getBoundingClientRect(); return [r.left - 14, r.top - 5, r.right + 14, r.bottom + 5]; }).filter(r => r[2] - r[0] > 28 && r[3] > 0 && r[1] < H);
  }
  const later = () => { if (!due) due = requestAnimationFrame(measure); };
  const covered = (x, y) => holes.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3]);
  const left = (r, i) => ((r.at[i] + r.off + 400) % r.len + r.len) % r.len - 400;
  function find(x, y) { const r = rows[Math.round((y - 20) / RH)]; if (r) for (let i = 0; i < r.sn.length; i++) { const a = left(r, i); if (x >= a - 6 && x <= a + r.sn[i].w + 6) return { r, i }; } return null; }
  const same = (a, b) => a && b && a.r === b.r && a.i === b.i;
  // is the background visible at this element?
  function open(e) { if (!e) return false; if (e === seen) return seenOpen; seen = e; return seenOpen = look(e); }
  function look(e) { for (; e && e !== document.body && e !== root; e = e.parentElement) { if (!e.matches || e.matches("a,button,input,select,textarea,summary,label")) return false; const c = getComputedStyle(e); if (c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.backgroundImage !== "none") return false; } return true; }

  function draw() {
    g.globalAlpha = 1; g.clearRect(0, 0, W, H); const lit0 = power > .01;
    for (const r of rows) for (let i = 0; i < r.sn.length; i++) {
      const s = r.sn[i], x = left(r, i); if (x > W || x + s.w < 0) continue;
      const me = { r, i }, run = runs.find(q => same(q, me)), near = lit0 && Math.abs(r.y - sy) < R && sx > x - R && sx < x + s.w + R, isHot = same(hot, me);
      if (!run && !near) { g.globalAlpha = C.dim; g.drawImage(s.img, x - 2, r.y - CH / 2, s.img.width / K, s.img.height / K); continue; }
      const k = run ? (t - run.t) / run.d : 0;
      for (let j = 0; j < s.ink.length; j++) {
        const [c, key] = s.ink[j]; if (c === " ") continue; let px = x + j * cw, py = r.y, lit = 0;
        if (near) { const dx = px + cw / 2 - sx, dy = py - sy, d = Math.hypot(dx, dy) || 1; if (d < R) { const f = (1 - d / R) * power; lit = f * 1.15; if (!isHot && !run) { px += dx / d * f * f * 20; py += dy / d * f * f * 20; } } }
        if (run) { const p = k * s.ink.length - j; if (p > 0) { lit = Math.max(lit, run.fade); py -= Math.max(0, 1 - Math.abs(p - 1.5) / 3) * 7; } }
        if (isHot) lit = Math.max(lit, power); g.globalAlpha = Math.min(1, C.dim + lit); glyph(c, lit > .16 ? key : "base", px, py);
      }
      if (isHot && !run) { g.globalAlpha = .8 * power; g.fillStyle = C.line; g.fillRect(x, r.y + 12, s.w, 2); }
    }
    for (const h of holes) g.clearRect(h[0], h[1], h[2] - h[0], h[3] - h[1]);
    g.font = F; g.textBaseline = "middle";
    for (const q of runs) {
      const s = q.r.sn[q.i], x = left(q.r, q.i), k = (t - q.t) / q.d; if (k < 1) { g.globalAlpha = 1; g.fillStyle = C.line; g.fillRect(x + Math.max(0, k) * s.w, q.r.y - 11, 2.5, 22); continue; }
      const age = t - q.t - q.d, n = still.matches ? 99 : Math.floor(age * 34), w = (s.out.length + 2) * cw + 24, y = q.r.y + q.dy, bx = Math.max(8, Math.min(x + q.dx, W - w - 8)), pop = still.matches ? 1 : Math.min(1, age * 6);
      g.globalAlpha = q.fade; g.fillStyle = C.term; g.beginPath(); g.roundRect(bx, y, w, 30 * pop, 9); g.fill(); if (pop > .8) { g.fillStyle = C.out; g.fillText("→ " + s.out.slice(0, n), bx + 12, y + 15.5); }
    }
    g.globalAlpha = 1;
  }
  // the result goes next to the click, where no card hides it
  function spot(q, cx) {
    const s = q.r.sn[q.i], x = left(q.r, q.i), w = (s.out.length + 2) * cw + 24; let best = null;
    for (const dy of [17, -47]) for (const bx of [x, cx - w / 2, cx - 12, cx - w + 12, x + s.w - w]) {
      const b = Math.max(8, Math.min(bx, W - w - 8)), y = q.r.y + dy + 15, n = [2, w / 2, w - 2].filter(d => look(document.elementFromPoint(b + d, y)) && !covered(b + d, y)).length;
      if (!best || n > best.n) best = { n, dx: b - x, dy }; if (n === 3) return best;
    }
    return best;
  }
  function go(q, cx) { if (!q) return; runs = runs.filter(z => Math.abs(z.r.y - q.r.y) > 90).slice(-2); runs.push({ ...q, ...spot(q, cx ?? left(q.r, q.i)), t, d: still.matches ? .001 : Math.max(.45, q.r.sn[q.i].s.length * .028), fade: 1 }); }
  function pick() { // now and then a line in the open runs by itself
    for (let n = 0; n < 6; n++) { const r = rows[Math.random() * rows.length | 0], i = Math.random() * r.sn.length | 0, x = left(r, i), w = r.sn[i].w; if (x < 10 || x + w > W - 10 || r.y > H - 50) continue; if ([2, w / 2, w - 2].every(d => look(document.elementFromPoint(x + d, r.y)) && !covered(x + d, r.y))) return { r, i }; } return null;
  }
  function step(dt) {
    const ease = k => 1 - Math.exp(-k * dt), quiet = calm() || still.matches; t += dt; sx += (mx - sx) * ease(16); sy += (my - sy) * ease(16); power += ((bare ? 1 : 0) - power) * ease(9); if (power < .005) power = 0;
    const h = bare && !covered(mx, my) ? find(mx, my) : null; if (!same(h, hot) && (h || hot)) { hot = h; root.classList.toggle("hotcode", !!h); }
    if (!quiet) { if (!hot) for (const r of rows) r.off += r.v * dt; if ((auto -= dt) < 0) { auto = 3.4; go(pick()); } }
    for (const q of runs) { const age = t - q.t - q.d; q.fade = age > 3 ? Math.max(0, 1 - (age - 3) / .5) : 1; } const n = runs.length; runs = runs.filter(q => q.fade > 0);
    if (!quiet || power || n) dirty = true;
  }
  function tick(now) { if (last) step(Math.min((now - last) / 1000, .1)); last = now; if (dirty) { dirty = false; draw(); } raf = requestAnimationFrame(tick); }
  function update() {
    cancelAnimationFrame(raf); raf = 0; last = 0; cv.hidden = !document.body.classList.contains("entry"); if (document.hidden || cv.hidden) return;
    const c = (root.dataset.theme ? root.dataset.theme === "dark" : nightQ.matches) ? NIGHT : DAY; if (c !== C || !atlas) { C = c; cv.style.background = C.bg; bake(); } seen = null; measure(); draw(); raf = requestAnimationFrame(tick);
  }
  function size() {
    W = innerWidth || 1280; H = innerHeight || 720; K = Math.min(devicePixelRatio || 1, 1.5); cv.width = W * K; cv.height = H * K; g.setTransform(K, 0, 0, K, 0, 0); g.font = F; cw = g.measureText("0").width; atlas = null; runs = []; hot = null;
    let n = 0; rows = Array.from({ length: Math.ceil(H / RH) + 1 }, (_, y) => { const sn = [], at = []; let x = 0; while (x < W + 800) { const s = SN[(n++ * 7 + y * 5) % SN.length]; sn.push(s); at.push(x); x += (s.s.length + GAP) * cw; } return { y: y * RH + 20, sn, at, len: x, off: -(y * 137 % 400), v: (y % 2 ? 1 : -1) * (5 + y * 3 % 5) }; }); update();
  }
  addEventListener("pointermove", e => { if (e.pointerType === "touch" || cv.hidden) return; if (!power) { sx = e.clientX; sy = e.clientY; } mx = e.clientX; my = e.clientY; bare = open(e.target); }, { passive: true });
  root.addEventListener("pointerleave", () => { bare = false; }); addEventListener("scroll", () => { bare = false; later(); }, { passive: true });
  // fast clicking on the background must not select the words of the page, or the next click would be lost
  addEventListener("mousedown", e => { if (!cv.hidden && e.detail > 1 && look(e.target) && !covered(e.clientX, e.clientY)) e.preventDefault(); });
  addEventListener("click", e => { if (cv.hidden || !look(e.target) || covered(e.clientX, e.clientY) || String(getSelection())) return; go(find(e.clientX, e.clientY), e.clientX); auto = 5; });
  let rs = 0; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(size, 120); }, { passive: true }); document.addEventListener("visibilitychange", update);
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ["data-theme"] }); nightQ.addEventListener("change", update);
  // a new screen: forget the old results, measure again once its entrance has settled
  const fresh = () => { runs = []; hot = null; bare = false; seen = null; root.classList.remove("hotcode"); if (cv.hidden === document.body.classList.contains("entry")) update(); if (cv.hidden) return; later(); setTimeout(later, 500); setTimeout(later, 1400); };
  new MutationObserver(fresh).observe(document.body, { attributes: true, attributeFilter: ["class"] }); addEventListener("hashchange", fresh); new ResizeObserver(later).observe(document.getElementById("main"));
  size(); document.fonts?.load("15px JB").then(size, () => { });
};
