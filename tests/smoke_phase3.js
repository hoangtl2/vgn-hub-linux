// Run with node tests/smoke_phase3.js. Supply only the DOM used by the handlers.
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const noop = () => {};
const nodes = new Map();
const listeners = {};
const queries = {};
function node(id) {
  if (!nodes.has(id)) nodes.set(id, {
    id, hidden: true, dataset: {}, style: {}, textContent: "",
    classList: { add: noop, remove: noop, toggle: noop },
    setAttribute(k, v) { this[k] = v; },
    getAttribute(k) { return this[k]; },
    click() { this.onclick(event()); },
    appendChild(child) { this.child = child; },
    focus: noop, select: noop, remove: noop,
    querySelector: selector => selector === ".perf-hero" && !nodes.has(selector) ? null : node(selector.replace(/^#/, "")),
    querySelectorAll: selector => queries[selector] || [],
  });
  return nodes.get(id);
}
function event(key, props) {
  return { key, target: {}, preventDefault() { this.prevented = true; }, stopPropagation: noop, ...props };
}
global.document = Object.assign(node("document"), {
  body: node("body"), getElementById: id => id === "rot-dial" ? null : node(id), createElement: () => node(Symbol()),
  addEventListener(type, fn) { listeners[type] = fn; },
});
global.window = { addEventListener: noop, VgnMouseSvg: { renderTop: noop, patchLed: noop } };
const load = file => require(path.join(__dirname, "../vgn_hub/web", file));
load("i18n.js");
load("js/state.js");
const app = window.VgnApp;
const { store } = app;
const calls = [];
Object.assign(app, {
  applyWallpaper: noop, renderWallpaperPopover: noop, renderAddDeviceModal: noop,
  unmountHeroAura: noop, mountHeroAura: noop, syncHeroAura: noop, heroTier: () => "basic",
  rpc(action, params) { calls.push({ action, params }); return new Promise(noop); },
  mutate: () => assert.fail("rename switched profiles"),
});
load("js/render_perf.js");
load("js/render_macro.js");
const { renderPerformancePage, renderParamsPage, renderMacrosPage } = app;
const pages = ["keys", "dpi", "performance", "macros", "rotation", "params", "system"];
queries["[data-page]"] = pages.map(page =>
  Object.assign(node(`[data-page="${page}"]`), { "data-page": page }));
// Isolate navigation from the individual page tests below.
for (const name of ["Keys", "Dpi", "Performance", "Macros", "Rotation", "Params", "System"]) {
  app[`render${name}Page`] = noop;
}
load("js/main.js");
store.config.lang = "en";
store.connected = true;
store.view = "editor";
store.state = { profile_count: 4, dpi_stages: [], polling_options: [], lod_options: [],
  polling_hz: 1000, fps_mode: 0 };
const row = node("row");
const edit = node("pencil");
const label = { textContent: "Profile 2" };
queries["[data-profile]"] = [{ dataset: { profile: "1" }, parentElement: row,
  firstElementChild: label, nextElementSibling: edit }];
app.renderChrome();
edit.click();
row.child.value = "  Aim <1> ";
row.child.onkeydown(event("Enter"));
assert.deepEqual(calls.pop(), { action: "set_ui_prefs", params: {
  profile_names: ["Profile 1", "Aim <1>", "Profile 3", "Profile 4"] } });
app.renderChrome();
assert.match(node("profile-list").innerHTML, /Aim &lt;1&gt;/);
edit.click();
row.child.value = "discard";
row.child.onkeydown(event("Escape"));
assert.equal(calls.length, 0);
edit.click();
row.child.value = "Work";
row.child.onblur();
assert.equal(calls.pop().params.profile_names[1], "Work");

renderPerformancePage();
assert.equal(node("battery-impact").dataset.level, "low");
const pad = node("poll-test-pad");
pad.onpointermove({ getCoalescedEvents: () => Array.from({ length: 401 }, (_, timeStamp) => ({ timeStamp })) });
assert.equal(node("poll-current").textContent, "1000");
for (let timeStamp = 402; timeStamp <= 800; timeStamp += 2) pad.onpointermove({ timeStamp });
assert.equal(node("poll-current").textContent, "500");
assert.equal(node("poll-peak").textContent, "1000");
assert.ok(node("polyline").points.includes(","));
node("poll-reset").click();
assert.equal(node("poll-peak").textContent, "0");
Object.assign(node(".perf-hero"), { lang: "en", dataset: { rates: "125,250,500,1000,2000,4000,8000" } });
const originalPointerHandler = pad.onpointermove;
for (const [polling_hz, fps_mode, level] of [[2000,0,"balanced"], [4000,0,"balanced"],
  [1000,1,"balanced"], [4000,1,"high"], [8000,0,"high"]]) {
  Object.assign(store.state, { polling_hz, fps_mode });
  renderPerformancePage();
  assert.equal(node("battery-impact").dataset.level, level);
  assert.equal(pad.onpointermove, originalPointerHandler);
}

renderParamsPage();
const click = timeStamp => node("debounce-test-btn").onclick({ timeStamp });
click(0);
click(50);
assert.equal(node("click-warning").hidden, true);
click(99);
click(241);
assert.equal(node("click-warning").hidden, false);
assert.equal(node("click-count").textContent, "4");
assert.equal(node("click-interval").textContent, "142 ms");
node("click-reset").click();
assert.equal(node("click-warning").hidden, true);

store.config.macros = [{ slot: 0, name: "Test", events: [
  { code: 4, down: true, delay_ms: 20 }, { code: 4, down: false, delay_ms: 80 },
] }];
queries["[data-mdelay]"] = [{ dataset: { mdelay: "0" }, value: "30" }];
renderMacrosPage();
assert.match(node("main-stage").innerHTML, /Total: 100 ms · 2\/63 events/);
queries["[data-mdelay]"][0].onchange();
assert.match(node("macro-timeline").innerHTML, /Total: 110 ms/);

pages.forEach((page, i) => {
  listeners.keydown(event(String(i + 1)));
  assert.equal(store.page, page);
});
listeners.keydown(event("1", { target: { closest: () => true } }));
store.isRecording = true;
listeners.keydown(event("2"));
assert.equal(store.page, "system");
store.isRecording = false;
store.addDeviceOpen = store.wallpaperOpen = true;
listeners.keydown(event("Escape"));
assert.equal(store.addDeviceOpen || store.wallpaperOpen, false);
app.openConfirm("Confirm", "", () => assert.fail("Escape confirmed"));
listeners.keydown(event("Escape"));
assert.equal(node("modal-backdrop").hidden, true);
for (const modifier of ["ctrlKey", "metaKey"]) {
  const refresh = event("r", { [modifier]: true });
  listeners.keydown(refresh);
  assert.equal(refresh.prevented, true);
  assert.equal(calls.pop().action, "refresh");
}
console.log("Phase 3 smoke tests passed");
