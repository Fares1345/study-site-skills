// The admin's announcement as a moving card. The words are the admin's own; this file only shows them.
// A line that starts with - becomes a point, and a line that ends with : becomes a small heading.
window.showNotice = (n, closed) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, d = document.createElement("dialog"), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  d.className = "news"; d.dir = "rtl"; d.lang = "ar"; d.setAttribute("aria-labelledby", "nw-t");
  let i = 0; const step = (e, by = 1) => { e.style.setProperty("--i", i); i += by; return e; };
  const top = make("div", "nw-top"); top.setAttribute("aria-hidden", "true"); top.innerHTML = `<svg viewBox="0 0 120 64" width="120" height="64"><path class="p" pathLength="1" d="M20 34l14 14 26-32"/><path class="u" pathLength="1" d="M74 48h28"/></svg>`;
  const h = make("h2"); h.id = "nw-t"; h.setAttribute("aria-label", n.title); i = 4;
  n.title.split(/\s+/).filter(Boolean).forEach((w, k) => { if (k) h.append(" "); const s = step(make("span", "", w)); s.setAttribute("aria-hidden", "true"); h.append(s); });
  const body = make("div", "nw-body"); i += 1;
  n.text.split("\n").map(x => x.trim()).filter(Boolean).forEach(x => { const point = /^[-•*]\s*/.test(x); const p = step(make("p", point ? "pt" : /[:：]$/.test(x) ? "hd" : "", x.replace(/^[-•*]\s*/, "")), 1.4); p.dir = "auto"; body.append(p); });
  const go = step(make("button", "pri", "تمام")), x = make("button", "nw-x", "✕"); x.setAttribute("aria-label", "إغلاق");
  d.append(x, top, h, body, go);
  let over = false; const done = () => { if (over) return; over = true; d.remove(); closed?.(); }, close = () => {
    if (still || !d.animate) { d.close(); return done(); }
    d.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(24px) scale(.96)" }], { duration: 180, easing: "ease-in", fill: "forwards" }); setTimeout(() => { d.close(); done(); }, 180);
  };
  go.onclick = x.onclick = close; d.addEventListener("click", e => { if (e.target === d) close(); }); d.addEventListener("close", done);
  document.body.append(d); d.showModal(); go.focus({ preventScroll: true }); d.scrollTop = 0; return d;
};
