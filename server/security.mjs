import crypto from "node:crypto";

export function httpErr(status, code, retryAfter) {
  const e = new Error(code);
  e.status = status;
  e.code = code;
  e.retryAfter = retryAfter;
  return e;
}

export const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export function safeEqual(a, b) {
  const h = (s) => crypto.createHash("sha256").update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

export function createLimiter({ windowMs, max }) {
  const hits = new Map();
  const gc = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  }, windowMs);
  gc.unref();
  const prune = (k) => {
    const now = Date.now(), a = (hits.get(k) || []).filter((t) => now - t < windowMs);
    if (hits.size > 10000 && !hits.has(k)) hits.clear();
    hits.set(k, a);
    return a;
  };
  const wait = (a) => Math.max(1, Math.ceil((a[0] + windowMs - Date.now()) / 1000));
  return {
    peek(k) {
      const a = prune(k);
      return a.length < max ? { ok: true, retryAfter: 0 } : { ok: false, retryAfter: wait(a) };
    },
    hit(k) {
      const a = prune(k);
      if (a.length >= max) return { ok: false, retryAfter: wait(a) };
      a.push(Date.now());
      return { ok: true, retryAfter: 0 };
    },
  };
}

export function clientIp(req, trustProxy) {
  if (trustProxy) {
    const x = req.headers["x-forwarded-for"];
    if (typeof x === "string" && x) return x.split(",").pop().trim();
  }
  return req.socket.remoteAddress || "unknown";
}

export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const len = Number(req.headers["content-length"]);
    if (len > limit) {
      req.resume();
      return reject(httpErr(413, "too_large"));
    }
    const chunks = [];
    let n = 0, done = false;
    req.on("data", (c) => {
      if (done) return;
      n += c.length;
      if (n > limit) {
        done = true;
        chunks.length = 0;
        reject(httpErr(413, "too_large"));
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!done) resolve(Buffer.concat(chunks));
    });
    req.on("error", () => {
      if (!done) reject(httpErr(400, "bad_request"));
    });
  });
}

export async function readLimited(res, max) {
  const reader = res.body.getReader(), chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) {
      await reader.cancel();
      throw httpErr(502, "upstream_too_large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
