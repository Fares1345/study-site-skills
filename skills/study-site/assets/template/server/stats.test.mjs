import test from "node:test"; import assert from "node:assert/strict"; import { randomUUID as id } from "node:crypto";
import { statsHandler } from "./stats.mjs"; import { memory } from "./dev.mjs";
const questions = [{ id: "2-1", opts: ["a", "b"] }, { id: "A3.1" }], pw = "a-local-test-value";
const make = (env = { STUDY_ADMIN_PASSWORD: pw }, db = memory()) => { const h = statsHandler({ questions, folds: ["late", "files"], site: "https://study.example.com", env, db }); return async (a, body, { cookie, origin = "https://s.test", ip = "1.1.1.1" } = {}) => { const out = { headers: {} }; await h({ url: "/api/stats?a=" + a, method: body ? "POST" : "GET", body, headers: { host: "s.test", origin, cookie, "x-real-ip": ip } }, { set statusCode(c) { out.code = c; }, setHeader: (k, v) => out.headers[k] = v, end: s => out.data = JSON.parse(s) }); return out; }; };
const login = async c => (await c("login", { password: pw })).headers["Set-Cookie"].split(";")[0];
test("closed without a password or storage", async () => { for (const env of [{}, { STUDY_ADMIN_PASSWORD: "short" }]) assert.equal((await make(env)("admin")).code, 503); assert.equal((await make({ STUDY_ADMIN_PASSWORD: pw }, null)("hello")).code, 503); });
test("admin needs a real session", async () => { const c = make(), k = await login(c); assert.equal((await c("admin")).code, 401); assert.equal((await c("admin", null, { cookie: k.slice(0, -2) + "xx" })).code, 401); const [n, v] = k.split("="), p = v.split("."); assert.equal((await c("admin", null, { cookie: `${n}=${+p[0] + 9e9}.${p[1]}.${p[2]}` })).code, 401); for (const a of ["done", "notice"]) assert.equal((await c(a, { id: id(), remove: true })).code, 401); assert.equal((await c("admin", null, { cookie: k })).code, 200); });
test("wrong passwords run out of tries", async () => { const c = make(); for (let i = 0; i < 6; i++) assert.equal((await c("login", { password: "no" })).code, 401); assert.equal((await c("login", { password: pw })).code, 429); assert.equal((await c("login", { password: pw }, { ip: "2.2.2.2" })).code, 200); });
test("other sites cannot post", async () => { const c = make(); assert.equal((await c("login", { password: pw }, { origin: "https://evil.test" })).code, 403); assert.equal((await c("answer", { id: id(), q: "2-1", c: 0 }, { origin: undefined })).code, 200); assert.equal((await c("answer", { id: id(), q: "2-1", c: 0 }, { origin: "null" })).code, 403); });
test("answers count once and must exist", async () => { const c = make(), one = { id: id(), q: "2-1", c: 1 }; await c("answer", one); await c("answer", one); await c("answer", { id: id(), q: "A3.1", c: "yes" }); for (const b of [{ ...one, c: 5 }, { ...one, q: "zz" }, { ...one, id: "x" }, { ...one, q: "__proto__" }]) assert.equal((await c("answer", b)).code, 400); const r = await c("admin", null, { cookie: await login(c) }); assert.deepEqual(r.data.counts, { "2-1:1": "1", "A3.1:yes": "1" }); assert.equal(r.data.days.at(-1).answers, "2"); });
test("visits, notes and the notice", async () => { const c = make(), cookie = await login(c), v = id(), tab = id(); await c("ping", { tab, visitor: v, page: "quiz", device: "phone", open: true }); await c("ping", { tab: id(), visitor: v, page: "home", device: "phone", open: true }); const n = id(); await c("note", { id: n, text: "مرحبا" }); await c("note", { id: id(), q: "2-1", reason: "answer", text: "" }); assert.equal((await c("note", { id: id(), text: "x".repeat(601) })).code, 400); let r = (await c("admin", null, { cookie })).data; assert.equal(r.live.length, 2); assert.equal(r.week, 1); assert.equal(r.inbox.length, 2); assert.ok(!JSON.stringify(r).includes("1.1.1.1")); await c("done", { id: n }, { cookie }); await c("notice", { title: "t", text: "x", hours: 2 }, { cookie }); r = (await c("admin", null, { cookie })).data; assert.equal(r.inbox.length, 1); assert.equal((await c("hello")).data.notice.title, "t"); await c("notice", { remove: true }, { cookie }); assert.equal((await c("hello")).data.notice, null); });
// a small software authenticator, so the real verification code runs
import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
const site = "https://study.example.com", u64 = b => Buffer.from(b).toString("base64url"), sha = b => createHash("sha256").update(b).digest();
const head = (major, n) => n < 24 ? Buffer.from([major << 5 | n]) : n < 256 ? Buffer.from([major << 5 | 24, n]) : Buffer.from([major << 5 | 25, n >> 8, n & 255]);
const str = s => Buffer.concat([head(3, s.length), Buffer.from(s)]), bin = b => Buffer.concat([head(2, b.length), b]);
function device() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" }), j = publicKey.export({ format: "jwk" }), id = randomBytes(16);
  const cose = Buffer.concat([Buffer.from([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21]), bin(Buffer.from(j.x, "base64url")), Buffer.from([0x22]), bin(Buffer.from(j.y, "base64url"))]);
  const auth = (flags, rp) => Buffer.concat([sha(rp), Buffer.from([flags, 0, 0, 0, 0])]), client = (type, challenge, origin) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false })), base = { id: u64(id), rawId: u64(id), type: "public-key", clientExtensionResults: {} };
  return {
    add(o, { origin = site, flags = 0x45 } = {}) { const a = Buffer.concat([auth(flags, new URL(site).hostname), Buffer.alloc(16), Buffer.from([0, 16]), id, cose]); return { ...base, response: { clientDataJSON: u64(client("webauthn.create", o.challenge, origin)), attestationObject: u64(Buffer.concat([Buffer.from([0xa3]), str("fmt"), str("none"), str("attStmt"), Buffer.from([0xa0]), str("authData"), bin(a)])), transports: ["internal"] } }; },
    login(o, { origin = site, flags = 5 } = {}) { const a = auth(flags, new URL(site).hostname), c = client("webauthn.get", o.challenge, origin); return { ...base, response: { clientDataJSON: u64(c), authenticatorData: u64(a), signature: u64(createSign("SHA256").update(Buffer.concat([a, sha(c)])).sign(privateKey)) } }; }
  };
}
test("Face ID: add, sign in, remove", async () => {
  const c = make(), cookie = await login(c), me = device(), thief = device(), as = { cookie };
  for (const a of ["key-new", "key-add", "key-remove"]) assert.equal((await c(a, { id: id() })).code, 401);
  assert.equal((await c("door")).data.passkey, false);
  let q = (await c("key-new", {}, as)).data; assert.equal((await c("key-add", { id: q.id, label: "x", response: me.add(q.options, { origin: "https://evil.test" }) }, as)).code, 400);
  q = (await c("key-new", {}, as)).data; assert.equal((await c("key-add", { id: q.id, label: "x", response: me.add(q.options, { flags: 0x41 }) }, as)).code, 400);
  q = (await c("key-new", {}, as)).data; const good = { id: q.id, label: "iPhone", response: me.add(q.options) };
  assert.equal((await c("key-add", good, { cookie: await login(c) })).code, 400); q = (await c("key-new", {}, as)).data; assert.equal((await c("key-add", { id: q.id, label: "iPhone", response: me.add(q.options) }, as)).code, 200);
  assert.equal((await c("door")).data.passkey, true);
  const enter = async (d, opt) => { const k = (await c("key-ask", {})).data; return [k, await c("key-login", { id: k.id, response: d.login(k.options, opt) })]; };
  assert.equal((await enter(thief))[1].code, 401); assert.equal((await enter(me, { origin: "https://evil.test" }))[1].code, 401); assert.equal((await enter(me, { flags: 1 }))[1].code, 401);
  const [k, ok] = await enter(me); assert.equal(ok.code, 200); const key = ok.headers["Set-Cookie"].split(";")[0]; assert.equal((await c("login", { password: "no" })).code, 401);
  assert.equal((await c("key-login", { id: k.id, response: me.login(k.options) })).code, 401, "a used challenge is dead");
  const keys = (await c("admin", null, { cookie: key })).data.keys; assert.equal(keys.length, 1); assert.equal(keys[0].label, "iPhone"); assert.ok(!("key" in keys[0]));
  await c("key-remove", { id: keys[0].id }, { cookie: key }); assert.equal((await enter(me))[1].code, 401);
});
test("the site stops and comes back", async () => {
  let t = Date.parse("2026-01-01T00:00:00Z"); const h = statsHandler({ questions, folds: ["late", "files"], site: "https://study.example.com", env: { STUDY_ADMIN_PASSWORD: pw }, db: memory(), now: () => t });
  const c = async (a, body, cookie, origin = "https://s.test") => { const out = { headers: {} }; await h({ url: "/api/stats?a=" + a, method: body ? "POST" : "GET", body, headers: { host: "s.test", origin, cookie, "x-real-ip": "1.1.1.1" } }, { set statusCode(x) { out.code = x; }, setHeader: (k, v) => out.headers[k] = v, end: s => out.data = JSON.parse(s) }); return out; };
  assert.deepEqual((await c("pause")).data, { paused: false });
  assert.equal((await c("pause", { action: "pause" })).code, 401); assert.equal((await c("pause")).data.paused, false);
  const k = (await c("login", { password: pw })).headers["Set-Cookie"].split(";")[0];
  assert.equal((await c("pause", { action: "pause" }, k, "https://evil.test")).code, 403);
  for (const b of [{}, { action: "x" }, { action: "pause", durationSeconds: 59 }, { action: "pause", durationSeconds: 90.5 }, { action: "pause", durationSeconds: "60" }, { action: "pause", durationSeconds: 30 * 86400 + 1 }]) assert.equal((await c("pause", b, k)).code, 400);
  let r = await c("pause", { action: "pause", durationSeconds: 600 }, k); assert.equal(r.data.until, "2026-01-01T00:10:00.000Z");
  r = await c("pause"); assert.deepEqual(r.data, { paused: true }, "visitors learn nothing else"); assert.match(r.headers["Cache-Control"], /s-maxage=15/);
  assert.equal((await c("admin", null, k)).data.pause.paused, true); t += 601000; assert.equal((await c("pause")).data.paused, false, "back by itself");
  await c("pause", { action: "pause", durationSeconds: null }, k); t += 20 * 3600000 / 2; assert.equal((await c("pause")).data.paused, true); assert.equal((await c("pause", { action: "resume" }, k)).data.paused, false); assert.equal((await c("pause")).data.paused, false);
});
test("folds are hidden until the admin shows them, each on its own", async () => {
  const c = make(), cookie = await login(c), now = async () => { const { late, files } = (await c("hello")).data.folds; return [late, files]; };
  assert.deepEqual(await now(), [false, false]); assert.equal((await c("fold", { name: "late", show: true })).code, 401); assert.deepEqual(await now(), [false, false]);
  for (const b of [{}, { name: "late", show: 1 }, { name: "x", show: true }, { name: "__proto__", show: true }]) assert.equal((await c("fold", b, { cookie })).code, 400);
  await c("fold", { name: "files", show: true }, { cookie }); assert.deepEqual(await now(), [false, true]); assert.equal((await c("admin", null, { cookie })).data.folds.files, true);
  await c("fold", { name: "late", show: true }, { cookie }); await c("fold", { name: "files", show: false }, { cookie }); assert.deepEqual(await now(), [true, false]);
});
