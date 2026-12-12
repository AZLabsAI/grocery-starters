import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { twilioSignature } from "../server/twilio.mjs";
import { createUpstream } from "../server/azlabs.mjs";
import "../public/core.js";
import "../public/data.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const preload = ["--import", "./tests/fixtures/offline.mjs"];
const credentials = { AZLABS_API_KEY: "fixture-key", GROCERY_STARTER_PASSWORD: "fixture-only-password" };
const headers = { "x-starter-password": credentials.GROCERY_STARTER_PASSWORD };
const endpoint = "/webhooks/twilio/whatsapp";
const callback = "https://fixture.example" + endpoint;

async function start(t, slug, opts = {}) {
  const server = spawn(process.execPath, [...preload, "server.mjs", slug], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...credentials, ...opts, PORT: "0", HOST: "127.0.0.1" },
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
  });
  const [output] = await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw new Error("Starter failed to start");
    }),
  ]);
  const url = String(output).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  return (path, options) => fetch(url + path, options);
}

test("live requests require authentication, use the fixed API and redact retailer errors", async (t) => {
  const call = await start(t, "price-comparison");
  const path = "/api/compare?q=beans";
  assert.equal((await call(path)).status, 401);
  assert.equal((await call("/api/barcode/6009522310363", { headers })).status, 404);
  const response = await call(path, { headers });
  assert.equal(response.status, 200);
  const json = await response.json();
  assert.equal(json.matches[0].offers[0].price, 16.99);
  assert.equal(json.errors.shoprite, "unavailable");
  assert.doesNotMatch(JSON.stringify(json), /fixture-key|sensitive error/);
});

test("barcode route validates the code before requesting the provider", async (t) => {
  const call = await start(t, "barcode-scanner");
  assert.equal((await call("/api/barcode/6009522310364", { headers })).status, 422);
  const json = await (await call("/api/barcode/6009522310363", { headers })).json();
  assert.equal(json.found, true);
  assert.equal(json.lookup.retailers.woolworths.status, "matched_by_barcode_search");
});

for (const live of ["0", "1"]) {
  test("signed Twilio replies only via HTTP response, live switch " + live, async (t) => {
    const call = await start(t, "whatsapp-assistant", {
      TWILIO_WEBHOOK_URL: callback,
      TWILIO_AUTH_TOKEN: "test-only",
      WHATSAPP_LIVE: live,
    });
    const config = await (await call("/api/config")).text();
    assert.doesNotMatch(config, /test-only|fixture-key|fixture-only-password|fixture\.example/);
    const body = new URLSearchParams({ From: "whatsapp:fixture", Body: "beans" });
    assert.equal((await call(endpoint, { method: "POST", body })).status, 403);
    const signed = {
      method: "POST",
      body,
      headers: { "x-twilio-signature": twilioSignature("test-only", callback, body) },
    };
    const reply = await call(endpoint, signed);
    assert.equal(reply.status, 200);
    const xml = await reply.text();
    assert.match(xml, /<Response><Message>.*Koo Baked Beans/s);
    assert.match(xml, live === "0" ? /Sample data/ : /API response, /);
    body.set("Body", "tampered");
    assert.equal((await call(endpoint, signed)).status, 403);
  });
}

test("Twilio callback containing a query string remains disabled and private", async (t) => {
  const call = await start(t, "whatsapp-assistant", {
    TWILIO_WEBHOOK_URL: callback + "?secret=sensitive",
    TWILIO_AUTH_TOKEN: "test-only",
  });
  const config = await (await call("/api/config")).json();
  assert.equal(config.webhook.configured, false);
  assert.doesNotMatch(JSON.stringify(config), /sensitive|fixture\.example/);
  assert.equal((await call(endpoint, { method: "POST" })).status, 503);
});

for (const model of ["test-local", "test-invalid"]) {
  test("Ollama recipe selector allows only supplied IDs for " + model, async (t) => {
    const call = await start(t, "meal-planner", {
      AZLABS_API_KEY: "",
      OLLAMA_MODEL: model,
      OLLAMA_ENABLED: "1",
    });
    const candidates = GroceryCore.mealCandidates(GroceryCore.loadSamples(SAMPLES), {});
    const body = JSON.stringify({ candidates, budgetCents: 9999, servings: 2 });
    const endpoint = "/api/meal-plan/ai";
    assert.equal((await call(endpoint, { method: "POST", body })).status, 401);
    const response = await call(endpoint, { method: "POST", body, headers });
    assert.equal(response.status, model === "test-local" ? 200 : 502);
    const result = await response.json();
    if (response.ok) assert.equal(result.recipeId, "beans-on-rice");
    else assert.equal(result.error, "ollama_bad_choice");
  });
}

test("bad caps fail closed and Retry-After pauses uncached requests", async () => {
  for (const bad of [-1, 0, 0.5, NaN, Infinity, 9e6]) {
    assert.throws(() => createUpstream({ dailyLimit: bad }));
    assert.throws(() => createUpstream({ monthlyLimit: bad }));
  }
  let calls = 0;
  const api = createUpstream({
    apiKey: "test",
    fetchImpl: async () => {
      calls++;
      return new Response("", { status: 429, headers: { "Retry-After": "120" } });
    },
  });
  await assert.rejects(api.compare("beans"), { status: 429, retryAfter: 120 });
  await assert.rejects(api.compare("rice"), { status: 429 });
  assert.equal(calls, 1);
});

test("a scheduled batch stops on 429 and prints no stale alert", () => {
  const cli = ["cli/price-monitor.mjs", "--targets", "apps/price-monitor/targets.example.json"];
  const result = spawnSync(process.execPath, [...preload, ...cli, "--live"], {
    cwd: root,
    env: { ...credentials, TEST_QUOTA: "1" },
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /175 seconds/);
  assert.equal((result.stderr.match(/mock request/g) || []).length, 1);
  assert.equal(result.stdout, "");
  const demo = spawnSync(process.execPath, [...preload, ...cli, "--json"], {
    cwd: root,
    env: {},
    encoding: "utf8",
  });
  assert.equal(demo.status, 2);
  assert.deepEqual(JSON.parse(demo.stdout).map((r) => r.status), ["hit", "above"]);
});
