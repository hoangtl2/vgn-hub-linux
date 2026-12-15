(() => {
  "use strict";
  const app = window.VgnApp;
  const { DEFAULT_DPI_COLORS, store, tr, escHtml, showToast } = app;
  const { rpc } = app;

  let dpiSelectTimer = null;
  let pendingDpiStage = null;
  let dpiReqSeq = 0;

  function cancelDpiSelection() {
    clearTimeout(dpiSelectTimer);
    pendingDpiStage = null;
    dpiReqSeq++;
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
    const split = store.xySplit || active.x !== active.y;
    document.getElementById("dpi-title").textContent = `${t.settingsTitle} (DPI ${s.active_dpi + 1})`;
    document.getElementById("xy-toggle").checked = split;
    document.getElementById("dpi-axis").textContent = split ? t.axisX : t.axisXY;
    document.getElementById("dpi-y").hidden = !split;
    for (const axis of ["x", "y"]) {
      document.getElementById(`dpi-${axis}-num`).value = active[axis];
      document.getElementById(`dpi-${axis}-slider`).value = active[axis];
    }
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

    stage.innerHTML = `
      <section class="dpi-hero">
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

            <div style="margin-top:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span id="dpi-axis" style="font-weight:600;">${isSplit ? t.dpi.axisX : t.dpi.axisXY}</span>
                <input id="dpi-x-num" class="num-input" type="number" min="${s.dpi_min}" max="${s.dpi_max}" step="${s.dpi_step}" value="${active.x}" style="width:100px;text-align:right;font-weight:700;"/>
              </div>
              <input id="dpi-x-slider" class="range-slider" type="range" min="${s.dpi_min}" max="${s.dpi_max}" step="${s.dpi_step}" value="${active.x}"/>
              <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-dim);margin-top:4px;">
                <span>${s.dpi_min}</span><span>10500</span><span>21000</span><span>31500</span><span>${s.dpi_max}</span>
              </div>
            </div>

            <div id="dpi-y" style="margin-top:14px;" ${isSplit ? "" : "hidden"}>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-weight:600;">${t.dpi.axisY}</span>
                <input id="dpi-y-num" class="num-input" type="number" min="${s.dpi_min}" max="${s.dpi_max}" step="${s.dpi_step}" value="${active.y}" style="width:100px;text-align:right;font-weight:700;"/>
              </div>
              <input id="dpi-y-slider" class="range-slider" type="range" min="${s.dpi_min}" max="${s.dpi_max}" step="${s.dpi_step}" value="${active.y}"/>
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
      app.patchTelemetry();
      runDpiMutation("set_dpi_stages", { stages: next, active_dpi: store.state.active_dpi });
    };

    document.getElementById("dpi-rem").onclick = () => {
      cancelDpiSelection();
      const next = store.state.dpi_stages.slice(0, -1);
      const nextActive = Math.min(store.state.active_dpi, next.length - 1);
      store.state.dpi_stages = next;
      store.state.active_dpi = nextActive;
      renderDpiPage();
      app.patchTelemetry();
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

    const xSlider = document.getElementById("dpi-x-slider");
    const xNum = document.getElementById("dpi-x-num");
    const commitDpi = (x, y) => {
      const clampedX = Math.max(s.dpi_min, Math.min(s.dpi_max, Math.round(x / s.dpi_step) * s.dpi_step));
      const clampedY = Math.max(s.dpi_min, Math.min(s.dpi_max, Math.round(y / s.dpi_step) * s.dpi_step));
      const stageIdx = store.state.active_dpi;
      if (store.state.dpi_stages[stageIdx]) {
        store.state.dpi_stages[stageIdx].x = clampedX;
        store.state.dpi_stages[stageIdx].y = clampedY;
      }
      syncDpiVisuals();
      runDpiMutation("set_dpi_stage", { stage: stageIdx, x: clampedX, y: clampedY }, true);
    };

    xSlider.oninput = () => {
      dpiReqSeq++;
      xNum.value = xSlider.value;
    };
    const ySlider = document.getElementById("dpi-y-slider");
    const yNum = document.getElementById("dpi-y-num");
    const commitX = x => commitDpi(x, document.getElementById("xy-toggle").checked ? Number(yNum.value) : x);
    xSlider.onchange = () => commitX(Number(xSlider.value));
    xNum.onchange = () => commitX(Number(xNum.value));
    ySlider.oninput = () => {
      dpiReqSeq++;
      yNum.value = ySlider.value;
    };
    ySlider.onchange = () => commitDpi(Number(xNum.value), Number(ySlider.value));
    yNum.onchange = () => commitDpi(Number(xNum.value), Number(yNum.value));

    stage.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.onclick = () => {
        const v = Number(btn.dataset.preset);
        commitX(v);
      };
    });
  }

  Object.assign(app, { renderDpiPage, syncDpiVisuals, cancelDpiSelection });
})();
