// Import only in a child app under test. Never perform real external requests.
import assert from "node:assert/strict";
import "../../public/data.js";

let attempts = 0;
globalThis.fetch = async (url, options) => {
  const target = new URL(url);
  attempts++;
  if (target.origin === "http://127.0.0.1:11434") {
    assert.equal(target.pathname, "/api/chat");
    assert.equal(options.method, "POST");
    const { messages, stream, model, format } = JSON.parse(options.body);
    assert.equal(stream, false);
    assert.equal(format, "json");
    const input = JSON.parse(messages[1].content);
    assert.equal(input.recipes[0].title, "Beans on rice");
    const id = model === "test-invalid" ? "injected" : input.recipes[0].id;
    return Response.json({ message: { content: JSON.stringify({ id, reason: "Fixture" }) } });
  }
  assert.equal(target.origin, "https://azlabs.ai");
  assert.equal(target.searchParams.get("area"), "western-cape");
  assert.equal(options.redirect, "error");
  assert.equal(options.headers.Authorization, "Bearer fixture-key");
  assert.equal(options.headers["X-AZLabs-Client"], "direct");
  if (process.env.TEST_QUOTA) {
    console.error("mock request " + attempts);
    return new Response("", { status: 429, headers: { "Retry-After": "175" } });
  }
  const beans = globalThis.SAMPLES[0];
  const response = {
    query: "beans",
    matches: [beans],
    fetchedAt: "2026-11-30T19:09:28.045Z",
    errors: { shoprite: "sensitive error" },
  };
  if (target.pathname.endsWith("/barcode/" + beans.barcode)) {
    return Response.json({
      ...response,
      found: true,
      barcode: beans.barcode,
      lookup: { retailers: { woolworths: { status: "matched_by_barcode_search" } } },
    });
  }
  assert.equal(target.pathname, "/api/v1/grocery/compare");
  assert.equal(target.searchParams.get("country"), "ZA");
  assert.equal(target.searchParams.get("q"), "beans");
  return Response.json(response);
};
