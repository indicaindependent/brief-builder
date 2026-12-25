import { validatePack, validateBelt, ttlState, sha256Hex, cartridgeFileText, SLOTS_V1, SLOTS_V2, STACKS } from "./validate.js";

const $ = (id) => document.getElementById(id);
const form = $("cart");
const F = (n) => form.elements[n];
const lines = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);
const LIST = ["signals", "scope_in", "scope_out", "red_flags", "refer_to", "sources"];

// ---------- tabs
for (const [tab, panel] of [["tab-cart", "panel-cart"], ["tab-belt", "panel-belt"]]) {
  $(tab).onclick = () => {
    for (const [t, p] of [["tab-cart", "panel-cart"], ["tab-belt", "panel-belt"]]) {
      $(t).setAttribute("aria-selected", String(t === tab)); $(p).hidden = p !== panel;
    }
  };
}

// ---------- cartridge form
function fillSlots() {
  const v2 = F("format").value === "pin0-pack/2", cur = F("slot").value;
  F("slot").replaceChildren(...(v2 ? SLOTS_V2 : SLOTS_V1).map((s) => new Option(s, s)));
  if ([...F("slot").options].some((o) => o.value === cur)) F("slot").value = cur;
  document.querySelectorAll("#cart .v2").forEach((el) => { el.hidden = !v2; });
}
F("stack").replaceChildren(...STACKS.map((s) => new Option(s, s)));
fillSlots();
const today = new Date();
F("fresh_until").value = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);
F("refreshed_at").value = today.toISOString().slice(0, 19) + "Z";

function readForm() {
  const v2 = F("format").value === "pin0-pack/2";
  const p = { format: F("format").value, slot: F("slot").value, title: F("title").value.trim(), purpose: F("purpose").value.trim(), status: "CONNECTED",
    risk: F("risk").value, answer_kind: F("answer_kind").value, stale_policy: "label", fresh_until: F("fresh_until").value };
  for (const k of ["signals", "scope_in", "scope_out", "sources"]) p[k] = lines(F(k).value);
  p.brief_md = F("brief_md").value;
  p.tests = lines(F("tests").value).map((l) => {
    const [q, e] = l.split("=>"); const t = { prompt: q.trim() };
    if (e && e.trim()) t[v2 ? "expect_cartridge" : "expect_slot"] = e.trim();
    return t;
  });
  if (v2) {
    Object.assign(p, { cartridge_id: F("cartridge_id").value.trim(), stack: F("stack").value, care_level: F("care_level").value,
      ttl_days: Number(F("ttl_days").value), refreshed_at: F("refreshed_at").value.trim(), refresh_notes: F("refresh_notes").value.trim(),
      locale: F("locale").value.trim(), license: F("license").value, red_flags: lines(F("red_flags").value), refer_to: lines(F("refer_to").value) });
  }
  return p;
}

function writeForm(p) {
  if (p.format) F("format").value = p.format;
  fillSlots();
  for (const k of ["slot", "title", "purpose", "risk", "answer_kind", "fresh_until", "cartridge_id", "stack", "care_level", "ttl_days", "refreshed_at", "refresh_notes", "locale", "license", "brief_md"])
    if (p[k] !== undefined && F(k)) F(k).value = p[k];
  for (const k of LIST) if (Array.isArray(p[k])) F(k).value = p[k].join("\n");
  if (Array.isArray(p.tests)) F("tests").value = p.tests.map((t) => t.prompt + ((t.expect_cartridge || t.expect_slot || t.expect) ? " => " + (t.expect_cartridge || t.expect_slot || t.expect) : "")).join("\n");
  refresh();
}

function show(list, verdictEl, problems, okText) {
  problems.replaceChildren(...list.map((e) => { const li = document.createElement("li"); li.textContent = (e.field ? e.field + ": " : "") + e.message; return li; }));
  verdictEl.textContent = list.length ? `NOT READY . ${list.length} thing${list.length > 1 ? "s" : ""} to fix` : okText;
  verdictEl.className = "verdict " + (list.length ? "no" : "ok");
}

function refresh() {
  const p = readForm();
  show(validatePack(p), $("verdict"), $("problems"), "READY . passes the universal brief check");
  const t = ttlState(p);
  $("ttl").textContent = t.state === "UNKNOWN" ? "" : `Freshness: ${t.state}${t.expires ? " . refresh by " + t.expires : ""}`;
  $("ttl").className = "ttl " + t.state.toLowerCase();
  const pv = $("preview"); pv.replaceChildren();
  const h = document.createElement("p"); h.className = "slot"; h.textContent = (p.format === "pin0-pack/2" ? "CARTRIDGE " : "CHAMBER ") + p.slot + (p.risk === "HIGH" ? " . HIGH RISK" : "");
  const n = document.createElement("p"); n.className = "name"; n.textContent = p.title || "Untitled expert";
  const d = document.createElement("p"); d.className = "small"; d.textContent = p.purpose || "";
  pv.append(h, n, d);
}
form.addEventListener("input", refresh); form.addEventListener("change", (e) => { if (e.target === F("format")) fillSlots(); refresh(); });

function loadText(text) {
  try { writeForm(JSON.parse(text)); $("saved").textContent = "Loaded."; }
  catch (e) { $("saved").textContent = "That isn't valid JSON: " + e.message; }
}
$("open-file").onchange = async (e) => { const f = e.target.files[0]; if (f) loadText(await f.text()); };
$("load-paste").onclick = () => loadText($("paste").value);

function save(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("download").onclick = async () => {
  const p = readForm();
  if (!p.red_flags?.length) delete p.red_flags; if (!p.refer_to?.length) delete p.refer_to;
  p.brief_sha256 = await sha256Hex(p.brief_md);
  const errs = validatePack(p);
  const text = cartridgeFileText(p);
  const base = (p.cartridge_id || `${p.slot}-${(p.title || "brief").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`).replace(/^-|-$/g, "");
  save(`${base}.pack.json`, text);
  $("saved").textContent = (errs.length ? "Saved, but it doesn't pass yet. " : "Saved. ") + "File SHA-256: " + (await sha256Hex(text));
};
refresh();

// ---------- belt
const belt = [];
const bform = $("belt");
function readBelt() {
  return { format: "pin0-belt/1", belt_id: bform.elements.belt_id.value.trim(), title: bform.elements.title.value.trim(),
    description: bform.elements.description.value.trim() || undefined, version: new Date().toISOString().slice(0, 10).replaceAll("-", "."),
    released_at: new Date().toISOString().slice(0, 19) + "Z", license: "CC-BY-4.0",
    cartridges: belt.map((c) => ({ slot: c.slot, cartridge_id: c.cartridge_id, sha256: c.sha256 })) };
}
function bRefresh() {
  const list = $("belt-list"); list.replaceChildren(...belt.map((c) => {
    const li = document.createElement("li"); li.textContent = `${c.slot} . ${c.title} (${c.cartridge_id})${c.errors ? " . NOT READY: " + c.errors : ""}`; return li;
  }));
  const errs = validateBelt(readBelt());
  belt.forEach((c) => { if (c.errors) errs.push({ field: c.cartridge_id || c.file, message: "this cartridge doesn't pass: " + c.errors }); });
  show(errs, $("bverdict"), $("bproblems"), "READY . 14 linked cartridges");
}
$("belt-files").onchange = async (e) => {
  belt.length = 0;
  for (const f of e.target.files) {
    const text = await f.text(); let p = null;
    try { p = JSON.parse(text); } catch { belt.push({ file: f.name, slot: "??", title: f.name, cartridge_id: f.name, sha256: "", errors: "not JSON" }); continue; }
    const errs = validatePack(p);
    if (p.format !== "pin0-pack/2") errs.push({ message: "belts take pin0-pack/2 cartridges" });
    belt.push({ file: f.name, slot: p.slot, title: p.title, cartridge_id: p.cartridge_id, sha256: await sha256Hex(text), errors: errs.map((x) => x.field || x.message).join(", ") });
  }
  belt.sort((a, b) => String(a.slot).localeCompare(String(b.slot)));
  bRefresh();
};
bform.addEventListener("input", bRefresh);
$("bdownload").onclick = () => {
  const b = readBelt(); const errs = validateBelt(b);
  save(`${b.belt_id || "belt"}.belt.json`, JSON.stringify(b, null, 1) + "\n");
  $("bsaved").textContent = errs.length ? "Saved, but it doesn't pass yet." : "Saved.";
};
bRefresh();
