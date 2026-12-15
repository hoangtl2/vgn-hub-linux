(() => {
  "use strict";
  const app = window.VgnApp;
  const { store, tr, showToast, openConfirm } = app;
  const { rpc, mutate } = app;
  const { renderWallpaperPopover } = app;

  async function exportBackup() {
    try {
      const res = await rpc("export_backup_dialog");
      if (res && !res.cancelled) showToast(res.path);
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
    }
  }

  function hardwareStatus() {
    if (!store.connected || !store.state) return "offline";
    if (store.connection === "connecting") return "connecting";
    return store.state.is_sleep ? "sleeping" : "connected";
  }

  function patchDiagnostics(status) {
    const diagnostic = document.getElementById("sys-connection");
    if (!diagnostic) return;
    diagnostic.textContent = status;
    const state = hardwareStatus();
    document.querySelector(".heartbeat-dot").dataset.status = state;
    const model = document.querySelector("[data-current-model]");
    model?.classList.toggle("is-connected-model", state === "connected" || state === "sleeping");
  }

  function renderSystemPage() {
    const t = tr();
    const s = store.state;
    const stage = document.getElementById("main-stage");
    const waybarSnippet = `"custom/vgn-mouse": {\n  "exec": "vgn-hub battery --waybar",\n  "return-type": "json",\n  "interval": 30\n}`;
    const state = hardwareStatus();
    const modelsHtml = store.catalog.supported_models
      .map(m => {
        const current = m.slug === s.slug;
        const active = current && (state === "connected" || state === "sleeping");
        return `
      <div class="tel-row model-row${active ? " is-connected-model" : ""}" ${current ? "data-current-model" : ""}>
        <strong>${m.name} ${current ? `<span class="model-badge">${t.system.activeModel}</span>` : ""}</strong>
        <span style="color:var(--text-muted);font-size:11.5px;">${m.sensor} · ${m.dpi_max} DPI · ${m.wired_vid_pid} / ${m.wireless_vid_pid}</span>
      </div>`;
      })
      .join("");

    stage.innerHTML = `
      <div class="params-grid">
        <section class="card">
          <div class="card-title">${t.system.backupTitle}</div>
          <div class="card-sub">${t.system.backupDesc}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button id="sys-export" class="btn-primary">${t.system.exportBtn}</button>
            <button id="sys-import" class="btn-secondary">${t.system.importBtn}</button>
          </div>
        </section>

        <section class="card">
          <div class="card-title">${t.system.prefsTitle}</div>
          <div class="card-sub">v${store.catalog.app_version || "0.1.0"}</div>
          <div class="pill-choices">
            <button class="choice-btn ${store.config.theme === "glass" ? "is-active" : ""}" data-set-theme="glass">${t.system.glassLabel}</button>
            <button class="choice-btn ${store.config.theme === "solid" ? "is-active" : ""}" data-set-theme="solid">${t.system.solidLabel}</button>
            <button class="choice-btn ${store.config.lang === "vi" ? "is-active" : ""}" data-set-lang="vi">Tiếng Việt</button>
            <button class="choice-btn ${store.config.lang === "en" ? "is-active" : ""}" data-set-lang="en">English</button>
            <button id="sys-wallpaper" class="choice-btn">${t.system.wallpaperBtn}</button>
          </div>
        </section>
      </div>

      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <div class="card-title" style="margin:0;">${t.system.waybarTitle}</div>
          <button id="sys-copy-waybar" class="btn-secondary">${t.system.copyWaybar}</button>
        </div>
        <div class="card-sub">${t.system.waybarDesc}</div>
        <pre class="code-block">${waybarSnippet}</pre>
      </section>

      <div class="params-grid">
        <section class="card">
          <div class="card-title">${t.system.deviceTitle}</div>
          <div class="card-sub">${s.device_name} (${s.vid_pid}) · ${s.hidraw_path}</div>
          <div class="hardware-strip">
            <dl class="diagnostics">
              <div><dt>${t.lab.sensor}</dt><dd>${app.escHtml(s.sensor)}</dd></div>
              <div><dt>${t.lab.mouseFw}</dt><dd>${app.escHtml(s.firmware || "—")}</dd></div>
              ${s.is_wireless ? `<div><dt>${t.lab.dongleFw}</dt><dd>${app.escHtml(s.dongle_firmware || "—")}</dd></div>` : ""}
              <div><dt>${t.lab.connection}</dt><dd>
                <span class="heartbeat-dot" aria-hidden="true" data-status="${state}"></span>
                <span id="sys-connection">${app.escHtml(document.getElementById("conn-pill").textContent)}</span></dd></div>
            </dl>
            <span class="pill ${store.catalog.udev_rule_installed ? "pill-ok" : "pill-err"}">
              ${store.catalog.udev_rule_installed ? t.system.udevOk : t.system.udevMissing}
            </span>
          </div>
          <button id="sys-factory" class="btn-danger">${t.restoreDefault}</button>
          <div class="lab-line shortcuts">
            <span><kbd>1–7</kbd> ${t.lab.switchPage}</span>
            <span><kbd>Ctrl+R</kbd> ${t.lab.refresh}</span>
            <span><kbd>Esc</kbd> ${t.lab.close}</span>
          </div>
        </section>

        <section class="card">
          <div class="card-title">${t.system.modelsTitle}</div>
          <div style="margin-top:8px;">${modelsHtml}</div>
        </section>
      </div>
    `;

    document.getElementById("sys-export").onclick = exportBackup;

    document.getElementById("sys-import").onclick = async () => {
      try {
        const res = await rpc("import_backup_dialog");
        if (res && res.state) {
          store.state = res.state;
          app.renderAll();
          showToast(tr().saved);
        }
      } catch (err) {
        showToast(tr().errorPrefix + err.message, true);
      }
    };

    const copy = document.getElementById("sys-copy-waybar");
    let copyTimer;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(waybarSnippet);
        clearTimeout(copyTimer);
        copy.textContent = `✓ ${t.system.copied}`;
        copyTimer = setTimeout(() => { copy.textContent = t.system.copyWaybar; }, 1400);
      } catch {
        showToast(t.lab.copyError, true);
      }
    };

    stage.querySelectorAll("[data-set-theme]").forEach((b) => {
      b.onclick = () => app.setUiPrefs({ theme: b.dataset.setTheme });
    });
    stage.querySelectorAll("[data-set-lang]").forEach((b) => {
      b.onclick = () => app.setUiPrefs({ lang: b.dataset.setLang });
    });
    const sysWpBtn = document.getElementById("sys-wallpaper");
    if (sysWpBtn) {
      sysWpBtn.onclick = (ev) => {
        ev.stopPropagation();
        store.wallpaperOpen = true;
        app.renderChrome();
        renderWallpaperPopover();
      };
    }

    document.getElementById("sys-factory").onclick = () => {
      openConfirm(t.restoreConfirmTitle, t.restoreConfirmBody, () => mutate("restore_factory"));
    };
  }

  Object.assign(app, { exportBackup, renderSystemPage, patchDiagnostics });
})();
