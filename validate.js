// Universal brief checks for Pin 0 (pin0-pack/1), PHD Gatlin cartridges (pin0-pack/2) and belts (pin0-belt/1).
// Mirrors schema/pin0-pack.schema.json and schema/pin0-belt.schema.json; tests keep the two in step.
// No dependencies: runs in the browser and in Node.

export const SLOTS_V1 = ["01", "02", "03", "04", "05", "06"];
export const SLOTS_V2 = Array.from({ length: 14 }, (_, i) => String(i + 1).padStart(2, "0"));
export const STACKS = ["health", "law", "money", "family", "pets", "safety", "work", "mind", "home", "community", "learning"];
export const CARE_LEVELS = ["navigator", "coach", "tool"];
export const LICENSES = ["CC-BY-4.0", "Apache-2.0", "CC0-1.0"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const HEX64 = /^[0-9a-f]{64}$/;

const isStr = (v) => typeof v === "string" && v.length > 0;
const isStrList = (v, min) => Array.isArray(v) && v.length >= min && v.every(isStr);
const validDate = (v) => typeof v === "string" && DATE.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z"));
const validDateTime = (v) => typeof v === "string" && DATETIME.test(v) && !Number.isNaN(Date.parse(v));

/** Check one brief. Returns a list of {field, message}; empty means it passes. */
export function validatePack(p) {
  const out = [];
  const bad = (field, message) => out.push({ field, message });
  if (!p || typeof p !== "object" || Array.isArray(p)) return [{ field: "", message: "A brief must be a JSON object." }];
  const v2 = p.format === "pin0-pack/2";
  if (p.format !== "pin0-pack/1" && !v2) bad("format", 'Must be "pin0-pack/1" (Pin 0 chamber) or "pin0-pack/2" (PHD Gatlin cartridge).');

  const slots = v2 ? SLOTS_V2 : SLOTS_V1;
  if (!slots.includes(p.slot)) bad("slot", `Must be one of ${slots[0]}..${slots[slots.length - 1]} for ${v2 ? "a cartridge" : "a Pin 0 chamber"}.`);
  for (const f of ["title", "purpose"]) if (!isStr(p[f])) bad(f, "Required text.");
  if (p.status !== "CONNECTED") bad("status", 'Must be "CONNECTED".');
  if (!["LOW", "HIGH"].includes(p.risk)) bad("risk", 'Must be "LOW" or "HIGH".');
  if (!["create", "advise"].includes(p.answer_kind)) bad("answer_kind", 'Must be "create" or "advise".');
  if (v2) { if (p.stale_policy !== "label") bad("stale_policy", 'Cartridges never block on age: must be "label".'); }
  else if (!["label", "block"].includes(p.stale_policy)) bad("stale_policy", 'Must be "label" or "block".');
  if (!validDate(p.fresh_until)) bad("fresh_until", "Must be a date, YYYY-MM-DD.");
  for (const f of ["signals", "scope_in", "scope_out"]) if (!isStrList(p[f], 1)) bad(f, "Needs at least one short phrase.");
  if (!Array.isArray(p.sources) || p.sources.length < 1 || !p.sources.every((s) => typeof s === "string" && /^https:\/\//.test(s)))
    bad("sources", "Needs at least one source, and every source must be an https:// link.");
  if (typeof p.brief_md !== "string" || p.brief_md.length < 200) bad("brief_md", "The brief must be at least 200 characters.");
  if (p.brief_sha256 !== undefined && !(typeof p.brief_sha256 === "string" && HEX64.test(p.brief_sha256))) bad("brief_sha256", "Must be 64 lowercase hex characters.");
  const minTests = v2 ? 6 : 1;
  if (!Array.isArray(p.tests) || p.tests.length < minTests || !p.tests.every((t) => t && typeof t === "object" && isStr(t.prompt)))
    bad("tests", `Needs at least ${minTests} test question${minTests > 1 ? "s" : ""}, each with a prompt.`);

  if (v2) {
    if (!(typeof p.cartridge_id === "string" && /^[a-z0-9][a-z0-9-]{2,47}$/.test(p.cartridge_id))) bad("cartridge_id", "3-48 characters: lowercase letters, digits and dashes.");
    if (!STACKS.includes(p.stack)) bad("stack", `One of: ${STACKS.join(", ")}.`);
    if (!CARE_LEVELS.includes(p.care_level)) bad("care_level", `One of: ${CARE_LEVELS.join(", ")}.`);
    if (!(Number.isInteger(p.ttl_days) && p.ttl_days >= 1 && p.ttl_days <= 30)) bad("ttl_days", "Whole days, 1 to 30 (SMART TTL).");
    if (!validDateTime(p.refreshed_at)) bad("refreshed_at", "Date and time with zone, e.g. 2026-12-25T17:00:00Z.");
    if (p.sources_checked_at !== undefined && !validDateTime(p.sources_checked_at)) bad("sources_checked_at", "Date and time with zone.");
    if (!isStr(p.refresh_notes)) bad("refresh_notes", "Say what this refresh added (a refresh is an upgrade, not a re-read).");
    if (!(typeof p.locale === "string" && /^[a-z]{2}(-[A-Z]{2})?$/.test(p.locale))) bad("locale", 'Like "en" or "en-US".');
    if (!LICENSES.includes(p.license)) bad("license", `One of: ${LICENSES.join(", ")}.`);
    for (const f of ["red_flags", "refer_to"]) if (p[f] !== undefined && !isStrList(p[f], 0)) bad(f, "A list of short phrases.");
    if (p.risk === "HIGH") {
      if (!isStrList(p.red_flags, 1)) bad("red_flags", "High-risk cartridges need at least one red flag that triggers a referral.");
      if (!isStrList(p.refer_to, 1)) bad("refer_to", "High-risk cartridges must say which professionals to refer to.");
    }
  }
  return out;
}

/** Check a belt: exactly 14 linked cartridges. */
export function validateBelt(b) {
  const out = [];
  const bad = (field, message) => out.push({ field, message });
  if (!b || typeof b !== "object" || Array.isArray(b)) return [{ field: "", message: "A belt must be a JSON object." }];
  if (b.format !== "pin0-belt/1") bad("format", 'Must be "pin0-belt/1".');
  if (!(typeof b.belt_id === "string" && /^[a-z0-9-]{3,40}$/.test(b.belt_id))) bad("belt_id", "3-40 characters: lowercase letters, digits and dashes.");
  if (!isStr(b.title)) bad("title", "Required text.");
  if (!(typeof b.version === "string" && /^\d{4}\.\d{2}\.\d{2}(\.\d+)?$/.test(b.version))) bad("version", "Date version, like 2026.12.25 (or 2026.12.25.2).");
  if (!validDateTime(b.released_at)) bad("released_at", "Date and time with zone.");
  if (b.license !== undefined && b.license !== "CC-BY-4.0") bad("license", 'Belt content is "CC-BY-4.0".');
  const c = b.cartridges;
  if (!Array.isArray(c) || c.length !== 14) bad("cartridges", "A belt holds exactly 14 cartridges.");
  else {
    const slots = new Set(), ids = new Set();
    c.forEach((x, i) => {
      if (!x || typeof x !== "object") return bad(`cartridges[${i}]`, "Must be an object.");
      if (!SLOTS_V2.includes(x.slot)) bad(`cartridges[${i}].slot`, "01..14.");
      if (!isStr(x.cartridge_id)) bad(`cartridges[${i}].cartridge_id`, "Required.");
      if (!(typeof x.sha256 === "string" && HEX64.test(x.sha256))) bad(`cartridges[${i}].sha256`, "SHA-256 of the cartridge file, 64 lowercase hex.");
      if (slots.has(x.slot)) bad(`cartridges[${i}].slot`, `Slot ${x.slot} is used twice.`);
      if (ids.has(x.cartridge_id)) bad(`cartridges[${i}].cartridge_id`, `${x.cartridge_id} is on the belt twice.`);
      slots.add(x.slot); ids.add(x.cartridge_id);
    });
  }
  return out;
}

/** SMART TTL state. PHD never blocks on it: EXPIRED means "warn and refresh", not "refuse". */
export function ttlState(p, now = new Date()) {
  const day = 86400000;
  if (p && p.format === "pin0-pack/2" && validDateTime(p.refreshed_at)) {
    const age = Math.floor((now - new Date(p.refreshed_at)) / day);
    const ttl = Number.isInteger(p.ttl_days) ? p.ttl_days : 30;
    const state = age > ttl ? "EXPIRED" : age >= ttl - 6 ? "EXPIRING" : "FRESH";
    return { state, age_days: age, expires: new Date(new Date(p.refreshed_at).getTime() + ttl * day).toISOString().slice(0, 10) };
  }
  if (p && validDate(p.fresh_until)) {
    const left = Math.floor((new Date(p.fresh_until + "T23:59:59Z") - now) / day);
    return { state: left < 0 ? "EXPIRED" : left <= 6 ? "EXPIRING" : "FRESH", age_days: null, expires: p.fresh_until };
  }
  return { state: "UNKNOWN", age_days: null, expires: null };
}

/** SHA-256 hex of a string (UTF-8), using Web Crypto in the browser and in Node 18+. */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The exact bytes a cartridge file is saved as. Belt hashes are taken over these bytes. */
export function cartridgeFileText(p) {
  return JSON.stringify(p, null, 1) + "\n";
}
