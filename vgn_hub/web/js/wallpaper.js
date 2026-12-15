(() => {
  "use strict";
  const app = window.VgnApp;
  const { WALLPAPER_PRESETS, DEFAULT_WALLPAPER, store, tr, escHtml, showToast } = app;
  const { rpc } = app;

  let wpCommitTimer = null;
  function cssUrl(url) {
    return `url("${String(url || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`;
  }

  function getWallpaper() {
    const raw = store.config?.wallpaper;
    const wp = { ...DEFAULT_WALLPAPER, ...(raw && typeof raw === "object" ? raw : {}) };
    if (!WALLPAPER_PRESETS.includes(wp.preset)) wp.preset = DEFAULT_WALLPAPER.preset;
    if (wp.mode !== "custom" || !wp.custom_url) wp.mode = "preset";
    wp.blur = Math.max(0, Math.min(24, Number(wp.blur) || 0));
    wp.dim = Math.max(0, Math.min(85, Number(wp.dim ?? DEFAULT_WALLPAPER.dim)));
    wp.opacity = Math.max(25, Math.min(100, Number(wp.opacity ?? DEFAULT_WALLPAPER.opacity)));
    return wp;
  }

  function applyWallpaper() {
    const wp = getWallpaper();
    const root = document.documentElement.style;
    root.setProperty("--wp-blur", `${wp.blur}px`);
    root.setProperty("--wp-dim", (wp.dim / 100).toFixed(2));
    root.setProperty("--wp-opacity", (wp.opacity / 100).toFixed(2));
    // blur(0px) still forces WebKit to allocate an offscreen filter surface; drop it entirely.
    document.body.dataset.blur = String(wp.blur);

    const presetLayer = document.getElementById("bg-preset-layer");
    const customLayer = document.getElementById("bg-custom-layer");
    const swatchEl = document.getElementById("wp-trigger-swatch");

    if (presetLayer) {
      presetLayer.className = `bg-preset-layer wp-preset-${wp.preset}`;
      presetLayer.hidden = wp.mode === "custom" && Boolean(wp.custom_url);
    }
    if (customLayer) {
      const hasCustom = wp.mode === "custom" && Boolean(wp.custom_url);
      customLayer.hidden = !hasCustom;
      customLayer.style.backgroundImage = hasCustom ? cssUrl(wp.custom_url) : "";
    }
    if (swatchEl) {
      if (wp.mode === "custom" && wp.custom_url) {
        swatchEl.className = "wp-trigger-swatch";
        swatchEl.style.backgroundImage = cssUrl(wp.custom_url);
      } else {
        swatchEl.className = `wp-trigger-swatch wp-preset-${wp.preset}`;
        swatchEl.style.backgroundImage = "";
      }
    }
  }

  function commitWallpaperPrefs(partial, immediate = false) {
    const nextWp = { ...getWallpaper(), ...partial };
    store.config.wallpaper = nextWp;
    applyWallpaper();

    const flush = () => {
      wpCommitTimer = null;
      rpc("set_ui_prefs", { wallpaper: store.config.wallpaper }).catch(() => {});
    };
    if (wpCommitTimer) {
      clearTimeout(wpCommitTimer);
      wpCommitTimer = null;
    }
    if (immediate) flush();
    else wpCommitTimer = setTimeout(flush, 180);
  }

  function renderWallpaperPopover() {
    const pop = document.getElementById("wallpaper-popover");
    if (!store.wallpaperOpen) {
      pop.hidden = true;
      return;
    }

    const t = tr();
    const wp = getWallpaper();
    const hasCustom = Boolean(wp.custom_url);
    const thumbStyle = hasCustom ? `style="background-image:${cssUrl(wp.custom_url)}"` : "";

    const presetsHtml = WALLPAPER_PRESETS.map((id) => {
      const active = wp.mode === "preset" && wp.preset === id;
      const name = t.wallpaper.presets[id] || id;
      return `
        <button type="button" class="wp-swatch ${active ? "is-active" : ""}" data-wp-preset="${id}">
          <div class="wp-swatch-preview wp-preset-${id}">
            <span class="wp-swatch-check">✓</span>
          </div>
          <div class="wp-swatch-name">${escHtml(name)}</div>
        </button>
      `;
    }).join("");

    pop.hidden = false;
    pop.innerHTML = `
      <div class="wp-popover-head">
        <div class="wp-popover-title">${escHtml(t.wallpaper.title)}</div>
        <button id="wp-close" class="wp-close-btn" type="button" aria-label="Close">✕</button>
      </div>

      <div>
        <div class="wp-section-label">${escHtml(t.wallpaper.customSection)}</div>
        <div class="wp-custom-card">
          <div class="wp-custom-row">
            <div class="wp-custom-thumb" ${thumbStyle}>
              ${hasCustom ? "" : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`}
            </div>
            <div class="wp-custom-actions">
              <button id="wp-choose-file" class="btn-primary" type="button">${escHtml(hasCustom ? t.wallpaper.changeImage : t.wallpaper.chooseImage)}</button>
              ${hasCustom ? `<button id="wp-remove-file" class="btn-secondary" type="button">${escHtml(t.wallpaper.removeImage)}</button>` : ""}
            </div>
          </div>
          <div class="wp-hint">${escHtml(t.wallpaper.customHint)}</div>
        </div>
      </div>

      <div>
        <div class="wp-section-label">${escHtml(t.wallpaper.presetsSection)}</div>
        <div class="wp-preset-grid">${presetsHtml}</div>
      </div>

      <div class="wp-slider-group">
        <label class="wp-slider-row">
          <div class="wp-slider-meta">
            <span>${escHtml(t.wallpaper.blur)}</span>
            <strong id="wp-blur-val">${wp.blur}px</strong>
          </div>
          <input id="wp-blur" class="range-slider" type="range" min="0" max="24" step="1" value="${wp.blur}"/>
        </label>

        <label class="wp-slider-row">
          <div class="wp-slider-meta">
            <span>${escHtml(t.wallpaper.dim)}</span>
            <strong id="wp-dim-val">${wp.dim}%</strong>
          </div>
          <input id="wp-dim" class="range-slider" type="range" min="0" max="85" step="1" value="${wp.dim}"/>
        </label>

        <label class="wp-slider-row">
          <div class="wp-slider-meta">
            <span>${escHtml(t.wallpaper.opacity)}</span>
            <strong id="wp-opacity-val">${wp.opacity}%</strong>
          </div>
          <input id="wp-opacity" class="range-slider" type="range" min="25" max="100" step="1" value="${wp.opacity}"/>
        </label>
      </div>

      <button id="wp-reset" class="btn-secondary full-width" type="button">${escHtml(t.wallpaper.reset)}</button>
    `;

    document.getElementById("wp-close").onclick = () => {
      store.wallpaperOpen = false;
      app.renderChrome();
      renderWallpaperPopover();
    };

    document.getElementById("wp-choose-file").onclick = async () => {
      try {
        const res = await rpc("choose_wallpaper_dialog");
        if (res && !res.cancelled && res.config) {
          store.config = res.config;
          applyWallpaper();
          renderWallpaperPopover();
          showToast(tr().wallpaper.applied);
        }
      } catch (err) {
        showToast(tr().errorPrefix + err.message, true);
      }
    };

    const removeBtn = document.getElementById("wp-remove-file");
    if (removeBtn) {
      removeBtn.onclick = async () => {
        try {
          const res = await rpc("clear_custom_wallpaper");
          if (res && res.config) store.config = res.config;
          applyWallpaper();
          renderWallpaperPopover();
          showToast(tr().wallpaper.cleared);
        } catch (err) {
          showToast(tr().errorPrefix + err.message, true);
        }
      };
    }

    pop.querySelectorAll("[data-wp-preset]").forEach((btn) => {
      btn.onclick = () => {
        commitWallpaperPrefs({ mode: "preset", preset: btn.dataset.wpPreset }, true);
        renderWallpaperPopover();
      };
    });

    const bindSlider = (id, valId, key, unit) => {
      const inp = document.getElementById(id);
      const valEl = document.getElementById(valId);
      inp.oninput = () => {
        const num = Number(inp.value);
        valEl.textContent = `${num}${unit}`;
        commitWallpaperPrefs({ [key]: num }, false);
      };
      inp.onchange = () => {
        commitWallpaperPrefs({ [key]: Number(inp.value) }, true);
      };
    };

    bindSlider("wp-blur", "wp-blur-val", "blur", "px");
    bindSlider("wp-dim", "wp-dim-val", "dim", "%");
    bindSlider("wp-opacity", "wp-opacity-val", "opacity", "%");

    document.getElementById("wp-reset").onclick = () => {
      const cur = getWallpaper();
      commitWallpaperPrefs(
        {
          mode: "preset",
          preset: DEFAULT_WALLPAPER.preset,
          custom_path: cur.custom_path || "",
          custom_url: cur.custom_url || "",
          blur: DEFAULT_WALLPAPER.blur,
          dim: DEFAULT_WALLPAPER.dim,
          opacity: DEFAULT_WALLPAPER.opacity,
        },
        true
      );
      renderWallpaperPopover();
      showToast(tr().wallpaper.applied);
    };
  }

  function renderAddDeviceModal() {
    const backdrop = document.getElementById("add-device-backdrop");
    const card = document.getElementById("add-device-card");
    if (!store.addDeviceOpen) {
      backdrop.hidden = true;
      return;
    }

    const t = tr();
    const m = t.addDeviceModal;
    const devices = Array.isArray(store.devices) ? store.devices : [];
    const activePath = store.connected && store.state && !store.state.is_demo ? store.state.hidraw_path : "";

    let listHtml = "";
    if (store.scanningDevices) {
      listHtml = `
        <div class="loading-box" style="padding:24px 10px;">
          <div class="spinner"></div>
          <p style="color:var(--text-muted);">${escHtml(m.scanning)}</p>
        </div>
      `;
    } else if (devices.length) {
      listHtml = `
        <div class="scan-device-list">
          ${devices
            .map((d) => {
              const title = d.model_name || d.name || "VGN Mouse";
              const modeStr = d.is_wireless ? t.wirelessMode : t.wiredMode;
              const isActive = activePath && activePath === d.path;
              const actionBtn = !d.accessible
                ? `<span class="pill pill-err">${escHtml(m.noPermission)}</span>`
                : isActive
                  ? `<span class="pill pill-ok">${escHtml(m.active)}</span>`
                  : `<button class="btn-primary" type="button" data-connect-path="${escHtml(d.path)}">${escHtml(m.connect)}</button>`;
              return `
                <div class="scan-device-row">
                  <div class="scan-device-info">
                    <div class="scan-device-name">${escHtml(title)}</div>
                    <div class="scan-device-meta">${escHtml(d.vid_pid)} · ${escHtml(d.path)} · ${escHtml(modeStr)}${d.sensor ? ` · ${escHtml(d.sensor)}` : ""}</div>
                    ${!d.accessible && d.error ? `<div class="scan-device-meta" style="color:#fda4af;">${escHtml(d.error)}</div>` : ""}
                  </div>
                  ${actionBtn}
                </div>
              `;
            })
            .join("")}
        </div>
      `;
    } else {
      listHtml = `
        <div style="padding:18px 14px;border-radius:var(--radius-md);border:1px dashed var(--border-subtle);text-align:center;">
          <div style="font-weight:700;margin-bottom:4px;">${escHtml(m.emptyTitle)}</div>
          <p style="margin-bottom:12px;">${escHtml(m.emptyDesc)}</p>
          <button id="scan-enter-demo" class="btn-secondary" type="button">${escHtml(m.tryDemo)}</button>
        </div>
      `;
    }

    const udevNotice = !store.catalog.udev_rule_installed
      ? `<div class="pill pill-err" style="border-radius:10px;padding:8px 12px;line-height:1.4;">${escHtml(m.udevTip)}</div>`
      : "";

    const supportedHtml = (store.catalog.supported_models || [])
      .map((model) => `<span class="supported-chip">${escHtml(model.name)} (${escHtml(model.sensor)})</span>`)
      .join("");

    backdrop.hidden = false;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <h3>${escHtml(m.title)}</h3>
          <p>${escHtml(m.subtitle)}</p>
        </div>
        <button id="scan-close-x" class="wp-close-btn" type="button" aria-label="Close">✕</button>
      </div>

      ${listHtml}
      ${udevNotice}

      <div>
        <div class="wp-section-label">${escHtml(m.supportedTitle)}</div>
        <div class="supported-chips">${supportedHtml}</div>
      </div>

      <div class="modal-actions">
        <button id="scan-rescan" class="btn-secondary" type="button" ${store.scanningDevices ? "disabled" : ""}>${escHtml(m.rescan)}</button>
        <button id="scan-close" class="btn-primary" type="button">${escHtml(m.close)}</button>
      </div>
    `;

    const closeModal = () => {
      store.addDeviceOpen = false;
      renderAddDeviceModal();
    };

    document.getElementById("scan-close-x").onclick = closeModal;
    document.getElementById("scan-close").onclick = closeModal;
    document.getElementById("scan-rescan").onclick = openAddDeviceModal;

    const demoBtn = document.getElementById("scan-enter-demo");
    if (demoBtn) {
      demoBtn.onclick = async () => {
        try {
          const bundle = await rpc("enter_demo");
          store.addDeviceOpen = false;
          renderAddDeviceModal();
          app.applyBundle(bundle);
          showToast(tr().lobby.enterDemoToast);
        } catch (err) {
          showToast(tr().errorPrefix + err.message, true);
        }
      };
    }

    card.querySelectorAll("[data-connect-path]").forEach((btn) => {
      btn.onclick = async () => {
        try {
          const bundle = await rpc("connect_real", { device_path: btn.dataset.connectPath });
          store.addDeviceOpen = false;
          renderAddDeviceModal();
          app.applyBundle(bundle);
        } catch (err) {
          showToast(tr().errorPrefix + err.message, true);
        }
      };
    });
  }

  async function openAddDeviceModal() {
    store.addDeviceOpen = true;
    store.scanningDevices = true;
    renderAddDeviceModal();
    try {
      const res = await rpc("scan_devices");
      if (Array.isArray(res?.devices)) store.devices = res.devices;
      if (typeof res?.udev_rule_installed === "boolean") {
        store.catalog.udev_rule_installed = res.udev_rule_installed;
      }
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
    } finally {
      store.scanningDevices = false;
      if (store.addDeviceOpen) renderAddDeviceModal();
    }
  }

  Object.assign(app, { applyWallpaper, renderWallpaperPopover, renderAddDeviceModal, openAddDeviceModal });
})();
