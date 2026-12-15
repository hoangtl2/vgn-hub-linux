(() => {
  "use strict";
  const app = window.VgnApp;
  const { CODE_TO_HID, store, tr, escHtml, hidLabel, showToast } = app;
  const { rpc } = app;

  function stepIcon(path) {
    return `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none"
      stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="${path}"/></svg>`;
  }

  let cancelPreview = null;
  function stopMacroPreview() {
    cancelPreview?.();
    cancelPreview = null;
  }

  function renderTimeline(stage, events, t) {
    stopMacroPreview();
    const timeline = stage.querySelector("#macro-timeline");
    const delays = events.map(ev => Math.max(0, Number(ev.delay_ms) || 0));
    const total = delays.reduce((sum, delay) => sum + delay, 0);
    timeline.innerHTML = `
      <div class="macro-timeline-head">
        <span>${t.lab.total}: ${total} ms · ${events.length}/63 ${t.lab.events}</span>
        <button id="macro-preview" class="btn-secondary" ${events.length ? "" : "disabled"}>${t.macro.preview}</button>
      </div>
      <div class="macro-track">${events.map((ev, i) =>
        `<i class="${ev.down ? "key-down" : "key-up"}" style="flex-grow:${delays[i] || (total ? 0 : 1)}"
            title="#${i + 1} · ${ev.down ? t.macro.down : t.macro.up} · ${delays[i]} ms"></i>`
      ).join("")}<span class="macro-playhead" aria-hidden="true"></span></div>`;

    const button = timeline.querySelector("#macro-preview");
    button.onclick = () => {
      if (cancelPreview) return stopMacroPreview();
      if (!events.length) return;
      const head = timeline.querySelector(".macro-playhead");
      const rows = stage.querySelectorAll(".macro-step-row");
      const duration = Math.min(4500, Math.max(350, total));
      // Recorded delays measure the interval preceding each event.
      let elapsed = 0;
      const times = delays.map(delay => total ? (elapsed += delay) / total * duration : 0);
      const start = performance.now();
      let frame;
      let next = 0;
      let first = 0;
      button.textContent = t.macro.stopPreview;
      head.style.left = "0%";
      timeline.classList.add("is-previewing");
      cancelPreview = () => {
        cancelAnimationFrame(frame);
        timeline.classList.remove("is-previewing");
        button.textContent = t.macro.preview;
        rows.forEach(row => row.classList.remove("is-playing"));
      };
      function tick(now) {
        const ms = Math.max(0, now - start);
        head.style.left = Math.min(100, ms / duration * 100) + "%";
        while (next < times.length && times[next] <= ms) {
          rows[next++].classList.add("is-playing");
        }
        while (first < next && ms >= times[first] + 140) {
          rows[first++].classList.remove("is-playing");
        }
        if (ms >= duration + 140) return stopMacroPreview();
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
  }

  function renderMacrosPage() {
    const t = tr();
    const stage = document.getElementById("main-stage");
    const macros = store.config.macros;
    const cur = macros[store.selectedMacroSlot] || { slot: 0, name: "Macro 1", repeat: 1, events: [] };

    const slotsHtml = macros
      .map(
        (m) => `
      <button class="macro-slot-btn ${m.slot === store.selectedMacroSlot ? "is-active" : ""}" data-mslot="${m.slot}">
        <span>${escHtml(m.name)}</span>
        <span style="opacity:0.7;">${m.events.length}</span>
      </button>`
      )
      .join("");

    const stepsHtml = cur.events.length
      ? cur.events
          .map((ev, idx) => {
            const label =
              ev.device === "mouse"
                ? `Mouse #${ev.code}`
                : hidLabel(ev.code);
            return `
              <div class="macro-step-row">
                <span style="width:22px;color:var(--text-dim);">#${idx + 1}</span>
                <span style="font-weight:700;flex:1;">${label}</span>
                <span class="step-action ${ev.down ? "key-down" : "key-up"}">
                  ${stepIcon(ev.down ? "M8 2v12m-5-5 5 5 5-5" : "M8 14V2M3 7l5-5 5 5")}
                  ${ev.down ? t.macro.down : t.macro.up}
                </span>
                <input class="num-input" type="number" min="0" max="65535" value="${ev.delay_ms}" data-mdelay="${idx}" style="width:74px;"/>
                <span style="font-size:11px;color:var(--text-dim);">ms</span>
                <button class="seg-btn" data-mdel="${idx}" aria-label="${t.lab.removeStep} ${idx + 1}">${stepIcon("M3 3l10 10M13 3 3 13")}</button>
              </div>`;
          })
          .join("")
      : `<div style="color:var(--text-dim);padding:24px;text-align:center;">${t.macro.emptySteps}</div>`;

    stage.innerHTML = `
      <div class="macro-grid">
        <section class="card" style="padding:12px;">
          <div class="card-title" style="margin-bottom:8px;">${t.macro.listTitle}</div>
          <div class="macro-list">${slotsHtml}</div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div class="card-title" style="margin:0;">${t.macro.editorTitle}</div>
            <div style="display:flex;gap:8px;">
              <button id="macro-add-key" class="btn-secondary">${t.macro.addKeyStep}</button>
              <button id="macro-clear" class="btn-secondary">${t.macro.clearEvents}</button>
            </div>
          </div>
          <div style="display:flex;gap:10px;margin-top:10px;">
            <label style="flex:1;font-size:11.5px;color:var(--text-muted);">${t.macro.nameLabel}
              <input id="macro-name" class="text-input full-width" style="margin-top:4px;" value="${escHtml(cur.name)}"/>
            </label>
            <label style="width:110px;font-size:11.5px;color:var(--text-muted);">${t.macro.repeatLabel}
              <input id="macro-repeat" class="num-input full-width" type="number" min="1" max="65535" style="margin-top:4px;" value="${cur.repeat}"/>
            </label>
          </div>
          <div id="macro-timeline" class="macro-timeline"></div>
          <div class="macro-steps">${stepsHtml}</div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div class="card-title">${t.macro.recorderTitle}</div>
            <div id="rec-box" class="rec-box ${store.isRecording ? "is-recording" : ""}" tabindex="0">
              <p style="font-size:12px;color:var(--text-muted);line-height:1.45;">
                ${store.isRecording ? t.macro.recordingHint : t.macro.idleHint}
              </p>
              ${store.isRecording ? `<div class="rec-signal">
                <span class="rec-eq" aria-hidden="true">${[420, 570, 340, 480, 380, 530, 450]
                  .map(ms => `<i style="animation-duration:${ms}ms"></i>`).join("")}</span>
                <span class="rec-live">REC</span>
              </div>` : ""}
              <button id="btn-rec-toggle" class="${store.isRecording ? "btn-danger" : "btn-primary"}" style="margin-top:12px;">
                ${store.isRecording ? t.macro.stopRec : t.macro.startRec}
              </button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button id="macro-save" class="btn-primary full-width">${t.macro.saveToMouse}</button>
            <button id="macro-read" class="btn-secondary full-width">${t.macro.readFromMouse}</button>
          </div>
        </section>
      </div>
    `;

    renderTimeline(stage, cur.events, t);
    stage.querySelectorAll("[data-mslot]").forEach((b) => {
      b.onclick = () => {
        store.isRecording = false;
        store.selectedMacroSlot = Number(b.dataset.mslot);
        renderMacrosPage();
      };
    });

    document.getElementById("macro-name").onchange = (ev) => {
      cur.name = ev.target.value.trim() || `Macro ${cur.slot + 1}`;
      renderMacrosPage();
    };
    document.getElementById("macro-repeat").onchange = (ev) => {
      cur.repeat = Math.max(1, Math.min(65535, Number(ev.target.value) || 1));
    };

    stage.querySelectorAll("[data-mdelay]").forEach((inp) => {
      inp.onchange = () => {
        const delay = Math.max(0, Math.min(65535, Math.round(Number(inp.value) || 0)));
        inp.value = delay;
        cur.events[Number(inp.dataset.mdelay)].delay_ms = delay;
        renderTimeline(stage, cur.events, t);
      };
    });

    stage.querySelectorAll("[data-mdel]").forEach((btn) => {
      btn.onclick = () => {
        cur.events.splice(Number(btn.dataset.mdel), 1);
        renderMacrosPage();
      };
    });

    document.getElementById("macro-add-key").onclick = () => {
      if (cur.events.length + 2 > 63) return;
      cur.events.push({ device: "keyboard", code: 0x04, down: true, delay_ms: 20 });
      cur.events.push({ device: "keyboard", code: 0x04, down: false, delay_ms: 20 });
      renderMacrosPage();
    };

    document.getElementById("macro-clear").onclick = () => {
      cur.events = [];
      renderMacrosPage();
    };

    const recBox = document.getElementById("rec-box");
    const pushRecorded = (device, code, down) => {
      if (!store.isRecording || cur.events.length >= 63) return;
      const now = performance.now();
      const delay = store.lastRecTime ? Math.min(65535, Math.max(1, Math.round(now - store.lastRecTime))) : 10;
      store.lastRecTime = now;
      cur.events.push({ device, code, down, delay_ms: delay });
      renderMacrosPage();
      document.getElementById("rec-box")?.focus();
    };

    document.getElementById("btn-rec-toggle").onclick = (ev) => {
      ev.stopPropagation();
      store.isRecording = !store.isRecording;
      store.lastRecTime = 0;
      renderMacrosPage();
      if (store.isRecording) document.getElementById("rec-box")?.focus();
    };

    if (store.isRecording) {
      recBox.focus();
      recBox.onkeydown = (ev) => {
        ev.preventDefault();
        if (ev.repeat) return;
        const hid = CODE_TO_HID[ev.code];
        if (hid) pushRecorded("keyboard", hid, true);
      };
      recBox.onkeyup = (ev) => {
        ev.preventDefault();
        const hid = CODE_TO_HID[ev.code];
        if (hid) pushRecorded("keyboard", hid, false);
      };
      recBox.onmousedown = (ev) => {
        if (ev.target.tagName === "BUTTON") return;
        const btnMap = { 0: 1, 2: 2, 1: 3, 4: 4, 3: 5 };
        const code = btnMap[ev.button];
        if (code) pushRecorded("mouse", code, true);
      };
      recBox.onmouseup = (ev) => {
        if (ev.target.tagName === "BUTTON") return;
        const btnMap = { 0: 1, 2: 2, 1: 3, 4: 4, 3: 5 };
        const code = btnMap[ev.button];
        if (code) pushRecorded("mouse", code, false);
      };
    }

    document.getElementById("macro-save").onclick = async () => {
      store.isRecording = false;
      try {
        const res = await rpc("save_macro", cur);
        if (res?.macros) store.config.macros = res.macros;
        showToast(tr().saved);
        renderMacrosPage();
      } catch (err) {
        showToast(tr().errorPrefix + err.message, true);
      }
    };

    document.getElementById("macro-read").onclick = async () => {
      try {
        const res = await rpc("read_macro", { slot: cur.slot });
        if (res?.macro) {
          store.config.macros[cur.slot] = res.macro;
          renderMacrosPage();
        }
      } catch (err) {
        showToast(tr().errorPrefix + err.message, true);
      }
    };
  }

  Object.assign(app, { renderMacrosPage, stopMacroPreview });
})();
