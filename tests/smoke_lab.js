// Run with node tests/smoke_lab.js. Advance pointer and animation clocks explicitly.
"use strict";
const assert = require("node:assert/strict");
const noop = () => {};
const nodes = new Map();
const frames = new Map();
const cancelled = [];
const motion = { matches: false };
let nextFrame = 0, builds = 0, visibility, removed, resized, intersect, target;
const ctx = {
  beginPath: noop, stroke: noop, moveTo: noop, lineTo: noop, fillRect: noop,
  clearRect: noop, save: noop, restore: noop, setTransform: noop,
  arc(x, y, r) { target = [x, y, r]; },
};
function node(id) {
  if (!nodes.has(id)) nodes.set(id, {
    id, style: {}, dataset: {}, isConnected: true,
    querySelector(selector) {
      if (selector === ".perf-hero" || selector.startsWith("[data-viz")) return null;
      return node(selector === "polyline" ? "poll-spark" : selector.replace(/^#/, ""));
    },
    querySelectorAll: () => [],
    setAttribute(key, value) { this[key] = value; },
    set innerHTML(value) { builds++; this.html = value; },
    focus() { document.activeElement = this; },
  });
  return nodes.get(id);
}
global.document = {
  getElementById: id => id === "rot-dial" ? null : node(id),
  addEventListener(type, fn) { assert.equal(type, "visibilitychange"); visibility = fn; },
  removeEventListener(type, fn) { assert.equal(fn, visibility); visibility = null; },
};
global.window = {
  VgnMouseSvg: { renderTop: noop }, devicePixelRatio: 2, matchMedia: () => motion,
  removeEventListener: noop,
};
global.getComputedStyle = () => ({ color: "#53e0ff" });
global.MutationObserver = class {
  constructor(fn) { removed = fn; }
  observe(stage) { assert.equal(stage, node("main-stage")); }
  disconnect() { removed = null; }
};
window.ResizeObserver = global.ResizeObserver = class {
  constructor(fn) { resized = fn; }
  observe() {}
  disconnect() { resized = null; }
};
window.IntersectionObserver = global.IntersectionObserver = class {
  constructor(fn) { intersect = isIntersecting => fn([{ isIntersecting }]); }
  observe() {}
  disconnect() { intersect = null; }
};
global.requestAnimationFrame = fn => { frames.set(++nextFrame, fn); return nextFrame; };
global.cancelAnimationFrame = id => { cancelled.push(id); frames.delete(id); };
function step(now) {
  assert.equal(frames.size, 1);
  const [id, fn] = frames.entries().next().value;
  frames.delete(id);
  fn(now);
}

require("../vgn_hub/web/i18n.js");
require("../vgn_hub/web/js/state.js");
const app = window.VgnApp;
Object.assign(app, { heroTier: noop, syncHeroAura: noop, mountHeroAura: noop, patchTelemetry: noop });
require("../vgn_hub/web/js/render_perf.js");
app.store.config.lang = "en";
app.store.state = {
  polling_hz: 1000, polling_options: [], dpi_stages: [{ x: 1600 }], active_dpi: 0, sensor_rotation: -3,
};
app.renderPerformancePage();
const html = node("main-stage").html;
for (const id of ["poll-cur", "poll-spark", "poll-fill", "lab-pane-scope", "lab-pane-track",
  "track-arena-canvas", "track-speed", "track-acc"]) assert.ok(html.includes('id="' + id + '"'));
assert.match(html, /1600<\/span> DPI · .*?-3°/);
assert.equal(frames.size, 0);
const pad = node("poll-test-pad");
const jitter = node("poll-jitter");
const batch = times => pad.onpointermove({ getCoalescedEvents: () => times.map(timeStamp => ({ timeStamp })) });
const reset = node("poll-reset").onclick;
reset();
batch([0, 1, 1, 3, 28, 29]);
assert.equal(jitter.textContent, "—");
pad.onpointermove({ timeStamp: 31 });
assert.equal(jitter.textContent, "±0.50 ms");
assert.equal(jitter.dataset.level, "moderate");
reset();
batch(Array.from({ length: 101 }, (_, i) => i));
assert.equal(jitter.textContent, "±0.00 ms");
assert.equal(jitter.dataset.level, "tight");
assert.equal(node("poll-current").textContent, "1000");
assert.equal(node("poll-ref-2000").hidden, true);
assert.equal(node("poll-spark").points, "0,0");
batch(Array.from({ length: 40 }, (_, i) => 100 + 3 * (i + 1) - (i % 2 ? 0 : 2)));
assert.equal(jitter.textContent, "±2.00 ms");
assert.equal(jitter.dataset.level, "high");
assert.equal(node("poll-peak").textContent, "1000");
assert.equal(node("poll-fill").points, "0,100 " + node("poll-spark").points + " 2.5,100");
app.store.state.polling_hz = 8000;
app.patchPerformance();
assert.equal(node("poll-ref-8000").hidden, false);
assert.equal(node("poll-ref-1000").style.top, "87.5%");
assert.match(node("poll-spark").points, /^0,87.5 /);
reset();
assert.equal(node("poll-current").textContent, "0");
assert.equal(node("poll-peak").textContent, "0");
assert.equal(jitter.textContent, "—");
assert.equal(node("poll-fill").points, "");
assert.equal(node("poll-spark").points, "");
assert.equal(node(".poll-dot").hidden, true);

const canvas = node("track-arena-canvas");
let width = 400;
canvas.getContext = type => { assert.equal(type, "2d"); return ctx; };
canvas.getBoundingClientRect = () => ({ width, height: 200, left: 20, top: 10 });
const track = node("lab-tab-track"), scope = node("lab-tab-scope");
track.onclick();
assert.equal(node("lab-pane-scope").hidden, true);
assert.equal(node("lab-pane-track").hidden, false);
assert.equal(track["aria-selected"], "true");
intersect(true);
assert.equal(canvas.width, 600);
assert.equal(canvas.height, 300);
step(0);
assert.deepEqual(target, [200, 100, 18]);
step(40);
assert.ok(target[0] > 200);
function checkStop(fn) {
  assert.equal(frames.size, 1);
  const id = nextFrame;
  fn();
  assert.equal(frames.size, 0);
  assert.equal(cancelled.at(-1), id);
}
checkStop(scope.onclick);
assert.equal(node("lab-pane-track").hidden, true);
motion.matches = true;
scope.onkeydown({ key: "ArrowRight", preventDefault: noop });
assert.equal(document.activeElement, track);
width = 500;
resized();
step(50);
assert.deepEqual(target, [250, 100, 18]);
assert.equal(frames.size, 0);
const move = (timeStamp, x) => canvas.onpointermove({ timeStamp, clientX: x + 20, clientY: 110 });
move(60, 240);
move(80, 250);
step(80);
assert.equal(node("track-speed").textContent, "500");
assert.equal(node("track-acc").textContent, "100%");
assert.equal(ctx.strokeStyle, "#99ffe1");
move(140, 310);
step(140);
assert.equal(node("track-acc").textContent, "25%");
assert.equal(ctx.strokeStyle, "#53e0ff");
for (let t = 240; t <= 5140; t += 100) move(t, 250);
assert.equal(node("track-acc").textContent, "100%");
step(5500);
assert.equal(frames.size, 0);
assert.equal(node("track-speed").textContent, "0");
move(5510, 240);
move(5530, 250);
node("track-reset").onclick();
assert.equal(node("track-speed").textContent, "0");
assert.equal(node("track-acc").textContent, "0%");
motion.matches = false;
step(5540);
checkStop(() => intersect(false));
intersect(true);
document.hidden = true;
checkStop(visibility);
document.hidden = false;
visibility();
canvas.isConnected = false;
checkStop(removed);
assert.equal(visibility, null);
assert.equal(resized, null);
assert.equal(intersect, null);
assert.equal(removed, null);
assert.equal(builds, 1);
assert.equal(pad, node("poll-test-pad"));
console.log("Hardware Lab smoke tests passed");
