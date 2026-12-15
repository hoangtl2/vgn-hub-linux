(() => {
  "use strict";
  const app = window.VgnApp;
  const { POLLING_HEIGHTS, DEBOUNCE_OPTIONS, SLEEP_OPTIONS, store, tr, activeLedColor } = app;
  const { mutate } = app;

  let rotCommitTimer = null;
  function formatIntervalMs(hz) {
    if (!(hz > 0)) return "—";
    const ms = 1000 / hz;
    return `${Number.isInteger(ms) ? ms.toFixed(1) : Number(ms.toFixed(3))} ms`;
  }

  const scopeTiers = [1000, 2000, 4000, 8000];

  function bindPollTest(stage) {
    const pad = stage.querySelector("#poll-test-pad");
    const current = stage.querySelector("#poll-current");
    const peak = stage.querySelector("#poll-peak");
    const jitter = stage.querySelector("#poll-jitter");
    const graph = pad.querySelector("polyline");
    const fill = pad.querySelector("#poll-fill");
    const dot = pad.querySelector(".poll-dot");
    const times = [], deltas = [], samples = [];
    let maximum = 0, scale = 0, lastDraw = null, lastJitter = null, idle;

    function draw() {
      const limit = Math.max(1000, store.state.polling_hz, maximum);
      const next = scopeTiers.find(hz => hz >= limit) || 8000;
      const y = hz => 100 - Math.min(100, 100 * hz / next);
      if (scale !== next) {
        scale = next;
        for (const hz of scopeTiers) {
          const line = pad.querySelector(`#poll-ref-${hz}`);
          line.hidden = hz > scale;
          line.style.top = y(hz) + "%";
        }
      }
      const x = (samples.length - 1) * 2.5;
      const points = samples.map((hz, i) => `${i * 2.5},${y(hz)}`).join(" ");
      graph.setAttribute("points", points);
      fill.setAttribute("points", points ? `0,100 ${points} ${x},100` : "");
      dot.hidden = !points;
      if (points) {
        dot.style.left = x + "%";
        dot.style.top = y(samples[samples.length - 1]) + "%";
      }
    }

    function stop() {
      clearTimeout(idle);
      times.length = deltas.length = 0;
      lastDraw = lastJitter = null;
      current.textContent = "0";
      jitter.textContent = "—";
      jitter.dataset.level = "";
    }

    pad.onpointermove = ev => {
      const events = ev.getCoalescedEvents?.();
      for (const point of events?.length ? events : [ev]) {
        const dt = point.timeStamp - times[times.length - 1];
        if (dt > 0 && dt < 25) {
          deltas.push(dt);
          if (deltas.length > 40) deltas.shift();
        }
        times.push(point.timeStamp);
      }
      const now = times[times.length - 1];
      while (times[0] < now - 400) times.shift();
      clearTimeout(idle);
      idle = setTimeout(stop, 400);
      if (deltas.length >= 4 && (lastJitter === null || now - lastJitter >= 40)) {
        lastJitter = now;
        const mean = deltas.reduce((sum, dt) => sum + dt, 0) / deltas.length;
        const sd = Math.sqrt(deltas.reduce((sum, dt) => sum + (dt - mean) ** 2, 0) / deltas.length);
        jitter.textContent = `±${sd.toFixed(2)} ms`;
        jitter.dataset.level = sd <= 0.25 ? "tight" : sd <= 1 ? "moderate" : "high";
      }
      // Allow a short warm-up to avoid a spurious peak from a single interval.
      const elapsed = now - times[0];
      if (elapsed < 50 || (lastDraw !== null && now - lastDraw < 40)) return;
      lastDraw = now;
      const hz = Math.round(1000 * (times.length - 1) / elapsed);
      maximum = Math.max(maximum, hz);
      current.textContent = String(hz);
      peak.textContent = String(maximum);
      samples.push(hz);
      if (samples.length > 41) samples.shift();
      draw();
    };
    pad.onpointerleave = stop;
    pad.drawScope = draw;
    stage.querySelector("#poll-reset").onclick = () => {
      stop();
      maximum = 0;
      peak.textContent = "0";
      samples.length = 0;
      draw();
    };
    return stop;
  }

  function bindArena(stage, pane) {
    const canvas = pane.querySelector("#track-arena-canvas");
    const ctx = canvas.getContext("2d");
    const speed = pane.querySelector("#track-speed");
    const accuracy = pane.querySelector("#track-acc");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const radius = 18;
    const trail = [], intervals = [];
    let width, height, color, targetX, targetY, pointer, frame = null;
    let visible = !window.IntersectionObserver;
    let elapsed = 0, hits = 0, lastTime = null, phase = 0;
    const idleMs = 160;

    function clearPointer() {
      pointer = null;
      trail.length = 0;
      speed.textContent = "0";
      lastTime = null;
    }

    // Retain five seconds of active movement, trimming partial intervals exactly.
    function record(dt, hit) {
      const previous = intervals[intervals.length - 1];
      if (previous?.hit === hit) previous.dt += dt;
      else intervals.push({ dt, hit });
      elapsed += dt;
      if (hit) hits += dt;
      while (elapsed > 5000) {
        const first = intervals[0];
        const trim = Math.min(first.dt, elapsed - 5000);
        elapsed -= trim;
        if (first.hit) hits -= trim;
        first.dt -= trim;
        if (!first.dt) intervals.shift();
      }
      const value = Math.round(100 * hits / elapsed) + "%";
      if (accuracy.textContent !== value) accuracy.textContent = value;
    }

    function onTarget(point) {
      return Math.hypot(point.x - targetX, point.y - targetY) <= radius;
    }

    function drawTarget(x, y, hit) {
      ctx.strokeStyle = hit ? "#99ffe1" : color;
      ctx.lineWidth = hit ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (const sign of [-1, 1]) {
        ctx.moveTo(x + sign * 12, y);
        ctx.lineTo(x + sign * 24, y);
        ctx.moveTo(x, y + sign * 12);
        ctx.lineTo(x, y + sign * 24);
      }
      ctx.stroke();
      ctx.fillStyle = hit ? "#fff" : color;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    function drawTrail(now) {
      while (trail.length && now - trail[0].time > 240) trail.shift();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      for (let i = 1; i < trail.length; i++) {
        const p = trail[i];
        const life = Math.min(1, 1 - (now - p.time) / 240);
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(p.x, p.y);
        ctx.lineWidth = 8 * life;
        ctx.globalAlpha = 0.16 * life;
        ctx.stroke();
        ctx.lineWidth = 2 * life;
        ctx.globalAlpha = life;
        ctx.stroke();
      }
      ctx.restore();
    }

    function active() {
      return canvas.isConnected && !pane.hidden && !document.hidden && visible;
    }

    function schedule() {
      if (frame === null && active()) frame = requestAnimationFrame(paint);
    }

    function paint(now) {
      if (!canvas.isConnected) return dispose();
      frame = null;
      if (!active()) return;
      const dt = lastTime === null ? 0 : Math.max(0, now - lastTime);
      lastTime = now;
      if (!motion.matches) phase += dt / 1250;
      targetX = width / 2 + (motion.matches ? 0 : width * .35 * Math.sin(phase));
      targetY = height / 2 + (motion.matches ? 0 : height * .32 * Math.sin(2 * phase));
      if (pointer && now - pointer.time >= idleMs && speed.textContent !== "0") speed.textContent = "0";
      ctx.clearRect(0, 0, width, height);
      drawTrail(now);
      drawTarget(targetX, targetY, pointer && onTarget(pointer));
      if (!motion.matches || trail.length) schedule();
    }

    function resize() {
      if (!active()) return;
      const rect = canvas.getBoundingClientRect();
      if (width !== rect.width || height !== rect.height) clearPointer();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.round(width * dpr), h = Math.round(height * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      color = getComputedStyle(canvas).color;
      schedule();
    }

    function sync() {
      if (!canvas.isConnected) return dispose();
      if (active()) return resize();
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      clearPointer();
    }

    canvas.onpointermove = ev => {
      if (!active() || targetX === undefined) return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      const dt = ev.timeStamp - pointer?.time;
      if (dt > 0 && dt < idleMs) {
        record(dt, onTarget({ x, y }));
        speed.textContent = String(Math.round(1000 * Math.hypot(x - pointer.x, y - pointer.y) / dt));
      }
      pointer = { x, y, time: ev.timeStamp };
      trail.push(pointer);
      if (trail.length > 64) trail.shift();
      schedule();
    };
    canvas.onpointerleave = canvas.onpointercancel = () => {
      clearPointer();
      schedule();
    };
    pane.querySelector("#track-reset").onclick = () => {
      clearPointer();
      intervals.length = elapsed = hits = phase = 0;
      accuracy.textContent = "0%";
      schedule();
    };

    const size = window.ResizeObserver && new ResizeObserver(resize);
    const viewport = window.IntersectionObserver && new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    const removal = new MutationObserver(() => {
      if (!canvas.isConnected) dispose();
    });
    function dispose() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      size?.disconnect();
      viewport?.disconnect();
      removal.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener?.("change", sync);
    }
    removal.observe(stage, { childList: true });
    if (size) size.observe(canvas);
    else window.addEventListener("resize", resize);
    viewport?.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener?.("change", sync);
    return sync;
  }

  function bindHardwareLab(stage) {
    const stop = bindPollTest(stage);
    const scope = stage.querySelector("#lab-pane-scope");
    const track = stage.querySelector("#lab-pane-track");
    const tabs = [stage.querySelector("#lab-tab-scope"), stage.querySelector("#lab-tab-track")];
    function select(index) {
      scope.hidden = index === 1;
      track.hidden = !scope.hidden;
      tabs.forEach((tab, i) => {
        tab.setAttribute("aria-selected", String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
      });
      if (scope.hidden) {
        stop();
        track.syncArena ??= bindArena(stage, track);
      }
      track.syncArena?.();
    }
    tabs.forEach((tab, i) => {
      tab.onclick = () => select(i);
      tab.onkeydown = ev => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
        ev.preventDefault();
        const index = ev.key === "Home" ? 0 : ev.key === "End" ? 1 : 1 - i;
        select(index);
        tabs[index].focus();
      };
    });
  }

  function bindDebounceTest(stage) {
    const interval = stage.querySelector("#click-interval");
    const count = stage.querySelector("#click-count");
    const warning = stage.querySelector("#click-warning");
    let last = null;
    let clicks = 0;
    stage.querySelector("#debounce-test-btn").onclick = ev => {
      if (last !== null) {
        const delta = ev.timeStamp - last;
        interval.textContent = Math.round(delta) + " ms";
        if (delta < 50) warning.hidden = false;
      }
      last = ev.timeStamp;
      count.textContent = String(++clicks);
    };
    stage.querySelector("#click-reset").onclick = () => {
      last = null;
      clicks = 0;
      count.textContent = "0";
      interval.textContent = "— ms";
      warning.hidden = true;
    };
  }

  function patchReadouts(stage, s) {
    stage.querySelector("#poll-test-pad")?.drawScope?.();
    stage.querySelector("#lab-pane-track")?.syncArena?.();
    const meter = stage.querySelector("#battery-impact");
    if (meter) {
      const fast = s.fps_mode === 1;
      const level = s.polling_hz >= 8000 || (fast && s.polling_hz >= 4000) ? "high"
        : fast || s.polling_hz >= 2000 ? "balanced" : "low";
      meter.dataset.level = level;
      meter.querySelector("strong").textContent = tr().lab[level];
    }
    const extreme = s.latency_mode === 1;
    const toggle = stage.querySelector("#btn-apex-latency");
    if (toggle) {
      toggle.textContent = extreme ? tr().perf.extremeOn : tr().perf.extremeOff;
      toggle.setAttribute("aria-pressed", String(extreme));
    }
    const values = {
      scan: s.fps_mode === 1 ? "≥20K FPS" : "ECO SMART",
      sensor: s.sensor || "—",
      interval: formatIntervalMs(s.polling_hz),
      latency: !extreme ? "STABLE" : s.fps_mode === 1 ? "ULTRA-LOW" : "EXTREME",
    };
    stage.querySelectorAll("[data-readout]").forEach(node => {
      const key = node.dataset.readout;
      if (key === "polling") return app.animateNumber(node, s.polling_hz, n => `${n} Hz`);
      if (node.textContent !== values[key]) node.textContent = values[key];
      if (key === "interval") node.classList.toggle("is-redline", s.polling_hz >= 4000);
    });
  }

  function renderReticle() {
    const ticks = Array.from({ length: 24 }, (_, i) =>
      `<path transform="rotate(${i * 15} 150 150)" d="M150 9v${i % 6 ? 6 : 12}"/>`
    ).join("");
    return `
      <svg class="perf-reticle" aria-hidden="true" viewBox="0 0 300 300" fill="none">
        <defs>
          <linearGradient id="cryo-metallic" gradientUnits="userSpaceOnUse" x1="60" y1="40" x2="240" y2="260">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="22%" stop-color="#67e8f9"/>
            <stop offset="48%" stop-color="#2563eb"/>
            <stop offset="62%" stop-color="#0e2240"/>
            <stop offset="82%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
          <linearGradient id="crimson-metallic" gradientUnits="userSpaceOnUse" x1="60" y1="40" x2="240" y2="260">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="20%" stop-color="#ff9db0"/>
            <stop offset="46%" stop-color="#ff1744"/>
            <stop offset="62%" stop-color="#450516"/>
            <stop offset="82%" stop-color="#ff2e55"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
          <linearGradient id="apex-chrome" gradientUnits="userSpaceOnUse" x1="60" y1="40" x2="240" y2="260">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="16%" stop-color="#ffd6de"/>
            <stop offset="38%" stop-color="#ff1744"/>
            <stop offset="52%" stop-color="#ffffff"/>
            <stop offset="70%" stop-color="#ff335c"/>
            <stop offset="84%" stop-color="#6b051c"/>
            <stop offset="100%" stop-color="#ffffff"/>
          </linearGradient>
        </defs>
        <g class="reticle-outer" stroke-width="1.6">
          <circle cx="150" cy="150" r="141" stroke-width="1" opacity=".8"/>
          ${ticks}
        </g>
        <circle class="reticle-inner" cx="150" cy="150" r="117" stroke-dasharray="18 6 2 6" opacity=".7"/>
        <circle class="reticle-sheen" cx="150" cy="150" r="141" pathLength="360" stroke-dasharray="55 125" stroke-linecap="round"/>
        <path opacity=".6" d="M19 25h12m-6-6v12 M269 25h12m-6-6v12 M19 275h12m-6-6v12 M269 275h12m-6-6v12"/>
      </svg>`;
  }

  function patchPerformance() {
    const s = store.state;
    app.patchTelemetry(); // Also syncs the aura and detects confirmed upgrades.
    if (!s) return;
    const stage = document.getElementById("main-stage");
    patchReadouts(stage, s);
    const choices = {
      hz: s.polling_hz, fps: s.fps_mode, lod: s.lod_code,
      lat: s.latency_mode, deb: s.debounce_ms, sleep: s.sleep_seconds,
    };
    for (const [key, value] of Object.entries(choices)) {
      stage.querySelectorAll(`[data-${key}]`).forEach(btn => {
        const active = Number(btn.dataset[key]) === value;
        btn.classList.toggle("is-active", active);
        if (key === "fps") btn.setAttribute("aria-pressed", String(active));
      });
    }
    const lod = stage.querySelector(".lod-diagram");
    const latency = stage.querySelector(".latency-wave");
    if (lod) lod.dataset.lodVisual = s.lod_code;
    if (latency) latency.dataset.latVisual = s.latency_mode;
    const switches = { motion: s.motion_sync, angle: s.angle_snap, ripple: s.ripple_control };
    for (const [key, checked] of Object.entries(switches)) {
      const input = document.getElementById(`sw-${key}`);
      if (input) input.checked = checked;
      stage.querySelector(`[data-viz="${key}"]`)?.classList.toggle("is-on", Boolean(checked));
    }
    document.getElementById("rot-dial")?.syncAngle();
  }

  function setParameter(action, params) {
    // Restore the last confirmed controls on failure. mutate already shows the error.
    mutate(action, params, false, patchPerformance).catch(patchPerformance);
  }

  function renderPerformancePage() {
    const t = tr();
    const s = store.state;
    const stage = document.getElementById("main-stage");
    const rates = s.polling_options.length ? s.polling_options : [125, 250, 500, 1000, 2000, 4000, 8000];

    // Profiles and wake events can refresh state while the same controls are mounted.
    const hero = stage.querySelector(".perf-hero");
    if (hero && hero.lang === store.config.lang && hero.dataset.rates === rates.join(",")) {
      app.mountHeroAura(stage.querySelector("#perf-aura-canvas"), hero);
      patchPerformance();
      return;
    }

    stage.innerHTML = `
      <section class="dpi-hero perf-hero" lang="${store.config.lang}" data-rates="${rates.join(",")}">
        <canvas id="perf-aura-canvas" class="perf-aura-canvas" aria-hidden="true"></canvas>
        ${renderReticle()}
        <dl class="perf-wing wing-left">
          <dt>SENSOR</dt><dd data-readout="sensor"></dd>
          <dt>SCAN</dt><dd data-readout="scan"></dd>
        </dl>
        <dl class="perf-wing wing-right">
          <dt>POLLING</dt><dd data-readout="polling"></dd>
          <dt>INTERVAL</dt><dd data-readout="interval"></dd>
          <dt>LATENCY</dt><dd data-readout="latency"></dd>
          <dd><button type="button" id="btn-apex-latency" aria-label="${t.params.extremeMode}"></button></dd>
        </dl>
        ${window.VgnMouseSvg.renderTop({ ledColor: activeLedColor(), compact: false })}
      </section>

      <section class="stage-lower">
        <div class="perf-grid">
          <section class="card">
            <div class="card-title">${t.perf.pollingTitle}</div>
            <div class="card-sub">${t.perf.pollingDesc}</div>
            <div class="polling-bars">
              ${rates
                .map(
                  (hz) => `
                <button class="poll-bar ${s.polling_hz === hz ? "is-active" : ""}"
                        style="height:${POLLING_HEIGHTS[hz] || 55}%"
                        data-hz="${hz}">${hz}Hz</button>`
                )
                .join("")}
            </div>
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-dim);">
              <span>${t.perf.pollingLow}</span>
              <span>${t.perf.pollingHigh}</span>
            </div>
            <div class="frame-interval">${t.perf.frameInterval} <strong data-readout="interval"></strong></div>
          </section>

          <section class="card">
            <div class="card-title">${t.perf.samplingTitle}</div>
            <div class="card-sub">${t.perf.samplingDesc}</div>
            <div class="sampling-cards">
              <button class="mode-card mode-card-basic ${s.fps_mode === 0 ? "is-active" : ""}" data-fps="0" aria-pressed="${s.fps_mode === 0}">
                <span class="mode-badge">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20 3C17 6 5 3 5 13a7 7 0 0 0 12 5c4-4 3-11 3-15ZM3 22l12-12"/></svg>
                  ${t.perf.basicBadge}
                </span>
                <div class="mode-card-title">${t.perf.basicTitle}</div>
                <div class="mode-card-desc">${t.perf.basicDesc}</div>
              </button>
              <button class="mode-card mode-card-supreme ${s.fps_mode === 1 ? "is-active" : ""}" data-fps="1" aria-pressed="${s.fps_mode === 1}">
                <span class="mode-badge">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 2 4 14h7l-1 8 10-12h-7z"/></svg>
                  ${t.perf.supremeBadge}
                </span>
                <div class="mode-card-title">${t.perf.supremeTitle}</div>
                <div class="mode-card-desc">${t.perf.supremeDesc}</div>
              </button>
            </div>
            <div id="battery-impact" class="lab-line">
              ${t.lab.drain}<span aria-hidden="true"><i></i><i></i><i></i></span><strong></strong>
            </div>
          </section>
        </div>
        <section class="card poll-lab">
          <header>
            <strong id="lab-title">${t.lab.title}</strong>
            <div role="tablist" aria-labelledby="lab-title">
              <button role="tab" id="lab-tab-scope" aria-controls="lab-pane-scope" aria-selected="true">${t.lab.tabScope}</button>
              <button role="tab" id="lab-tab-track" aria-controls="lab-pane-track" aria-selected="false" tabindex="-1">${t.lab.tabTrack}</button>
            </div>
          </header>
          <div id="lab-pane-scope" role="tabpanel" aria-labelledby="lab-tab-scope">
            <p>${t.lab.sweep}</p>
            <div id="poll-test-pad">
              <div class="poll-plot" aria-hidden="true">
                ${scopeTiers.map(hz =>
                  `<span class="poll-ref" id="poll-ref-${hz}">${hz / 1000}K</span>`).join("")}
                <svg class="poll-spark" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="poll-gradient" x1="0" y1="0" x2="0" y2="1">
                      <stop stop-color="currentColor" stop-opacity=".38"/>
                      <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <polygon id="poll-fill" fill="url(#poll-gradient)"/>
                  <polyline id="poll-spark" fill="none" stroke="currentColor" stroke-width="2"
                    stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
                </svg>
                <i class="poll-dot" hidden></i>
              </div>
            </div>
            <div class="lab-line">
              <span>${t.lab.current}<b><span id="poll-cur"><span id="poll-current">0</span></span> Hz</b></span>
              <span>${t.lab.peak}<b><span id="poll-peak">0</span> Hz</b></span>
              <span>${t.lab.jitter}<b id="poll-jitter">—</b></span>
              <button class="seg-btn" id="poll-reset">${t.lab.resetTest}</button>
            </div>
          </div>
          <div id="lab-pane-track" role="tabpanel" aria-labelledby="lab-tab-track" hidden>
            <p>${t.lab.trackHint}</p>
            <canvas id="track-arena-canvas" class="track-arena-canvas" aria-label="${t.lab.tabTrack}"></canvas>
            <div class="lab-line">
              <span>${t.lab.speed}<b><span id="track-speed">0</span> px/s</b></span>
              <span>${t.lab.accuracy}<b id="track-acc">0%</b></span>
              <span>${t.lab.setup}<b><span data-telemetry="activeDpi">${s.dpi_stages[s.active_dpi]?.x ?? 0}</span> DPI · <span data-telemetry="rotation">${s.sensor_rotation}°</span></b></span>
              <button class="seg-btn" id="track-reset">${t.lab.resetTest}</button>
            </div>
          </div>
        </section>
      </section>
    `;

    bindHardwareLab(stage);
    app.syncHeroAura(app.heroTier(s), false);
    app.mountHeroAura(stage.querySelector("#perf-aura-canvas"), stage.querySelector(".perf-hero"));
    patchReadouts(stage, s);
    document.getElementById("btn-apex-latency").onclick = () => {
      setParameter("set_latency_mode", { mode: store.state.latency_mode === 1 ? 0 : 1 });
    };
    stage.querySelectorAll("[data-hz]").forEach((b) => {
      b.onclick = () => setParameter("set_polling_rate", { hz: Number(b.dataset.hz) });
    });
    stage.querySelectorAll("[data-fps]").forEach((b) => {
      b.onclick = () => setParameter("set_fps_mode", { mode: Number(b.dataset.fps) });
    });
  }

  function swipeAngle(dx, dy) {
    if (Math.abs(dx) < 60) return null;
    // Orient both directions left to right before measuring the slope.
    const degrees = Math.atan2(dy * Math.sign(dx), Math.abs(dx)) * 180 / Math.PI;
    return Math.max(-45, Math.min(45, Math.round(degrees)));
  }

  function bindCalibration(stage, t, applyAngle) {
    const pad = stage.querySelector("#rot-cal-pad");
    const panel = stage.querySelector("#rot-cal");
    const wire = stage.querySelector("#wire-wrap");
    const apply = stage.querySelector("#rot-apply");
    const modes = stage.querySelectorAll("[data-rot-mode]");
    const angles = [];
    let stroke = null;
    let suggested = 0;

    function selectMode(mode) {
      panel.hidden = mode !== "cal";
      wire.hidden = !panel.hidden;
      modes.forEach(btn => {
        const active = btn.dataset.rotMode === mode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active);
      });
    }
    modes.forEach(btn => btn.onclick = () => selectMode(btn.dataset.rotMode));

    function update() {
      const count = angles.length;
      suggested = count ? Math.round(angles.reduce((sum, a) => sum + a, 0) / count) : 0;
      const label = count ? `${suggested}°` : "—";
      stage.querySelector("#rot-progress").textContent = `${count}/3 · ${t.suggested} ${label}`;
      apply.textContent = `${t.apply} ${label}`;
      apply.disabled = count !== 3;
    }

    function draw(line, end, x, y) {
      const rect = pad.getBoundingClientRect();
      line.setAttribute("x" + end, 100 * (x - rect.left) / rect.width + "%");
      line.setAttribute("y" + end, 100 * (y - rect.top) / rect.height + "%");
    }
    pad.onpointerdown = ev => {
      if (ev.button !== 0 || stroke || angles.length === 3) return;
      pad.setPointerCapture(ev.pointerId);
      const line = document.createElementNS(pad.namespaceURI, "line");
      stroke = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, line };
      draw(line, 1, stroke.x, stroke.y);
      draw(line, 2, stroke.x, stroke.y);
      pad.append(line);
    };
    pad.onpointermove = ev => {
      if (stroke?.id === ev.pointerId) draw(stroke.line, 2, ev.clientX, ev.clientY);
    };
    pad.onpointerup = ev => {
      if (stroke?.id !== ev.pointerId) return;
      const value = swipeAngle(ev.clientX - stroke.x, ev.clientY - stroke.y);
      if (value === null) stroke.line.remove();
      else {
        draw(stroke.line, 2, ev.clientX, ev.clientY);
        angles.push(value);
        update();
      }
      stroke = null;
    };
    pad.onlostpointercapture = ev => {
      if (stroke?.id !== ev.pointerId) return;
      stroke.line.remove();
      stroke = null;
    };
    stage.querySelector("#rot-retry").onclick = () => {
      stroke = null;
      pad.replaceChildren();
      angles.length = 0;
      update();
    };
    apply.onclick = () => {
      selectMode("preview");
      applyAngle(suggested);
    };
    selectMode("preview");
    update();
  }

  function renderRotationPage() {
    const t = tr();
    const s = store.state;
    const stage = document.getElementById("main-stage");
    let angle = s.sensor_rotation;

    stage.innerHTML = `
      <section class="dpi-hero rotation-hero">
        <svg class="rot-gyro-svg" aria-hidden="true" viewBox="0 0 400 320" fill="none" stroke="currentColor">
          <circle cx="200" cy="160" r="138" opacity=".38"/>
          <circle cx="200" cy="160" r="119" stroke-dasharray="3 6" opacity=".32"/>
          ${Array.from({ length: 72 }, (_, i) =>
            `<path transform="rotate(${i * 5} 200 160)" d="M200 22v${i % 9 ? 5 : 14}" opacity="${i % 9 ? .4 : 1}"/>`
          ).join("")}
          <g fill="currentColor" stroke="none" text-anchor="middle" font-size="12">
            <text x="200" y="15">0°</text>
            <text x="88" y="53">−45°</text><text x="312" y="53">+45°</text>
            <text x="38" y="164">−90°</text><text x="362" y="164">+90°</text>
          </g>
          <g id="rot-hero-axis">
            <path d="M64 160H336 M200 24V296" stroke-width="1.6"/>
            <path d="M194 34l6 -10 6 10 M326 154l10 6 -10 6" stroke-width="2"/>
            <circle cx="64" cy="160" r="3"/><circle cx="200" cy="296" r="3"/>
          </g>
        </svg>
        ${window.VgnMouseSvg.renderTop({ ledColor: activeLedColor(), compact: false })}
      </section>

      <section class="stage-lower rotation-panel">
        <div class="rotation-header">
          <span class="tab-btn is-active rotation-pill">${t.nav.rotation}</span>
          <div class="rotation-sub">${t.rotation.desc}</div>
        </div>

        <div class="rotation-layout">
          <div class="rotation-left">
            <div class="dial-controls">
              <div class="step-col">
                <button class="rot-step-btn" data-delta="-1">-1°</button>
                <button class="rot-step-btn" data-delta="-5">-5°</button>
                <button class="rot-step-btn" data-delta="-10">-10°</button>
              </div>

              <div class="dial-stage">
                <div class="dial-interactive" id="rot-dial">
                  ${window.VgnMouseSvg.renderRotationDial({ angle })}
                </div>
                <button id="rot-reset" class="rot-reset-btn">${t.rotation.resetZero}</button>
              </div>

              <div class="step-col">
                <button class="rot-step-btn" data-delta="1">+1°</button>
                <button class="rot-step-btn" data-delta="5">+5°</button>
                <button class="rot-step-btn" data-delta="10">+10°</button>
              </div>
            </div>
          </div>

          <div class="rotation-divider" aria-hidden="true"></div>

          <div class="rotation-right">
            <div class="rot-modes">
              <button class="tab-btn" data-rot-mode="preview">${t.rotation.preview}</button>
              <button class="tab-btn" data-rot-mode="cal">${t.rotation.calibrate}</button>
            </div>
            <div id="wire-wrap">${window.VgnMouseSvg.renderWireframe({ angle })}</div>
            <div id="rot-cal" hidden>
              <p>${t.rotation.swipeHint}</p>
              <svg id="rot-cal-pad" aria-label="${t.rotation.calibrate}"></svg>
              <output id="rot-progress" aria-live="polite"></output>
              <div class="rot-actions">
                <button class="btn-primary" id="rot-apply"></button>
                <button class="btn-secondary" id="rot-retry">${t.rotation.retry}</button>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    const heroAxis = document.getElementById("rot-hero-axis");
    const updatePreview = (deg, animate = false) => {
      angle = Math.max(-90, Math.min(90, Math.round(deg)));
      const needleGroup = document.getElementById("rot-needle-group");
      const valEl = document.getElementById("rot-val");
      const arcEl = document.getElementById("rot-active-arc");
      const rimEl = document.getElementById("rot-active-rim");
      const wireGroup = document.getElementById("wire-mouse-group");

      heroAxis.classList.toggle("is-smooth", animate);
      heroAxis.style.transform = `rotate(${angle}deg)`;
      if (needleGroup) {
        needleGroup.classList.toggle("is-smooth", animate);
        needleGroup.setAttribute("transform", `rotate(${angle * 1.5} 148 144)`);
      }
      if (valEl) valEl.textContent = `${angle}°`;
      if (arcEl) arcEl.setAttribute("d", window.VgnMouseSvg.rotationArcPath(148, 144, 88, angle));
      if (rimEl) rimEl.setAttribute("d", window.VgnMouseSvg.rotationArcPath(148, 144, 104, angle));
      if (wireGroup) {
        wireGroup.classList.toggle("is-smooth", animate);
        wireGroup.setAttribute("transform", `rotate(${angle} 105 125)`);
      }
    };

    updatePreview(angle);

    const commitRotation = (targetDeg) => {
      if (rotCommitTimer) {
        clearTimeout(rotCommitTimer);
        rotCommitTimer = null;
      }
      if (targetDeg !== store.state?.sensor_rotation) {
        setParameter("set_sensor_rotation", { degrees: targetDeg });
      }
    };

    bindCalibration(stage, t.rotation, degrees => {
      updatePreview(degrees, true);
      commitRotation(degrees);
    });

    stage.querySelectorAll("[data-delta]").forEach((btn) => {
      btn.onclick = () => {
        updatePreview(angle + Number(btn.dataset.delta), true);
        if (rotCommitTimer) clearTimeout(rotCommitTimer);
        rotCommitTimer = setTimeout(() => commitRotation(angle), 220);
      };
    });

    document.getElementById("rot-reset").onclick = () => {
      updatePreview(0, true);
      commitRotation(0);
    };

    const dial = document.getElementById("rot-dial");
    let dragging = false;
    dial.syncAngle = () => {
      if (!dragging && !rotCommitTimer) updatePreview(store.state.sensor_rotation, true);
    };
    const calcPointerAngle = (ev) => {
      const svg = dial.querySelector(".rot-dial-svg") || dial;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width * (148 / 296);
      const cy = rect.top + rect.height * (144 / 254);
      const rawDeg = (Math.atan2(ev.clientX - cx, -(ev.clientY - cy)) * 180) / Math.PI;
      if (Math.abs(rawDeg) > 135) {
        return angle >= 0 ? 90 : -90;
      }
      return Math.max(-90, Math.min(90, Math.round(rawDeg / 1.5)));
    };
    dial.onpointerdown = (ev) => {
      if (rotCommitTimer) {
        clearTimeout(rotCommitTimer);
        rotCommitTimer = null;
      }
      dragging = true;
      dial.setPointerCapture(ev.pointerId);
      updatePreview(calcPointerAngle(ev), false);
    };
    dial.onpointermove = (ev) => {
      if (!dragging) return;
      updatePreview(calcPointerAngle(ev), false);
    };
    dial.onpointerup = () => {
      if (!dragging) return;
      dragging = false;
      commitRotation(angle);
    };
    dial.onpointercancel = () => {
      if (!dragging) return;
      dragging = false;
      updatePreview(store.state.sensor_rotation, true);
    };
  }

  function renderParamsPage() {
    const t = tr();
    const s = store.state;
    const stage = document.getElementById("main-stage");

    const graphs = {
      motion: [[2, -3], [-3, 4], [2, 2], [-2, -4], [3, 3]].map(([dx, dy], i) => {
        const x = 5 + i * 11;
        return `<path d="M${x} 4v16" opacity=".35"/>
          <circle cx="${x}" cy="12" r="2.4" fill="currentColor" stroke="none"
            style="--offset:translate(${dx}px,${dy}px)"/>`;
      }).join(""),
      angle: `<path class="hand-stroke" vector-effect="non-scaling-stroke"
        d="M2 12C10 0 15 21 25 12S39 21 51 12"/><path d="M47 8l5 4-5 4"/>`,
      ripple: `<path class="jitter" d="M2 12l4-7 3 5 3-8 4 9 3-6 4 10 4-6 3 10 4-5 3 8 4-7 3 5 4-10 4 2"/>
        <path class="filtered" d="M2 12Q14 0 27 12T52 12"/>`,
    };
    const toggleCard = (key, title, desc, checked) => `
      <section class="card">
        <div class="param-header">
          <div>
            <div class="card-title">${title}</div>
            <div class="card-sub" style="margin:0;">${desc}</div>
          </div>
          <svg class="sensor-mini-viz${checked ? " is-on" : ""}" data-viz="${key}" aria-hidden="true"
            width="54" height="24" viewBox="0 0 54 24">${graphs[key]}</svg>
          <label class="switch">
            <input type="checkbox" id="sw-${key}" aria-label="${title}" ${checked ? "checked" : ""}/>
            <span class="switch-track"></span>
          </label>
        </div>
      </section>
    `;

    stage.innerHTML = `
      <div class="params-grid">
        <section class="card">
          <div class="card-title">${t.params.lodTitle}</div>
          <div class="card-sub">${t.params.lodDesc}</div>
          <div class="pill-choices">
            <svg class="lod-diagram" viewBox="0 0 144 48" aria-hidden="true" data-lod-visual="${s.lod_code}">
              <defs>
                <linearGradient id="lod-light" x2="0" y2="1">
                  <stop stop-color="white"/><stop offset="1" stop-color="currentColor" stop-opacity=".28"/>
                </linearGradient>
              </defs>
              <path d="M5 43.5H139" stroke="currentColor" opacity=".55"/>
              <ellipse cx="72" cy="43" rx="15" ry="2" fill="currentColor" opacity=".35"/>
              <path class="lod-cone" d="M72 35L62 43H82Z" fill="url(#lod-light)"/>
              <g class="lod-mouse" stroke="currentColor" stroke-linejoin="round">
                <path d="M32 31C33 20 49 11 64 11S91 18 107 23Q114 25 114 32L109 35H40Z"
                  fill="currentColor" fill-opacity=".14" stroke-width="1.5"/>
                <path d="M82 15L76 26H112M94 18l6 2M48 29h12" fill="none" stroke-width="2"/>
                <path d="M69 35h6" stroke="white" stroke-width="2"/>
              </g>
            </svg>
            ${s.lod_options
              .map((o) => `<button class="choice-btn ${s.lod_code === o.code ? "is-active" : ""}" data-lod="${o.code}">${o.label}</button>`)
              .join("")}
          </div>
        </section>

        <section class="card">
          <div class="card-title">${t.params.latencyTitle} <span class="apex-badge">${t.params.apexSynergy}</span></div>
          <div class="card-sub">${t.params.latencyDesc}</div>
          <div class="pill-choices">
            <svg class="latency-wave" viewBox="0 0 144 26" aria-hidden="true" data-lat-visual="${s.latency_mode}">
              <path class="stable-wave" d="M1 14h7q6 0 9-6t9 0 9 6h20q6 0 9-6t9 0 9 6h20q6 0 9-6t9 0 9 6h14"/>
              <g class="extreme-wave">
                <path id="pulse-train" pathLength="100" d="M1 14${"h7l3-11 4 20 3-9".repeat(8)}h6"/>
                <use class="pulse-streak" href="#pulse-train"/>
              </g>
            </svg>
            <button class="choice-btn ${s.latency_mode === 0 ? "is-active" : ""}" data-lat="0">${t.params.stableMode}</button>
            <button class="choice-btn ${s.latency_mode === 1 ? "is-active" : ""}" data-lat="1">${t.params.extremeMode}</button>
          </div>
        </section>

        ${toggleCard("motion", t.params.motionSyncTitle, t.params.motionSyncDesc, s.motion_sync)}

        <section class="card">
          <div class="card-title">${t.params.debounceTitle}</div>
          <div class="card-sub">${t.params.debounceDesc}</div>
          <div class="pill-choices">
            ${DEBOUNCE_OPTIONS.map((ms) => `<button class="choice-btn ${s.debounce_ms === ms ? "is-active" : ""}" data-deb="${ms}">${ms}ms</button>`).join("")}
          </div>
          <div class="lab-line">
            <button class="choice-btn" id="debounce-test-btn">${t.lab.testClick}</button>
            <b id="click-interval">— ms</b>
            <span>${t.lab.clicks} <b id="click-count">0</b></span>
            <button class="seg-btn" id="click-reset">${t.lab.resetTest}</button>
            <span id="click-warning" class="pill pill-err" hidden>${t.lab.rapid} &lt; 50 ms</span>
          </div>
        </section>

        ${toggleCard("angle", t.params.angleSnapTitle, t.params.angleSnapDesc, s.angle_snap)}

        <section class="card">
          <div class="card-title">${t.params.sleepTitle}</div>
          <div class="card-sub">${t.params.sleepDesc}</div>
          <div class="pill-choices">
            ${SLEEP_OPTIONS.map((o) => `<button class="choice-btn ${s.sleep_seconds === o.sec ? "is-active" : ""}" data-sleep="${o.sec}">${o.label}</button>`).join("")}
          </div>
        </section>

        ${toggleCard("ripple", t.params.rippleTitle, t.params.rippleDesc, s.ripple_control)}
      </div>
    `;

    bindDebounceTest(stage);
    stage.querySelectorAll("[data-lod]").forEach((b) => {
      b.onclick = () => setParameter("set_lod", { code: Number(b.dataset.lod) });
    });
    stage.querySelectorAll("[data-lat]").forEach((b) => {
      b.onclick = () => setParameter("set_latency_mode", { mode: Number(b.dataset.lat) });
    });
    stage.querySelectorAll("[data-deb]").forEach((b) => {
      b.onclick = () => setParameter("set_debounce", { ms: Number(b.dataset.deb) });
    });
    stage.querySelectorAll("[data-sleep]").forEach((b) => {
      b.onclick = () => setParameter("set_sleep_time", { seconds: Number(b.dataset.sleep) });
    });
    document.getElementById("sw-motion").onchange = (ev) => setParameter("set_motion_sync", { enabled: ev.target.checked });
    document.getElementById("sw-angle").onchange = (ev) => setParameter("set_angle_snap", { enabled: ev.target.checked });
    document.getElementById("sw-ripple").onchange = (ev) => setParameter("set_ripple_control", { enabled: ev.target.checked });
  }

  Object.assign(app, { patchPerformance, renderPerformancePage, renderParamsPage, renderRotationPage });
})();
