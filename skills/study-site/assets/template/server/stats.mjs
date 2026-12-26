// Anonymous study statistics and the admin's API. Everything lives in Redis under "__ID__:".
// No names, no IP addresses: the address is only hashed, for rate limits that expire by themselves.
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { passkeys } from "./passkeys.mjs";
const P = "__ID__:", DAY = 86400, HOUR = 3600, COOKIE = "__Host-__ID__-admin";
const UUID = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/, PAGES = ["home", "start", "lecture", "quiz", "finals", "exams", "exam", "mock", "cards", "wrong", "run", "write"], DEVICES = ["phone", "tablet", "computer"], REASONS = ["answer", "wording", "display", "other"];
const sha = s => createHash("sha256").update(s).digest(), same = (a, b) => timingSafeEqual(sha(String(a)), sha(String(b)));
const riyadh = t => new Date(t + 3 * HOUR * 1000).toISOString(), dayOf = t => riyadh(t).slice(0, 10);
const pairs = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
class Bad extends Error { constructor(code, error) { super(error); this.code = code; } }

export function redis(env, fetcher = fetch) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL, token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url?.startsWith("https://") || !token) return null;
  return async (...cmds) => {
    const r = await fetcher(url.replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(cmds), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw Error("storage"); const a = await r.json(); if (a.some(x => x.error)) throw Error("storage"); return a.map(x => x.result);
  };
}
async function readBody(req) {
  let s; if (req.body !== undefined) s = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  else { s = ""; for await (const c of req) { s += c; if (s.length > 8192) break; } }
  if (Buffer.byteLength(s) > 8192) throw new Bad(413, "too_big");
  try { const v = JSON.parse(s || "{}"); if (v && typeof v === "object" && !Array.isArray(v)) return v; } catch { } throw new Bad(400, "invalid");
}
const text = (v, max, min = 1) => { const s = typeof v === "string" ? v.trim() : ""; if (s.length < min || s.length > max) throw new Bad(400, "invalid"); return s; };
const oneOf = (v, list) => { if (!list.includes(v)) throw new Bad(400, "invalid"); return v; };
const uuid = v => { if (typeof v !== "string" || !UUID.test(v)) throw new Bad(400, "invalid"); return v; };

export function statsHandler({ questions, folds: FOLD = [], env = process.env, db: fixed, now = Date.now, site = env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:4325") }) {
  const known = new Map(questions.map(q => [q.id, q.opts ? q.opts.map((_, i) => String(i)) : ["yes", "no"]]));
  return async (req, res) => {
    const send = (code, data, cache) => { res.statusCode = code; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", cache || "private, no-store"); res.end(JSON.stringify(data)); };
    try {
      const act = new URL(req.url, "https://x").searchParams.get("a"), post = req.method === "POST", t = now();
      if (!post && req.method !== "GET") throw new Bad(405, "method");
      const secret = env.STUDY_ADMIN_PASSWORD, db = fixed || redis(env);
      if (!db || typeof secret !== "string" || secret.length < 12) return send(503, { error: "not_configured", storage: !!db, password: !secret ? "missing" : secret.length < 12 ? "short" : "ok" });
      const key = sha("__ID__-session:" + secret), mac = s => createHmac("sha256", key).update(s).digest("base64url");
      // a browser always names the page that sent a POST; only this site's own pages are accepted
      if (post) { let host; try { host = new URL(req.headers.origin).host; } catch { } if (!host || host !== req.headers.host) throw new Bad(403, "origin"); }
      const who = mac("ip:" + String(req.headers["x-real-ip"] || req.socket?.remoteAddress || "")).slice(0, 24);
      const limit = async (name, max, secs, id = who) => { const k = `${P}rate:${name}:${id}`, [, n] = await db(["SET", k, "0", "NX", "EX", secs], ["INCR", k]); if (n > max) throw new Bad(429, "slow_down"); };
      const cookie = v => res.setHeader("Set-Cookie", `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${v ? 12 * HOUR : 0}`);
      const admin = () => {
        const c = String(req.headers.cookie || "").split(/;\s*/).find(x => x.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) || "", [exp, nonce, sig, more] = c.split(".");
        if (more !== undefined || !sig || !/^\d+$/.test(exp) || +exp <= t || !same(sig, mac(`${exp}.${nonce}`))) throw new Bad(401, "login");
        return nonce;
      };
      const start = () => { const p = `${t + 12 * HOUR * 1000}.${randomBytes(16).toString("hex")}`; cookie(`${p}.${mac(p)}`); }, keys = passkeys({ db, site, now });
      const notice = async () => { const n = JSON.parse((await db(["GET", P + "notice"]))[0] || "null"); return n && (!n.until || n.until > t) ? n : null; };

      // The temporary stop. Visitors only learn that the site is stopped; when and until when is for the admin.
      const paused = async () => { const p = JSON.parse((await db(["GET", P + "site-pause"]))[0] || "null"); return p && (!p.until || Date.parse(p.until) > t) ? p : null; };
      // folds: parts of the course that stay hidden until the admin shows them (course.json lists them)
      const FOLDS = Object.fromEntries(FOLD.map(id => [id, P + "fold:" + id]));
      const folds = async () => { if (!FOLD.length) return {}; const [v] = await db(["MGET", ...Object.values(FOLDS)]); return Object.fromEntries(Object.keys(FOLDS).map((k, i) => [k, v[i] === "1"])); };
      const full = p => ({ paused: !!p, since: p?.since ?? null, until: p?.until ?? null });

      if (!post) {
        if (act === "pause") return send(200, { paused: !!await paused() }, "public, max-age=0, s-maxage=15, stale-while-revalidate=15");
        if (act === "hello") return send(200, { on: true, notice: await notice(), folds: await folds() }, "public, max-age=0, s-maxage=30");
        if (act === "door") return send(200, { passkey: await keys.any() });
        if (act !== "admin") throw new Bad(404, "missing");
        admin();
        const days = Array.from({ length: 14 }, (_, i) => dayOf(t - (13 - i) * DAY * 1000)), week = days.slice(-7);
        const [, tabs, counts, inbox, w7, ...rest] = await db(["ZREMRANGEBYSCORE", P + "online", "-inf", t - 300000], ["ZRANGE", P + "online", 0, 999], ["HGETALL", P + "answers"], ["HVALS", P + "inbox"], ["PFCOUNT", ...week.map(d => `${P}visitors:${d}`)], ...days.map(d => ["PFCOUNT", `${P}visitors:${d}`]), ...days.map(d => ["HGETALL", `${P}day:${d}`]));
        const live = tabs.length ? (await db(["MGET", ...tabs.map(x => P + "tab:" + x)]))[0].filter(Boolean).map(x => x.split("|")) : [];
        return send(200, { at: t, live, week: w7, days: days.map((d, i) => ({ d, visitors: rest[i], ...pairs(rest[14 + i]) })), counts: pairs(counts), inbox: inbox.map(x => JSON.parse(x)).sort((a, b) => b.at - a.at), notice: await notice(), pause: full(await paused()), folds: await folds(), keys: await keys.list() });
      }

      const b = await readBody(req);
      if (act === "ping") {
        const tab = uuid(b.tab), visitor = uuid(b.visitor), page = oneOf(b.page, PAGES), device = oneOf(b.device, DEVICES), d = dayOf(t);
        await limit("ping", 400, 600);
        const cmds = [["ZADD", P + "online", t, tab], ["SET", P + "tab:" + tab, page + "|" + device, "EX", 300]];
        if (b.open === true) cmds.push(["PFADD", `${P}visitors:${d}`, visitor], ["EXPIRE", `${P}visitors:${d}`, 40 * DAY], ["HINCRBY", `${P}day:${d}`, "page:" + page, 1], ["HINCRBY", `${P}day:${d}`, "hour:" + riyadh(t).slice(11, 13), 1], ["EXPIRE", `${P}day:${d}`, 40 * DAY]);
        await db(...cmds); return send(200, { ok: true });
      }
      if (act === "answer") {
        const id = uuid(b.id), q = String(b.q); oneOf(String(b.c), known.get(q) || []); await limit("answer", 120, 60);
        const [first] = await db(["SET", P + "seen:" + id, "1", "NX", "EX", DAY]), d = dayOf(t);
        if (first) await db(["HINCRBY", P + "answers", `${q}:${b.c}`, 1], ["HINCRBY", `${P}day:${d}`, "answers", 1], ["EXPIRE", `${P}day:${d}`, 40 * DAY]);
        return send(200, { ok: true });
      }
      if (act === "note") {
        const item = { id: uuid(b.id), at: t }; if (b.q !== undefined) { if (!known.has(b.q)) throw new Bad(400, "invalid"); item.q = b.q; item.reason = oneOf(b.reason, REASONS); item.text = text(b.text ?? "", 600, 0); } else item.text = text(b.text, 600);
        await limit("note", 6, 600); if ((await db(["HLEN", P + "inbox"]))[0] >= 300) throw new Bad(429, "full");
        await db(["HSETNX", P + "inbox", item.id, JSON.stringify(item)]); return send(200, { ok: true });
      }
      if (act === "login") {
        await limit("login", 6, 600); await limit("login-all", 60, 600, "all");
        if (typeof b.password !== "string" || !same(b.password, secret)) throw new Bad(401, "password");
        start(); return send(200, { ok: true });
      }
      if (act === "key-ask") { await limit("key", 40, 600); return send(200, await keys.startLogin()); }
      if (act === "key-login") { await limit("key", 40, 600); if (!await keys.finishLogin(uuid(b.id), b.response)) throw new Bad(401, "passkey"); start(); return send(200, { ok: true }); }
      if (act === "logout") { cookie(""); return send(200, { ok: true }); }
      const session = admin();
      if (act === "key-new") { const o = await keys.startAdd(session); if (!o) throw new Bad(409, "too_many"); return send(200, o); }
      if (act === "key-add") { if (!await keys.finishAdd(session, uuid(b.id), b.response, text(b.label, 40))) throw new Bad(400, "passkey"); return send(200, { ok: true }); }
      if (act === "key-remove") { await keys.remove(text(b.id, 1400)); return send(200, { ok: true }); }
      if (act === "done") { await db(["HDEL", P + "inbox", uuid(b.id)]); return send(200, { ok: true }); }
      if (act === "pause") {
        if (b.action === "resume") { await db(["DEL", P + "site-pause"]); return send(200, full(null)); }
        const s = b.durationSeconds ?? null; if (b.action !== "pause" || (s !== null && !(Number.isInteger(s) && s >= 60 && s <= 30 * DAY))) throw new Bad(400, "invalid");
        const p = { since: new Date(t).toISOString(), until: s === null ? null : new Date(t + s * 1000).toISOString() };
        await db(["SET", P + "site-pause", JSON.stringify(p), ...(s === null ? [] : ["EX", s])]); return send(200, full(p));
      }
      if (act === "fold") {
        const k = FOLDS[oneOf(b.name, Object.keys(FOLDS))]; if (typeof b.show !== "boolean") throw new Bad(400, "invalid");
        await db(b.show ? ["SET", k, "1"] : ["DEL", k]); return send(200, { folds: await folds() });
      }
      if (act === "notice") {
        if (b.remove === true) { await db(["DEL", P + "notice"]); return send(200, { ok: true }); }
        const hours = b.hours; if (hours !== null && !(Number.isInteger(hours) && hours > 0 && hours <= 2160)) throw new Bad(400, "invalid");
        const n = { id: randomUUID(), title: text(b.title, 80), text: text(b.text, 1500), at: t, until: hours ? t + hours * HOUR * 1000 : null }; await db(["SET", P + "notice", JSON.stringify(n)]); return send(200, { notice: n });
      }
      throw new Bad(404, "missing");
    } catch (e) { if (e instanceof Bad) return send(e.code, { error: e.message }); console.warn("STUDY_STATS storage_or_runtime"); send(503, { error: "unavailable" }); }
  };
}
