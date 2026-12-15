// Run with node tests/smoke_command_center.js. No hardware or browser needed.
"use strict";
const assert = require("node:assert/strict");
const noop = () => {};
const nodes = new Map();
const listeners = {};
const groups = {};
function node(id, dataset = {}) {
  if (!nodes.has(id)) {
    const classes = new Set();
    nodes.set(id, {
      id, dataset, hidden: true, textContent: "", style: {},
      classList: {
        add: key => classes.add(key), remove: key => classes.delete(key),
        toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
        contains: key => classes.has(key),
      },
      setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      set innerHTML(html) {
        this.html = html;
        if (id === "cmd-list") {
          groups["[role=option]"] = Array.from(html.matchAll(/id="(cmd-row-\d+)"/g), m => node(m[1]));
        }
      },
      get innerHTML() { return this.html; },
      focus() { document.activeElement = this; },
      scrollIntoView() { this.scrolled = true; },
      querySelector: () => null,
      querySelectorAll: selector => groups[selector] || [],
    });
  }
  return nodes.get(id);
}
global.document = Object.assign(node("document"), {
  hidden: false, body: node("body"), activeElement: node("origin"),
  getElementById: id => ["rot-dial", "lobby-mode"].includes(id) ? null : node(id),
  addEventListener(type, fn) { listeners[type] = fn; },
});
let reduced = true;
global.window = { addEventListener: noop, matchMedia: () => ({ matches: reduced }),
  VgnMouseSvg: { renderTop: noop, patchLed: noop } };
require("../vgn_hub/web/i18n.js");
require("../vgn_hub/web/js/state.js");
const app = window.VgnApp;
const { store } = app;
const calls = [];
const toasts = [];
let fail;
async function rpc(action, params) {
  calls.push([action, params]);
  if (action === fail) throw Error("write failed");
  const state = structuredClone(store.state);
  if (action === "set_dpi_stage") {
    Object.assign(state.dpi_stages[params.stage], { x: params.x, y: params.y });
  } else {
    const field = { set_polling_rate: "polling_hz", set_motion_sync: "motion_sync",
      set_sleep_time: "sleep_seconds", set_fps_mode: "fps_mode", set_latency_mode: "latency_mode" }[action];
    assert.ok(field);
    state[field] = Object.values(params)[0];
  }
  return { state };
}
Object.assign(app, { rpc, applyWallpaper: noop, patchDiagnostics: noop, heroTier: noop,
  syncHeroAura: noop, unmountHeroAura: noop, showToast: (...args) => toasts.push(args) });
require("../vgn_hub/web/js/render_perf.js");
require("../vgn_hub/web/js/render_dpi.js");
require("../vgn_hub/web/js/command_palette.js");
require("../vgn_hub/web/js/main.js");
const cards = groups["[data-loadout]"] = ["esports", "daily", "eco"].map(loadout => node(loadout, { loadout }));
const active = () => cards.filter(b => b.classList.contains("is-active")).map(b => b.id);
groups["[data-telemetry]"] = [node("dpi", { telemetry: "activeDpi" })];
groups["[data-readout]"] = [node("hz", { readout: "polling" })];
const input = node("cmd-input");
function key(key, props) {
  return listeners.keydown({ key, preventDefault: noop, target: input, ...props });
}
function search(query) {
  input.value = query;
  input.oninput();
  return node("cmd-list").innerHTML;
}

async function test() {
  store.config.lang = "en";
  store.config.profile_names = ["Aim <1>"];
  Object.assign(store, { connected: true, view: "editor", state: {
    profile_count: 4, profile: 0, active_dpi: 1, dpi_stages: [{ x: 800, y: 800 }, { x: 400, y: 500 }],
    max_polling_hz: 8000, supports_fps_20k: true, supports_latency_mode: true,
    polling_hz: 1000, fps_mode: 0, latency_mode: 0, motion_sync: true, sleep_seconds: 300,
  } });
  app.renderChrome();
  assert.match(node("nav-list").innerHTML, />01<.*>07</s);
  assert.match(node("loadout-list").innerHTML, /4K · 20K · Extreme/);
  assert.deepEqual(active(), ["daily"]);
  const applying = cards[0].onclick();
  assert.ok(cards[0].classList.contains("is-applying"));
  assert.equal(calls.length, 1);
  await app.applyLoadout("eco"); // No interleaving.
  await applying;
  assert.deepEqual(calls.splice(0), [
    ["set_polling_rate", { hz: 4000 }], ["set_fps_mode", { mode: 1 }], ["set_latency_mode", { mode: 1 }],
  ]);
  assert.equal(node("hz").textContent, "4000 Hz");
  assert.deepEqual(active(), ["esports"]);
  assert.ok(!cards[0].classList.contains("is-applying"));
  assert.deepEqual(toasts, [[app.tr().saved]]);
  await app.applyLoadout("esports");
  assert.equal(calls.length, 0);
  fail = "set_fps_mode";
  await app.applyLoadout("eco");
  assert.equal(store.state.polling_hz, 500);
  assert.equal(toasts.at(-1)[1], true);
  assert.deepEqual(active(), []);
  fail = null;
  calls.length = 0;
  Object.assign(store.state, { max_polling_hz: 2000, supports_fps_20k: false,
    supports_latency_mode: false, fps_mode: 0, latency_mode: 0, motion_sync: false });
  await app.applyLoadout("esports");
  assert.deepEqual(calls.splice(0), [["set_polling_rate", { hz: 2000 }], ["set_motion_sync", { enabled: true }]]);
  assert.deepEqual(active(), ["esports"]);
  key("k", { ctrlKey: true });
  assert.equal(document.activeElement, input);
  assert.ok(app.isCommandPaletteOpen());
  assert.doesNotMatch(search(""), /8000Hz|Extreme Latency/);
  assert.match(search("AiM"), /Aim &lt;1&gt;.*ACTIVE/s);
  assert.match(search("LoAdOuT"), /Esports Max.*ACTIVE/s);
  key("ArrowDown");
  assert.ok(node("cmd-row-1").scrolled);
  await key("Enter");
  assert.deepEqual(calls.splice(0), [["set_polling_rate", { hz: 1000 }]]);
  assert.deepEqual(active(), ["daily"]);
  assert.equal(document.activeElement, node("origin"));
  assert.ok(!app.isCommandPaletteOpen());
  key("K", { metaKey: true });
  search("ECO");
  await key("Enter");
  assert.deepEqual(calls.splice(0), [["set_polling_rate", { hz: 500 }], ["set_sleep_time", { seconds: 60 }]]);
  assert.deepEqual(active(), ["eco"]);
  node("btn-cmd-palette").onclick();
  search("1600 dpi");
  await key("Enter");
  assert.deepEqual(calls.pop(), ["set_dpi_stage", { stage: 1, x: 1600, y: 1600 }]);
  assert.equal(node("dpi").textContent, "1600");
  store.state.max_polling_hz = 8000;
  app.openCommandPalette();
  assert.match(search("8K"), /8000Hz/);
  store.state.polling_hz = 8000;
  app.patchTelemetry();
  assert.match(node("cmd-list").innerHTML, /ACTIVE/);
  key("Escape");
  assert.ok(!app.isCommandPaletteOpen());
  store.state.supports_fps_20k = store.state.supports_latency_mode = true;
  store.config.lang = "vi";
  app.openCommandPalette();
  assert.match(search("apex"), /Thi đấu Max/);
  search("latency");
  key("ArrowUp");
  assert.equal(input["aria-activedescendant"], "cmd-row-1");
  key("ArrowDown");
  await key("Enter");
  assert.deepEqual(calls.splice(0), [["set_latency_mode", { mode: 1 }]]);
  store.config.lang = "en";
  store.isRecording = true;
  key("k", { ctrlKey: true });
  assert.ok(!app.isCommandPaletteOpen());
  store.isRecording = store.connected = false;
  app.openCommandPalette();
  assert.doesNotMatch(search(""), /8000Hz|Esports Max|Quick DPI/);
  assert.match(search("wallpaper"), /Wallpaper Studio/);
  app.closeCommandPalette();

  reduced = false;
  const frames = new Map();
  let now = 0, id = 0;
  global.performance = { now: () => now };
  global.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
  global.cancelAnimationFrame = handle => frames.delete(handle);
  function step(ms) {
    assert.equal(frames.size, 1);
    const [handle, fn] = frames.entries().next().value;
    frames.delete(handle);
    fn(now += ms);
  }
  const el = node("roll");
  const roll = value => app.animateNumber(el, value, n => n + " Hz");
  roll(500);
  assert.equal(el.textContent, "500 Hz");
  roll(4000);
  step(60);
  assert.ok(parseInt(el.textContent) > 500 && parseInt(el.textContent) < 4000);
  roll(1000);
  step(180);
  assert.equal(el.textContent, "1000 Hz");
  roll(8000);
  reduced = true;
  roll(125);
  assert.equal(el.textContent, "125 Hz");
  assert.equal(frames.size, 0);
  console.log("Command center smoke tests passed");
}
test().catch(error => { console.error(error); process.exitCode = 1; });
