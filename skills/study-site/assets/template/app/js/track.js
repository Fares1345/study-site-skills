// Anonymous visits and answers, question reports, notes and the admin's notice.
// Works only on the published site; anywhere else (or before the admin is set up) it stays silent and hidden.
(() => {
  const PAGES = ["home", "start", "quiz", "finals", "exams", "exam", "mock", "cards", "wrong", "run", "write"];
  window.track = { answer() { } };
  if (!/(^|\.)vercel\.app$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || !crypto.randomUUID) return;
  const id = () => crypto.randomUUID(), read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
  const post = (a, b) => fetch("api/stats?a=" + a, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b), keepalive: true });
  const stack = document.createElement("div"); stack.className = "tk-stack"; stack.dir = "rtl"; document.body.append(stack);
  const el = (html, cls) => { const d = document.createElement("div"); d.className = cls; d.dir = "rtl"; d.lang = "ar"; d.innerHTML = html; stack.append(d); return d; };
  const tab = id(), device = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "tablet" : /Mobi|iPhone|Android/i.test(navigator.userAgent) ? "phone" : "computer";
  let visitor = read("__ID__-visitor"); if (!visitor) write("__ID__-visitor", visitor = id());
  let ok = read("__ID__-notice") === "1", on = false;
  const page = () => { const h = location.hash.slice(1).split("-")[0] || "home"; return h === "l" ? "lecture" : PAGES.includes(h) ? h : "home"; };
  const ping = open => { if (on && ok && document.visibilityState === "visible") post("ping", { tab, visitor, page: page(), device, open }).catch(() => { }); };
  window.track.answer = (q, c) => { if (on && ok) post("answer", { id: id(), q, c }).catch(() => { }); };

  // one small dialog for notes and question reports
  const dlg = document.createElement("dialog"); dlg.className = "tk-dlg"; dlg.dir = "rtl"; dlg.lang = "ar"; dlg.setAttribute("aria-labelledby", "tk-title");
  function ask(q) {
    const key = id(); dlg.innerHTML = `<form><h2 id="tk-title">${q ? "بلاغ عن السؤال" : "أرسل ملاحظة"}</h2>${q ? `<label>وش المشكلة؟<select name="reason"><option value="answer">الإجابة غلط</option><option value="wording">الصياغة مو واضحة</option><option value="display">مشكلة في العرض</option><option value="other">شيء ثاني</option></select></label>` : ""}<label>${q ? "تفاصيل (اختياري)" : "ملاحظتك"}<textarea name="text" rows="4" maxlength="600" ${q ? "" : "required"}></textarea></label><p class="nil">يوصل بدون اسمك.</p><p role="status"></p><div class="row"><button class="pri" type="submit">إرسال</button><button type="button" value="x">إغلاق</button></div></form>`;
    const f = dlg.firstChild, say = f.querySelector("[role=status]"), go = f.querySelector(".pri"); f.querySelector("[value=x]").onclick = () => dlg.close();
    f.onsubmit = async e => { e.preventDefault(); go.disabled = true; say.textContent = "جارٍ الإرسال…"; try { const r = await post("note", { id: key, text: f.text.value, ...(q ? { q, reason: f.reason.value } : {}) }); if (r.ok) { say.textContent = "وصلت، شكرًا لك."; go.remove(); return; } say.textContent = r.status === 429 ? "أرسلت كثير. جرّب بعد شوي." : "ما انرسلت. جرّب مرة ثانية."; } catch { say.textContent = "ما انرسلت. تأكد من النت وجرّب مرة ثانية."; } go.disabled = false; };
    dlg.showModal();
  }
  document.addEventListener("click", e => { const b = e.target.closest?.("[data-report]"); if (b) { e.stopPropagation(); ask(b.dataset.report); } }, true);

  // the admin's announcement: once for each student, on the start pages only, never over a question or while the site is stopped
  const show = n => {
    if (!n || read("__ID__-seen") === n.id) return;
    const free = () => ["", "#home", "#start"].includes(location.hash) && !document.hidden && !document.documentElement.hasAttribute("data-site-paused") && !document.querySelector("dialog[open]") && document.querySelector("#main:not(:has(.load))");
    const wait = setInterval(() => { if (!free()) return; clearInterval(wait); showNotice(n, () => write("__ID__-seen", n.id)); }, 700);
  };
  fetch("api/stats?a=hello").then(r => r.ok ? r.json() : null).then(r => {
    if (!r?.on) return; on = true; window.setFolds?.(r); document.documentElement.classList.add("live"); document.body.append(dlg);
    const b = document.createElement("button"); b.className = "tk-open"; b.textContent = "أرسل ملاحظة"; b.onclick = () => ask(); document.querySelector("#nav").append(b);
    show(r.notice);
    if (!ok) { const d = el(`<p>نحسب عدد الزيارات والإجابات بدون أسماء، عشان نعرف أي سؤال يحتاج شرح.</p><button>تمام</button>`, "tk-note"); d.lastChild.onclick = () => { ok = true; write("__ID__-notice", "1"); d.remove(); ping(true); }; }
    ping(true); addEventListener("hashchange", () => ping(true)); setInterval(ping, 120000, false);
  }).catch(() => { });
})();
