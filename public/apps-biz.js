(function () {
  "use strict";
  const GS = globalThis.GS, C = globalThis.GroceryCore, h = GS.h, $ = C.formatZAR, A = GS.apps;
  const rand = (c) => (c / 100).toFixed(2);

  A["ingredient-costs"] = function (ctx) {
    const st = { mode: "margin", rows: [] };
    const rc = C.recipeCost(C.RECIPES[0], ctx.data, { member: false });
    if (rc.ok) {
      st.rows = rc.lines.map((l) => {
        const p = C.parseSize(l.product.size) || { qty: 1, unit: "g" };
        return {
          name: l.product.name,
          price: rand(l.cents),
          size: String(p.qty),
          unit: p.unit,
          used: String(Math.round((p.qty * l.use[0]) / l.use[1])),
        };
      });
    } else st.rows = [{ name: "", price: "", size: "", unit: "g", used: "" }];
    const dish = h("input", {
      type: "text",
      value: rc.ok ? "Beans on rice" : "My dish",
      maxlength: 60,
      oninput: calc,
    });
    const por = h("input", { type: "number", min: 1, max: 500, value: rc.ok ? 2 : 1, oninput: calc });
    const mar = h("input", {
      type: "number",
      min: 0,
      max: 90,
      step: 0.5,
      value: 65,
      oninput: () => {
        st.mode = "margin";
        calc();
      },
    });
    const pri = h("input", {
      type: "text",
      inputmode: "decimal",
      oninput: () => {
        st.mode = "price";
        calc();
      },
    });
    const rowsEl = h("div"), out = h("div", { "aria-live": "polite" });
    const fnum = (s) => {
      const n = parseFloat(String(s).replace(",", "."));
      return /^\s*\d+([.,]\d+)?\s*$/.test(String(s)) ? n : null;
    };
    function rowCost(r) {
      if (!r.name && !r.price && !r.size && !r.used) return { empty: true };
      const pc = C.toCents(r.price), sz = fnum(r.size), us = fnum(r.used);
      if (pc == null || !(sz > 0) || us == null) {
        return {
          err: (r.name || "Unnamed row") + ": enter a pack price, a pack size above 0 and an amount used.",
        };
      }
      return { cents: C.lineCost(pc, sz, us), frac: Math.round((us / sz) * 1000) / 10 };
    }
    function calc() {
      const res = st.rows.map(rowCost),
        errs = res.filter((x) => x.err).map((x) => x.err),
        live = res.filter((x) => !x.empty);
      const n = Number(por.value);
      if (!Number.isInteger(n) || n < 1) errs.push("Portions must be a whole number of 1 or more.");
      if (errs.length || !live.length) {
        out.replaceChildren(
          errs.length ? GS.note(errs.join(" "), "bad") : GS.note("Add at least one ingredient."),
        );
        return;
      }
      const total = live.reduce((s, x) => s + x.cents, 0), cost = C.portionCost(total, n);
      let price, margin;
      if (st.mode === "margin") {
        margin = Number(mar.value);
        if (!(margin >= 0 && margin <= 90)) {
          out.replaceChildren(GS.note("Margin must be between 0% and 90%.", "bad"));
          return;
        }
        price = C.roundUp(C.priceForMargin(cost, margin), 50);
        pri.value = rand(price);
        pri.setAttribute("aria-invalid", "false");
      } else {
        price = C.toCents(pri.value);
        pri.setAttribute("aria-invalid", price == null ? "true" : "false");
        if (price == null || price === 0) {
          out.replaceChildren(GS.note("Enter a valid selling price in rand.", "bad"));
          return;
        }
      }
      const real = C.marginOf(cost, price);
      out.replaceChildren(
        h(
          "div",
          { class: "stats" },
          GS.stat("Dish cost", $(total)),
          GS.stat("Cost per portion", $(cost)),
          GS.stat("Selling price / portion", $(price)),
          GS.stat("Gross margin", real + "%", real < 0 ? "bad" : "ok"),
          GS.stat("Profit / portion", $(price - cost), price < cost ? "bad" : "ok"),
        ),
        price < cost ? GS.note("This price is below cost.", "bad") : "",
        h(
          "p",
          { class: "muted" },
          "Margin = (price − cost) ÷ price. Margin-mode prices round up to the next R0.50. VAT, labour, wastage and overheads are not included; add them as cost rows if needed.",
        ),
      );
    }
    function renderRows() {
      const body = st.rows.map((r, i) => {
        const cost = h("span"),
          upd = () => {
            const c = rowCost(r);
            cost.textContent = c.cents != null
              ? $(c.cents) + " (" + c.frac + "% of pack)"
              : c.empty
              ? "—"
              : "check inputs";
          };
        const bind = (k, attrs) =>
          h(
            "input",
            Object.assign({
              type: "text",
              value: r[k],
              oninput: (e) => {
                r[k] = e.target.value;
                upd();
                calc();
              },
            }, attrs),
          );
        const fill = h(
          "select",
          {
            "aria-label": "Fill row " + (i + 1) + " from product",
            onchange: (e) => {
              const m = ctx.data[Number(e.target.value)],
                b = m && C.rankOffers(m, { member: false })[0],
                p = m && C.parseSize(m.size);
              if (!m) return;
              if (!b || !p) {
                fill.value = "";
                return;
              }
              Object.assign(r, { name: m.name, price: rand(b.cents), size: String(p.qty), unit: p.unit });
              renderRows();
              calc();
            },
          },
          h("option", { value: "" }, "Fill from product…"),
          ...ctx.data.map((m, j) => {
            const b = C.rankOffers(m, { member: false })[0];
            return h("option", { value: j, disabled: !b || !C.parseSize(m.size) }, m.name);
          }),
        );
        upd();
        return [
          bind("name", { "aria-label": "Ingredient " + (i + 1), maxlength: 60 }),
          fill,
          bind("price", { inputmode: "decimal", "aria-label": "Pack price" }),
          bind("size", { inputmode: "decimal", "aria-label": "Pack size" }),
          GS.select([["g", "g"], ["ml", "ml"], ["each", "each"]], r.unit, (v) => {
            r.unit = v;
          }),
          bind("used", { inputmode: "decimal", "aria-label": "Amount used" }),
          cost,
          h("button", {
            type: "button",
            class: "btn alt sm",
            onclick: () => {
              st.rows.splice(i, 1);
              if (!st.rows.length) st.rows.push({ name: "", price: "", size: "", unit: "g", used: "" });
              renderRows();
              calc();
            },
          }, "Remove"),
        ];
      });
      rowsEl.replaceChildren(
        GS.table("Ingredients", [
          "Ingredient",
          "Source",
          "Pack price (R)",
          "Pack size",
          "Unit",
          "Used",
          "Line cost",
          "",
        ], body),
      );
    }
    ctx.rerender = () => {
      renderRows();
    };
    renderRows();
    calc();
    return h(
      "div",
      null,
      GS.card(
        "Dish",
        h(
          "div",
          { class: "row" },
          GS.field("Dish name", dish),
          GS.field("Portions", por),
          GS.field("Target margin (%)", mar),
          GS.field("Selling price (R)", pri, "Edit either margin or price"),
        ),
      ),
      GS.card(
        "Ingredients (pack fraction costing)",
        rowsEl,
        h("button", {
          type: "button",
          class: "btn alt",
          onclick: () => {
            st.rows.push({ name: "", price: "", size: "", unit: "g", used: "" });
            renderRows();
          },
        }, "Add ingredient"),
        h(
          "p",
          { class: "muted" },
          "Line cost = pack price × amount used ÷ pack size. Prefilled rows use cheapest confirmed prices from " +
            GS.stamp(ctx.data[0] || { source: "sample", asOf: C.SNAPSHOT.date }) + ". Edit freely.",
        ),
      ),
      GS.card("Result", out),
      GS.liveSearch(ctx),
    );
  };

  A["competitor-pricing"] = function (ctx) {
    const st = { mine: {}, member: false, confirmed: true, excl: "" };
    if (ctx.data[0]) st.mine[C.matchKey(ctx.data[0])] = "17.49";
    const out = h("div", { "aria-live": "polite" }), sumEl = h("div");
    let updaters = [];
    function rivals(m) {
      const offs = m.offers.filter((o) => o.store !== st.excl && o.stock !== "out_of_stock");
      return st.confirmed
        ? C.rankOffers({ offers: offs }, { member: st.member }).map((r) => ({
          label: r.offer.storeName,
          cents: r.cents,
        }))
        : offs.filter((o) => o.priceCents != null).map((o) => {
          const card = st.member && o.memberCents != null && o.memberCents < o.priceCents;
          return {
            label: o.storeName + (card ? " (member)" : "") +
              (o.stock === "unknown" ? " (stock unknown)" : ""),
            cents: card ? o.memberCents : o.priceCents,
          };
        });
    }
    function render() {
      updaters = [];
      const rows = ctx.data.map((m) => {
        const key = C.matchKey(m), cells = [h("td"), h("td"), h("td"), h("td")];
        const inp = h("input", {
          type: "text",
          inputmode: "decimal",
          placeholder: "R",
          value: st.mine[key] || "",
          "aria-label": "Your price for " + m.name,
          oninput: (e) => {
            st.mine[key] = e.target.value;
            upd();
            sum();
          },
        });
        function upd() {
          const mine = C.toCents(st.mine[key]), raw = (st.mine[key] || "").trim();
          inp.setAttribute("aria-invalid", raw && mine == null ? "true" : "false");
          const set = (a, b, c, d) =>
            [a, b, c, d].forEach((t, i) => {
              cells[i].replaceChildren(t);
            });
          if (!raw) {
            set("Enter your price", "", "", "");
            upd.state = null;
            return;
          }
          if (mine == null) {
            set("Invalid amount", "", "", "");
            upd.state = null;
            return;
          }
          const g = C.gapRows(mine, rivals(m));
          upd.state = g[0] ? g[0].state : "none";
          if (!g[0]) {
            set("No rival price available", "", "", "");
            return;
          }
          const r = g[0];
          set(
            r.label + " " + $(r.cents),
            (r.gapCents > 0 ? "+" : "") + $(r.gapCents),
            C.formatPct(r.gapPct),
            r.state === "higher"
              ? GS.badge("You are higher", "warn")
              : r.state === "lower"
              ? GS.badge("You are lower", "ok")
              : GS.badge("Matched", "ok"),
          );
        }
        updaters.push(upd);
        upd();
        return h(
          "tr",
          null,
          h("td", null, m.name, h("div", { class: "muted" }, GS.stamp(m))),
          h("td", null, inp),
          ...cells,
        );
      });
      out.replaceChildren(
        h(
          "div",
          { class: "scroll", role: "region", tabindex: "0", "aria-label": "Price gaps" },
          h(
            "table",
            null,
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                ["Product", "Your price (R)", "Cheapest rival", "Gap (you − rival)", "Gap %", "Position"].map(
                  (x) => h("th", { scope: "col" }, x),
                ),
              ),
            ),
            h("tbody", null, rows),
          ),
        ),
      );
      sum();
    }
    function sum() {
      const s = updaters.map((u) => u.state), n = (k) => s.filter((x) => x === k).length;
      sumEl.replaceChildren(
        h(
          "div",
          { class: "stats" },
          GS.stat("Priced above cheapest rival", n("higher"), n("higher") ? "bad" : ""),
          GS.stat("At or below", n("lower") + n("match"), "ok"),
          GS.stat("No rival data", n("none")),
          GS.stat("Not entered", s.filter((x) => x == null).length),
        ),
      );
    }
    const fillSel = GS.select(Object.entries(C.STORE_NAMES), "pnp", () => {});
    ctx.rerender = render;
    render();
    return h(
      "div",
      null,
      GS.card(
        "Settings",
        h(
          "div",
          { class: "row" },
          h(
            "label",
            { class: "check" },
            h("input", {
              type: "checkbox",
              checked: true,
              onchange: (e) => {
                st.confirmed = e.target.checked;
                render();
              },
            }),
            "Only rivals with confirmed stock",
          ),
          h(
            "label",
            { class: "check" },
            h("input", {
              type: "checkbox",
              onchange: (e) => {
                st.member = e.target.checked;
                render();
              },
            }),
            "Count rival member prices",
          ),
          GS.field(
            "Ignore my own store",
            GS.select([["", "None"]].concat(Object.entries(C.STORE_NAMES)), "", (v) => {
              st.excl = v;
              render();
            }),
          ),
        ),
        h(
          "div",
          { class: "row" },
          GS.field("Demo: copy this store’s shelf prices into “Your price”", fillSel),
          h("button", {
            type: "button",
            class: "btn alt",
            onclick: () => {
              st.mine = {};
              for (const m of ctx.data) {
                const o = m.offers.find((x) => x.store === fillSel.value && x.priceCents != null);
                if (o) st.mine[C.matchKey(m)] = rand(o.priceCents);
              }
              render();
            },
          }, "Fill demo prices"),
        ),
        GS.note(
          "The first row starts with an editable example price of R17.49. The gap shows your price minus the cheapest rival price. The percentage uses the rival price as its base.",
        ),
      ),
      sumEl,
      out,
      GS.liveSearch(ctx),
    );
  };

  A["inflation-tracker"] = function (ctx) {
    const st = { obs: [], base: {} };
    const keySel = h("select"),
      dt = h("input", { type: "date" }),
      pr = h("input", { type: "text", inputmode: "decimal", placeholder: "0.00" });
    const msg = h("p", { class: "muted", role: "status" }),
      res = h("div", { "aria-live": "polite" }),
      obsEl = h("div");
    function ingest() {
      for (const m of ctx.data) {
        for (const o of m.offers) {
          if (o.priceCents != null) {
            C.upsertObs(st.obs, {
              key: C.matchKey(m) + "|" + o.store,
              label: m.name,
              storeName: o.storeName,
              date: (o.observedAt || o.fetchedAt || m.asOf).slice(0, 10),
              cents: o.priceCents,
              src: m.source === "live" ? C.evidence(o) : "AZ Labs sample",
            }, false);
          }
        }
      }
    }
    function options() {
      keySel.replaceChildren(
        ...ctx.data.flatMap((m) =>
          m.offers.filter((o) => o.priceCents != null).map((o) =>
            h("option", { value: C.matchKey(m) + "|" + o.store }, m.name + " — " + o.storeName)
          )
        ),
      );
    }
    function renderRes() {
      const t = C.trackChanges(st.obs, st.base);
      if (!t.rows.length) {
        res.replaceChildren(
          GS.note(
            "No change to show yet. A change needs two dated prices for the same product at the same store. The bundled data has one date (" +
              C.formatDate(C.SNAPSHOT.date) +
              "); add an earlier price you recorded, or come back after a later live check.",
            "warn",
          ),
        );
        return;
      }
      const rows = t.rows.map((
        r,
      ) => [
        r.label,
        r.storeName,
        GS.select(r.dates.map((d) => [d, C.formatDate(d)]), r.baseDate, (v) => {
          st.base[r.key] = v;
          renderRes();
        }),
        $(r.baseCents),
        C.formatDate(r.latestDate),
        $(r.latestCents),
        r.diffCents == null ? "Baseline is the latest date" : (r.diffCents > 0 ? "+" : "") + $(r.diffCents),
        C.formatPct(r.pct),
      ]);
      res.replaceChildren(
        GS.table("Like-for-like changes", [
          "Product",
          "Store",
          "Baseline date",
          "Baseline",
          "Latest date",
          "Latest",
          "Change",
          "Change %",
        ], rows),
        t.basket.n
          ? h(
            "div",
            { class: "stats" },
            GS.stat("Products included", t.basket.n),
            GS.stat("Baseline total", $(t.basket.baseCents)),
            GS.stat("Latest total", $(t.basket.latestCents)),
            GS.stat("Basket change", C.formatPct(t.basket.pct), t.basket.pct > 0 ? "bad" : "ok"),
          )
          : "",
      );
    }
    function renderObs() {
      const sorted = st.obs.slice().sort((
        a,
        b,
      ) => (a.label + a.storeName + a.date < b.label + b.storeName + b.date ? -1 : 1));
      obsEl.replaceChildren(
        GS.table(
          "Observations",
          ["Product", "Store", "Date", "Price", "Source", ""],
          sorted.map((
            o,
          ) => [
            o.label,
            o.storeName,
            C.formatDate(o.date),
            $(o.cents),
            o.src,
            h("button", {
              type: "button",
              class: "btn alt sm",
              onclick: () => {
                st.obs = st.obs.filter((x) => x !== o);
                renderObs();
                renderRes();
              },
            }, "Delete"),
          ]),
        ),
      );
    }
    function addObs() {
      const c = C.toCents(pr.value), k = keySel.value, opt = keySel.selectedOptions[0];
      dt.setAttribute("aria-invalid", C.validDate(dt.value) ? "false" : "true");
      pr.setAttribute("aria-invalid", c == null ? "true" : "false");
      if (!k || !C.validDate(dt.value) || c == null) {
        msg.textContent = "Pick a product, a valid date and a valid price.";
        return;
      }
      const m = ctx.data.find((x) => k.startsWith(C.matchKey(x) + "|")),
        store = k.slice(k.lastIndexOf("|") + 1);
      C.upsertObs(st.obs, {
        key: k,
        label: m.name,
        storeName: C.STORE_NAMES[store] || store,
        date: dt.value,
        cents: c,
        src: "You entered",
      }, true);
      msg.textContent = "Saved. Same product, store and date replace the earlier entry.";
      renderObs();
      renderRes();
    }
    ctx.rerender = () => {
      ingest();
      options();
      renderObs();
      renderRes();
    };
    ingest();
    options();
    renderObs();
    renderRes();
    return h(
      "div",
      null,
      GS.note(
        "A personal like-for-like tracker, not official CPI (Statistics South Africa publishes the official index). No history is invented: you supply earlier prices.",
      ),
      GS.card(
        "Add a dated price you recorded",
        h(
          "div",
          { class: "row" },
          GS.field("Product and store", keySel),
          GS.field("Date", dt),
          GS.field("Shelf price (R)", pr),
          h("button", { type: "button", class: "btn", onclick: addObs }, "Save observation"),
        ),
        h("button", {
          type: "button",
          class: "btn alt sm",
          onclick: () => {
            dt.value = "2026-10-31";
            pr.value = "15.99";
            msg.textContent = "Example values only (not real history). Edit them, then save.";
          },
        }, "Fill example values"),
        msg,
      ),
      GS.card("Changes (editable baseline)", res),
      GS.card("Observations", obsEl),
      GS.liveSearch(ctx, { placeholder: "Check today’s price, e.g. rice" }),
    );
  };

  A["price-monitor"] = function (ctx) {
    const st = { targets: [] };
    let seq = 0;
    for (const m of ctx.data.slice(0, 3)) {
      const b = C.rankOffers(m, { member: false })[0];
      if (b) {
        st.targets.push({
          id: ++seq,
          key: C.matchKey(m),
          store: "",
          member: false,
          target: rand(Math.floor((b.cents * 9) / 100) * 10),
        });
      }
    }
    const list = h("div"),
      out = h("div", { "aria-live": "polite" }),
      exp = h("textarea", { readonly: true, "aria-label": "targets.json for the CLI" }),
      msg = h("p", { class: "muted", role: "status" });
    const byKey = (k) => ctx.data.find((m) => C.matchKey(m) === k);
    function renderTargets() {
      const rows = st.targets.map((t) => {
        const prod = GS.select(ctx.data.map((m) => [C.matchKey(m), m.name]), t.key, (v) => {
          t.key = v;
          exportJson();
        });
        prod.setAttribute("aria-label", "Product");
        const tin = h("input", {
          type: "text",
          inputmode: "decimal",
          value: t.target,
          "aria-label": "Target price in rand",
          oninput: (e) => {
            t.target = e.target.value;
            e.target.setAttribute("aria-invalid", C.toCents(t.target) == null ? "true" : "false");
            exportJson();
          },
        });
        return [
          prod,
          GS.select([["", "Any store"]].concat(Object.entries(C.STORE_NAMES)), t.store, (v) => {
            t.store = v;
            exportJson();
          }),
          tin,
          h("input", {
            type: "checkbox",
            checked: t.member,
            "aria-label": "Count member price",
            onchange: (e) => {
              t.member = e.target.checked;
              exportJson();
            },
          }),
          h("button", {
            type: "button",
            class: "btn alt sm",
            onclick: () => {
              st.targets = st.targets.filter((x) => x !== t);
              renderTargets();
            },
          }, "Remove"),
        ];
      });
      list.replaceChildren(
        rows.length
          ? GS.table("Targets", ["Product", "Store", "Target (R)", "Member price", ""], rows)
          : GS.note("No targets yet. Add one below."),
      );
      exportJson();
    }
    function parsed() {
      return st.targets.map((t) => ({ t: Object.assign({}, t, { targetCents: C.toCents(t.target) }) })).map((
        x,
      ) => x.t);
    }
    function exportJson() {
      exp.value = JSON.stringify(
        parsed().map((t) => {
          const m = byKey(t.key);
          return m &&
            { name: m.name, size: m.size, target: t.target, store: t.store || null, member: t.member };
        }).filter(Boolean),
        null,
        2,
      );
    }
    function run(data = ctx.data, lookups) {
      const ts = parsed(), bad = ts.filter((t) => t.targetCents == null);
      if (!ts.length) {
        out.replaceChildren(GS.note("Add a target first.", "warn"));
        return;
      }
      if (bad.length) {
        out.replaceChildren(GS.note("Fix invalid target prices before checking.", "bad"));
        return;
      }
      const results = ts.map((t) => {
        const lookup = lookups?.get(byKey(t.key)?.name);
        return { t, res: C.evaluateTarget(t, lookups ? lookup?.matches || [] : data, lookup?.unavailable) };
      }),
        LBL = {
          partial: ["Partial results, no alert", "warn"],
          ambiguous: ["Ambiguous product", "warn"],
          hit: ["Target reached", "ok"],
          above: ["Above target", "warn"],
          no_confirmed_stock: ["No confirmed stock", "warn"],
          not_found: ["Not in data", "bad"],
          store_not_listed: ["Store not listed", "warn"],
        };
      out.replaceChildren(
        GS.table(
          "Check results",
          ["Product", "Best confirmed", "Store", "Target", "Gap", "Status", "Data"],
          results.map((
            { t, res },
          ) => [
            res.match ? res.match.name : (byKey(t.key) || { name: "Unknown" }).name,
            res.best ? $(res.best.cents) + (res.best.kind === "member" ? " (member)" : "") : "—",
            res.best ? res.best.offer.storeName : "—",
            $(t.targetCents),
            res.best ? (res.gapCents > 0 ? "+" : "") + $(res.gapCents) : "—",
            GS.badge(LBL[res.status][0], LBL[res.status][1]),
            res.match ? GS.stamp(res.match) + (res.best ? " · " + C.evidence(res.best.offer) : "") : res.unavailable?.join(", ") || "—",
          ]),
        ),
        h("h3", null, "Draft alert (never sent automatically)"),
        h("textarea", { readonly: true, "aria-label": "Draft alert text" }, C.draftAlert(results)),
      );
    }
    async function liveRun() {
      const ts = parsed().filter((t) => byKey(t.key)), names = [...new Set(ts.map((t) => byKey(t.key).name))];
      if (!names.length) {
        msg.textContent = "Add a target first.";
        return;
      }
      const lookups = new Map();
      out.replaceChildren();
      for (let i = 0; i < names.length; i++) {
        msg.textContent = "Live check " + (i + 1) + " of " + names.length + "…";
        try {
          const r = await GS.live.compare(names[i]);
          lookups.set(names[i], r);
        } catch (e) {
          msg.textContent = "Stopped. " + e.message;
          return;
        }
      }
      msg.textContent = "Live check done (" + names.length +
        " searches). Matched on exact name and size only.";
      run([], lookups);
    }
    ctx.rerender = renderTargets;
    renderTargets();
    return h(
      "div",
      null,
      GS.card(
        "Targets",
        list,
        h("button", {
          type: "button",
          class: "btn alt",
          onclick: () => {
            const m = ctx.data[0];
            if (m) {
              st.targets.push({ id: ++seq, key: C.matchKey(m), store: "", member: false, target: "10.00" });
              renderTargets();
            }
          },
        }, "Add target"),
        GS.note(
          "Default targets start about 10% below the sample prices. Edit them to try your own thresholds.",
        ),
      ),
      GS.card(
        "Run a check",
        h(
          "div",
          { class: "row" },
          h(
            "button",
            { type: "button", class: "btn", onclick: () => run() },
            "Simulate check on loaded data",
          ),
          h(
            "button",
            { type: "button", class: "btn alt", disabled: !GS.live.available(), onclick: liveRun },
            "Check live (1 request per distinct product)",
          ),
        ),
        msg,
        out,
      ),
      GS.card(
        "Schedule it",
        h(
          "p",
          null,
          "Save this as targets.json, then run the CLI from cron or a scheduler. It prints a report, exits 2 when a target is reached, and never sends anything.",
        ),
        exp,
        h(
          "p",
          { class: "muted" },
          "node cli/price-monitor.mjs --targets targets.json            (offline sample data)",
        ),
        h(
          "p",
          { class: "muted" },
          "AZLABS_API_KEY=… node cli/price-monitor.mjs --targets targets.json --live --max-requests 10",
        ),
        h(
          "p",
          { class: "muted" },
          "cron: 0 7 * * *  cd /path/to/repo && node cli/price-monitor.mjs --targets targets.json --live",
        ),
      ),
      GS.liveSearch(ctx),
    );
  };
})();
