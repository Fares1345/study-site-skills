// The picture under a question. Each piece knows which step of the run fills it, so picture and run move together.
const Pic = (() => {
  const tx = (en, ar) => { const b = /^\*\*(.*)\*\*$/.exec(en); return `${b ? `<mark>${esc(b[1])}</mark>` : say2(en)}${ar ? `<span class="ar" dir="rtl" lang="ar">${say2(ar)}</span>` : ""}`; };
  const vis = c => c === " " ? "␣" : c === "\n" ? "↵" : esc(c);
  const two = (en, ar) => `<span>${say2(en)}</span>${ar ? `<span class="ar" dir="rtl" lang="ar">${say2(ar)}</span>` : ""}`; // English and Arabic on one line when there is room
  const cap = h => h && h[0] ? `<h5 class="two">${two(...h)}</h5>` : "";
  const draw = {
    // items → True / False or a new value → what comes out
    pick(b, at) {
      const n = b.i.length, big = b.i.some((x, j) => Math.max(x.length, ((b.m || [])[j] || "").length) > 9);
      return `${cap(b.h)}<div class="pk${big ? " big" : ""}" style="--n:${n}">${b.i.map((x, j) => `<div${at(j)}><b>${esc(x)}</b>${b.w ? `<small>${esc(String(b.w[j]))}</small>` : ""}<i aria-hidden="true">↓</i>${b.m ? `<em class="${b.y ? b.y[j] ? "yes" : "no" : "val"}">${esc(b.m[j])}</em>` : `<em class="${b.y[j] ? "yes" : "no"}"><span aria-hidden="true">${b.y[j] ? "✓" : "✕"}</span>${b.y[j] ? "True" : "False"}</em>`}</div>`).join("")}</div>${b.o ? `<div class="pko"><small class="two">${b.y ? two("What stays", "اللي حقق الشرط") : two("What comes out", "الناتج بعد التغيير")}</small><div>${b.o.map((x, k) => { const src = b.y ? b.y.map((v, j) => v ? j : -1).filter(j => j >= 0)[k] : k; return `<b${at(Math.min(src ?? n - 1, n - 1))}>${esc(x)}</b>`; }).join("") || `<span>nothing</span>`}</div></div>` : ""}`;
    },
    cells(b, at) {
      const cls = b.c.map((_, i) => { let k = ""; for (const [x, y, c] of b.h) if (i >= x && i < y) k = c; return k; }), gap = b.h.filter(h => h[0] === h[1]).map(h => h[0]), g = i => gap.includes(i) ? `<b class="gap"></b>` : "", each = b.at && b.at.length > 1;
      return `<div${each ? "" : at(0)}>${cap(b.h1)}<div class="hc${b.s ? " ch" : ""}">${b.c.map((c, i) => `${g(i)}<div class="${cls[i]}"${each ? at(i) : ""}><small>${b.neg ? i - b.c.length : i}</small><span>${vis(c)}</span></div>`).join("")}${g(b.c.length)}</div></div>`;
    },
    tab: (b, at) => `${cap(b.cap)}<div class="tb"><table><thead><tr>${b.h.map(h => `<th>${tx(...h)}</th>`).join("")}</tr></thead><tbody>${b.r.map((r, i) => `<tr class="${(b.on || []).includes(i) ? "on" : ""}"${at(i)}>${r.map(c => `<td class="${/^(✓|True$|ok$)/.test(c[0]) ? "ok" : /^(✗|False$|FAIL|ERROR|failure$|error$)/.test(c[0]) ? "bad" : ""}">${tx(...c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
    flow: (b, at) => `<div class="fl">${b.n.map(([k, ...t], i) => `${i ? `<i aria-hidden="true">→</i>` : ""}<div class="${k}"${at(i)}>${tx(...t)}</div>`).join("")}</div>`,
    vs: (b, at) => `<div class="vs">${b.c.map(([k, h, l], i) => `<div class="${k}${b.on === undefined ? "" : b.on === i ? " on" : " off"}"${at(i)}><h5>${tx(...h)}</h5>${l.map(x => `<p>${tx(...x)}</p>`).join("")}</div>`).join("")}</div>`,
    path: (b, at) => `<div class="ph">${b.r.map(([k, c, ...n], i) => `<div class="${{ y: "yes", n: "off", x: "no" }[k]}"${at(i)}><b aria-label="${{ y: "ran", n: "skipped", x: "error here" }[k]}">${{ y: "✓", n: "–", x: "✗" }[k]}</b><code>${paint(c)}</code>${n.length ? `<span>${tx(...n)}</span>` : ""}</div>`).join("")}</div>`,
    ana: (b, at) => `<div class="an">${b.p.map(([c, ...t], i) => `<div${at(i)}><code>${esc(c)}</code><span>${tx(...t)}</span></div>`).join("")}</div>`,
    mem: (b, at) => `<div class="mm">${b.r.map(([n, v, ...t], i) => `<div${at(i)}><div>${n.map(x => `<b>${esc(x)}</b>`).join("") || `<b class="none">no name</b>`}</div><i aria-hidden="true">→</i><code>${esc(v)}</code>${t.length && t[0] ? `<span>${tx(...t)}</span>` : ""}</div>`).join("")}</div>`,
    num: (b, at) => `<div class="nm"${at(0)}><div class="${b.x ? "yes" : "no"}">N &lt; ${b.lo}</div><b>${b.lo}</b><div class="${b.x ? "no" : "yes"}">${b.lo} … ${b.hi}</div><b>${b.hi}</b><div class="${b.x ? "yes" : "no"}">N &gt; ${b.hi}</div></div>`,
    venn(b, at) {
      const on = k => b.on.includes(k) ? "on" : "", set = (xs, x, k) => xs.map((v, i) => `<text class="${on(k)}" x="${x}" y="${92 + (i - (xs.length - 1) / 2) * 22}">${esc(v)}</text>`).join("");
      return `<div class="vn"${at(0)}><svg viewBox="0 0 300 178" role="img" aria-label="${esc(b.op)} = ${esc(b.o.join(", "))}"><defs><clipPath id="va"><circle cx="112" cy="92" r="72"/></clipPath><mask id="na"><rect width="300" height="178" fill="#fff"/><circle cx="112" cy="92" r="72" fill="#000"/></mask><mask id="nb"><rect width="300" height="178" fill="#fff"/><circle cx="188" cy="92" r="72" fill="#000"/></mask></defs>${on("a") && `<circle class="f" cx="112" cy="92" r="72" mask="url(#nb)"/>`}${on("b") && `<circle class="f" cx="188" cy="92" r="72" mask="url(#na)"/>`}${on("m") && `<circle class="f" cx="188" cy="92" r="72" clip-path="url(#va)"/>`}<circle cx="112" cy="92" r="72"/><circle cx="188" cy="92" r="72"/><text class="nn" x="72" y="14">${esc(b.n[0])}</text><text class="nn" x="228" y="14">${esc(b.n[1])}</text>${set(b.a, 76, "a")}${set(b.m, 150, "m")}${set(b.b, 224, "b")}</svg><p><code>${esc(b.op)}</code> = <code>{${esc(b.o.join(", "))}}</code></p></div>`;
    },
    rx: (b, at) => `${cap(b.h1)}<div class="rx">${b.r.map(([s, h, ok, ...why], i) => `<div class="${ok ? "yes" : "no"}"${at(i)}><b aria-label="${ok ? "match" : "no match"}">${ok ? "✓" : "✗"}</b><div class="hc ch">${[...s].map((c, j) => { let k = ""; for (const [x, y, z] of h) if (j >= x && j < y) k = z; return `<div class="${k}"><span>${vis(c)}</span></div>`; }).join("")}</div>${why.length ? `<span>${tx(...why)}</span>` : ""}</div>`).join("")}</div>`,
    time(b, at) { const all = b.r.flatMap(r => r[1]), end = Math.max(...all.map(x => x[1] + x[2])), turn = [...all].sort((x, y) => x[1] - y[1]); return `${cap(b.h1)}<div class="tm">${b.r.map(([n, l]) => `<div><small>${esc(n)}</small><div>${l.map(x => [...x, turn.indexOf(x)]).map(x => x.length > 4 ? x : [...x.slice(0, 3), "", x[3]]).map(([t, s, w, k, o]) => `<i class="${k || ""}"${at(o)} style="left:${s / end * 100}%;width:${w / end * 100}%" title="${esc(t)}">${esc(t)}</i>`).join("")}</div>${l.some(([t, , w]) => t.length * 8 + 14 > w / end * 230) ? `<em${at(all.length - 1)}>${l.map(x => esc(x[0])).join(" → ")}</em>` : ""}</div>`).join("")}<p>time →</p></div>`; }
  };
  async function show(box, q, jump) {
    const f = q.spec; if (!f) return;
    // a picture with no run behind it is stepped piece by piece
    const count = b => { const k = { pick: "i", tab: "r", flow: "n", mem: "r", rx: "r", path: "r", vs: "c", ana: "p" }[b.k]; return b.k === "time" ? b.r.reduce((n, r) => n + r[1].length, 0) : k ? b[k].length : 1; };
    let from = 0; const seq = b => { const s = from; from += count(b); return i => ` data-at="${s + (i || 0)},0,1"`; };
    const link = b => !f.l ? seq(b) : i => { const a = (b.at || [])[i]; return a ? ` data-at="${a.join()}"${jump ? ` role="button" tabindex="0" title="Go to this step"` : ""}` : ""; };
    box.innerHTML = `<figure class="pic" dir="ltr"><figcaption class="two">${two(...f.t)}</figcaption>${f.b.map(b => `<div class="pb k-${b.k}${b.k === "ana" && f.b.some(x => x.k === "rx") ? " pat" : ""}">${draw[b.k](b, link(b))}</div>`).join("")}${f.a ? `<div class="pa" data-at="end"><small class="two">${f.a[0] ? two("Output", "الناتج") : two("Answer", "الجواب")}</small><b>${esc(f.a[1])}</b></div>` : ""}</figure>`;
    box.steps = f.l ? 0 : from;
    if (!jump) return;
    const go = e => { const p = e.target.closest("[data-at]"); if (p && p.dataset.at !== "end") jump(+p.dataset.at.split(",")[0]); };
    box.onclick = go; box.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-at]")) { e.preventDefault(); go(e); } };
  }
  // i = the step on screen, n = how many steps, p = how much of its working is done (0 to 1)
  // m = the small step on screen: its coloured letters are copied onto the row being checked
  function sync(box, i, n, p, m, quiet) {
    const pic = $(".pic", box); if (!pic) return; pic.classList.add("live");
    $$("[data-at]", pic).forEach(x => {
      const a = x.dataset.at === "end" ? [n - 1, 0, 1] : x.dataset.at.split(",").map(Number), ready = a[0] < i || a[0] === i && (a[1] + 1) / a[2] <= p + 1e-6;
      const was = x.classList.contains("wait"); x.classList.toggle("wait", !ready); x.classList.toggle("here", ready ? a[0] === i : a[0] === i && x.dataset.at !== "end" && (a[1] === 0 || a[1] / a[2] <= p + 1e-6));
      if (x.parentElement.classList.contains("rx")) {
        const c = $$(".hc>div", x); c.forEach(y => { y.dataset.k ??= y.className; y.className = ready ? y.dataset.k : ""; });
        const busy = !ready && a[0] === i && m && m.c.length === c.length; x.classList.toggle("busy", !!busy);
        if (busy) for (const [s, e, k] of m.h) for (let j = s; j < e; j++) if (c[j]) c[j].className = k;
      }
      if (ready && was && !quiet && !calm.matches) x.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
    });
  }
  async function play(el, q) {
    el.className = "player figonly"; el.dir = "ltr"; el.innerHTML = `<div class="figin"></div><div class="ctl" dir="ltr"><button data-a="first" aria-label="Start again" title="Start again">${ic("first")}</button><button data-a="prev" aria-label="Previous step" title="Previous">${ic("prev")}</button><button data-a="play" class="go" aria-label="Play">${ic("play")}</button><button data-a="next" aria-label="Next step" title="Next">${ic("next")}</button><input type="range" min="0" value="0" aria-label="Step"><output></output></div>`;
    const box = $(".figin", el), r = $("input", el), b = $(".go", el); let i = 0, t = 0;
    await show(box, q, s => { p.stop(); go(s); }); const n = box.steps + 1; r.max = n - 1;
    const go = k => { i = Math.max(0, Math.min(n - 1, k)); r.value = i; $("output", el).textContent = `${i + 1} / ${n}`; sync(box, i, n, 1); };
    const tick = () => { t = setTimeout(() => { if (!el.isConnected || i >= n - 1) return p.stop(); go(i + 1); i < n - 1 ? tick() : p.stop(); }, 3200); };
    const p = { el, get i() { return i; }, n, go, first() { p.stop(); go(0); }, prev() { p.stop(); go(i - 1); }, next() { p.stop(); go(i + 1); }, stop() { clearTimeout(t); t = 0; b.innerHTML = ic("play"); b.setAttribute("aria-label", "Play"); }, play() { if (t) return p.stop(); if (i >= n - 1) go(0); b.innerHTML = ic("pause"); b.setAttribute("aria-label", "Pause"); tick(); } };
    el.addEventListener("click", e => { const x = e.target.closest("[data-a]"); if (x) p[x.dataset.a](); }); r.oninput = () => { p.stop(); go(+r.value); };
    go(0);
    if (!calm.matches) { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); if (!i && !t) p.play(); } }, { threshold: .3 }); io.observe(el); }
    return p;
  }
  return { show, sync, play };
})();
