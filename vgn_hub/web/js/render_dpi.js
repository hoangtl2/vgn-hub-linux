(() => {
  "use strict";
  const app = window.VgnApp;
  const { DEFAULT_DPI_COLORS, store, tr, escHtml, showToast } = app;
  const { rpc } = app;

  const swatches = ["#ff1744", "#ff6d00", "#ffd600", "#00e676", "#00e5ff", "#2979ff", "#9c27b0", "#ffffff", "#000000"];

  function dpiToPos(dpi, min, max) {
    const pivot = Math.min(3200, max);
    const value = Math.max(min, Math.min(max, dpi));
    return Math.round(value <= pivot
      ? 600 * (value - min) / (pivot - min)
      : 600 + 400 * (value - pivot) / (max - pivot));
  }

  function posToDpi(pos, min, max, step) {
    const pivot = Math.min(3200, max);
    // The upper segment can span multiple steps per position. Anchor its labeled tick.
    if (max > 12000 && pos === dpiToPos(12000, min, max)) return 12000;
    const value = pos <= 600
      ? min + pos * (pivot - min) / 600
      : pivot + (pos - 600) * (max - pivot) / 400;
    return Math.max(min, Math.min(max, Math.round(value / step) * step));
  }

  let dpiSelectTimer = null;
  let pendingDpiStage = null;
  let dpiReqSeq = 0;

  function cancelDpiSelection() {
    clearTimeout(dpiSelectTimer);
    pendingDpiStage = null;
    dpiReqSeq++;
  }

  function tintArena(color) {
    document.querySelector(".dpi-optical-arena").style.setProperty("--dpi-led",
      color && color !== "#000000" ? color : "var(--accent-strong)");
  }

  function syncDpiVisuals() {
    app.patchTelemetry();
    if (store.view !== "editor" || store.page !== "dpi") return;
    const s = store.state;
    const rows = document.querySelectorAll("[data-dpi-row]");
    if (rows.length !== s.dpi_stages.length) return;
    const t = tr().dpi;
    rows.forEach((row, i) => {
      const { x, y, color } = s.dpi_stages[i];
      row.classList.toggle("is-active", i === s.active_dpi);
      row.querySelector(".dpi-stage-val").textContent = x === y ? x : `${x} / ${y}`;
      const wrap = row.querySelector(".color-input-wrap");
      const off = !color || color === "#000000";
      wrap.classList.toggle("is-off", off);
      wrap.title = off ? t.colorOff : t.colorLabel;
      wrap.style.background = color;
      wrap.querySelector("input").value = color;
    });
    document.getElementById("dpi-reset-colors").classList.toggle("is-highlight",
      s.dpi_stages.every(st => !st.color || st.color === "#000000"));
    const active = s.dpi_stages[s.active_dpi];
    tintArena(active.color);
    const split = store.xySplit || active.x !== active.y;
    document.getElementById("dpi-title").textContent = `${t.settingsTitle} (DPI ${s.active_dpi + 1})`;
    document.getElementById("xy-toggle").checked = split;
    document.getElementById("dpi-axis").textContent = split ? t.axisX : t.axisXY;
    document.getElementById("dpi-y").hidden = !split;
    for (const axis of ["x", "y"]) {
      document.getElementById(`dpi-${axis}-num`).value = active[axis];
      const slider = document.getElementById(`dpi-${axis}-slider`);
      slider.value = dpiToPos(active[axis], s.dpi_min, s.dpi_max);
      slider.style.setProperty("--slider-pct", `${slider.value / 10}%`);
      slider.setAttribute("aria-valuetext", `${active[axis]} DPI`);
    }
    document.querySelectorAll("[data-swatch]").forEach(btn => {
      btn.setAttribute("aria-pressed", btn.dataset.swatch === (active.color || "#000000").toLowerCase());
    });
    document.querySelectorAll("[data-preset]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.preset) === active.x);
    });
  }

  async function runDpiMutation(action, params, flushPendingStage = false) {
    const seq = ++dpiReqSeq;
    try {
      if (flushPendingStage && pendingDpiStage !== null) {
        const st = pendingDpiStage;
        clearTimeout(dpiSelectTimer);
        pendingDpiStage = null;
        await rpc("set_current_dpi", { stage: st });
      }
      const res = await rpc(action, params);
      if (seq === dpiReqSeq && res?.state) {
        store.state = res.state;
        syncDpiVisuals();
      }
      showToast(tr().saved);
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
      try {
        const bundle = await rpc("refresh");
        app.applyBundle(bundle);
      } catch (_) {}
    }
  }

  function setQuickDpi(value) {
    const stage = store.state.active_dpi;
    store.xySplit = false;
    return runDpiMutation("set_dpi_stage", { stage, x: value, y: value }, true);
  }

  function renderDpiPage() {
    const t = tr();
    const s = store.state;
    const stage = document.getElementById("main-stage");
    const active = s.dpi_stages[s.active_dpi] || s.dpi_stages[0];
    const isSplit = store.xySplit || active.x !== active.y;
    const allOff = s.dpi_stages.every((st) => !st.color || st.color.toLowerCase() === "#000000");

    const rowsHtml = s.dpi_stages
      .map((st, idx) => {
        const isOff = !st.color || st.color.toLowerCase() === "#000000";
        return `
      <div class="dpi-stage-row ${idx === s.active_dpi ? "is-active" : ""}" data-dpi-row="${idx}">
        <div class="color-input-wrap ${isOff ? "is-off" : ""}" style="background:${escHtml(st.color)}" title="${escHtml(isOff ? t.dpi.colorOff : t.dpi.colorLabel)}">
          <input type="color" value="${escHtml(st.color)}" data-dpi-color="${idx}"/>
        </div>
        <span class="dpi-stage-name">DPI ${idx + 1}</span>
        <span class="dpi-stage-val">${st.x === st.y ? st.x : `${st.x} / ${st.y}`}</span>
      </div>`;
      })
      .join("");

    const ticks = [...new Set([s.dpi_min, 800, 1600, 3200, 12000, s.dpi_max])]
      .filter(v => v >= s.dpi_min && v <= s.dpi_max)
      .map(v => `<span style="left:${dpiToPos(v, s.dpi_min, s.dpi_max) / 10}%">${v}</span>`).join("");
    const axisControls = (axis, label) => {
      const id = `dpi-${axis}`;
      const stepButton = sign => `<button class="seg-btn" data-axis="${axis}" data-step="${sign}${s.dpi_step}">${sign}${s.dpi_step}</button>`;
      return `
        <div id="${id}" class="dpi-control" ${axis === "y" && !isSplit ? "hidden" : ""}>
          <div class="dpi-stepper">
            <label id="${axis === "x" ? "dpi-axis" : "dpi-axis-y"}" for="${id}-num">${label}</label>
            ${stepButton("-")}
            <input id="${id}-num" class="num-input" type="number" min="${s.dpi_min}" max="${s.dpi_max}" step="${s.dpi_step}" value="${active[axis]}"/>
            ${stepButton("+")}
          </div>
          <input id="${id}-slider" class="range-slider" type="range" min="0" max="1000" step="1"
            aria-labelledby="${axis === "x" ? "dpi-axis" : "dpi-axis-y"}" aria-valuetext="${active[axis]} DPI"
            value="${dpiToPos(active[axis], s.dpi_min, s.dpi_max)}"/>
          <div class="dpi-ticks" aria-hidden="true">${ticks}</div>
        </div>`;
    };

    stage.innerHTML = `
      <section class="dpi-hero dpi-optical-arena">
        <svg class="dpi-scan-svg" aria-hidden="true" viewBox="-300 -150 600 300" fill="none" stroke="currentColor">
          <defs>
            <pattern id="dpi-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M0 24V0H24"/>
            </pattern>
            <linearGradient id="dpi-laser" gradientUnits="userSpaceOnUse" x1="-280" x2="280">
              <stop stop-color="currentColor" stop-opacity="0"/>
              <stop offset=".32" stop-color="currentColor"/>
              <stop offset=".68" stop-color="currentColor"/>
              <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect x="-288" y="-120" width="576" height="240" fill="url(#dpi-grid)" stroke="none" opacity=".22"/>
          <circle r="132" opacity=".24"/>
          <circle r="120" pathLength="360" stroke-dasharray="32 13" opacity=".6"/>
          <circle r="94" stroke-dasharray="2 5" opacity=".5"/>
          <path d="M-264 0H264 M0 -144V144" opacity=".34"/>
          <path d="M-192 -6v12m24 -9v6m24 -6v6m24 -9v12 M192 -6v12m-24 -9v6m-24 -6v6m-24 -9v12"/>
          <g class="dpi-scan-beam" stroke="url(#dpi-laser)">
            <path d="M-280 0H280" stroke-width="6" opacity=".14"/>
            <path d="M-280 0H280" stroke-width="1.5"/>
          </g>
        </svg>
        ${window.VgnMouseSvg.renderBottom({ ledColor: active.color })}
      </section>

      <section class="stage-lower">
        <div class="dpi-grid">
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div class="card-title" style="margin:0;">${t.dpi.levels} ${s.dpi_stages.length}/${s.max_dpi_stages}</div>
              <div style="display:flex;gap:6px;">
                <button id="dpi-rem" class="seg-btn" ${s.dpi_stages.length <= 1 ? "disabled" : ""}>-</button>
                <button id="dpi-add" class="seg-btn" ${s.dpi_stages.length >= s.max_dpi_stages ? "disabled" : ""}>+</button>
              </div>
            </div>
            <div class="dpi-stage-list">${rowsHtml}</div>
            <button id="dpi-reset-colors" class="ghost-btn dpi-reset-colors-btn ${allOff ? "is-highlight" : ""}" type="button">${escHtml(t.dpi.resetColors)}</button>
          </section>

          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
              <div>
                <div id="dpi-title" class="card-title">${t.dpi.settingsTitle} (DPI ${s.active_dpi + 1})</div>
                <div class="card-sub">${t.dpi.settingsSub}</div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;white-space:nowrap;flex-shrink:0;">
                <span>${t.dpi.splitXY}</span>
                <span class="switch">
                  <input type="checkbox" id="xy-toggle" ${isSplit ? "checked" : ""}/>
                  <span class="switch-track"></span>
                </span>
              </label>
            </div>

            ${axisControls("x", isSplit ? t.dpi.axisX : t.dpi.axisXY)}
            ${axisControls("y", t.dpi.axisY)}
            <div class="dpi-swatches" role="group" aria-label="${t.dpi.colorLabel}">
              ${swatches.map(color => `<button class="dpi-swatch" data-swatch="${color}" style="background:${color}"
                title="${color === "#000000" ? t.dpi.off : color}" aria-pressed="${color === (active.color || "#000000").toLowerCase()}"></button>`).join("")}
            </div>

            <div class="cat-heading" style="margin-top:16px;">${t.dpi.presets}</div>
            <div class="preset-row">
              ${[400, 800, 1600, 3200, 6400]
                .map((v) => `<button class="choice-btn ${active.x === v ? "is-active" : ""}" data-preset="${v}">${v}</button>`)
                .join("")}
            </div>
          </section>
        </div>
      </section>
    `;

    syncDpiVisuals();
    stage.querySelectorAll("[data-dpi-row]").forEach((row) => {
      row.onclick = (ev) => {
        if (ev.target.closest(".color-input-wrap")) return;
        const nextIdx = Number(row.dataset.dpiRow);
        if (nextIdx === store.state.active_dpi) return;
        dpiReqSeq++;
        store.xySplit = false;
        store.state.active_dpi = nextIdx;
        syncDpiVisuals();
        pendingDpiStage = nextIdx;
        clearTimeout(dpiSelectTimer);
        dpiSelectTimer = setTimeout(() => {
          pendingDpiStage = null;
          runDpiMutation("set_current_dpi", { stage: nextIdx });
        }, 40);
      };
    });

    stage.querySelectorAll("[data-dpi-color]").forEach((inp) => {
      inp.onclick = (ev) => ev.stopPropagation();
      inp.oninput = () => {
        if (Number(inp.dataset.dpiColor) === store.state.active_dpi) {
          tintArena(inp.value);
          window.VgnMouseSvg.patchLed(inp.value);
        }
        const wrap = inp.closest(".color-input-wrap");
        if (wrap) {
          wrap.style.background = inp.value;
          wrap.classList.toggle("is-off", inp.value.toLowerCase() === "#000000");
        }
      };
      inp.onchange = () => {
        const idx = Number(inp.dataset.dpiColor);
        const color = inp.value;
        if (store.state.dpi_stages[idx]) {
          store.state.dpi_stages[idx].color = color;
        }
        syncDpiVisuals();
        runDpiMutation("set_dpi_color", { stage: idx, color }, true);
      };
    });

    document.getElementById("dpi-reset-colors").onclick = () => {
      cancelDpiSelection();
      const next = store.state.dpi_stages.map((st, idx) => ({
        ...st,
        color: DEFAULT_DPI_COLORS[idx % DEFAULT_DPI_COLORS.length],
      }));
      store.state.dpi_stages = next;
      syncDpiVisuals();
      runDpiMutation("set_dpi_stages", { stages: next, active_dpi: store.state.active_dpi });
    };

    document.getElementById("dpi-add").onclick = () => {
      cancelDpiSelection();
      const defaults = [400, 800, 1600, 3200, 6400, 12800];
      const idx = store.state.dpi_stages.length;
      const next = [
        ...store.state.dpi_stages,
        {
          x: defaults[idx] || 1600,
          y: defaults[idx] || 1600,
          color: DEFAULT_DPI_COLORS[idx % DEFAULT_DPI_COLORS.length],
        },
      ];
      store.state.dpi_stages = next;
      renderDpiPage();
      runDpiMutation("set_dpi_stages", { stages: next, active_dpi: store.state.active_dpi });
    };

    document.getElementById("dpi-rem").onclick = () => {
      cancelDpiSelection();
      const next = store.state.dpi_stages.slice(0, -1);
      const nextActive = Math.min(store.state.active_dpi, next.length - 1);
      store.state.dpi_stages = next;
      store.state.active_dpi = nextActive;
      renderDpiPage();
      runDpiMutation("set_dpi_stages", { stages: next, active_dpi: nextActive });
    };

    document.getElementById("xy-toggle").onchange = (ev) => {
      const active = store.state.dpi_stages[store.state.active_dpi];
      store.xySplit = ev.target.checked;
      if (!store.xySplit && active.x !== active.y) {
        const curStage = store.state.active_dpi;
        store.state.dpi_stages[curStage].y = active.x;
        syncDpiVisuals();
        runDpiMutation("set_dpi_stage", { stage: curStage, x: active.x, y: active.x }, true);
      } else {
        syncDpiVisuals();
      }
    };

    const changeAxis = (axis, value, commit = true) => {
      const idx = store.state.active_dpi;
      const current = store.state.dpi_stages[idx];
      current[axis] = Math.max(s.dpi_min, Math.min(s.dpi_max, Math.round(value / s.dpi_step) * s.dpi_step));
      if (!document.getElementById("xy-toggle").checked) current.y = current.x;
      dpiReqSeq++;
      syncDpiVisuals();
      if (commit) runDpiMutation("set_dpi_stage", { stage: idx, x: current.x, y: current.y }, true);
    };

    for (const axis of ["x", "y"]) {
      const slider = document.getElementById(`dpi-${axis}-slider`);
      const num = document.getElementById(`dpi-${axis}-num`);
      const read = () => posToDpi(Number(slider.value), s.dpi_min, s.dpi_max, s.dpi_step);
      // One native arrow increment can round back to the same low-range DPI.
      slider.onkeydown = ev => {
        const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[ev.key];
        if (!direction) return;
        ev.preventDefault();
        changeAxis(axis, Number(num.value) + direction * s.dpi_step);
      };
      slider.oninput = () => changeAxis(axis, read(), false);
      slider.onchange = () => changeAxis(axis, read());
      num.onchange = () => changeAxis(axis, Number(num.value));
    }
    stage.querySelectorAll("[data-step]").forEach(btn => {
      btn.onclick = () => {
        const axis = btn.dataset.axis;
        changeAxis(axis, store.state.dpi_stages[store.state.active_dpi][axis] + Number(btn.dataset.step));
      };
    });
    stage.querySelectorAll("[data-swatch]").forEach(btn => {
      btn.onclick = () => {
        const idx = store.state.active_dpi;
        const color = btn.dataset.swatch;
        store.state.dpi_stages[idx].color = color;
        syncDpiVisuals();
        runDpiMutation("set_dpi_color", { stage: idx, color }, true);
      };
    });

    stage.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.onclick = () => {
        const v = Number(btn.dataset.preset);
        changeAxis("x", v);
      };
    });
  }

  Object.assign(app, { setQuickDpi, renderDpiPage, syncDpiVisuals, cancelDpiSelection });
})();
