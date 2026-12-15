// Run with node tests/smoke_aura.js. Record canvas paths without a browser.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const noop = () => {};
const stage = { querySelectorAll: () => [], classList: { toggle: noop } };
const card = {
  style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
  getBoundingClientRect: () => ({ left: 10, top: 20 }),
};
global.document = Object.assign(new EventTarget(), {
  hidden: false,
  getElementById(id) {
    if (id === "lobby-stage") return stage;
    if (id === "lobby-device-card") return stage.innerHTML.includes('id="lobby-device-card"') ? card : null;
    return {};
  },
});
const motion = Object.assign(new EventTarget(), { matches: false });
const pointer = { matches: true };
let frame, disconnected = false;
global.window = {
  devicePixelRatio: 2,
  removeEventListener: noop,
  matchMedia: query => query.includes("hover") ? pointer : motion,
  requestAnimationFrame(fn) { frame = fn; return 1; },
  cancelAnimationFrame() { frame = null; },
  ResizeObserver: class { observe() {} disconnect() { disconnected = true; } },
};
require("../vgn_hub/web/i18n.js");
require("../vgn_hub/web/js/state.js");
const app = window.VgnApp;
app.patchConnection = noop;
require("../vgn_hub/web/js/render_lobby.js");
require("../vgn_hub/web/js/aura_canvas.js");
const html = fs.readFileSync(__dirname + "/../vgn_hub/web/index.html", "utf8");
const official = html.match(/<polygon points="(180,0 [^"]+)"/)[1];
assert.equal(app.VGN_WING_POINTS, official);
let path, strokes, fills;
const gradient = () => ({ addColorStop: noop });
const ctx = {
  clearRect() { strokes = []; fills = []; },
  beginPath() { path = []; },
  moveTo(x, y) { path.push([x, y]); },
  lineTo(x, y) { path.push([x, y]); },
  stroke() { strokes.push(path); },
  fill() { fills.push(path); },
  createLinearGradient: gradient, createRadialGradient: gradient,
  setTransform: noop, translate: noop, scale: noop, rotate: noop, save: noop,
  restore: noop, arc: noop, closePath: noop, fillRect: noop,
};
const canvas = { isConnected: true, getContext: () => ctx };
const hero = Object.assign(new EventTarget(), {
  getBoundingClientRect: () => ({ width: 800, height: 300 }),
});
app.mountHeroAura(canvas, hero);
assert.equal(canvas.width, 1200);
assert.equal(ctx.globalCompositeOperation, "lighter");
assert.equal(ctx.lineJoin, "miter");
assert.equal(ctx.miterLimit, 6);
assert.equal(fills.length, 2);
assert.deepEqual(fills[0], official.split(" ").map(point => {
  const [x, y] = point.split(",").map(Number);
  return [(x - 90) / 90 * 272, (y - 44) / 44 * 117];
}));
app.syncHeroAura("supreme", true);
frame(performance.now() + 16);
assert.ok(strokes.some(p => p.length === 64));
assert.ok(fills[0][0][0] > 272 && fills[0][0][0] < 344);
document.hidden = true;
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(frame, null);
document.hidden = false;
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(typeof frame, "function");
motion.matches = true;
motion.dispatchEvent(new Event("change"));
app.store.connected = true;
for (const [fps_mode, latency_mode, label, span, count] of [
  [0, 0, "ECO", 272, 30], [1, 0, "20K", 344, 48], [1, 1, "APEX", 384, 66],
]) {
  app.store.state = { fps_mode, latency_mode, dpi_stages: [], device_name: "VGN", sensor: "PAW" };
  app.syncHeroAura(app.heroTier(app.store.state), true);
  assert.equal(frame, null);
  assert.equal(fills[0][0][0], span);
  assert.equal(strokes.filter(p => p.length === 2).length, count + 1); // plus flare
  app.renderLobby();
  assert.ok(stage.innerHTML.includes('data-tier="' + label + '"'));
  assert.equal(stage.innerHTML.split(official).length, 3);
}
card.onpointermove({ clientX: 33, clientY: 52 });
assert.equal(card.style["--mx"], "23px");
assert.equal(card.style["--my"], "32px");
card.onpointerleave();
pointer.matches = false;
card.onpointermove({ clientX: 33, clientY: 52 });
assert.equal(card.style["--mx"], undefined);
assert.equal(card.style["--my"], undefined);
app.store.connected = false;
app.renderLobby();
assert.ok(stage.innerHTML.includes("is-offline") && stage.innerHTML.includes(official));
canvas.isConnected = false;
motion.matches = false;
motion.dispatchEvent(new Event("change"));
assert.ok(disconnected);
console.log("Aura and lobby smoke tests passed");
