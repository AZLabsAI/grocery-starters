(function () {
  "use strict";
  const GS = globalThis.GS, C = globalThis.GroceryCore, h = GS.h, root = document.getElementById("app");
  let last = 0;
  function report() {
    const v = document.body.scrollHeight;
    if (v !== last) {
      last = v;
      if (parent !== window) parent.postMessage({ type: "grocery-starter-height", height: v }, "*");
    }
  }
  async function boot() {
    const slug = document.documentElement.dataset.app || new URLSearchParams(location.search).get("app");
    const specs = Array.isArray(globalThis.STARTERS) ? globalThis.STARTERS : [];
    const spec = specs.find((s) => s.slug === slug);
    if (!spec || !GS.apps[slug]) {
      root.replaceChildren(
        h("h1", null, "Choose a starter"),
        h("p", null, "Add ?app=<slug> to the URL. Available: " + specs.map((s) => s.slug).join(", ") + "."),
      );
      return;
    }
    document.title = spec.title + " · AZ Labs Grocery Starter";
    await GS.live.init();
    const ctx = { spec, data: GS.baseData(), cfg: GS.live.cfg, live: GS.live, rerender: null };
    ctx.merge = (matches) => {
      ctx.data = C.mergeData(ctx.data, matches);
      if (ctx.rerender) ctx.rerender();
    };
    const head = h(
      "header",
      { class: "brand-header" },
      h("img", {
        class: "brand-logo",
        src: "azlabs-logo.png",
        alt: "AZ Labs",
        width: 48,
        height: 48,
      }),
      h(
        "div",
        null,
        h("h1", null, spec.title),
        h("p", null, spec.description),
        h(
          "p",
          { class: "muted" },
          "For " + spec.audience + " · Plan: " + spec.plan + " · ~" + spec.monthlyRequests +
            " requests/month · " + (GS.live.available() ? "live data enabled" : "offline sample data"),
        ),
      ),
    );
    let body;
    if (!ctx.data.length) {
      body = GS.note(
        "The bundled sample data (data.js) did not load, so this starter has nothing to show.",
        "bad",
      );
    } else {try {
        body = GS.apps[slug](ctx);
      } catch (e) {
        body = GS.note("This starter failed to render. Reload the page.", "bad");
      }}
    const source = h(
      "p",
      { class: "muted" },
      "Sample prices from the " + C.SNAPSHOT.name + " · " + C.formatDate(C.SNAPSHOT.date) + " · " +
        C.SNAPSHOT.area + ". Prices exclude delivery. Check stock and promotion terms in store.",
    );
    if (parent === window) {
      root.replaceChildren(
        head,
        GS.livePanel(),
        body,
        h("footer", null, source, h("p", null, spec.usage + ".")),
      );
    } else root.replaceChildren(source, body);
    report();
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(report).observe(document.body);
  boot().catch(() => {
    root.replaceChildren(h("p", { class: "note bad" }, "Could not start this starter."));
    report();
  });
})();
