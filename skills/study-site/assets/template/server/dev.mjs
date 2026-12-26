// Local preview: the site, the API and an in-memory stand-in for Redis. Never deployed.
import { createServer } from "node:http"; import { readFile } from "node:fs/promises"; import { join, normalize, extname } from "node:path"; import { randomBytes } from "node:crypto";
import { statsHandler } from "./stats.mjs";
export function memory() {
  const m = new Map(), h = k => m.get(k) || m.set(k, new Map()).get(k);
  const f = { SET(k, v, ...o) { if (o.includes("NX") && m.has(k)) return null; m.set(k, v); return "OK"; }, GET: k => m.get(k) ?? null, DEL: k => +m.delete(k), INCR(k) { const n = +(m.get(k) || 0) + 1; m.set(k, String(n)); return n; }, EXPIRE: () => 1, MGET: (...k) => k.map(x => m.get(x) ?? null),
    HINCRBY(k, a, n) { const x = +(h(k).get(a) || 0) + n; h(k).set(a, String(x)); return x; }, HGETALL: k => [...h(k)].flat(), HVALS: k => [...h(k).values()], GETDEL(k) { const v = m.get(k) ?? null; m.delete(k); return v; }, HGET: (k, a) => h(k).get(a) ?? null, HSET: (k, a, v) => { h(k).set(a, v); return 1; }, HLEN: k => h(k).size, HDEL: (k, a) => +h(k).delete(a), HSETNX(k, a, v) { if (h(k).has(a)) return 0; h(k).set(a, v); return 1; },
    ZADD: (k, s, v) => { h(k).set(v, s); return 1; }, ZRANGE: k => [...h(k).keys()], ZREMRANGEBYSCORE(k, _, x) { for (const [v, s] of h(k)) if (s <= x) h(k).delete(v); return 0; }, PFADD: (k, v) => { h(k).set(v, 1); return 1; }, PFCOUNT: (...k) => new Set(k.flatMap(x => [...h(x).keys()])).size };
  return async (...c) => c.map(([n, ...a]) => { if (!f[n]) throw Error(n); return f[n](...a); });
}
if (process.argv[1]?.endsWith("dev.mjs")) {
  const root = join(import.meta.dirname, "../app"), data = async f => JSON.parse(await readFile(join(root, "data", f), "utf8")), { questions } = await data("content.json"), { folds = [] } = await data("course.json");
  const port = +process.argv[2] || 4325, password = process.env.STUDY_ADMIN_PASSWORD || randomBytes(12).toString("hex"), api = statsHandler({ questions, folds: folds.map(f => f.id), site: "http://localhost:" + port, db: memory(), env: { STUDY_ADMIN_PASSWORD: password } });
  const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".py": "text/plain; charset=utf-8", ".pdf": "application/pdf" };
  createServer(async (q, r) => { const p = new URL(q.url, "http://x").pathname; if (p === "/api/stats") return api(q, r); const f = normalize(join(root, p === "/" ? "index.html" : p === "/admin" ? "admin.html" : p)); if (!f.startsWith(root)) return r.writeHead(403).end(); try { const d = await readFile(f); r.writeHead(200, { "Content-Type": T[extname(f)] || "application/octet-stream" }).end(d); } catch { r.writeHead(404).end(); } }).listen(port, "127.0.0.1", () => console.log("http://localhost:" + port + "  local test password: " + password));
}
