(function (root) {
  "use strict";
  const SNAPSHOT = {
    name: "AZ Labs SA Grocery Basket Index",
    date: "2026-11-30",
    area: "Western Cape",
    country: "South Africa",
    url: "https://azlabs.ai/data/sa-grocery-basket-index/2026-11-30.json",
  };
  const STORE_NAMES = { pnp: "Pick n Pay", checkers: "Checkers", woolworths: "Woolworths" };
  const STOCK = ["in_stock", "out_of_stock", "unknown"];
  const STOCK_LABEL = { in_stock: "In stock", out_of_stock: "Out of stock", unknown: "Stock unknown" };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const str = (
    v,
    max,
  ) => (typeof v === "string"
    ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max || 200)
    : "");
  const sum = (a) => a.reduce((s, x) => s + x, 0);

  // ---- money (integer cents) ----
  function toCents(input) {
    if (typeof input === "number") {
      return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) : null;
    }
    let s = String(input == null ? "" : input).trim().replace(/^R\s*/i, "").replace(/[\s\u00a0]/g, "");
    if (s.includes(",")) {
      if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
      else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, "");
      else return null;
    }
    const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
    return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : null;
  }
  function formatZAR(c) {
    if (!Number.isInteger(c)) return "—";
    const a = Math.abs(c);
    return (c < 0 ? "−" : "") + "R" + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") +
      "." + String(a % 100).padStart(2, "0");
  }
  const pct = (part, whole) => (whole > 0 ? Math.round((part * 1000) / whole) / 10 : null);
  const formatPct = (
    n,
  ) => (n == null ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(1) + "%");
  const roundUp = (c, step) => Math.ceil(c / step) * step;

  // ---- dates ----
  function formatDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "—" : d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }
  function formatDateTime(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "—" : formatDate(iso) + " " + String(d.getUTCHours()).padStart(2, "0") + ":" +
      String(d.getUTCMinutes()).padStart(2, "0") + " UTC";
  }
  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
    const d = new Date(s + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= "2000-01-01" && s <= "2100-01-01";
  }

  // ---- sizes ----
  function parseSize(s) {
    const m = /^(?:(\d{1,3})\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)$/.exec(
      String(s || "").toLowerCase().trim(),
    );
    if (!m) return null;
    const f = { kg: 1000, g: 1, l: 1000, ml: 1, cl: 10 }[m[3]];
    return {
      qty: Math.round(parseFloat(m[2].replace(",", ".")) * f * (m[1] ? +m[1] : 1)),
      unit: m[3] === "kg" || m[3] === "g" ? "g" : "ml",
    };
  }
  const packCount = (v) => Number(/^\s*(\d+)\s*[x×]/i.exec(v)?.[1] || 1);
  const sameSize = (a, b) => {
    const x = parseSize(a), y = parseSize(b);
    return x && y
      ? packCount(a) === packCount(b) && x.unit === y.unit && x.qty === y.qty
      : String(a).toLowerCase() === String(b).toLowerCase();
  };
  function unitPrice(cents, size) {
    const p = parseSize(size);
    return p && p.qty > 0 && cents != null
      ? { cents: Math.round((cents * 100) / p.qty), per: "100 " + p.unit }
      : null;
  }

  // ---- normalisation / validation ----
  const num = (v) => (typeof v === "number" ? toCents(v) : null);
  const choice = (value, options) => options.includes(value) ? value : "unknown";
  function normalizeOffer(o, context = {}) {
    if (!o || typeof o !== "object") return null;
    const store = str(o.store, 40).toLowerCase();
    if (!store) return null;
    const sample = context.source === "sample";
    const sourceKind = sample ? "sample" : choice(o.sourceKind, ["sample", "observation", "catalogue", "promotion"]);
    const location = context.locations?.[store];
    const locationStatus = choice(o.locationStatus || context.locationStatus?.[store] ||
      (location?.exact === true ? "exact" : location?.exact === false ? "reference" : ""), ["exact", "reference", "unsupported"]);
    const terms = o.offerTerms || {};
    const offerTerms = {
      validFrom: str(terms.validFrom, 40),
      validTo: str(terms.validTo, 40),
      minimumQuantity: Number.isInteger(terms.minimumQuantity) ? terms.minimumQuantity : null,
      bundlePrice: typeof terms.bundlePrice === "number" ? terms.bundlePrice : null,
      requiresMembership: terms.requiresMembership === true,
      conditions: Array.isArray(terms.conditions) ? terms.conditions.slice(0, 6).map((x) => str(x, 100)) : [],
    };
    const unverified = !sample && (sourceKind === "observation" || sourceKind === "promotion" ||
      sourceKind === "sample" || o.cacheStatus === "stale" || locationStatus === "unsupported" ||
      locationStatus === "reference" || o.inStock === false);
    return {
      sourceKind,
      observedAt: sample ? SNAPSHOT.date : str(o.observedAt || o.priceObservedAt, 40) || null,
      fetchedAt: str(o.fetchedAt, 40) || null,
      cacheStatus: choice(o.cacheStatus, ["miss", "cached", "stale"]),
      cacheAgeSeconds: Number.isFinite(o.cacheAgeSeconds) && o.cacheAgeSeconds >= 0 ? o.cacheAgeSeconds : null,
      priceLocation: str(o.priceLocation || location?.label || context.pricedAt?.[store], 100),
      locationStatus,
      offerTerms,
      store,
      storeName: str(o.storeName, 60) || STORE_NAMES[store] || store,
      productId: str(String(o.productId == null ? "" : o.productId), 80),
      name: str(o.name, 160),
      size: str(o.size, 40),
      priceCents: num(o.price),
      oldPriceCents: num(o.oldPrice),
      memberCents: num(o.memberPrice),
      stock: unverified && o.stockState === "in_stock" ? "unknown" : choice(o.stockState, STOCK),
      promotions: Array.isArray(o.promotions)
        ? o.promotions.map((p) => str(p, 200)).filter(Boolean).slice(0, 10)
        : [],
    };
  }
  function normalizeMatch(m, meta) {
    if (!m || typeof m !== "object") return null;
    const name = str(m.name, 160);
    if (!name) return null;
    const list = (a) => (Array.isArray(a) ? a.map((x) => str(x, 40)).filter(Boolean).slice(0, 6) : []);
    const size = str(m.size, 40) || ((/(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l))$/i.exec(name) || [])[1] || "");
    return {
      name,
      size,
      categoryMatch: m.categoryMatch === true,
      barcode: /^\d{8,14}$/.test(m.barcode || "") ? m.barcode : null,
      offers: (Array.isArray(m.offers) ? m.offers : []).slice(0, 12).map((o) => normalizeOffer(o, meta))
        .filter((o) => o && (!parseSize(size) || !parseSize(o.size) || sameSize(o.size, size))),
      cheapestStores: list(m.cheapestStores),
      lowestPriceStores: list(m.lowestPriceStores),
      area: meta?.area || (meta?.source === "live" ? "area unknown" : SNAPSHOT.area),
      unavailable: meta?.unavailable || [],
      source: (meta && meta.source) || "sample",
      asOf: (meta && meta.asOf) || SNAPSHOT.date,
    };
  }
  const loadSamples = (arr) =>
    (Array.isArray(arr) ? arr : []).map((s) => normalizeMatch(s, { source: "sample", asOf: SNAPSHOT.date }))
      .filter(Boolean);
  function normalizeCompare(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.matches)) throw new Error("bad_shape");
    const t = Date.parse(raw.fetchedAt);
    if (!Number.isFinite(t)) throw new Error("bad_shape");
    const fetchedAt = new Date(t).toISOString();
    if ((raw.country && raw.country !== "ZA") || (raw.currency && raw.currency !== "ZAR")) throw new Error("bad_market");
    const area = str(raw.area || raw.region, 60) || "area unknown";
    const unavailable = raw.errors && typeof raw.errors === "object"
      ? Object.keys(raw.errors).slice(0, 10).map((k) => str(k, 40)) : [];
    const out = {
      area,
      query: str(raw.query, 100),
      fetchedAt,
      matches: raw.matches.slice(0, 25).map((m) => normalizeMatch(m, { ...raw, area, unavailable, source: "live", asOf: fetchedAt }))
        .filter(Boolean),
      unavailable,
    };
    if ("found" in raw) {
      if (typeof raw.found !== "boolean") throw new Error("bad_shape");
      const r = raw.lookup && raw.lookup.retailers;
      out.found = raw.found;
      out.barcode = str(raw.barcode, 14);
      out.retailers = r && typeof r === "object"
        ? Object.entries(r).slice(0, 10).map(([k, v]) => ({
          store: str(k, 40),
          status: str(v && v.status, 40) || "unknown",
        }))
        : [];
    }
    return out;
  }
  function toWire(n) {
    const r = (c) => (c == null ? null : c / 100);
    const w = {
      area: n.area,
      query: n.query,
      fetchedAt: n.fetchedAt,
      matches: n.matches.map((m) => ({
        name: m.name,
        size: m.size,
        cheapestStores: m.cheapestStores,
        lowestPriceStores: m.lowestPriceStores,
        offers: m.offers.map((o) => ({
          sourceKind: o.sourceKind,
          observedAt: o.observedAt,
          fetchedAt: o.fetchedAt,
          cacheStatus: o.cacheStatus,
          cacheAgeSeconds: o.cacheAgeSeconds,
          priceLocation: o.priceLocation,
          locationStatus: o.locationStatus,
          offerTerms: o.offerTerms,
          store: o.store,
          storeName: o.storeName,
          productId: o.productId,
          name: o.name,
          size: o.size,
          price: r(o.priceCents),
          oldPrice: r(o.oldPriceCents),
          memberPrice: r(o.memberCents),
          stockState: o.stock,
          promotions: o.promotions,
        })),
      })),
      errors: Object.fromEntries(n.unavailable.map((k) => [k, "unavailable"])),
    };
    if ("found" in n) {
      w.barcode = n.barcode;
      w.found = n.found;
      w.lookup = { retailers: Object.fromEntries(n.retailers.map((x) => [x.store, { status: x.status }])) };
    }
    return w;
  }
  const cleanQuery = (s) => {
    const q = str(String(s == null ? "" : s), 80);
    return q.length >= 2 ? q : null;
  };
  const matchKey = (m) => (m.name + "|" + m.size).toLowerCase().replace(/\s+/g, " ");
  function mergeData(list, incoming) {
    const out = list.slice();
    for (const m of incoming) {
      const i = out.findIndex((x) => matchKey(x) === matchKey(m));
      if (i >= 0) out[i] = m;
      else out.push(m);
    }
    return out;
  }
  function searchData(data, q) {
    const t = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    return t.length ? data.filter((m) => t.every((w) => m.name.toLowerCase().includes(w))) : data.slice();
  }

  // ---- offers ----
  function evidence(o) {
    const terms = o.offerTerms || {};
    return [o.sourceKind, o.observedAt && "observed " + o.observedAt, o.fetchedAt && "fetched " + o.fetchedAt,
      o.cacheStatus !== "unknown" && o.cacheStatus + (o.cacheAgeSeconds == null ? "" : " " + o.cacheAgeSeconds + "s"),
      o.priceLocation, o.locationStatus !== "unknown" && o.locationStatus,
      terms.requiresMembership && "membership required", terms.minimumQuantity > 1 && "min " + terms.minimumQuantity,
      terms.bundlePrice != null && "bundle " + formatZAR(toCents(terms.bundlePrice)),
      terms.validFrom && "from " + terms.validFrom, terms.validTo && "until " + terms.validTo, ...(terms.conditions || [])]
      .filter(Boolean).join(" · ");
  }
  function buyable(o, member) {
    const terms = o.offerTerms || {};
    const today = new Date().toISOString().slice(0, 10);
    if (o.stock !== "in_stock" || terms.minimumQuantity > 1 || terms.bundlePrice != null ||
      terms.conditions?.length || (terms.requiresMembership && !member) ||
      (terms.validTo && terms.validTo.slice(0, 10) < today) ||
      (terms.validFrom && terms.validFrom.slice(0, 10) > today)) return null;
    const shelf = o.priceCents, mem = member ? o.memberCents : null;
    if (mem != null && (shelf == null || mem < shelf)) return { cents: mem, kind: "member" };
    return shelf != null ? { cents: shelf, kind: terms.requiresMembership ? "member" : "shelf" } : null;
  }
  function rankOffers(match, opts) {
    const member = !!(opts && opts.member);
    return (match.offers || []).map((o) => {
      const b = buyable(o, member);
      return b && { offer: o, cents: b.cents, kind: b.kind };
    }).filter(Boolean)
      .sort((a, b) => a.cents - b.cents || a.offer.storeName.localeCompare(b.offer.storeName));
  }
  function compareSummary(match, opts) {
    const member = !!(opts && opts.member);
    const ranked = rankOffers(match, opts), set = new Set(ranked.map((r) => r.offer));
    const excluded = (match.offers || []).filter((o) => !set.has(o)).map((o) => ({
      offer: o,
      reason: o.stock === "out_of_stock"
        ? "Out of stock"
        : o.stock === "unknown"
        ? "Stock not confirmed"
        : o.priceCents == null && o.memberCents != null && !member
        ? "Member price only"
        : "No price",
    }));
    const best = ranked[0] || null, worst = ranked[ranked.length - 1] || null;
    const savingsCents = match.unavailable?.length || match.categoryMatch
      ? null : best && ranked.length > 1 ? worst.cents - best.cents : 0;
    return {
      ranked,
      excluded,
      best,
      worst,
      ties: best ? ranked.filter((r) => r.cents === best.cents) : [],
      savingsCents,
      pct: savingsCents ? pct(savingsCents, worst.cents) : null,
    };
  }

  // ---- budget ----
  function budgetSummary(budgetCents, items) {
    const lines = items.map((i) => ({
      name: i.name,
      qty: i.qty,
      unitCents: i.unitCents,
      lineCents: i.qty * i.unitCents,
    }));
    const total = sum(lines.map((l) => l.lineCents)), remaining = budgetCents - total;
    return { lines, total, remaining, over: remaining < 0, usedPct: pct(total, budgetCents) };
  }
  function suggestTrim(s) {
    if (!s.over) return null;
    const need = -s.remaining;
    return s.lines.filter((l) => l.qty > 0 && l.unitCents >= need).sort((a, b) =>
      a.unitCents - b.unitCents
    )[0] || null;
  }

  // ---- ingredient costing ----
  const lineCost = (
    packCents,
    packQty,
    usedQty,
  ) => (packCents >= 0 && packQty > 0 && usedQty >= 0 ? Math.round((packCents * usedQty) / packQty) : null);
  const portionCost = (total, portions) => (portions > 0 ? Math.ceil(total / portions) : null);
  const priceForMargin = (cost, marginPct) => {
    const bp = Math.round(marginPct * 100);
    return bp >= 0 && bp < 10000 ? Math.ceil((cost * 10000) / (10000 - bp)) : null;
  };
  const marginOf = (cost, price) => (price > 0 ? Math.round(((price - cost) * 1000) / price) / 10 : null);

  // ---- competitor gaps ----
  function gapRows(mine, rivals) {
    return rivals.filter((r) => r.cents != null).map((r) => {
      const g = mine - r.cents;
      return {
        label: r.label,
        cents: r.cents,
        gapCents: g,
        gapPct: pct(g, r.cents),
        state: g > 0 ? "higher" : g < 0 ? "lower" : "match",
      };
    })
      .sort((a, b) => a.cents - b.cents || a.label.localeCompare(b.label));
  }

  // ---- inflation (user-supplied + dated observations) ----
  function upsertObs(list, o, override) {
    const i = list.findIndex((x) => x.key === o.key && x.date === o.date);
    if (i >= 0) { if (override) list[i] = o; }
    else list.push(o);
  }
  function trackChanges(obs, base) {
    const by = new Map();
    for (const o of obs) {
      if (!by.has(o.key)) by.set(o.key, []);
      by.get(o.key).push(o);
    }
    const rows = [];
    for (const [key, list] of by) {
      list.sort((a, b) => (a.date < b.date ? -1 : 1));
      if (list.length < 2) continue;
      const latest = list[list.length - 1];
      const b = list.find((x) => x.date === (base && base[key])) || list[0];
      const ok = b.date < latest.date;
      rows.push({
        key,
        label: latest.label,
        storeName: latest.storeName,
        dates: list.map((x) => x.date),
        baseDate: b.date,
        baseCents: b.cents,
        latestDate: latest.date,
        latestCents: latest.cents,
        diffCents: ok ? latest.cents - b.cents : null,
        pct: ok ? pct(latest.cents - b.cents, b.cents) : null,
      });
    }
    const used = rows.filter((r) => r.pct != null);
    const bs = sum(used.map((r) => r.baseCents)), ls = sum(used.map((r) => r.latestCents));
    return {
      rows,
      basket: { n: used.length, baseCents: bs, latestCents: ls, pct: used.length ? pct(ls - bs, bs) : null },
    };
  }

  // ---- deals ----
  function dealsOf(data) {
    const rows = [];
    for (const m of data) {
      for (const o of m.offers) {
        const types = [];
        if (o.memberCents != null) types.push("member");
        if (o.oldPriceCents != null && o.priceCents != null && o.oldPriceCents > o.priceCents) {
          types.push("markdown");
        }
        if (o.promotions.length) types.push("promo");
        if (!types.length) continue;
        const comparable = !m.unavailable?.length && !!buyable(o, false);
        const md = comparable && types.includes("markdown") ? o.oldPriceCents - o.priceCents : null;
        const mem = comparable && o.memberCents != null && o.priceCents != null && o.memberCents < o.priceCents
          ? o.priceCents - o.memberCents
          : null;
        rows.push({ m, o, types, markdownSave: md, memberSave: mem, sortKey: Math.max(md || 0, mem || 0) });
      }
    }
    return rows.sort((a, b) => b.sortKey - a.sortKey || a.m.name.localeCompare(b.m.name));
  }
  function filterDeals(rows, f) {
    const q = String(f.q || "").toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) =>
      (!f.store || r.o.store === f.store) && (!f.type || r.types.includes(f.type)) &&
      (!f.stock || r.o.stock === "in_stock") && q.every((w) => r.m.name.toLowerCase().includes(w))
    );
  }

  // ---- barcode ----
  function gs1CheckDigit(payload) {
    let s = 0;
    for (let i = payload.length - 1, w = 3; i >= 0; i--, w = 4 - w) s += Number(payload[i]) * w;
    return (10 - (s % 10)) % 10;
  }
  function checkGtin(raw) {
    const d = String(raw == null ? "" : raw).replace(/[\s-]/g, "");
    if (!/^\d+$/.test(d)) {
      return { valid: false, digits: d, reason: "Digits only (spaces and hyphens are ignored)." };
    }
    if (![8, 12, 13, 14].includes(d.length)) {
      return {
        valid: false,
        digits: d,
        reason: "A GTIN has 8, 12, 13 or 14 digits; this has " + d.length + ".",
      };
    }
    const exp = gs1CheckDigit(d.slice(0, -1)), ok = exp === Number(d.slice(-1));
    return {
      valid: ok,
      digits: d,
      kind: "GTIN-" + d.length,
      expected: exp,
      reason: ok
        ? "Check digit is correct."
        : "Check digit should be " + exp + " but is " + d.slice(-1) + ".",
    };
  }

  // ---- monitor ----
  function evaluateTarget(t, data, unavailable = []) {
    const matches = data.filter((x) => matchKey(x) === t.key);
    const m = matches[0];
    if (unavailable.length || m?.unavailable?.length) return { status: "partial", match: m, unavailable: unavailable.length ? unavailable : m.unavailable };
    if (matches.length > 1 || m?.categoryMatch) return { status: "ambiguous", match: m };
    if (!m) return { status: "not_found" };
    const offers = m.offers.filter((o) => !t.store || o.store === t.store);
    if (!offers.length) return { status: "store_not_listed", match: m };
    const r = rankOffers({ offers: offers.filter((o) => m.source !== "live" ||
      (o.sourceKind === "catalogue" && o.locationStatus === "exact" && ["miss", "cached"].includes(o.cacheStatus))) },
      { member: t.member === true })[0];
    if (!r) return { status: "no_confirmed_stock", match: m };
    return {
      status: r.cents <= t.targetCents ? "hit" : "above",
      match: m,
      best: r,
      gapCents: r.cents - t.targetCents,
    };
  }
  function draftAlert(results) {
    const hits = results.filter((r) => r.res.status === "hit");
    if (!hits.length) return results.some(({ res }) => res.status !== "above")
      ? "Some targets could not be verified. No alert drafted." : "No targets reached. Nothing to report.";
    return ["Draft alert · Western Cape · Check prices in store"].concat(
      hits.map(({ t, res }) =>
        "• " + res.match.name + " · " + formatZAR(res.best.cents) + " at " + res.best.offer.storeName +
        (res.best.kind === "member" ? " (member price)" : "") + " · target " + formatZAR(t.targetCents) +
        " · " + (res.match.source === "live"
          ? "API " + formatDateTime(res.match.asOf) + " · " + evidence(res.best.offer)
          : "sample " + formatDate(res.match.asOf))
      ),
    ).join("\n");
  }

  // ---- meal planning ----
  const item = (label, token, size, use) => ({ label, tokens: [token], size, use, query: token });
  const BEANS = item("Baked beans 400 g", "koo baked beans in tomato sauce", "400g", [1, 1]);
  const RECIPES = [
    {
      id: "beans-on-rice",
      title: "Beans on rice",
      servings: 2,
      items: [BEANS, item("Rice 200 g", "tastic long grain parboiled rice", "2kg", [1, 10])],
    },
    {
      id: "lentils-rice",
      title: "Lentils and rice",
      servings: 3,
      items: [
        item("Whole lentils 250 g", "whole lentils", "500g", [1, 2]),
        item("Rice 300 g", "tastic long grain parboiled rice", "2kg", [3, 20]),
      ],
    },
    {
      id: "pap-beans",
      title: "Pap and baked beans",
      servings: 3,
      items: [item("Maize meal 400 g", "white star super maize meal", "2.5kg", [4, 25]), BEANS],
    },
    {
      id: "oats",
      title: "Oats porridge",
      servings: 4,
      items: [item("Oats 200 g", "jungle oats", "1kg", [1, 5])],
    },
  ];
  function recipeCost(recipe, data, opts) {
    const lines = [], missing = [];
    for (const it of recipe.items) {
      const found = data.filter((m) =>
        it.tokens.every((t) => m.name.toLowerCase().includes(t)) && sameSize(m.size, it.size)
      );
      if (found.length !== 1) {
        missing.push({
          item: it.label,
          reason: found.length ? "Ambiguous: " + found.length + " products match" : "Not in the dataset",
        });
        continue;
      }
      const best = rankOffers(found[0], opts)[0];
      if (!best) {
        missing.push({ item: it.label, reason: "No confirmed in-stock price" });
        continue;
      }
      lines.push({
        label: it.label,
        product: found[0],
        offer: best.offer,
        cents: best.cents,
        use: it.use,
        costCents: lineCost(best.cents, it.use[1], it.use[0]),
      });
    }
    const ok = !missing.length, total = sum(lines.map((l) => l.costCents));
    return {
      recipe,
      ok,
      lines,
      missing,
      totalCents: total,
      perServingCents: ok ? Math.ceil(total / recipe.servings) : null,
    };
  }
  const mealCandidates = (data, o) =>
    RECIPES.map((r) => recipeCost(r, data, o)).filter((c) => c.ok).map((c) => ({
      id: c.recipe.id,
      title: c.recipe.title,
      servings: c.recipe.servings,
      costCents: c.totalCents,
      perServingCents: c.perServingCents,
    }));
  function buildPlan(picks, need, o) {
    const counts = picks.map(() => 0);
    let served = 0, i = 0;
    while (served < need) {
      counts[i]++;
      served += picks[i].recipe.servings;
      i = (i + 1) % picks.length;
    }
    const use = new Map();
    picks.forEach((c, idx) =>
      counts[idx] && c.lines.forEach((l) => {
        const k = matchKey(l.product),
          e = use.get(k) || { product: l.product, offer: l.offer, cents: l.cents, frac: 0 };
        e.frac += (counts[idx] * l.use[0]) / l.use[1];
        use.set(k, e);
      })
    );
    const shopping = [...use.values()].map((e) => {
      const packs = Math.max(1, Math.ceil(e.frac - 1e-9));
      return Object.assign({}, e, { packs, lineCents: packs * e.cents });
    });
    const total = sum(shopping.map((s) => s.lineCents));
    return {
      ok: true,
      need,
      served,
      shopping,
      totalCents: total,
      remainingCents: o.budgetCents - total,
      over: total > o.budgetCents,
      schedule: picks.map((c, idx) => ({
        recipe: c.recipe,
        batches: counts[idx],
        servings: counts[idx] * c.recipe.servings,
      })).filter((s) => s.batches),
    };
  }
  function planMeals(data, o) {
    const costed = [], notes = [];
    for (const r of RECIPES) {
      const c = recipeCost(r, data, o);
      if (c.ok) costed.push(c);
      else notes.push({ recipe: r, missing: c.missing });
    }
    if (!costed.length) return { ok: false, notes };
    costed.sort((a, b) =>
      a.perServingCents - b.perServingCents || a.recipe.title.localeCompare(b.recipe.title)
    );
    // Compare full packs, not just the per-serving fractions. Four recipes keep the search small.
    const choices = [];
    for (let mask = 1; mask < 2 ** costed.length; mask++) {
      const subset = costed.filter((_, i) => mask & (1 << i));
      choices.push(buildPlan(subset, o.people * o.meals, o));
    }
    const plan = choices.sort((a, b) =>
      Number(a.over) - Number(b.over) ||
      (!a.over && b.schedule.length - a.schedule.length) || a.totalCents - b.totalCents
    )[0];
    plan.notes = notes;
    return plan;
  }

  // ---- WhatsApp ----
  const HELP =
    'AZ Labs Groceries (demo)\nSend a product name, e.g. "rice", or "barcode 6009522310363".\nI compare Pick n Pay, Checkers and Woolworths in the Western Cape. Prices in ZAR.';
  function parseCommand(text) {
    const t = str(String(text == null ? "" : text), 300);
    if (!t) return { type: "empty" };
    const l = t.toLowerCase();
    if (/^(help|hi|hello|menu|\?)$/.test(l)) return { type: "help" };
    const b = /^(?:barcode|ean|scan)\s+([\d\s-]+)$/.exec(l);
    if (b) return { type: "barcode", arg: b[1].replace(/[\s-]/g, "") };
    const p = /^(?:price|compare|find)\s+(.+)$/.exec(l);
    const q = cleanQuery(p ? p[1] : t);
    return q ? { type: "compare", arg: q } : { type: "help" };
  }
  function buildReply(cmd, r) {
    if (cmd.type === "empty" || cmd.type === "help") return HELP;
    if (cmd.type === "barcode") {
      const g = checkGtin(cmd.arg);
      if (!g.valid) return "That barcode is not valid. " + g.reason;
    }
    const stamp = r.source === "live"
      ? "API response, " + formatDateTime(r.asOf) + " · " + r.area +
        (r.unavailable?.length ? " · Partial, unavailable: " + r.unavailable.join(", ") : "")
      : "Sample data, " + formatDate(r.asOf);
    if (!r.matches || !r.matches.length) {
      if (r.unavailable?.length) return "No verified result. " + stamp;
      return 'No products found for "' + cmd.arg + '" (' + stamp + "). Try a shorter name.";
    }
    const blocks = r.matches.slice(0, 3).map((m) => {
      const s = compareSummary(m, { member: false });
      const head = "*" + m.name + "*\n" +
        (s.best
          ? "Cheapest in stock: " + s.ties.map((t) => t.offer.storeName).join(" / ") + " " +
            formatZAR(s.best.cents)
          : "No confirmed in-stock price");
      const lines = m.offers.map((o) =>
        "• " + o.storeName + ": " + (o.priceCents == null ? "no shelf price" : formatZAR(o.priceCents)) +
        (o.memberCents != null ? " (member card " + formatZAR(o.memberCents) + ")" : "") + " — " +
        STOCK_LABEL[o.stock] + " · " + evidence(o)
      );
      return [head].concat(lines).join("\n");
    });
    const extra = cmd.type === "barcode" && r.source !== "live"
      ? "\nSample barcodes illustrate an index match. Use live lookup to verify retailer codes."
      : "";
    const footer = "\n\n" + stamp + (r.source === "live" ? "" : " · Western Cape") + " · ZAR. Check in store." + extra;
    return blocks.join("\n\n").slice(0, 1500 - footer.length) + footer;
  }

  root.GroceryCore = {
    SNAPSHOT,
    STORE_NAMES,
    STOCK_LABEL,
    RECIPES,
    str,
    toCents,
    formatZAR,
    pct,
    formatPct,
    roundUp,
    formatDate,
    formatDateTime,
    validDate,
    parseSize,
    sameSize,
    unitPrice,
    evidence,
    normalizeOffer,
    normalizeMatch,
    loadSamples,
    normalizeCompare,
    toWire,
    cleanQuery,
    matchKey,
    mergeData,
    searchData,
    rankOffers,
    compareSummary,
    budgetSummary,
    suggestTrim,
    lineCost,
    portionCost,
    priceForMargin,
    marginOf,
    gapRows,
    upsertObs,
    trackChanges,
    dealsOf,
    filterDeals,
    gs1CheckDigit,
    checkGtin,
    evaluateTarget,
    draftAlert,
    recipeCost,
    mealCandidates,
    planMeals,
    parseCommand,
    buildReply,
  };
})(globalThis);
