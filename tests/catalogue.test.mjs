import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const slugs = [
  "price-comparison",
  "whatsapp-assistant",
  "personal-budget",
  "ingredient-costs",
  "competitor-pricing",
  "inflation-tracker",
  "meal-planner",
  "barcode-scanner",
  "deal-finder",
  "price-monitor",
];
const limits = { Free: 250, Starter: 25_000, Pro: 150_000 };

test("all ten apps have a working entry point and a matching guide and estimate", () => {
  const manifest = JSON.parse(read("public/manifest.json"));
  const context = {};
  runInNewContext(read("public/manifest.js"), context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.STARTERS)), manifest);
  assert.deepEqual(manifest.map(({ slug }) => slug), slugs);
  for (const app of manifest) {
    const guide = read(`apps/${app.slug}/README.md`);
    const entry = read(`apps/${app.slug}/start.mjs`);
    assert.ok(entry.includes(app.slug));
    for (const key of ["title", "audience", "description", "plan", "usage"]) assert.ok(app[key]?.trim(), key);
    assert.ok(Number.isInteger(app.monthlyRequests) && app.monthlyRequests > 0);
    assert.ok(app.monthlyRequests <= limits[app.plan]);
    assert.ok(Number.isInteger(app.setupMinutes) && app.setupMinutes > 0 && app.setupMinutes < 10);
    for (const literal of [app.title, app.plan, app.usage, "AZLABS_API_KEY", "node server.mjs " + app.slug]) {
      assert.ok(guide.includes(literal), `${app.slug} missing ${literal}`);
    }
  }
});

test("samples are attributable and preserve availability and conditional prices", () => {
  const context = {};
  const data = read("public/data.js");
  assert.ok(data.includes("https://azlabs.ai/data/sa-grocery-basket-index/2026-11-30.json"));
  runInNewContext(data, context);
  const [beans, rice] = context.SAMPLES;
  assert.equal(beans.barcode, "6009522310363");
  assert.equal(beans.offers[0].price, 16.99);
  assert.equal(beans.offers[1].price, 17.99);
  assert.equal(beans.offers[1].memberPrice, 15.99);
  assert.match(beans.offers[1].promotions[0], /Xtra Savings/);
  assert.equal(rice.offers.find((o) => o.store === "woolworths").stockState, "unknown");
  assert.ok(context.SAMPLES.some((item) => item.offers.some((o) => o.stockState === "out_of_stock")));
});
