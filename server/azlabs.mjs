import { httpErr, readLimited } from "./security.mjs";

const BASE = "https://azlabs.ai/api/v1/grocery";
export const PLAN_LIMITS = {
  free: { day: 50, month: 250 },
  starter: { day: 1000, month: 25000 },
  pro: { day: 6000, month: 150000 },
};

export function createUpstream(
  { apiKey, plan = "free", dailyLimit, monthlyLimit, cacheMs = 600000, timeoutMs = 10000, fetchImpl = fetch },
) {
  const lim = PLAN_LIMITS[plan];
  if (!Object.hasOwn(PLAN_LIMITS, plan)) throw new Error("Unknown plan");
  const maxDay = dailyLimit ?? Math.floor(lim.day * 0.8),
    maxMonth = monthlyLimit ?? Math.floor(lim.month * 0.9);
  if (
    !Number.isInteger(maxDay) || maxDay < 1 || maxDay > lim.day ||
    !Number.isInteger(maxMonth) || maxMonth < 1 || maxMonth > lim.month
  ) {
    throw new Error("Live request caps must be positive integers within the selected plan.");
  }
  const counts = { day: "", d: 0, month: "", m: 0 };
  const cache = new Map();
  let pausedUntil = 0;

  function take() {
    const now = new Date(), day = now.toISOString().slice(0, 10), month = day.slice(0, 7);
    if (counts.day !== day) {
      counts.day = day;
      counts.d = 0;
    }
    if (counts.month !== month) {
      counts.month = month;
      counts.m = 0;
    }
    if (counts.d >= maxDay || counts.m >= maxMonth) throw httpErr(429, "quota_guard");
    counts.d++;
    counts.m++;
  }

  async function get(path, params) {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, v);
    const key = url.pathname + url.search, hit = cache.get(key);
    if (hit && Date.now() - hit.t < cacheMs) return hit.data;
    if (pausedUntil > Date.now()) {
      throw httpErr(429, "upstream_quota", Math.ceil((pausedUntil - Date.now()) / 1000));
    }
    take();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
    let res, text;
    try {
      res = await fetchImpl(url, {
        headers: {
          Authorization: "Bearer " + apiKey,
          Accept: "application/json",
          "X-AZLabs-Client": "direct",
          "User-Agent": "grocery-starters/1.0",
        },
        signal: ctl.signal,
        redirect: "error",
      });
      if (res.status === 404) throw httpErr(404, "not_found");
      if (res.status === 401 || res.status === 403) throw httpErr(502, "upstream_auth");
      if (res.status === 402 || res.status === 429) {
        const header = res.headers.get("retry-after") || "";
        const seconds = /^\d+$/.test(header)
          ? Number(header)
          : Math.ceil((Date.parse(header) - Date.now()) / 1000);
        const retryAfter = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 60;
        pausedUntil = Date.now() + retryAfter * 1000;
        throw httpErr(429, "upstream_quota", retryAfter);
      }
      if (res.status === 400 || res.status === 422) throw httpErr(422, "upstream_rejected");
      if (!res.ok) throw httpErr(502, "upstream_error");
      text = await readLimited(res, 1024 * 1024);
    } catch (e) {
      if (e.status) throw e;
      throw httpErr(502, "upstream_unavailable");
    } finally {
      clearTimeout(timer);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw httpErr(502, "bad_upstream");
    }
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(key, { t: Date.now(), data });
    return data;
  }

  return {
    compare: (q) => get("/compare", { q, country: "ZA", area: "western-cape" }),
    barcode: (digits) => {
      if (!/^\d{8,14}$/.test(digits)) throw httpErr(422, "invalid_barcode");
      return get("/barcode/" + digits, { area: "western-cape" });
    },
    usage: () => ({ day: counts.d, month: counts.m, maxDay, maxMonth }),
  };
}
