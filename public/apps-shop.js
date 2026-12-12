(function () {
  "use strict";
  const GS = globalThis.GS, C = globalThis.GroceryCore, h = GS.h, $ = C.formatZAR, A = GS.apps;

  A["price-comparison"] = function (ctx) {
    const st = { q: parent === window ? "" : "beans", member: false },
      out = h("div", { "aria-live": "polite" });
    const q = h("input", {
      type: "search",
      placeholder: "e.g. rice or cola",
      oninput: (e) => {
        st.q = e.target.value;
        render();
      },
    });
    q.value = st.q;
    const mem = h("input", {
      type: "checkbox",
      onchange: (e) => {
        st.member = e.target.checked;
        render();
      },
    });
    function card(m) {
      const s = C.compareSummary(m, { member: st.member });
      const line = !s.best
        ? GS.note("No store has confirmed in-stock pricing, so no cheapest offer is claimed.", "warn")
        : h(
          "p",
          { class: "result" },
          "Cheapest confirmed: " + s.ties.map((t) => t.offer.storeName).join(" / ") + " at " +
            $(s.best.cents) + (s.best.kind === "member" ? " (member price)" : ""),
          s.savingsCents
            ? " · save " + $(s.savingsCents) + " (" + s.pct + "%) vs " + s.worst.offer.storeName
            : s.savingsCents === null ? " · no verified savings comparison"
            : s.ranked.length > 1
            ? " · equal confirmed prices"
            : " · only one confirmed in-stock offer",
        );
      return h(
        "section",
        { class: "card" },
        h("h3", null, m.name),
        h("p", { class: "muted" }, GS.stamp(m)),
        m.categoryMatch ? GS.note("Same category and pack size. Brands may differ.", "warn") : null,
        line,
        GS.offersTable(m, st.member),
      );
    }
    function render() {
      const list = C.searchData(ctx.data, st.q);
      out.replaceChildren(
        ...(list.length
          ? list.map(card)
          : [GS.note("No matching products. Clear the filter to see all items.", "warn")]),
      );
    }
    ctx.rerender = render;
    render();
    return h(
      "div",
      null,
      h(
        "div",
        { class: "row" },
        GS.field("Filter products", q),
        h("label", { class: "check" }, mem, "I hold the stores’ member cards"),
      ),
      GS.note(
        "Only in-stock offers with a price count as “confirmed”. Out-of-stock and unknown-stock offers are listed but never called cheapest.",
      ),
      out,
      GS.liveSearch(ctx),
    );
  };

  A["whatsapp-assistant"] = function (ctx) {
    const log = h("div", { class: "chat", role: "log", "aria-live": "polite", "aria-label": "Conversation" });
    const input = h("input", {
      type: "text",
      maxlength: 300,
      placeholder: "Try: rice, or barcode 6009522310363",
    });
    const src = GS.select(
      [
        ["sample", "Dated sample data (offline)"],
        ...(GS.live.available() ? [["live", "Live AZ Labs data (1 request per message)"]] : []),
      ],
      "sample",
      () => {},
    );
    const bubble = (who, t) =>
      log.append(
        h(
          "div",
          { class: "bubble " + who },
          h("span", { class: "sr" }, who === "me" ? "You: " : "Assistant: "),
          t,
        ),
      );
    async function send(text) {
      text = text.trim();
      if (!text) return;
      bubble("me", text);
      const cmd = C.parseCommand(text);
      let reply;
      try {
        if (cmd.type === "help" || cmd.type === "empty") reply = C.buildReply(cmd, {});
        else if (src.value === "sample") {
          const matches = cmd.type === "barcode"
            ? ctx.data.filter((m) => m.barcode === cmd.arg)
            : C.searchData(ctx.data, cmd.arg);
          reply = C.buildReply(cmd, { matches, source: "sample", asOf: C.SNAPSHOT.date });
        } else if (!GS.live.available()) reply = GS.live.why();
        else if (cmd.type === "barcode" && !C.checkGtin(cmd.arg).valid) {
          reply = C.buildReply(cmd, { matches: [] });
        } else {
          const r = cmd.type === "barcode" ? await GS.live.barcode(cmd.arg) : await GS.live.compare(cmd.arg);
          reply = C.buildReply(cmd, { ...r, source: "live", asOf: r.fetchedAt });
        }
      } catch (e) {
        reply = "Live lookup failed: " + e.message;
      }
      bubble("bot", reply);
      log.scrollTop = log.scrollHeight;
      input.value = "";
    }
    const chip = (t) => h("button", { type: "button", class: "btn alt sm", onclick: () => send(t) }, t);
    const w = ctx.cfg && ctx.cfg.webhook;
    const hook = h(
      "section",
      { class: "card" },
      h("h2", null, "Deployable Twilio webhook"),
      GS.note(
        "This simulator never sends messages. The real webhook replies with TwiML in its HTTP response and never calls the Twilio messaging API.",
      ),
      !GS.live.server
        ? h("p", null, "Static demo: the webhook needs the server. Run node server.mjs whatsapp-assistant.")
        : h(
          "ul",
          null,
          h("li", null, "Path: POST " + (w ? w.path : "/webhooks/twilio/whatsapp")),
          h(
            "li",
            null,
            "Signature check configured: " +
              (w && w.configured ? "yes" : "no (set TWILIO_AUTH_TOKEN and TWILIO_WEBHOOK_URL)"),
          ),
          h(
            "li",
            null,
            "Answers from: " +
              (w && w.live
                ? "live AZ Labs data (WHATSAPP_LIVE=1)"
                : "dated sample data (set WHATSAPP_LIVE=1 for live)"),
          ),
        ),
      h(
        "p",
        { class: "muted" },
        "The webhook uses sender numbers in memory to limit incoming messages. Twilio can charge for replies when connected.",
      ),
    );
    bubble("bot", C.buildReply({ type: "help" }, {}));
    return h(
      "div",
      null,
      h(
        "section",
        { class: "card" },
        h("h2", null, "Chat simulator"),
        GS.field("Data source", src),
        log,
        h(
          "form",
          {
            class: "row",
            onsubmit: (e) => {
              e.preventDefault();
              send(input.value);
            },
          },
          GS.field("Message", input),
          h("button", { class: "btn", type: "submit" }, "Send"),
        ),
        h("div", { class: "chips" }, chip("rice"), chip("barcode 6009522310363"), chip("cola"), chip("help")),
      ),
      hook,
    );
  };

  A["personal-budget"] = function (ctx) {
    const st = { items: [], member: false };
    let seq = 0;
    for (const [tok, qty] of [["baked beans", 2], ["rice", 1], ["oats", 1]]) {
      const m = ctx.data.find((x) => x.name.toLowerCase().includes(tok)),
        b = m && C.rankOffers(m, { member: false })[0];
      if (b) {
        st.items.push({
          id: ++seq,
          name: m.name,
          qty,
          unitCents: b.cents,
          src: b.offer.storeName + " · " + C.formatDate(m.asOf),
        });
      }
    }
    const bud = h("input", { type: "text", inputmode: "decimal", value: "1500.00", oninput: renderSum });
    const sum = h("div", { "aria-live": "polite" }),
      list = h("div"),
      msg = h("p", { class: "muted", role: "status" });
    function renderSum() {
      const b = C.toCents(bud.value);
      bud.setAttribute("aria-invalid", b == null ? "true" : "false");
      if (b == null) {
        sum.replaceChildren(GS.note("Enter a valid budget in rand, e.g. 1500 or 1 500.00.", "bad"));
        return;
      }
      const s = C.budgetSummary(b, st.items), t = C.suggestTrim(s);
      sum.replaceChildren(
        h(
          "div",
          { class: "stats" },
          GS.stat("Budget", $(b)),
          GS.stat("List total", $(s.total)),
          GS.stat(s.over ? "Over budget by" : "Remaining", $(Math.abs(s.remaining)), s.over ? "bad" : "ok"),
        ),
        h("progress", {
          max: Math.max(b, 1),
          value: Math.min(s.total, Math.max(b, 1)),
          "aria-label": "Budget used",
          class: s.over ? "bad" : "",
        }),
        !st.items.length ? GS.note("Your list is empty. Add an item below.") : s.over
          ? GS.note(
            "Over by " + $(-s.remaining) + ". " + (t
              ? "Reducing " + t.name + " by 1 saves " + $(t.unitCents) + " and clears the overrun."
              : "No single-unit change clears it; remove or reduce several items."),
            "bad",
          )
          : GS.note("Within budget with " + $(s.remaining) + " to spare (" + s.usedPct + "% used)."),
      );
    }
    function renderList() {
      const rows = st.items.map((it) => {
        const line = h("span", null, $(it.qty * it.unitCents));
        const qty = h("input", {
          type: "number",
          min: 1,
          max: 99,
          value: it.qty,
          "aria-label": "Quantity of " + it.name,
          oninput: (e) => {
            const n = Number(e.target.value), ok = Number.isInteger(n) && n >= 1 && n <= 99;
            e.target.setAttribute("aria-invalid", ok ? "false" : "true");
            if (ok) {
              it.qty = n;
              line.textContent = $(n * it.unitCents);
              renderSum();
            }
          },
        });
        return [
          it.name,
          h("span", { class: "muted" }, it.src),
          qty,
          $(it.unitCents),
          line,
          h("button", {
            type: "button",
            class: "btn alt sm",
            "aria-label": "Remove " + it.name,
            onclick: () => {
              st.items = st.items.filter((x) => x !== it);
              renderList();
              renderSum();
            },
          }, "Remove"),
        ];
      });
      list.replaceChildren(
        rows.length
          ? GS.table("Shopping list", ["Item", "Price source", "Qty", "Unit", "Line", ""], rows)
          : "",
      );
    }
    const memBox = h("input", {
      type: "checkbox",
      onchange: (e) => {
        st.member = e.target.checked;
        fillSel();
      },
    });
    const sel = h("select"), aq = h("input", { type: "number", min: 1, max: 99, value: 1 });
    function fillSel() {
      sel.replaceChildren(...ctx.data.map((m, i) => {
        const b = C.rankOffers(m, { member: st.member })[0];
        return h(
          "option",
          { value: i, disabled: !b },
          m.name + " — " + (b ? $(b.cents) + " at " + b.offer.storeName : "no confirmed in-stock price"),
        );
      }));
    }
    const cn = h("input", { type: "text", maxlength: 60, placeholder: "e.g. Fresh bread" }),
      cp = h("input", { type: "text", inputmode: "decimal", placeholder: "0.00" }),
      cq = h("input", { type: "number", min: 1, max: 99, value: 1 });
    const addItem = (name, unit, qty, src) => {
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
        msg.textContent = "Quantity must be a whole number from 1 to 99.";
        return;
      }
      const ex = st.items.find((x) => x.name === name && x.unitCents === unit && x.src === src);
      if (ex && ex.qty + qty > 99) {
        msg.textContent = "The total quantity cannot exceed 99.";
        return;
      }
      if (ex) ex.qty += qty;
      else st.items.push({ id: ++seq, name, qty, unitCents: unit, src });
      msg.textContent = "Added " + name + ".";
      renderList();
      renderSum();
    };
    ctx.rerender = fillSel;
    fillSel();
    renderList();
    renderSum();
    return h(
      "div",
      null,
      GS.card("Budget", GS.field("Budget (R)", bud), sum),
      GS.card("Shopping list", list, msg),
      GS.card(
        "Add from priced products",
        h("label", { class: "check" }, memBox, "Use member prices if cheaper"),
        h(
          "div",
          { class: "row" },
          GS.field("Product", sel),
          GS.field("Qty", aq),
          h("button", {
            type: "button",
            class: "btn",
            onclick: () => {
              const m = ctx.data[Number(sel.value)], b = m && C.rankOffers(m, { member: st.member })[0];
              if (!b) {
                msg.textContent = "That product has no confirmed in-stock price.";
                return;
              }
              addItem(
                m.name,
                b.cents,
                Number(aq.value),
                b.offer.storeName + (b.kind === "member" ? " member" : "") + " · " + C.formatDate(m.asOf),
              );
            },
          }, "Add"),
        ),
      ),
      GS.card(
        "Add your own item",
        h(
          "div",
          { class: "row" },
          GS.field("Name", cn),
          GS.field("Unit price (R)", cp),
          GS.field("Qty", cq),
          h("button", {
            type: "button",
            class: "btn",
            onclick: () => {
              const c = C.toCents(cp.value), n = C.str(cn.value, 60);
              cp.setAttribute("aria-invalid", c == null ? "true" : "false");
              if (!n || c == null) {
                msg.textContent = "Enter a name and a valid price.";
                return;
              }
              addItem(n, c, Number(cq.value), "Your price");
            },
          }, "Add"),
        ),
      ),
      GS.liveSearch(ctx),
    );
  };

  A["meal-planner"] = function (ctx) {
    const st = { member: false };
    const bud = h("input", { type: "text", inputmode: "decimal", value: "300.00", oninput: render });
    const ppl = h("input", { type: "number", min: 1, max: 20, value: 2, oninput: render }),
      mls = h("input", { type: "number", min: 1, max: 14, value: 4, oninput: render });
    const out = h("div", { "aria-live": "polite" }),
      ai = h("div", { "aria-live": "polite" }),
      msg = h("p", { class: "muted", role: "status" });
    function read() {
      const b = C.toCents(bud.value), p = Number(ppl.value), m = Number(mls.value);
      if (b == null || !Number.isInteger(p) || p < 1 || p > 20 || !Number.isInteger(m) || m < 1 || m > 14) {
        return null;
      }
      return { budgetCents: b, people: p, meals: m, member: st.member };
    }
    function render() {
      const o = read();
      ai.replaceChildren();
      if (!o) {
        out.replaceChildren(GS.note("Check inputs: budget in rand, 1–20 people, 1–14 meals.", "bad"));
        return;
      }
      const p = C.planMeals(ctx.data, o);
      const notes = (p.notes || []).map((n) =>
        h(
          "li",
          null,
          n.recipe.title + " unavailable: " + n.missing.map((x) => x.item + " (" + x.reason + ")").join("; "),
        )
      );
      if (!p.ok) {
        out.replaceChildren(
          GS.note("No recipe can be priced from the current data, so no plan is produced.", "warn"),
          h("ul", null, notes),
        );
        return;
      }
      out.replaceChildren(
        h("p", null, GS.badge("Fallback: deterministic budget planner (no AI)", "warn")),
        h(
          "div",
          { class: "stats" },
          GS.stat("Servings needed", p.need),
          GS.stat("Shopping total", $(p.totalCents)),
          GS.stat(
            p.over ? "Over budget by" : "Remaining",
            $(Math.abs(p.remainingCents)),
            p.over ? "bad" : "ok",
          ),
        ),
        p.over ? GS.note("These packs exceed the budget. Try fewer meals or servings.", "bad") : "",
        GS.table(
          "Cooking schedule",
          ["Recipe", "Batches", "Servings"],
          p.schedule.map((s) => [s.recipe.title, s.batches, s.servings]),
        ),
        GS.table(
          "Shopping list (whole packs)",
          ["Product", "Store", "Packs", "Pack price", "Total", "Price date"],
          p.shopping.map((
            s,
          ) => [s.product.name, s.offer.storeName, s.packs, $(s.cents), $(s.lineCents), GS.stamp(s.product)]),
        ),
        notes.length ? h("ul", null, notes) : "",
        h(
          "p",
          { class: "muted" },
          "Ingredient quantities are illustrative, not nutrition advice. Leftover pack contents are not credited.",
        ),
      );
    }
    async function askAi() {
      const o = read();
      if (!o) return;
      const cands = C.mealCandidates(ctx.data, o).filter((c) => c.costCents <= o.budgetCents);
      if (!cands.length) {
        ai.replaceChildren(
          GS.note(
            "No recipe with complete confirmed prices fits this budget, so the model was not asked.",
            "warn",
          ),
        );
        return;
      }
      ai.replaceChildren(GS.note("Asking the local model…"));
      try {
        const r = await GS.live.post("api/meal-plan/ai", {
          budgetCents: o.budgetCents,
          servings: o.people,
          candidates: cands,
        });
        const c = cands.find((x) => x.id === r.recipeId);
        if (!c) {
          throw new Error(
            "The model returned a recipe that is not in the priced list. No substitution was made.",
          );
        }
        const rc = C.recipeCost(C.RECIPES.find((x) => x.id === c.id), ctx.data, o);
        ai.replaceChildren(
          h("p", null, GS.badge("AI choice via local Ollama: " + C.str(String(r.model), 60), "ok")),
          h("p", { class: "result" }, c.title + " · " + $(c.costCents) + " for " + c.servings + " servings"),
          GS.table(
            "Priced ingredients",
            ["Ingredient", "Store", "Cost"],
            rc.lines.map((l) => [l.label + " (" + l.product.name + ")", l.offer.storeName, $(l.costCents)]),
          ),
          h(
            "p",
            { class: "muted" },
            "Model’s stated reason (unverified): " + C.str(String(r.reason || ""), 200) +
              ". Prices come from the dated data above, never from the model.",
          ),
        );
      } catch (e) {
        ai.replaceChildren(
          GS.note("AI choice unavailable: " + e.message + " The fallback plan above is unaffected.", "bad"),
        );
      }
    }
    async function refresh() {
      const qs = [...new Set(C.RECIPES.flatMap((r) => r.items.map((i) => i.query)))];
      let n = 0;
      let fresh = [];
      for (const q of qs) {
        msg.textContent = "Refreshing " + (n + 1) + " of " + qs.length + "…";
        try {
          const r = await GS.live.compare(q);
          fresh = C.mergeData(fresh, r.matches);
          n++;
        } catch (e) {
          msg.textContent = "Stopped. Previous plan retained. " + e.message;
          return;
        }
      }
      ctx.data = fresh;
      ai.replaceChildren();
      render();
      msg.textContent = "Checked " + n + " ingredients. The plan now uses live matches only.";
    }
    const aiOn = ctx.cfg && ctx.cfg.ollama && ctx.cfg.ollama.enabled;
    ctx.rerender = render;
    render();
    return h(
      "div",
      null,
      GS.card(
        "Plan",
        h(
          "div",
          { class: "row" },
          GS.field("Budget (R)", bud),
          GS.field("People", ppl),
          GS.field("Meals (each person)", mls),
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
            "I hold member cards",
          ),
        ),
      ),
      out,
      GS.card(
        "Optional AI recipe choice",
        aiOn
          ? h(
            "p",
            null,
            "Local Ollama model " + ctx.cfg.ollama.model +
              " picks one recipe id from the priced list. Opt-in; needs the live password.",
          )
          : GS.note(
            "Static demo or Ollama disabled: only the deterministic planner runs. Enable with OLLAMA_ENABLED=1 and OLLAMA_MODEL on the server.",
          ),
        h(
          "button",
          { type: "button", class: "btn", disabled: !aiOn, onclick: askAi },
          "Ask the local AI to choose",
        ),
        ai,
      ),
      GS.card(
        "Refresh ingredient prices (optional)",
        h(
          "p",
          { class: "muted" },
          "Up to " + new Set(C.RECIPES.flatMap((r) => r.items.map((i) => i.query))).size +
            " live requests, one per ingredient.",
        ),
        h(
          "button",
          { type: "button", class: "btn alt", disabled: !GS.live.available(), onclick: refresh },
          "Refresh live prices",
        ),
        msg,
      ),
    );
  };

  A["barcode-scanner"] = function (ctx) {
    const out = h("div", { "aria-live": "polite" }),
      msg = h("p", { class: "muted", role: "status" }),
      cam = h("div");
    const inp = h("input", {
      type: "text",
      inputmode: "numeric",
      value: "6009522310363",
      maxlength: 20,
      autocomplete: "off",
      onkeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          check();
        }
      },
    });
    let stream = null, timer = null, detector = null;
    const supported = typeof globalThis.BarcodeDetector === "function";
    async function getDet() {
      if (detector) return detector;
      const f = (await globalThis.BarcodeDetector.getSupportedFormats()).filter((x) =>
        ["ean_13", "ean_8", "upc_a", "itf"].includes(x)
      );
      if (!f.length) throw new Error("This browser supports no retail barcode formats.");
      return (detector = new globalThis.BarcodeDetector({ formats: f }));
    }
    function stopCam() {
      if (timer) clearInterval(timer);
      timer = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      cam.replaceChildren();
    }
    window.addEventListener("pagehide", stopCam);
    function found(v) {
      inp.value = v;
      msg.textContent = "Detected " + v + ".";
      check();
    }
    async function startCam() {
      if (!supported) {
        msg.textContent =
          "BarcodeDetector is not available here. Type the digits or upload an image instead.";
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        msg.textContent = "Camera access is not available. Type the digits or upload an image.";
        return;
      }
      try {
        const det = await getDet();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        const v = h("video", { playsinline: true, muted: true, "aria-label": "Camera preview" });
        v.srcObject = stream;
        await v.play();
        cam.replaceChildren(
          v,
          h("button", { type: "button", class: "btn alt", onclick: stopCam }, "Stop camera"),
        );
        timer = setInterval(async () => {
          if (v.readyState < 2) return;
          try {
            const r = await det.detect(v);
            if (r.length) {
              stopCam();
              found(r[0].rawValue);
            }
          } catch (e) { /* keep scanning */ }
        }, 300);
      } catch (e) {
        stopCam();
        msg.textContent = "Camera unavailable (" + (e && e.name ? e.name : "error") +
          "). It may be blocked in this embedded frame; use image upload or type the digits.";
      }
    }
    async function fromFile(e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (f.size > 10 * 1024 * 1024) {
        msg.textContent = "Image too large (10 MB max).";
        return;
      }
      if (!supported || typeof createImageBitmap !== "function") {
        msg.textContent = "Image scanning is not supported here. Type the digits.";
        return;
      }
      try {
        const det = await getDet(), bmp = await createImageBitmap(f), r = await det.detect(bmp);
        bmp.close();
        if (r.length) found(r[0].rawValue);
        else msg.textContent = "No barcode found in that image.";
      } catch (err) {
        msg.textContent = "Could not read that image.";
      }
    }
    function offersView(r) {
      return r.matches.map((m) =>
        h(
          "div",
          null,
          h("h3", null, m.name),
          h("p", { class: "muted" }, GS.stamp(m)),
          GS.offersTable(m, false),
        )
      );
    }
    async function live(d) {
      const box = h("div");
      out.append(box);
      box.append(GS.note("Looking up…"));
      try {
        const r = await GS.live.barcode(d);
        box.replaceChildren(
          h("h3", null, "Live lookup · " + C.formatDateTime(r.fetchedAt)),
          r.found ? GS.badge("Found", "ok") : GS.badge("Not found", "warn"),
          r.retailers.length
            ? GS.table(
              "Retailer lookup status as reported",
              ["Retailer", "Status"],
              r.retailers.map((x) => [C.STORE_NAMES[x.store] || x.store, x.status]),
            )
            : "",
          r.matches.length ? h("div", null, offersView(r)) : GS.note(
            r.found ? "Found, but no priced offers were returned." : "No retailer returned this barcode.",
            "warn",
          ),
          r.unavailable.length ? GS.note("Unavailable retailers: " + r.unavailable.join(", "), "warn") : "",
        );
      } catch (e) {
        box.replaceChildren(
          e.status === 404
            ? GS.note("Not found in the AZ Labs lookup.", "warn")
            : GS.note("Live lookup failed: " + e.message, "bad"),
        );
      }
    }
    function check() {
      const g = C.checkGtin(inp.value);
      inp.setAttribute("aria-invalid", g.valid ? "false" : "true");
      const hits = g.valid ? ctx.data.filter((m) => m.barcode === g.digits) : [];
      out.replaceChildren(
        h(
          "div",
          { class: "card" },
          h("h2", null, g.valid ? g.kind + " · " + g.digits : "Invalid barcode"),
          g.valid ? GS.badge("Check digit OK", "ok") : GS.badge("Invalid", "bad"),
          h("p", null, g.reason),
          g.valid
            ? h(
              "div",
              null,
              h("h3", null, "Bundled sample lookup"),
              hits.length
                ? h(
                  "div",
                  null,
                  GS.note(
                    "Illustrative sample barcode from the " + C.SNAPSHOT.date +
                      " snapshot. It is not verified across retailers.",
                  ),
                  offersView({ matches: hits }),
                )
                : GS.note(
                  "This barcode is not in the bundled sample. Use live lookup for a real check.",
                  "warn",
                ),
              h("button", {
                type: "button",
                class: "btn",
                disabled: !GS.live.available(),
                onclick: () => live(g.digits),
              }, "Look up live (1 request)"),
              GS.live.available() ? null : h("p", { class: "muted" }, GS.live.why()),
            )
            : null,
        ),
      );
    }
    check();
    return h(
      "div",
      null,
      GS.card(
        "Scan or enter a barcode",
        h(
          "div",
          { class: "row" },
          GS.field("Barcode digits", inp, "EAN-13/8, UPC-A or ITF-14"),
          h("button", { type: "button", class: "btn", onclick: check }, "Check"),
        ),
        h(
          "div",
          { class: "row" },
          supported && parent === window
            ? h("button", { type: "button", class: "btn alt", onclick: startCam }, "Use camera")
            : null,
          supported
            ? GS.field(
              "Or upload a photo of a barcode",
              h("input", { type: "file", accept: "image/*", onchange: fromFile }),
            )
            : null,
        ),
        cam,
        msg,
        supported ? null : GS.note(
          "Native BarcodeDetector is unsupported in this browser, so camera and image scanning are off. Manual entry works everywhere.",
          "warn",
        ),
      ),
      out,
    );
  };

  A["deal-finder"] = function (ctx) {
    const st = { store: "", type: "", stock: false, q: "" }, out = h("div", { "aria-live": "polite" });
    const stores = [["", "All stores"]].concat(Object.entries(C.STORE_NAMES));
    function render() {
      const all = C.dealsOf(ctx.data), rows = C.filterDeals(all, st);
      const tbl = rows.map((
        r,
      ) => [
        h("span", null, r.m.name, h("small", { class: "muted" }, " · " + GS.stamp(r.m))),
        r.o.storeName,
        r.o.priceCents == null ? "—" : $(r.o.priceCents),
        r.o.memberCents == null
          ? "—"
          : h("span", null, $(r.o.memberCents), " ", GS.badge("card needed", "warn")),
        r.o.oldPriceCents == null ? "—" : $(r.o.oldPriceCents),
        [...r.o.promotions, C.evidence(r.o)].join("; "),
        GS.stockBadge(r.o.stock),
        [
          r.markdownSave ? "Save " + $(r.markdownSave) + " vs was-price" : "",
          r.memberSave ? $(r.memberSave) + " less with card" : "",
        ].filter(Boolean).join("; ") || "Not stated",
      ]);
      out.replaceChildren(
        h(
          "p",
          { class: "muted" },
          rows.length + " of " + all.length + " promotion records shown across " + ctx.data.length +
            " products.",
        ),
        rows.length
          ? GS.table("Promotions", [
            "Product",
            "Store",
            "Shelf price",
            "Member price",
            "Was",
            "Promotion terms (as published)",
            "Stock",
            "Known saving",
          ], tbl)
          : GS.note("No promotions match these filters in the current data.", "warn"),
      );
    }
    ctx.rerender = render;
    render();
    return h(
      "div",
      null,
      GS.card(
        "Filters",
        h(
          "div",
          { class: "row" },
          GS.field(
            "Product",
            h("input", {
              type: "search",
              placeholder: "e.g. beans",
              oninput: (e) => {
                st.q = e.target.value;
                render();
              },
            }),
          ),
          GS.field(
            "Store",
            GS.select(stores, "", (v) => {
              st.store = v;
              render();
            }),
          ),
          GS.field(
            "Type",
            GS.select(
              [["", "All"], ["member", "Member price"], ["markdown", "Was/now markdown"], [
                "promo",
                "Promotion text",
              ]],
              "",
              (v) => {
                st.type = v;
                render();
              },
            ),
          ),
          h(
            "label",
            { class: "check" },
            h("input", {
              type: "checkbox",
              onchange: (e) => {
                st.stock = e.target.checked;
                render();
              },
            }),
            "In stock only",
          ),
        ),
      ),
      GS.note(
        "Member prices need the store’s loyalty card and are shown separately from shelf prices. Promotion terms are shown verbatim; multi-buy or spend conditions are never converted into a price.",
      ),
      out,
      GS.liveSearch(ctx),
    );
  };
})();
