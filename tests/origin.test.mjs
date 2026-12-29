import test from "node:test";
import assert from "node:assert/strict";
import lookup from "../api/geocode-origin.js";
import streets from "../api/street-suggestions.js";
function post(handler, body) {
  return handler.fetch(
    new Request("https://example.org/api", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}
const input = { streetNumber: "123", streetName: "Main St", zip: "30265" };
test("only a rounded zone leaves the server", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      result: {
        addressMatches: [
          {
            matchedAddress: "123 Main St",
            coordinates: { x: -84.712345, y: 33.412345 },
            addressComponents: { zip: "30265" },
          },
        ],
      },
    }),
  );
  const r = await post(lookup, input);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), {
    matchedZip: "30265",
    originZone: {
      latitude: 33.41,
      longitude: -84.71,
      label: "30265 private commute zone",
      precisionMiles: 0.7,
      source: "census-geocoder-rounded",
    },
  });
});
test("Census failure does not echo input", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("123 Main St");
  });
  const r = await post(lookup, input);
  assert.equal(r.status, 502);
  assert.doesNotMatch(await r.text(), /123 Main/);
});
test("county suggestions use uncached POST", async () => {
  const r = await post(streets, { q: "mai", zip: "30265" });
  assert.match(r.headers.get("cache-control"), /no-store/);
  assert.ok((await r.json()).suggestions.includes("Main St"));
  assert.equal(
    (await streets.fetch(new Request("https://example.org/"))).status,
    405,
  );
});
