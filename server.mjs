#!/usr/bin/env node
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  clientIp,
  createLimiter,
  httpErr,
  readBody,
  safeEqual,
  SECURITY_HEADERS,
} from "./server/security.mjs";
import { createUpstream, PLAN_LIMITS } from "./server/azlabs.mjs";
import { twiml, verifyTwilio } from "./server/twilio.mjs";
import { askOllama } from "./server/ollama.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(ROOT, "public");
await import(pathToFileURL(path.join(PUB, "core.js")).href);
await import(pathToFileURL(path.join(PUB, "data.js")).href);
const Core = globalThis.GroceryCore, BASE = Core.loadSamples(globalThis.SAMPLES);
const manifest = JSON.parse(await readFile(path.join(PUB, "manifest.json"), "utf8"));
const slug = process.argv[2];
if (!manifest.some((s) => s.slug === slug)) {
  console.error("Usage: node server.mjs <slug>\n  " + manifest.map((s) => s.slug).join("\n  "));
  process.exit(1);
}

const env = process.env;
const feat = {
  "whatsapp-assistant": { compare: 1, barcode: 1, webhook: 1 },
  "barcode-scanner": { barcode: 1 },
  "meal-planner": { compare: 1, ollama: 1 },
}[slug] || { compare: 1 };
const plan = (env.AZLABS_PLAN || "free").toLowerCase();
if (!Object.hasOwn(PLAN_LIMITS, plan)) {
  console.error("AZLABS_PLAN must be free, starter or pro");
  process.exit(1);
}
const apiKey = env.AZLABS_API_KEY || "",
  password = env.GROCERY_STARTER_PASSWORD || "",
  trust = env.TRUST_PROXY === "1";
const authReason = !/^[!-~]{12,200}$/.test(password)
  ? "Set a separate app password on the server to enable live requests."
  : null;
const liveReason = authReason || (!apiKey ? "AZLABS_API_KEY is not set on the server." : null);
const upstream = apiKey
  ? createUpstream({
    apiKey,
    plan,
    dailyLimit: env.LIVE_DAILY_LIMIT ? Number(env.LIVE_DAILY_LIMIT) : undefined,
    monthlyLimit: env.LIVE_MONTHLY_LIMIT ? Number(env.LIVE_MONTHLY_LIMIT) : undefined,
  })
  : null;

const WEBHOOK_PATH = "/webhooks/twilio/whatsapp";
const tw = { token: env.TWILIO_AUTH_TOKEN || "", url: env.TWILIO_WEBHOOK_URL || "" };
let twOk = false;
try {
  const u = new URL(tw.url);
  twOk = !!tw.token && u.protocol === "https:" && u.pathname === WEBHOOK_PATH && !u.username && !u.password &&
    !u.search && !u.hash;
} catch (e) {
  twOk = false;
}
const waLive = env.WHATSAPP_LIVE === "1" && !!upstream && !authReason;
if (feat.webhook && env.WHATSAPP_LIVE === "1" && (!waLive || !twOk)) {
  throw new Error(
    "Live WhatsApp needs the API key, app password and a signed HTTPS webhook without query parameters.",
  );
}
const ollamaOn = !!feat.ollama && env.OLLAMA_ENABLED === "1" && !!env.OLLAMA_MODEL && !authReason;
const ollamaUrl = env.OLLAMA_URL || "http://127.0.0.1:11434";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};
const indexHtml = (await readFile(path.join(PUB, "index.html"), "utf8")).replace(
  '<meta name="gs-mode" content="static">',
  '<meta name="gs-mode" content="server">',
);
if (!indexHtml.includes('content="server"')) throw new Error("index.html is missing the gs-mode meta tag");

const globalLim = createLimiter({ windowMs: 60000, max: 300 }),
  liveLim = createLimiter({ windowMs: 60000, max: 10 });
const failLim = createLimiter({ windowMs: 15 * 60000, max: 5 }),
  hookIpLim = createLimiter({ windowMs: 60000, max: 60 }),
  hookFromLim = createLimiter({ windowMs: 60000, max: 15 });

function send(res, status, body, type = "application/json; charset=utf-8", extra = {}) {
  const buf = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(
    status,
    Object.assign({}, SECURITY_HEADERS, { "Content-Type": type, "Cache-Control": "no-store" }, extra),
  );
  res.end(buf);
}
function authenticate(req) {
  if (authReason) throw httpErr(503, "live_disabled");
  const ip = clientIp(req, trust), f = failLim.peek(ip);
  if (!f.ok) throw httpErr(429, "too_many_attempts", f.retryAfter);
  const given = req.headers["x-starter-password"];
  if (typeof given !== "string" || given.length > 200 || !safeEqual(given, password)) {
    failLim.hit(ip);
    throw httpErr(401, "unauthorized");
  }
  const l = liveLim.hit(ip);
  if (!l.ok) throw httpErr(429, "rate_limited", l.retryAfter);
}
function guardLive(req) {
  if (liveReason) throw httpErr(503, "live_disabled");
  authenticate(req);
}
const need = (ok) => {
  if (!ok) throw httpErr(404, "not_found");
};

async function whatsappReply(text) {
  const cmd = Core.parseCommand(text);
  if (cmd.type === "help" || cmd.type === "empty") return Core.buildReply(cmd, {});
  if (cmd.type === "barcode" && !Core.checkGtin(cmd.arg).valid) return Core.buildReply(cmd, { matches: [] });
  if (!waLive) {
    const matches = cmd.type === "barcode"
      ? BASE.filter((m) => m.barcode === cmd.arg)
      : Core.searchData(BASE, cmd.arg);
    return Core.buildReply(cmd, { matches, source: "sample", asOf: Core.SNAPSHOT.date });
  }
  try {
    const raw = cmd.type === "barcode" ? await upstream.barcode(cmd.arg) : await upstream.compare(cmd.arg);
    const n = Core.normalizeCompare(raw);
    return Core.buildReply(cmd, { ...n, source: "live", asOf: n.fetchedAt });
  } catch (e) {
    return e.status === 404
      ? "No live match found. Try a shorter name."
      : "Live prices are unavailable right now. Please try again later.";
  }
}

async function route(req, res) {
  const url = new URL(req.url, "http://localhost"), p = url.pathname, ip = clientIp(req, trust);
  const g = globalLim.hit(ip);
  if (!g.ok) throw httpErr(429, "rate_limited", g.retryAfter);

  if (p === "/api/config" && req.method === "GET") {
    return send(res, 200, {
      app: slug,
      live: !liveReason,
      liveReason,
      plan,
      country: "ZA",
      area: "western-cape",
      features: feat,
      ollama: { enabled: ollamaOn, model: ollamaOn ? env.OLLAMA_MODEL : null },
      webhook: feat.webhook ? { path: WEBHOOK_PATH, configured: twOk, live: waLive } : null,
    });
  }
  if (p === "/api/compare" && req.method === "GET") {
    need(feat.compare);
    guardLive(req);
    const q = Core.cleanQuery(url.searchParams.get("q"));
    if (!q) throw httpErr(400, "bad_query");
    const raw = await upstream.compare(q);
    let n;
    try {
      n = Core.normalizeCompare(raw);
    } catch (e) {
      throw httpErr(502, "bad_upstream");
    }
    return send(res, 200, Core.toWire(n));
  }
  if (p.startsWith("/api/barcode/") && req.method === "GET") {
    need(feat.barcode);
    guardLive(req);
    const g1 = Core.checkGtin(p.slice("/api/barcode/".length));
    if (!g1.valid) {
      const e = httpErr(422, "invalid_barcode");
      e.reason = g1.reason;
      throw e;
    }
    const raw = await upstream.barcode(g1.digits);
    let n;
    try {
      n = Core.normalizeCompare(raw);
    } catch (e) {
      throw httpErr(502, "bad_upstream");
    }
    return send(res, 200, Core.toWire(n));
  }
  if (p === "/api/meal-plan/ai" && req.method === "POST") {
    need(feat.ollama && ollamaOn);
    authenticate(req);
    let b;
    try {
      b = JSON.parse((await readBody(req, 8192)).toString("utf8"));
    } catch (e) {
      if (e.status) throw e;
      throw httpErr(400, "bad_json");
    }
    const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (
      !b || !int(b.budgetCents, 1, 1e8) || !int(b.servings, 1, 20) || !Array.isArray(b.candidates) ||
      !b.candidates.length || b.candidates.length > 12
    ) throw httpErr(400, "bad_request");
    const cands = b.candidates.map((c) => {
      const r = c && Core.RECIPES.find((x) => x.id === c.id);
      if (!r || !int(c.costCents, 1, Math.min(b.budgetCents, 1e7)) || !int(c.perServingCents, 1, 1e7)) {
        throw httpErr(400, "bad_candidate");
      }
      return {
        id: r.id,
        title: r.title,
        servings: r.servings,
        costCents: c.costCents,
        perServingCents: c.perServingCents,
      };
    });
    const choice = await askOllama({
      baseUrl: ollamaUrl,
      model: env.OLLAMA_MODEL,
      candidates: cands,
      budgetCents: b.budgetCents,
      servings: b.servings,
    });
    return send(res, 200, {
      source: "ollama",
      model: env.OLLAMA_MODEL,
      recipeId: choice.id,
      reason: choice.reason,
    });
  }
  if (p === WEBHOOK_PATH && req.method === "POST") {
    need(feat.webhook);
    if (!twOk) throw httpErr(503, "webhook_not_configured");
    if (url.search) throw httpErr(400, "bad_callback");
    const h1 = hookIpLim.hit(ip);
    if (!h1.ok) throw httpErr(429, "rate_limited", h1.retryAfter);
    if (!String(req.headers["content-type"] || "").startsWith("application/x-www-form-urlencoded")) {
      throw httpErr(415, "bad_content_type");
    }
    const params = new URLSearchParams((await readBody(req, 32 * 1024)).toString("utf8"));
    if (
      !verifyTwilio({ token: tw.token, url: tw.url, params, signature: req.headers["x-twilio-signature"] })
    ) throw httpErr(403, "bad_signature");
    const from = (params.get("From") || "").slice(0, 64);
    if (
      !from.startsWith("whatsapp:") || params.getAll("From").length !== 1 || params.getAll("Body").length > 1
    ) throw httpErr(400, "bad_message");
    const h2 = hookFromLim.hit(from);
    const text = h2.ok
      ? await whatsappReply((params.get("Body") || "").slice(0, 500))
      : "Too many messages. Please wait a minute and try again.";
    return send(res, 200, twiml(text), "text/xml; charset=utf-8");
  }
  if (p.startsWith("/api/") || p === WEBHOOK_PATH) throw httpErr(404, "not_found");
  if (req.method !== "GET" && req.method !== "HEAD") throw httpErr(405, "method_not_allowed");
  if (p === "/") return send(res, 302, "", "text/plain", { Location: "/index.html?app=" + slug });
  if (p === "/index.html") return send(res, 200, indexHtml, MIME[".html"], { "Cache-Control": "no-cache" });
  let rel;
  try {
    rel = decodeURIComponent(p);
  } catch (e) {
    throw httpErr(400, "bad_path");
  }
  const file = path.join(PUB, path.normalize(rel));
  if (rel.includes("\0") || !file.startsWith(PUB + path.sep) || path.basename(file).startsWith(".")) {
    throw httpErr(404, "not_found");
  }
  const type = MIME[path.extname(file)];
  if (!type) throw httpErr(404, "not_found");
  let data;
  try {
    data = await readFile(file);
  } catch (e) {
    throw httpErr(404, "not_found");
  }
  return send(res, 200, data, type, { "Cache-Control": "no-cache" });
}

const server = http.createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch (e) {
    if (e.status) {
      const body = { error: e.code };
      if (e.reason) body.reason = e.reason;
      send(
        res,
        e.status,
        body,
        undefined,
        Object.assign(
          e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {},
          e.status === 413 ? { Connection: "close" } : {},
        ),
      );
    } else {
      console.error("internal error:", e && e.name);
      if (!res.headersSent) send(res, 500, { error: "internal" });
    }
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 5000;
const port = Number(env.PORT ?? 3000), host = env.HOST || "127.0.0.1";
server.listen(port, host, () => {
  console.log('Grocery starter "' + slug + '" on http://' + host + ":" + server.address().port + "/");
  console.log(
    "Live AZ Labs requests: " +
      (liveReason ? "OFF (" + liveReason + ")" : "ON, plan " + plan + ", password required"),
  );
  if (feat.webhook) {
    console.log(
      "Twilio webhook " + WEBHOOK_PATH + ": " + (twOk
        ? "signature check configured"
        : "not configured (needs TWILIO_AUTH_TOKEN and https TWILIO_WEBHOOK_URL ending in " + WEBHOOK_PATH +
          ")") +
        "; answers from " + (waLive ? "live data" : "sample data"),
    );
  }
  if (feat.ollama) console.log("Ollama: " + (ollamaOn ? "enabled (" + env.OLLAMA_MODEL + ")" : "disabled"));
});
process.on("SIGTERM", () => server.close(() => process.exit(0)));
