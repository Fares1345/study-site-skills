// Passkeys (Face ID, Touch ID, Windows Hello) for the admin. Only a signed-in admin can add or remove one.
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { randomUUID } from "node:crypto";
const KEYS = "__ID__:passkeys", asked = id => "__ID__:challenge:" + id;
export function passkeys({ db, site, now }) {
  const rpID = new URL(site).hostname, all = async () => { const [a] = await db(["HVALS", KEYS]); return a.map(x => JSON.parse(x)); };
  // every challenge works once, for one purpose, for five minutes
  const ask = async (kind, challenge) => { const id = randomUUID(); await db(["SET", asked(id), JSON.stringify({ kind, challenge }), "EX", 300]); return id; };
  const take = async (kind, id) => { const [v] = await db(["GETDEL", asked(id)]), c = v && JSON.parse(v); return c?.kind === kind ? c.challenge : null; };
  const save = k => db(["HSET", KEYS, k.id, JSON.stringify(k)]);
  return {
    async any() { return (await db(["HLEN", KEYS]))[0] > 0; },
    async list() { return (await all()).map(({ id, label, at, used }) => ({ id, label, at, used })).sort((a, b) => a.at - b.at); },
    remove: id => db(["HDEL", KEYS, id]),
    async startAdd(session) {
      const have = await all(); if (have.length >= 10) return null;
      const options = await generateRegistrationOptions({ rpName: "__CODE__", rpID, userName: "__ID__-admin", userDisplayName: "__CODE__ admin", userID: new TextEncoder().encode("__ID__-admin"), attestationType: "none", excludeCredentials: have.map(k => ({ id: k.id, transports: k.transports })), authenticatorSelection: { residentKey: "required", userVerification: "required" } });
      return { id: await ask("add:" + session, options.challenge), options };
    },
    async finishAdd(session, id, response, label) {
      const challenge = await take("add:" + session, id); if (!challenge) return false;
      try {
        const { verified, registrationInfo: r } = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: site, expectedRPID: rpID, requireUserVerification: true }); if (!verified) return false;
        const c = r.credential; await save({ id: c.id, key: Buffer.from(c.publicKey).toString("base64url"), counter: c.counter, transports: c.transports || [], label, at: now(), used: null }); return true;
      } catch { return false; }
    },
    async startLogin() { const options = await generateAuthenticationOptions({ rpID, userVerification: "required" }); return { id: await ask("login", options.challenge), options }; },
    async finishLogin(id, response) {
      const challenge = await take("login", id), key = typeof response?.id === "string" && response.id.length < 1400 ? JSON.parse((await db(["HGET", KEYS, response.id]))[0] || "null") : null; if (!challenge || !key) return false;
      let r; try { r = await verifyAuthenticationResponse({ response, expectedChallenge: challenge, expectedOrigin: site, expectedRPID: rpID, requireUserVerification: true, credential: { id: key.id, publicKey: new Uint8Array(Buffer.from(key.key, "base64url")), counter: key.counter, transports: key.transports } }); } catch { return false; }
      if (!r.verified) return false; await save({ ...key, counter: r.authenticationInfo.newCounter, used: now() }); return true;
    }
  };
}
