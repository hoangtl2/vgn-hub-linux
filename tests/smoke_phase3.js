// Run with node tests/smoke_phase3.js. Supply only the DOM used by the handlers.
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const noop = () => {};
const nodes = new Map();
const listeners = {};
const queries = {};
function node(id) {
  const classes = new Set();
  if (!nodes.has(id)) nodes.set(id, {
    id, hidden: true, dataset: {}, style: {}, textContent: "",
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
    },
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
  mutate(action, params, reload, patch) {
    assert.equal(reload, false);
    const field = { set_lod: "lod_code", set_latency_mode: "latency_mode",
      set_motion_sync: "motion_sync", set_angle_snap: "angle_snap", set_ripple_control: "ripple_control" }[action];
    assert.ok(field);
    store.state[field] = params.code ?? params.mode ?? params.enabled;
    patch();
    return Promise.resolve();
  },
});
load("js/render_perf.js");
load("js/render_macro.js");
load("js/render_system.js");
const { renderPerformancePage, renderParamsPage, renderMacrosPage, renderSystemPage } = app;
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

const stage = node("main-stage");
Object.assign(store.state, { lod_code: 0, latency_mode: 0, motion_sync: false, angle_snap: false, ripple_control: false });
queries["[data-lod]"] = [0, 1, 2].map(lod => Object.assign(node("lod" + lod), { dataset: { lod } }));
queries["[data-lat]"] = [0, 1].map(lat => Object.assign(node("lat" + lat), { dataset: { lat } }));
renderParamsPage();
assert.match(stage.innerHTML, /class="lod-diagram"[^>]*data-lod-visual="0"/);
assert.match(stage.innerHTML, /class="latency-wave"[^>]*data-lat-visual="0"/);
const initialHandler = node("debounce-test-btn").onclick;
for (const btn of queries["[data-lod]"]) {
  btn.onclick();
  assert.equal(Number(node(".lod-diagram").dataset.lodVisual), btn.dataset.lod);
}
for (const btn of queries["[data-lat]"]) {
  btn.onclick();
  assert.equal(Number(node(".latency-wave").dataset.latVisual), btn.dataset.lat);
}
for (const key of ["motion", "angle", "ripple"]) {
  assert.ok(stage.innerHTML.includes(`data-viz="${key}"`));
  for (const checked of [true, false]) {
    node("sw-" + key).onchange({ target: { checked } });
    assert.equal(node(`[data-viz="${key}"]`).classList.contains("is-on"), checked);
  }
}
assert.equal(node("debounce-test-btn").onclick, initialHandler);
assert.ok(!stage.classList.contains("is-page-entering"));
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
assert.match(node("macro-timeline").innerHTML, /Total: 100 ms · 2\/63 events/);
queries["[data-mdelay]"][0].onchange();
assert.match(node("macro-timeline").innerHTML, /Total: 110 ms/);

node("btn-rec-toggle").click();
assert.match(stage.innerHTML, /class="rec-eq" aria-hidden="true"/);
assert.equal(stage.innerHTML.match(/<i style="animation-duration:/g).length, 7);
assert.match(stage.innerHTML, />REC<\/span>/);
node("btn-rec-toggle").click();
assert.doesNotMatch(stage.innerHTML, /rec-eq/);

const timeline = node("macro-timeline");
assert.match(timeline.innerHTML, /class="macro-playhead"/);
const rows = queries[".macro-step-row"] = [node("first"), node("second")];
const preview = node("macro-preview");
let pending;
global.performance = { now: () => 0 };
global.requestAnimationFrame = fn => { pending = fn; return 1; };
global.cancelAnimationFrame = () => { pending = null; };
preview.click();
assert.equal(preview.textContent, "Stop");
assert.ok(timeline.classList.contains("is-previewing"));
pending(90);
assert.ok(!rows[0].classList.contains("is-playing"));
pending(175);
assert.equal(node(".macro-playhead").style.left, "50%");
assert.ok(rows[0].classList.contains("is-playing"));
preview.click();
assert.equal(pending, null);
assert.equal(preview.textContent, "Preview");
assert.ok(!rows[0].classList.contains("is-playing"));
queries["[data-mdelay]"][0].value = "60000";
queries["[data-mdelay]"][0].onchange();
preview.click();
pending(2250);
assert.equal(node(".macro-playhead").style.left, "50%");
pending(4500);
assert.ok(rows[1].classList.contains("is-playing"));
pending(4640);
assert.equal(pending, null);
store.config.macros.push({ slot: 1, name: "Empty", events: [] });
queries["[data-mslot]"] = [{ dataset: { mslot: "1" } }];
renderMacrosPage();
preview.click();
queries["[data-mslot]"][0].onclick();
assert.equal(pending, null);
assert.match(timeline.innerHTML, /id="macro-preview"[^>]*disabled/);
store.selectedMacroSlot = 0;
listeners.keydown(event("4"));
renderMacrosPage();
preview.click();
listeners.keydown(event("7"));
assert.equal(pending, null);
assert.ok(!timeline.classList.contains("is-previewing"));
assert.equal(calls.length, 0);

store.state.slug = "current";
store.catalog = { supported_models: [{ slug: "other", name: "Other" }, { slug: "current", name: "Current" }] };
for (const [lang, badge] of [["vi", "ĐANG KẾT NỐI"], ["en", "ACTIVE"]]) {
  store.config.lang = lang;
  renderSystemPage();
  assert.match(stage.innerHTML, /class="heartbeat-dot"/);
  assert.equal(stage.innerHTML.match(/is-connected-model/g).length, 1);
  assert.ok(stage.innerHTML.includes(`Current <span class="model-badge">${badge}</span>`));
}
for (const [connected, is_sleep, status] of [[true,true,"sleeping"], [false,false,"offline"], [true,false,"connected"]]) {
  store.connected = connected;
  store.state.is_sleep = is_sleep;
  app.patchConnection();
  assert.equal(node(".heartbeat-dot").dataset.status, status);
  assert.equal(node("[data-current-model]").classList.contains("is-connected-model"), connected);
}

pages.forEach((page, i) => {
  listeners.keydown(event(String(i + 1)));
  assert.equal(store.page, page);
  assert.ok(stage.classList.contains("is-page-entering"));
  stage.onanimationend({ target: stage, animationName: "page-enter" });
  listeners.keydown(event(String(i + 1)));
  app.renderAll();
  app.patchTelemetry();
  app.patchConnection();
  assert.ok(!stage.classList.contains("is-page-entering"));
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
