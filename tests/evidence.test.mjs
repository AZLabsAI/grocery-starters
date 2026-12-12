import test from "node:test";
import assert from "node:assert/strict";
import "../public/core.js";
const C = globalThis.GroceryCore;
const offer = {
  store: "pnp", price: 15, memberPrice: 10, stockState: "in_stock", sourceKind: "catalogue",
  observedAt: "2026-11-20", fetchedAt: "2026-11-22T08:40:00Z", cacheStatus: "cached", cacheAgeSeconds: 50,
};
function lookup(extra = {}, errors = {}) {
  return C.normalizeCompare(C.toWire(C.normalizeCompare({
    area: "western-cape", fetchedAt: "2026-11-22T08:40:50Z", errors,
    locationStatus: { pnp: "exact" }, pricedAt: { pnp: "Branch A" },
    matches: [{ name: "Beans", size: "400g", offers: [{ ...offer, ...extra }] }],
  })));
}
const target = { key: "beans|400g", targetCents: 1200 };

test("wire preserves observation, cache, location and membership without assuming eligibility", () => {
  const m = lookup().matches;
  assert.match(C.evidence(m[0].offers[0]), /observed 2026-11-20.*cached 50s.*Branch A.*exact/);
  assert.equal(C.evaluateTarget(target, m).status, "above");
  assert.equal(C.evaluateTarget({ ...target, member: true }, m).status, "hit");
  assert.equal(C.evaluateTarget({ ...target, member: "false" }, m).status, "above");
});

test("partial results, ambiguous matches and conditional prices never generate alerts", () => {
  const partial = lookup({}, { checkers: "secret" });
  assert.equal(C.evaluateTarget(target, partial.matches).status, "partial");
  assert.equal(C.evaluateTarget(target, [], partial.unavailable).status, "partial");
  assert.equal(C.compareSummary(partial.matches[0]).savingsCents, null);
  assert.equal(C.evaluateTarget(target, [...lookup().matches, ...lookup().matches]).status, "ambiguous");
  for (const extra of [
    { cacheStatus: "stale" }, { locationStatus: "reference" }, { sourceKind: "observation" },
    { sourceKind: "promotion" }, { sourceKind: "sample" }, { offerTerms: { minimumQuantity: 2 } },
    { offerTerms: { validTo: "2001-01-01" } }, { offerTerms: { requiresMembership: true } },
  ]) assert.equal(C.evaluateTarget(target, lookup(extra).matches).status, "no_confirmed_stock");
});
