(function () {
  "use strict";
  const C = globalThis.GroceryCore;
  const GS = (globalThis.GS = { apps: {} });
  const add = (el, k) => {
    if (k == null || k === false) return;
    if (Array.isArray(k)) k.forEach((x) => add(el, x));
    else el.append(k);
  };
  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else if (k === "class") el.className = v;
        else el.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  GS.h = h;
  let uid = 0;
  GS.field = (label, control, hint) => {
    const id = "f" + ++uid, w = h("div", { class: "field" }, h("label", { for: id }, label), control);
    control.id = id;
    if (hint) {
      w.append(h("small", { id: id + "h" }, hint));
      control.setAttribute("aria-describedby", id + "h");
    }
    return w;
  };
  GS.select = (opts, val, fn) => {
    const s = h("select", { onchange: (e) => fn(e.target.value) });
    opts.forEach(([v, l]) => {
      const o = h("option", { value: v }, l);
      if (v === val) o.selected = true;
      s.append(o);
    });
    return s;
  };
  GS.note = (t, tone) => h("p", { class: "note " + (tone || "") }, t);
  GS.badge = (t, tone) => h("span", { class: "badge " + (tone || "") }, t);
  GS.stat = (l, v, tone) =>
    h("div", { class: "stat " + (tone || "") }, h("span", null, l), h("strong", null, v));
  GS.card = (title, ...kids) => h("section", { class: "card" }, h("h2", null, title), kids);
  GS.table = (caption, heads, rows) =>
    h(
      "div",
      { class: "scroll", role: "region", "aria-label": caption, tabindex: "0" },
      h(
        "table",
        null,
        h("caption", { class: "sr" }, caption),
        h("thead", null, h("tr", null, heads.map((x) => h("th", { scope: "col" }, x)))),
        h("tbody", null, rows.map((r) => h("tr", null, r.map((c) => h("td", null, c))))),
      ),
    );
  GS.stamp = (m) =>
    (m.source === "live" ? "API response · " + C.formatDateTime(m.asOf) : "Sample · " + C.formatDate(m.asOf)) +
    " · " + (m.area || C.SNAPSHOT.area) + ", ZAR" + (m.unavailable?.length ? " · Partial, unavailable: " + m.unavailable.join(", ") : "");
  GS.baseData = () => C.loadSamples(globalThis.SAMPLES);
  const TONE = { in_stock: "ok", out_of_stock: "bad", unknown: "warn" };
  GS.stockBadge = (s) => GS.badge(C.STOCK_LABEL[s], TONE[s]);
  GS.offersTable = (m, member) => {
    const s = C.compareSummary(m, { member }), best = new Set(s.ties.map((t) => t.offer));
    const order = s.ranked.map((r) => r.offer).concat(s.excluded.map((x) => x.offer));
    const rows = order.map((o) => {
      const up = C.unitPrice(o.priceCents, m.size);
      return [
        h("span", null, o.storeName, " ", best.has(o) ? GS.badge("Cheapest confirmed", "ok") : null),
        o.priceCents == null ? "—" : C.formatZAR(o.priceCents),
        o.memberCents == null ? "—" : C.formatZAR(o.memberCents) + " (card)",
        GS.stockBadge(o.stock),
        [...o.promotions, C.evidence(o)].join("; "),
        up ? C.formatZAR(up.cents) + " / " + up.per : "—",
      ];
    });
    return GS.table("Offers for " + m.name, [
      "Store",
      "Shelf price",
      "Member price",
      "Stock",
      "Terms and source",
      "Unit price",
    ], rows);
  };

  // ---- live client (server mode only, user-initiated) ----
  const L = (GS.live = {
    server: parent === window && !!document.querySelector('meta[name="gs-mode"][content="server"]'),
    cfg: null,
    password: "",
  });
  L.init = async () => {
    if (!L.server) return;
    try {
      const r = await fetch("api/config", { credentials: "omit", cache: "no-store" });
      L.cfg = r.ok ? await r.json() : null;
    } catch (e) {
      L.cfg = null;
    }
  };
  L.available = () => !!(L.cfg && L.cfg.live);
  L.why =
    () => (!L.server
      ? "Live data is off in this static demo. Run node server.mjs <slug> with AZLABS_API_KEY and GROCERY_STARTER_PASSWORD to enable it."
      : !L.cfg
      ? "The starter server did not answer its config request."
      : L.cfg.live
      ? ""
      : String(L.cfg.liveReason || "Live data is not configured."));
  const MSG = {
    400: "The server rejected that input.",
    401: "Wrong live password.",
    404: "Not found.",
    413: "Request too large.",
    422: "Invalid input.",
    429: "Rate or quota limit reached. Try again later.",
    502: "AZ Labs data is unavailable right now.",
    503: "Live mode is not available right now.",
  };
  L.call = async (path, body) => {
    if (!L.available() && !(path === "api/meal-plan/ai" && L.cfg?.ollama?.enabled)) throw new Error(L.why());
    if (!L.password) throw new Error("Enter the live password first.");
    let r;
    try {
      r = await fetch(path, {
        method: body ? "POST" : "GET",
        credentials: "omit",
        cache: "no-store",
        body: body ? JSON.stringify(body) : undefined,
        headers: Object.assign(
          { "x-starter-password": L.password },
          body ? { "content-type": "application/json" } : {},
        ),
      });
    } catch (e) {
      throw new Error("Could not reach the starter server.");
    }
    let data = null;
    try {
      data = await r.json();
    } catch (e) { /* non-JSON error body */ }
    if (!r.ok) {
      const e = new Error(
        data && data.reason ? String(data.reason).slice(0, 200) : MSG[r.status] || "Live request failed.",
      );
      e.status = r.status;
      throw e;
    }
    return data;
  };
  const norm = (raw) => {
    try {
      return C.normalizeCompare(raw);
    } catch (e) {
      throw new Error("The server returned an unexpected response.");
    }
  };
  L.compare = async (q) => norm(await L.call("api/compare?q=" + encodeURIComponent(q)));
  L.barcode = async (d) => norm(await L.call("api/barcode/" + encodeURIComponent(d)));
  L.post = (path, body) => L.call(path, body);

  GS.livePanel = () => {
    const pw = h("input", {
      type: "password",
      autocomplete: "off",
      oninput: (e) => {
        L.password = e.target.value;
      },
    });
    const status = L.available() ? "available" : L.cfg?.ollama?.enabled ? "off · local AI available" : "off";
    return h(
      "details",
      { class: "card live" },
      h("summary", null, "Live data: " + status),
      L.available() || L.cfg?.ollama?.enabled
        ? h(
          "div",
          null,
          GS.field(
            "Live password",
            pw,
            "Kept in memory only. Each live lookup uses one AZ Labs request. Local AI runs separately.",
          ),
        )
        : GS.note(L.why(), "warn"),
    );
  };
  GS.liveSearch = (ctx, opts) => {
    if (!L.server) return null;
    const msg = h("p", { class: "muted", role: "status" }, L.available() ? "" : L.why());
    const q = h("input", {
      type: "search",
      maxlength: 80,
      placeholder: (opts && opts.placeholder) || "e.g. maize meal",
    });
    const btn = h(
      "button",
      { type: "button", class: "btn", disabled: !L.available() },
      "Search live (1 request)",
    );
    const run = async () => {
      const query = C.cleanQuery(q.value);
      if (!query) {
        msg.textContent = "Enter at least 2 characters.";
        return;
      }
      btn.disabled = true;
      msg.textContent = "Searching…";
      try {
        const r = await L.compare(query);
        if (!r.matches.length) msg.textContent = "No products matched “" + query + "”. Nothing was added.";
        else {
          ctx.merge(r.matches);
          msg.textContent = "Added " + r.matches.length + " product(s), fetched " +
            C.formatDateTime(r.fetchedAt) + "." +
            (r.unavailable.length ? " Unavailable: " + r.unavailable.join(", ") + "." : "");
        }
      } catch (e) {
        msg.textContent = e.message;
      } finally {
        btn.disabled = !L.available();
      }
    };
    btn.addEventListener("click", run);
    q.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        run();
      }
    });
    return h(
      "section",
      { class: "card live" },
      h("h2", null, "Add products from live data (optional)"),
      h("div", { class: "row" }, GS.field("Product search", q), btn),
      msg,
    );
  };
})();
