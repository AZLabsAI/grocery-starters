#!/usr/bin/env node
// Offline by default. --live needs AZLABS_API_KEY and is capped by --max-requests. Never sends alerts.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createUpstream } from "../server/azlabs.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
await import(pathToFileURL(path.join(ROOT, "core.js")).href);
await import(pathToFileURL(path.join(ROOT, "data.js")).href);
const C = globalThis.GroceryCore;

const argv = process.argv.slice(2),
  opt = (n) => {
    const i = argv.indexOf(n);
    return i >= 0 ? argv[i + 1] : undefined;
  };
const file = opt("--targets"), live = argv.includes("--live"), asJson = argv.includes("--json");
const max = Number(opt("--max-requests") ?? 10);
const fail = (m) => {
  console.error(m);
  process.exit(1);
};
if (!file) {
  fail("Usage: node cli/price-monitor.mjs --targets targets.json [--live] [--max-requests 10] [--json]");
}
if (
  !Number.isInteger(max) || max < 1 || max > 50 || (argv.includes("--max-requests") && !opt("--max-requests"))
) fail("Set --max-requests to a whole number from 1 to 50.");

let raw;
try {
  raw = JSON.parse(await readFile(file, "utf8"));
} catch (e) {
  fail("Could not read targets file as JSON.");
}
if (!Array.isArray(raw) || !raw.length || raw.length > 50) {
  fail("targets.json must be an array of 1–50 targets.");
}
const targets = raw.map((r, i) => {
  const t = {
    name: C.str(r && r.name, 160),
    size: C.str(r && r.size, 40),
    targetCents: C.toCents(r && r.target),
    store: r && r.store ? String(r.store) : "",
    member: r?.member === true,
  };
  if (!t.name || !t.size || t.targetCents == null || (r.member != null && typeof r.member !== "boolean")) {
    fail("Target " + (i + 1) + ' needs name, size, a valid "target" in rand and an optional boolean member.');
  }
  return Object.assign(t, { key: C.matchKey(t) });
});

const samples = C.loadSamples(globalThis.SAMPLES), lookups = new Map();
if (live) {
  const key = process.env.AZLABS_API_KEY;
  if (!key) fail("--live requires AZLABS_API_KEY in the environment.");
  const names = [...new Set(targets.map((t) => t.name))];
  if (names.length > max) {
    fail(
      "This run needs " + names.length + " requests but --max-requests is " + max +
        ". Nothing was requested.",
    );
  }
  const up = createUpstream({ apiKey: key, plan: (process.env.AZLABS_PLAN || "free").toLowerCase() });
  for (const n of names) {
    try {
      lookups.set(n, C.normalizeCompare(await up.compare(n)));
    } catch (e) {
      if (e.status === 429) {
        fail(
          "Stopped at the request limit." +
            (e.retryAfter
              ? " Wait at least " + e.retryAfter + " seconds before running again."
              : " Check the plan limits before running again."),
        );
      }
      fail("Live lookup failed (" + (e.code || "error") + "). No alert produced.");
    }
  }
}

const results = targets.map((t) => {
  const lookup = lookups.get(t.name);
  const res = C.evaluateTarget(t, live ? lookup.matches : samples, lookup?.unavailable);
  return { t, res, lookup };
});
if (asJson) {
  console.log(
    JSON.stringify(
      results.map(({ t, res, lookup }) => ({
        source: live ? "api" : "sample",
        area: lookup?.area ?? C.SNAPSHOT.area,
        asOf: lookup?.fetchedAt ?? C.SNAPSHOT.date,
        unavailable: lookup?.unavailable ?? [],
        priceKind: res.best?.kind ?? null,
        evidence: res.best?.offer ?? null,
        name: t.name,
        status: res.status,
        bestCents: res.best ? res.best.cents : null,
        store: res.best ? res.best.offer.storeName : null,
        targetCents: t.targetCents,
      })),
      null,
      2,
    ),
  );
} else {
  console.log("Price check · " + (live ? "AZ Labs API" : "sample " + C.SNAPSHOT.date) + " · Western Cape · ZAR");
  for (const { t, res } of results) {
    console.log(
      "- " + t.name + ": " +
        (res.best
          ? C.formatZAR(res.best.cents) + " at " + res.best.offer.storeName + " vs target " +
            C.formatZAR(t.targetCents) + " → " + res.status
          : res.status) + (res.unavailable?.length ? " · unavailable " + res.unavailable.join(", ") : "") +
        (res.best ? " · " + res.best.kind + " · " + C.evidence(res.best.offer) : ""),
    );
  }
  console.log("\n" + C.draftAlert(results) + "\n(Draft only. This tool never sends alerts.)");
}
process.exit(results.some((r) => r.res.status === "hit") ? 2 : 0);
