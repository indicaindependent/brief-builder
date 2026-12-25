import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { validatePack, validateBelt, ttlState, sha256Hex, cartridgeFileText } from "../validate.js";

const here = new URL(".", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, here), "utf8"));
const v1Files = readdirSync(new URL("fixtures/pin0-pack-1/", here)).filter((f) => f.endsWith(".pack.json"));
const example = read("../examples/format-example.cartridge.json");
const fails = (p, field) => validatePack(p).some((e) => e.field === field);

test("every shipped Pin 0 chamber pack (pin0-pack/1) passes, and its brief_sha256 matches", async () => {
  assert.equal(v1Files.length, 12);
  for (const f of v1Files) {
    const p = read("fixtures/pin0-pack-1/" + f);
    assert.deepEqual(validatePack(p), [], f);
    assert.equal(await sha256Hex(p.brief_md), p.brief_sha256, f);
  }
});

test("pin0-pack/1 keeps six slots", () => {
  const p = read("fixtures/pin0-pack-1/" + v1Files[0]);
  assert.ok(fails({ ...p, slot: "07" }, "slot"));
});

test("the pin0-pack/2 format example passes", () => assert.deepEqual(validatePack(example), []));

test("pin0-pack/2 rules", () => {
  for (const [mut, field] of [[{ slot: "15" }, "slot"], [{ stale_policy: "block" }, "stale_policy"], [{ ttl_days: 31 }, "ttl_days"], [{ ttl_days: 0 }, "ttl_days"],
    [{ tests: example.tests.slice(0, 5) }, "tests"], [{ sources: ["http://example.org"] }, "sources"], [{ refreshed_at: "2026-12-25" }, "refreshed_at"],
    [{ cartridge_id: "Bad ID" }, "cartridge_id"], [{ stack: "cooking" }, "stack"], [{ care_level: "doctor" }, "care_level"], [{ license: "MIT" }, "license"],
    [{ refresh_notes: "" }, "refresh_notes"], [{ locale: "english" }, "locale"]])
    assert.ok(fails({ ...example, ...mut }, field), JSON.stringify(mut));
  const high = { ...example, risk: "HIGH", red_flags: [], refer_to: [] };
  assert.ok(fails(high, "red_flags") && fails(high, "refer_to"));
  assert.deepEqual(validatePack({ ...high, red_flags: ["chest pain"], refer_to: ["emergency services"] }), []);
});

test("belts: exactly 14, unique slots and IDs, real hashes", () => {
  const c = Array.from({ length: 14 }, (_, i) => ({ slot: String(i + 1).padStart(2, "0"), cartridge_id: "c" + i, sha256: "a".repeat(64) }));
  const b = { format: "pin0-belt/1", belt_id: "home-front", title: "Home Front", version: "2026.12.25", released_at: "2026-12-25T17:00:00Z", license: "CC-BY-4.0", cartridges: c };
  assert.deepEqual(validateBelt(b), []);
  assert.ok(validateBelt({ ...b, cartridges: c.slice(0, 13) }).length);
  assert.ok(validateBelt({ ...b, cartridges: c.map((x, i) => (i === 1 ? { ...x, slot: "01" } : x)) }).length);
  assert.ok(validateBelt({ ...b, cartridges: c.map((x, i) => (i === 1 ? { ...x, cartridge_id: "c0" } : x)) }).length);
  assert.ok(validateBelt({ ...b, cartridges: c.map((x, i) => (i === 1 ? { ...x, sha256: "xyz" } : x)) }).length);
  assert.ok(validateBelt({ ...b, license: "MIT" }).length);
});

test("SMART TTL: FRESH 0-23 days, EXPIRING 24-30, EXPIRED 31+ (warn, never block)", () => {
  const at = (d) => new Date(Date.parse("2026-12-01T00:00:00Z") + d * 86400000 + 3600000);
  const p = { ...example, refreshed_at: "2026-12-01T00:00:00Z", ttl_days: 30 };
  assert.equal(ttlState(p, at(23)).state, "FRESH");
  assert.equal(ttlState(p, at(24)).state, "EXPIRING");
  assert.equal(ttlState(p, at(30)).state, "EXPIRING");
  assert.equal(ttlState(p, at(31)).state, "EXPIRED");
  assert.equal(ttlState(p, at(31)).expires, "2026-12-31");
});

test("cartridge files are saved as stable bytes for belt hashing", async () => {
  assert.equal(await sha256Hex(cartridgeFileText(example)), await sha256Hex(cartridgeFileText(JSON.parse(cartridgeFileText(example)))));
});
