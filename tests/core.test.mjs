import test from "node:test";
import assert from "node:assert/strict";
import "../public/core.js";
import "../public/data.js";
import { twilioSignature, twiml, verifyTwilio } from "../server/twilio.mjs";
import { createUpstream } from "../server/azlabs.mjs";

const C = globalThis.GroceryCore;
test("tied offers from the public snapshot are all preserved in comparisons and chat", () => {
  for (const item of C.loadSamples(SAMPLES).filter((x) => /Tastic|Coca-Cola|Albany/.test(x.name))) {
    const result = C.compareSummary(item, {});
    assert.equal(result.ties.length, 2);
    assert.equal(result.savingsCents, 0);
    const reply = C.buildReply({ type: "compare", arg: item.name }, {
      matches: [item],
      source: "sample",
      asOf: item.asOf,
    });
    assert.match(reply, /Cheapest in stock: Checkers \/ Pick n Pay/);
  }
});

test("meal planning charges only whole packs for scheduled batches", () => {
  const data = C.loadSamples(SAMPLES);
  const plan = C.planMeals(data, { people: 1, meals: 1, budgetCents: 5000 });
  assert.equal(plan.schedule.length, 1);
  assert.equal(plan.shopping.length, 1);
  assert.equal(plan.totalCents, 4699);
  assert.equal(plan.over, false);
  assert.equal(C.sameSize("2 x 500g", "1kg"), false);
});

test("deal filters preserve the specific card condition and store", () => {
  const data = C.loadSamples(SAMPLES);
  const rows = C.filterDeals(C.dealsOf(data), { q: "beans", type: "member", stock: true });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].memberSave, 200);
  assert.equal(rows[0].o.store, "checkers");
  assert.match(rows[0].o.promotions[0], /Xtra Savings/);
});
const offer = (store, price, extra) =>
  Object.assign({
    store,
    storeName: C.STORE_NAMES[store],
    productId: "p",
    name: "x",
    price,
    stockState: "in_stock",
    promotions: [],
    size: "400g",
  }, extra);
const koo = C.normalizeMatch({
  name: "Koo Baked Beans in Tomato Sauce 400g",
  size: "400g",
  offers: [offer("pnp", 16.99), offer("checkers", 17.99, { memberPrice: 15.99 })],
});

test("money", () => {
  assert.equal(C.toCents("16.99"), 1699);
  assert.equal(C.toCents("R1 299,50"), 129950);
  assert.equal(C.toCents("1,299.50"), 129950);
  for (const bad of ["-5", "1.234", "abc", "", null]) assert.equal(C.toCents(bad), null);
  assert.equal(C.formatZAR(129950), "R1\u00a0299.50");
  assert.equal(C.formatZAR(-5), "−R0.05");
});
test("sizes", () => {
  const conflict = C.normalizeMatch({
    name: "Beans 400g",
    size: "400g",
    offers: [offer("pnp", 12, { size: "500g" })],
  });
  assert.equal(conflict.offers.length, 0);
  assert.deepEqual(C.parseSize("2.5kg"), { qty: 2500, unit: "g" });
  assert.deepEqual(C.parseSize("6 x 330ml"), { qty: 1980, unit: "ml" });
  assert.equal(C.parseSize("lots"), null);
  assert.ok(C.sameSize("2kg", "2000 g".replace(" ", "")));
});
test("compare: confirmed stock, member", () => {
  let s = C.compareSummary(koo, { member: false });
  assert.equal(s.best.cents, 1699);
  assert.equal(s.savingsCents, 100);
  assert.equal(s.pct, 5.6);
  s = C.compareSummary(koo, { member: true });
  assert.equal(s.best.cents, 1599);
  assert.equal(s.best.kind, "member");
  assert.equal(s.pct, 5.9);
  const oos = C.normalizeMatch({
    name: "A 1kg",
    offers: [
      offer("pnp", 5, { stockState: "out_of_stock" }),
      offer("checkers", 6, { stockState: "unknown" }),
    ],
  });
  assert.equal(C.compareSummary(oos, {}).best, null);
});
test("validation", () => {
  assert.throws(() => C.normalizeCompare({ matches: "x" }));
  assert.throws(() => C.normalizeCompare({ matches: [], fetchedAt: "nope" }));
  const n = C.normalizeCompare({
    query: "q",
    matches: [{ name: "A 1kg", offers: [{ store: "pnp", price: "free", stockState: "weird" }] }],
    errors: { checkers: "raw secret text" },
    fetchedAt: "2026-12-12T10:00:00Z",
  });
  assert.equal(n.matches[0].offers[0].priceCents, null);
  assert.equal(n.matches[0].offers[0].stock, "unknown");
  assert.deepEqual(n.unavailable, ["checkers"]);
  assert.equal(JSON.stringify(C.toWire(n)).includes("raw secret"), false);
  assert.throws(() => C.normalizeCompare({ matches: [], fetchedAt: "2026-12-12T10:00:00Z", found: "yes" }));
});
test("GS1", () => {
  for (const ok of ["6009522310363", "5449000009067", "4006381333931"]) assert.ok(C.checkGtin(ok).valid, ok);
  assert.equal(C.checkGtin("6009522310364").valid, false);
  assert.equal(C.checkGtin("6009522310364").expected, 3);
  assert.equal(C.checkGtin("12345").valid, false);
  assert.equal(C.checkGtin("60095x").valid, false);
});
test("budget, costing, margin", () => {
  const s = C.budgetSummary(5000, [{ name: "a", qty: 2, unitCents: 2000 }, {
    name: "b",
    qty: 1,
    unitCents: 1500,
  }]);
  // A single R15 item covers the R5 overrun with less disruption than removing a R20 item.
  assert.equal(s.total, 5500);
  assert.equal(s.remaining, -500);
  assert.ok(s.over);
  assert.equal(C.suggestTrim(s).name, "b");
  assert.equal(C.lineCost(1000, 2000, 200), 100);
  assert.equal(C.portionCost(301, 2), 151);
  assert.equal(C.priceForMargin(100, 50), 200);
  assert.equal(C.marginOf(100, 200), 50);
  assert.equal(C.marginOf(100, 0), null);
});
test("competitor and inflation", () => {
  const g = C.gapRows(1749, [{ label: "A", cents: 1699 }, { label: "B", cents: 1799 }]);
  assert.equal(g[0].gapCents, 50);
  assert.equal(g[0].gapPct, 2.9);
  assert.equal(g[1].state, "lower");
  const obs = [];
  C.upsertObs(obs, { key: "k", label: "x", storeName: "s", date: "2026-10-31", cents: 1500 }, true);
  C.upsertObs(obs, { key: "k", label: "x", storeName: "s", date: "2026-11-30", cents: 1650 }, true);
  C.upsertObs(obs, { key: "solo", label: "y", storeName: "s", date: "2026-11-30", cents: 900 }, true);
  const t = C.trackChanges(obs, {});
  assert.equal(t.rows.length, 1);
  assert.equal(t.rows[0].pct, 10);
  assert.equal(t.basket.n, 1);
});
test("monitor and meal plan", () => {
  const t = { key: C.matchKey(koo), store: "", member: true, targetCents: 1600 };
  assert.equal(C.evaluateTarget(t, [koo]).status, "hit");
  assert.equal(C.evaluateTarget({ ...t, member: false }, [koo]).status, "above");
  assert.equal(C.evaluateTarget({ ...t, key: "zzz" }, [koo]).status, "not_found");
  const mk = (name, size, p) => C.normalizeMatch({ name, size, offers: [offer("pnp", p, { size })] });
  const data = [
    mk("Koo Baked Beans in Tomato Sauce 400g", "400g", 16.99),
    mk("Tastic Long Grain Parboiled Rice 2kg", "2kg", 49.99),
  ];
  const r = C.recipeCost(C.RECIPES[0], data, {});
  assert.ok(r.ok);
  assert.equal(r.totalCents, 1699 + 500);
  const p = C.planMeals(data, { budgetCents: 100000, people: 2, meals: 2 });
  assert.ok(p.ok && !p.over && p.served >= 4);
  assert.equal(C.planMeals([], { budgetCents: 1, people: 1, meals: 1 }).ok, false);
});
test("whatsapp reply", () => {
  assert.equal(C.parseCommand("barcode 6009 5223 10363").arg, "6009522310363");
  assert.equal(C.parseCommand("").type, "empty");
  const r = C.buildReply({ type: "compare", arg: "beans" }, {
    matches: [koo],
    source: "sample",
    asOf: "2026-11-30",
  });
  assert.match(r, /Cheapest in stock: Pick n Pay R16\.99/);
  assert.ok(r.length <= 1500);
  assert.match(C.buildReply({ type: "barcode", arg: "6009522310364" }, { matches: [] }), /not valid/);
});
test("twilio signature and TwiML escaping", () => {
  const params = new URLSearchParams({ Body: "rice", From: "whatsapp:+27000000000" }),
    url = "https://example.test/webhooks/twilio/whatsapp";
  const sig = twilioSignature("tok", url, params);
  assert.ok(verifyTwilio({ token: "tok", url, params, signature: sig }));
  assert.equal(verifyTwilio({ token: "tok", url: url + "/", params, signature: sig }), false);
  assert.equal(verifyTwilio({ token: "tok", url, params, signature: undefined }), false);
  assert.match(twiml("a<b>&"), /a&lt;b&gt;&amp;/);
});
test("upstream: cache, quota guard, error mapping, no key leak", async () => {
  let calls = 0;
  const fetchImpl = async (u, o) => {
    calls++;
    assert.equal(o.headers.Authorization, "Bearer K");
    assert.match(String(u), /country=ZA&area=western-cape/);
    return new Response(JSON.stringify({ matches: [] }), { status: 200 });
  };
  const up = createUpstream({ apiKey: "K", dailyLimit: 2, fetchImpl });
  await up.compare("rice");
  await up.compare("rice");
  assert.equal(calls, 1);
  await up.compare("beans");
  await assert.rejects(() => up.compare("cola"), { code: "quota_guard" });
  const bad = createUpstream({
    apiKey: "K",
    fetchImpl: async () => new Response("secret upstream text", { status: 500 }),
  });
  await assert.rejects(
    () => bad.compare("x"),
    (e) => e.code === "upstream_error" && !e.message.includes("secret"),
  );
});
