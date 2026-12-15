// Exercise the renderer event handlers without a browser or hardware.
"use strict";
const assert = require("node:assert/strict");
const nodes = new Map();
const groups = new Map();
const noop = () => {};
function node(key, dataset = {}) {
  if (!nodes.has(key)) {
    const classes = new Set();
    nodes.set(key, {
      dataset, isConnected: true, children: [],
      classList: {
        add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
      },
      style: { setProperty(name, value) { this[name] = value; } },
      cloneNode() { return node(Symbol(), { ...this.dataset }); },
      append(...children) { this.children.push(...children); },
      setAttribute(name, value) { this[name] = value; },
      getAttribute(name) { return name === "data-slot" ? this.dataset.slot : this[name]; },
      querySelector: selector => node(selector),
      querySelectorAll: selector => groups.get(selector) || [],
      getBoundingClientRect: () => ({ left: 0, right: 40, top: 0, width: 40, height: 20 }),
      setPointerCapture: noop,
    });
  }
  return nodes.get(key);
}
global.document = Object.assign(node("document"), {
  getElementById: id => ["combo-capture", "bind-macro-select"].includes(id) ? null : node("#" + id),
  createElementNS: () => node(Symbol()),
});
global.window = {};
global.ResizeObserver = class { observe() {} };
require("../vgn_hub/web/i18n.js");
require("../vgn_hub/web/mouse_svg.js");
require("../vgn_hub/web/js/state.js");
const app = window.VgnApp;
const { store } = app;
let confirmBinding;
Object.assign(app, {
  patchTelemetry: noop, rpc: () => new Promise(noop),
  mutate(action, params, quiet, update) {
    if (action === "set_button_binding") {
      assert.equal(params.slot, 1);
      confirmBinding = update;
    }
    return Promise.resolve();
  },
});
require("../vgn_hub/web/js/render_keys.js");
require("../vgn_hub/web/js/render_dpi.js");
require("../vgn_hub/web/js/render_perf.js");
store.config.lang = "en";
Object.assign(store, {
  view: "editor", page: "keys", catalog: { actions: [] },
  state: {
    buttons: [0, 1].map(slot => ({ slot, label_en: "Button", action_label_en: "Click" })),
    active_dpi: 0, dpi_min: 50, dpi_max: 30000, dpi_step: 50,
    dpi_stages: [{ x: 3200, y: 3200, color: "#00e676" }, { x: 50, y: 30000, color: "#000000" }],
    sensor_rotation: -5,
  },
});
let renders = 0;
Object.defineProperty(node("#main-stage"), "innerHTML", {
  set(html) { this.html = html; renders++; },
});
const badges = ["0", "1"].map(slot => node("badge" + slot, { slot }));
const paths = node(".keybind-connectors").children;
groups.set(".callout-badge", badges);
groups.set("[data-slot]", badges);
groups.set("[data-slot], [data-connector]", paths);
const tile = node("action");
tile["data-act"] = "test";
groups.set("[data-act]", [tile]);
const spots = badges.map(({ dataset: { slot } }) => {
  const spot = node(`.mouse-hotspot[data-slot="${slot}"]`);
  groups.set(`[data-slot="${slot}"]`, [spot]);
  return spot;
});
app.renderKeysPage();
assert.match(node("#main-stage").html, /class="keybind-stage-ring" aria-hidden="true"/);
assert.match(node("#main-stage").html, /class="hotspot-ripple"/);
const activePulse = () => paths.filter(p => p.classList.contains("keybind-connector-pulse") &&
  p.classList.contains("is-active"));
assert.deepEqual(activePulse().map(p => p.dataset.connector), ["0"]);
badges[1].onclick();
assert.deepEqual(activePulse().map(p => p.dataset.connector), ["1"]);
const [pulse] = activePulse();
assert.equal(pulse.pathLength, "100");
assert.equal(pulse["stroke-dasharray"], "18 82");
assert.equal(pulse.d, paths[2].d);
assert.match(pulse.d, /^M.*H.*V.*H/);
node(".keybind-hero").onmousedown({ button: 0, target: { closest: noop } });
assert.ok(spots[0].classList.contains("is-rippling"));
tile.onclick();
badges[0].onclick();
assert.ok(!spots[1].classList.contains("is-rippling"));
store.state.buttons[1].action_label_en = "Saved";
confirmBinding();
assert.equal(node(".callout-slot-1 .callout-val").textContent, "Saved");
assert.ok(spots[1].classList.contains("is-rippling"));
assert.ok(spots[1].classList.contains("is-pulsed"));
assert.equal(renders, 1);

store.page = "dpi";
const rows = ["0", "1"].map(dpiRow => node("row" + dpiRow, { dpiRow }));
groups.set("[data-dpi-row]", rows);
const picker = node("picker", { dpiColor: "1" });
picker.closest = node;
groups.set("[data-dpi-color]", [picker]);
const swatch = node("swatch", { swatch: "#ff1744" });
groups.set("[data-swatch]", [swatch]);
app.renderDpiPage();
assert.match(node("#main-stage").html, /class="dpi-hero dpi-optical-arena"/);
assert.match(node("#main-stage").html, /class="dpi-scan-beam"/);
const arena = node(".dpi-optical-arena");
const x = node("#dpi-x-slider"), y = node("#dpi-y-slider");
const checkDpi = (led, xp, yp) => {
  assert.equal(arena.style["--dpi-led"], led);
  assert.equal(x.style["--slider-pct"], xp);
  assert.equal(y.style["--slider-pct"], yp);
  assert.equal(renders, 2);
};
checkDpi("#00e676", "60%", "60%");
rows[1].onclick({ target: { closest: noop } });
checkDpi("var(--accent-strong)", "0%", "100%");
picker.value = "#2979ff";
picker.oninput();
checkDpi("#2979ff", "0%", "100%");
swatch.onclick();
x.value = 600;
x.oninput();
y.value = 0;
y.oninput();
checkDpi("#ff1744", "60%", "0%");
app.cancelDpiSelection();

store.page = "rotation";
const step = node("step", { delta: "10" });
groups.set("[data-delta]", [step]);
app.renderRotationPage();
assert.match(node("#main-stage").html, /id="rot-hero-axis"/);
const axis = node("#rot-hero-axis");
assert.equal(axis.style.transform, "rotate(-5deg)");
step.onclick();
assert.equal(axis.style.transform, "rotate(5deg)");
node("#rot-reset").onclick();
assert.equal(axis.style.transform, "rotate(0deg)");
const dial = node("#rot-dial");
node(".rot-dial-svg").getBoundingClientRect = () => ({ left: 0, top: 0, width: 296, height: 254 });
dial.onpointerdown({ pointerId: 1, clientX: 248, clientY: 144 });
assert.equal(axis.style.transform, "rotate(60deg)");
dial.onpointercancel();
const pad = node("#rot-cal-pad");
for (let pointerId = 1; pointerId <= 3; pointerId++) {
  pad.onpointerdown({ button: 0, pointerId, clientX: 0, clientY: 0 });
  pad.onpointerup({ pointerId, clientX: 100, clientY: 100 });
}
node("#rot-apply").onclick();
assert.equal(axis.style.transform, "rotate(45deg)");
assert.equal(renders, 3);
console.log("Phase 2 hero smoke tests passed");
