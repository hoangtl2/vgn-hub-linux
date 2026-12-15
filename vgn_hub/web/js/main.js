(() => {
  "use strict";
  const app = window.VgnApp;
  const { store, tr, showToast, formatSleep, activeLedColor } = app;
  const { rpc, mutate } = app;
  const { applyWallpaper, renderWallpaperPopover, renderAddDeviceModal } = app;
  const { renderLobby, renderDisconnected } = app;
  const { renderKeysPage } = app;
  const { renderDpiPage } = app;
  const { renderPerformancePage, renderParamsPage, renderRotationPage } = app;
  const { renderMacrosPage } = app;
  const { renderSystemPage } = app;

  const pages = ["keys", "dpi", "performance", "macros", "rotation", "params", "system"];

  const loadouts = [
    { id: "esports", icon: "M13 2 4 14h7l-1 8 10-12h-8z",
      settings: { polling_hz: 4000, fps_mode: 1, latency_mode: 1, motion_sync: true } },
    { id: "daily", icon: "M3 4h18v13H3zM8 21h8m-4-4v4",
      settings: { polling_hz: 1000, fps_mode: 0, latency_mode: 0, sleep_seconds: 300 } },
    { id: "eco", icon: "M5 19C0 6 15 7 21 3c0 12-5 19-16 16Zm-2 3 12-12",
      settings: { polling_hz: 500, fps_mode: 0, latency_mode: 0, sleep_seconds: 60 } },
  ];
  const writes = {
    polling_hz: ["set_polling_rate", "hz"],
    fps_mode: ["set_fps_mode", "mode"],
    latency_mode: ["set_latency_mode", "mode"],
    motion_sync: ["set_motion_sync", "enabled"],
    sleep_seconds: ["set_sleep_time", "seconds"],
  };
  let applying = null;

  // Use the same capability-adjusted settings for display, matching and writes.
  function getLoadouts(s) {
    const t = tr().loadouts;
    return loadouts.map(({ id, icon, settings }) => {
      const target = { ...settings };
      target.polling_hz = Math.min(target.polling_hz, s.max_polling_hz || 8000);
      if (!s.supports_fps_20k) delete target.fps_mode;
      if (!s.supports_latency_mode) delete target.latency_mode;
      const hz = target.polling_hz;
      const specs = [hz >= 1000 ? `${hz / 1000}K` : `${hz}Hz`];
      if (target.fps_mode != null) specs.push(target.fps_mode ? "20K" : t.basic);
      if (target.sleep_seconds) specs.push(formatSleep(target.sleep_seconds));
      else specs.push(target.latency_mode ? t.extreme : t.sync);
      const active = Object.entries(target).every(([key, value]) => s[key] === value);
      return { id, icon, target, active, title: t[id], subtitle: specs.join(" · ") };
    });
  }

  function patchLoadouts() {
    const items = store.state && getLoadouts(store.state);
    document.querySelectorAll("[data-loadout]").forEach(btn => {
      const id = btn.dataset.loadout;
      const active = Boolean(store.connected && items?.find(item => item.id === id)?.active);
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-applying", applying === id);
      btn.disabled = Boolean(applying) || !store.connected;
    });
  }

  async function applySettings(target, id = "command") {
    if (applying || !store.connected || !store.state) return;
    applying = id;
    patchLoadouts();
    try {
      for (const [key, value] of Object.entries(target)) {
        const current = store.state;
        if (current[key] === value) continue;
        const [action, param] = writes[key];
        const res = await rpc(action, { [param]: value });
        // A refresh or profile change can replace the session during a write.
        if (!store.connected || current !== store.state) return;
        store.state = res.state;
      }
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
      return;
    } finally {
      applying = null;
      app.patchPerformance(); // Includes telemetry and Supreme mode after partial writes too.
    }
    showToast(tr().saved);
  }

  function applyLoadout(id) {
    if (!store.state) return;
    const item = getLoadouts(store.state).find(item => item.id === id);
    if (item) return applySettings(item.target, id);
  }

  // Match --ease-out, cubic-bezier(.23, 1, .32, 1). Solve x(t) for elapsed time.
  function easeOut(progress) {
    let t = progress;
    for (let i = 0; i < 4; i++) {
      const x = t * (.69 + t * (-.42 + .73 * t));
      t -= (x - progress) / (.69 + t * (-.84 + 2.19 * t));
    }
    return 1 - (1 - t) ** 3;
  }

  const rolls = new WeakMap();
  function animateNumber(el, target, formatter = String) {
    const previous = rolls.get(el);
    const instant = !previous || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      typeof requestAnimationFrame !== "function";
    if (!instant && previous.target === target) return;
    if (previous?.frame != null) cancelAnimationFrame(previous.frame);
    const from = instant ? target : previous.value;
    const roll = { value: from, target };
    rolls.set(el, roll);
    if (from === target) {
      el.textContent = formatter(target);
      return;
    }
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / 180));
      roll.value = Math.round(from + (target - from) * easeOut(progress));
      el.textContent = formatter(roll.value);
      roll.frame = progress < 1 ? requestAnimationFrame(tick) : null;
    }
    roll.frame = requestAnimationFrame(tick);
  }

  function syncStageMotion() {
    if (document.hidden) app.stopMacroPreview();
    document.getElementById("main-stage").classList.toggle("is-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncStageMotion);
  syncStageMotion();

  function navIcon(id) {
    const icons = {
      keys: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="6"/><line x1="12" y1="6" x2="12" y2="10"/></svg>`,
      dpi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`,
      performance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
      macros: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
      rotation: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
      params: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
      system: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    };
    return icons[id] || "";
  }

  function renderChrome() {
    const t = tr();
    const isSolid = store.config.theme === "solid";
    document.body.classList.toggle("theme-solid", isSolid);
    document.body.classList.toggle("theme-glass", !isSolid);
    document.body.classList.toggle("view-lobby", store.view === "lobby");
    document.body.classList.toggle("view-editor", store.view === "editor");

    document.getElementById("btn-back-lobby").hidden = store.view !== "editor";
    document.getElementById("btn-wallpaper").classList.toggle("is-open", store.wallpaperOpen);
    document.getElementById("btn-theme").textContent = isSolid ? "Solid" : "Glass";
    document.getElementById("btn-lang").textContent = store.config.lang.toUpperCase();
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      const label = k.split(".").reduce((obj, key) => obj?.[key], t);
      if (label) el.textContent = label;
    });
    const trigger = document.getElementById("btn-cmd-palette");
    trigger.title = t.cmd.title;
    trigger.setAttribute("aria-label", t.cmd.title);
    applyWallpaper();

    patchConnection();
    const demoBtn = document.getElementById("btn-demo-toggle");

    if (store.connected && store.state) {
      const s = store.state;
      document.getElementById("sidebar-device-name").textContent = s.device_name;
      document.getElementById("sidebar-fw").textContent =
        `fw v${s.firmware} · ${s.sensor}` + (s.dongle_firmware ? ` · RX v${s.dongle_firmware}` : "");
      document.getElementById("sidebar-thumb").innerHTML = window.VgnMouseSvg.renderTop({
        ledColor: activeLedColor(),
        compact: true,
      });
      demoBtn.textContent = s.is_demo ? t.connectReal : t.tryDemo;
    } else {
      document.getElementById("sidebar-device-name").textContent = "Dragonfly 3 Ultra";
      document.getElementById("sidebar-fw").textContent = "391d:1028 / 1a25";
      document.getElementById("sidebar-thumb").innerHTML = window.VgnMouseSvg.renderTop({ compact: true });
      demoBtn.textContent = t.tryDemo;
    }

    renderSidebar();
    renderRightPanel();
  }

  function renderSidebar() {
    const t = tr();
    const navList = document.getElementById("nav-list");
    navList.innerHTML = pages
      .map(
        (id, index) => `
      <button class="nav-item ${store.page === id ? "is-active" : ""}" data-page="${id}">
        <span class="nav-idx" aria-hidden="true">0${index + 1}</span>
        ${navIcon(id)}
        <span>${t.nav[id]}</span>
      </button>`
      )
      .join("");
    navList.querySelectorAll("[data-page]").forEach((btn) => {
      btn.onclick = () => navigate(btn.getAttribute("data-page"));
    });
  }

  function navigate(page) {
    if (store.view === "editor" && page === store.page) return;
    store.view = "editor";
    store.page = page;
    renderChrome();
    renderStage();
    const stage = document.getElementById("main-stage");
    stage.classList.remove("is-page-entering");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    void stage.offsetWidth; // Restart even when navigating within the previous 200 ms.
    stage.classList.add("is-page-entering");
    stage.onanimationend = ev => {
      if (ev.target === stage && ev.animationName === "page-enter") {
        stage.classList.remove("is-page-entering");
      }
    };
  }

  // null outside a confirmed editor session so entering or reconnecting never ignites.
  let previousSupreme = null;
  let previousApex = null;
  const ignitionTimers = new Map();

  function syncIgnition(name, active, previous) {
    if (active === previous) return;
    clearTimeout(ignitionTimers.get(name));
    if (active && previous === false) {
      document.body.classList.add(name);
      ignitionTimers.set(name, setTimeout(() => document.body.classList.remove(name), 600));
    } else {
      document.body.classList.remove(name);
    }
  }

  function syncSupremeMode() {
    const inEditor = Boolean(store.connected) && store.view === "editor";
    const mode = inEditor ? store.state?.fps_mode : null;
    const confirmed = mode === 0 || mode === 1;
    const supremeActive = mode === 1;
    const apexActive = supremeActive && store.state?.latency_mode === 1;
    const ignite = (supremeActive && previousSupreme === false) ||
      (apexActive && previousApex === false);
    if (!inEditor || !confirmed) app.unmountHeroAura();
    else app.syncHeroAura(app.heroTier(store.state), ignite);
    syncIgnition("mode-supreme-igniting", supremeActive, previousSupreme);
    syncIgnition("mode-apex-igniting", apexActive, previousApex);
    previousSupreme = confirmed ? supremeActive : null;
    previousApex = confirmed ? apexActive : null;
    document.body.classList.toggle("mode-supreme", supremeActive);
    document.body.classList.toggle("mode-apex", apexActive);
    const pill = document.getElementById("pill-supreme");
    if (pill.hidden === inEditor) pill.hidden = !inEditor;
    const label = document.getElementById("pill-supreme-label");
    const text = apexActive ? "APEX · 20K + EXTREME" : supremeActive ? "20K · LIVE" : "ECO · SMART";
    if (label.textContent !== text) label.textContent = text;
  }

  function patchConnection() {
    syncSupremeMode();
    const t = tr();
    const s = store.state;
    const connected = store.connected && s;
    const connecting = store.connection === "connecting";
    const sleeping = connected && s.is_sleep;
    const mode = s?.is_demo ? t.demoMode : s?.is_wireless ? t.wirelessMode : t.wiredMode;
    const status = connecting ? t.connecting : !connected ? t.disconnectedTitle : sleeping ? t.sleeping : mode;
    const pill = document.getElementById("conn-pill");
    pill.className = "pill " + (connecting ? "pill-muted" : !connected ? "pill-err" :
      sleeping ? "pill-sleeping" : s.is_demo ? "pill-demo" : "pill-ok");
    pill.textContent = status;
    app.patchDiagnostics(status);
    patchLoadouts();
    app.refreshCommandPalette?.();
    const battery = document.getElementById("battery-pill");
    battery.hidden = !connected;
    battery.textContent = connected ? `${s.battery}%` : "--";
    document.getElementById("sidebar-bat").textContent = battery.textContent;
    document.getElementById("sidebar-mode").textContent = sleeping ? mode : status;

    const lobby = document.getElementById("lobby-mode");
    if (lobby) {
      lobby.textContent = connected && !connecting && !sleeping ? lobby.dataset.mode : status;
      lobby.classList.toggle("pill-sleeping", Boolean(sleeping));
      document.getElementById("lobby-battery").textContent = battery.textContent;
      document.querySelector(".lobby-bat-fill").style.width = `${Math.max(10, s?.battery || 0)}%`;
    }
  }

  function telemetryValues(s) {
    return {
      activeDpi: s.dpi_stages[s.active_dpi]?.x ?? 0,
      polling: `${s.polling_hz} Hz`,
      lod: s.lod_mm,
      debounce: `${s.debounce_ms} ms`,
      sleep: formatSleep(s.sleep_seconds),
      rotation: `${s.sensor_rotation}°`,
      fps: s.fps_mode === 1 ? "20K FPS" : "Basic",
    };
  }

  function patchTelemetry() {
    syncSupremeMode();
    patchLoadouts();
    app.refreshCommandPalette?.();
    if (!store.state) return;
    if (store.view === "lobby") app.patchLobbyTier?.();
    const values = telemetryValues(store.state);
    document.querySelectorAll("[data-telemetry]").forEach(el => {
      if (el.dataset.telemetry === "activeDpi") return animateNumber(el, values.activeDpi);
      const value = String(values[el.dataset.telemetry]);
      if (el.textContent !== value) el.textContent = value;
    });
    const color = activeLedColor();
    const off = color === "#000000";
    document.querySelectorAll("#profile-list .dot, #telemetry-grid .dot").forEach(dot => {
      dot.style.background = off ? "#111" : color;
      dot.style.boxShadow = off ? "inset 0 0 0 1px rgba(255,255,255,0.45)" : "";
    });
    window.VgnMouseSvg.patchLed(color);
  }

  function renderRightPanel() {
    const t = tr();
    const list = document.getElementById("loadout-list");
    const profList = document.getElementById("profile-list");
    const telGrid = document.getElementById("telemetry-grid");
    if (store.connected && store.state) {
      const s = store.state;
      profList.innerHTML = Array.from({ length: s.profile_count }, (_, i) => `
        <div class="profile-row">
          <button class="profile-btn ${s.profile === i ? "is-active" : ""}" data-profile="${i}">
            <span>${app.escHtml(store.config.profile_names?.[i] || `${t.profileItem} ${i + 1}`)}</span>
            ${s.profile === i ? `<span class="dot"></span>` : ""}
          </button>
          <button class="profile-edit" aria-label="${t.lab.renameProfile} ${i + 1}">
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 16 16 4l4 4L8 20H4zM13 7l4 4"/>
            </svg>
          </button>
        </div>`).join("");
      profList.querySelectorAll("[data-profile]").forEach((b) => {
        const i = Number(b.dataset.profile);
        b.onclick = () => mutate("set_profile", { profile: i });
        const edit = b.nextElementSibling;
        edit.onclick = ev => {
          ev.stopPropagation();
          const label = b.firstElementChild;
          const input = document.createElement("input");
          input.className = "text-input profile-input";
          input.value = label.textContent;
          input.setAttribute("aria-label", t.lab.renameProfile);
          input.onclick = e => e.stopPropagation();
          const finish = save => {
            input.onblur = null;
            input.remove();
            if (!save) return;
            const name = Array.from(input.value.trim()).slice(0, 24).join("").trimEnd() || `Profile ${i + 1}`;
            if (name === label.textContent) return;
            const profile_names = Array.from({ length: 4 }, (_, n) =>
              store.config.profile_names?.[n] || `Profile ${n + 1}`);
            profile_names[i] = name;
            label.textContent = name;
            app.setUiPrefs({ profile_names });
          };
          input.onblur = () => finish(true);
          input.onkeydown = e => {
            if (e.isComposing || !["Enter", "Escape"].includes(e.key)) return;
            e.preventDefault();
            e.stopPropagation();
            finish(e.key === "Enter");
            edit.focus();
          };
          b.parentElement.appendChild(input);
          input.focus();
          input.select();
        };
      });

      list.innerHTML = getLoadouts(s).map(({ id, title, subtitle, icon }) => `
        <button class="loadout-card" data-loadout="${id}">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none"
               stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
            <path d="${icon}"/>
          </svg>
          <span>${title}<small>${subtitle}</small></span>
        </button>`).join("");
      list.querySelectorAll("[data-loadout]").forEach(btn => {
        btn.onclick = () => applyLoadout(btn.dataset.loadout);
      });

      telGrid.innerHTML = Object.keys(telemetryValues(s)).map(key => `
        <div class="tel-row"><span class="tel-k">${t.tel[key]}</span>
          <span class="tel-v">${key === "activeDpi" ? '<span class="dot"></span>' : ""}
            <span data-telemetry="${key}"></span>
          </span>
        </div>`).join("");
      patchTelemetry();
    } else {
      list.innerHTML = "";
      profList.innerHTML = `<div style="color:var(--text-dim);font-size:12px;">--</div>`;
      telGrid.innerHTML = `<div style="color:var(--text-dim);font-size:12px;">--</div>`;
    }
  }

  function renderStage() {
    if (store.page !== "macros" || !store.connected || !store.state) {
      app.stopMacroPreview();
      store.isRecording = false;
    }
    if (store.page !== "performance" || !store.connected || !store.state) app.unmountHeroAura();
    const stage = document.getElementById("main-stage");
    if (!store.connected || !store.state) {
      stage.classList.remove("stage-split");
      renderDisconnected();
      return;
    }
    const isSplit = ["keys", "dpi", "performance", "rotation"].includes(store.page);
    stage.classList.toggle("stage-split", isSplit);
    const views = {
      keys: renderKeysPage,
      dpi: renderDpiPage,
      performance: renderPerformancePage,
      macros: renderMacrosPage,
      rotation: renderRotationPage,
      params: renderParamsPage,
      system: renderSystemPage,
    };
    (views[store.page] || renderKeysPage)();
  }

  function renderAll() {
    renderChrome();
    if (store.view === "lobby") {
      app.stopMacroPreview();
      renderLobby();
    } else {
      renderStage();
    }
    if (store.addDeviceOpen) renderAddDeviceModal();
    if (store.wallpaperOpen) {
      renderWallpaperPopover();
    }
  }

  async function setUiPrefs(prefs) {
    Object.assign(store.config, prefs);
    if (!prefs.profile_names) renderAll();
    try {
      await rpc("set_ui_prefs", prefs);
    } catch (_) {}
  }

  function applyBundle(bundle) {
    app.cancelDpiSelection();
    store.connected = Boolean(bundle.connected);
    store.error = bundle.error || "";
    store.state = bundle.state || null;
    store.connection = !store.connected ? "disconnected" : store.state?.is_sleep ? "sleeping" : "ready";
    if (Array.isArray(bundle.devices)) store.devices = bundle.devices;
    if (bundle.config) store.config = bundle.config;
    if (bundle.catalog) store.catalog = bundle.catalog;
    renderAll();
  }

  async function boot() {
    try {
      const bundle = await rpc("init");
      applyBundle(bundle);
    } catch (err) {
      store.connected = false;
      store.error = err.message;
      renderAll();
    }
  }

  const returnToLobby = () => {
    if (store.view === "lobby") return;
    store.isRecording = false;
    store.view = "lobby";
    renderAll();
  };

  document.getElementById("btn-back-lobby").onclick = returnToLobby;

  const brandHome = document.getElementById("brand-home");
  brandHome.onclick = () => {
    if (store.view === "editor") returnToLobby();
  };
  brandHome.onkeydown = (ev) => {
    if (store.view === "editor" && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      returnToLobby();
    }
  };

  document.getElementById("btn-wallpaper").onclick = (ev) => {
    ev.stopPropagation();
    store.wallpaperOpen = !store.wallpaperOpen;
    renderChrome();
    renderWallpaperPopover();
  };

  document.getElementById("wallpaper-popover").onclick = (ev) => {
    ev.stopPropagation();
  };

  document.getElementById("add-device-backdrop").onclick = (ev) => {
    if (ev.target.id === "add-device-backdrop") {
      store.addDeviceOpen = false;
      renderAddDeviceModal();
    }
  };

  document.addEventListener("click", (ev) => {
    if (!store.wallpaperOpen) return;
    const pop = document.getElementById("wallpaper-popover");
    const trigger = document.getElementById("btn-wallpaper");
    if (!pop.contains(ev.target) && !trigger.contains(ev.target)) {
      store.wallpaperOpen = false;
      renderChrome();
      renderWallpaperPopover();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (store.isRecording) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      if (!ev.repeat) app.openCommandPalette();
      return;
    }
    if (app.isCommandPaletteOpen?.()) {
      return app.handleCommandKey(ev);
    }
    if (ev.isComposing || ev.target.isContentEditable ||
        ev.target.closest?.("input, textarea, select")) return;
    const modal = document.getElementById("modal-backdrop");
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "r") {
      ev.preventDefault();
      if (!ev.repeat) refreshDevice();
      return;
    }
    if (store.connected && store.view === "editor" && modal.hidden && !store.addDeviceOpen &&
        !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey && /^[1-7]$/.test(ev.key)) {
      ev.preventDefault();
      if (!ev.repeat) document.querySelector(`[data-page="${pages[Number(ev.key) - 1]}"]`).click();
      return;
    }
    if (ev.key !== "Escape") return;
    if (!modal.hidden) {
      ev.preventDefault();
      document.getElementById("modal-cancel").click();
      return;
    }
    let handled = false;
    if (store.wallpaperOpen) {
      store.wallpaperOpen = false;
      renderChrome();
      renderWallpaperPopover();
      handled = true;
    }
    if (store.addDeviceOpen) {
      store.addDeviceOpen = false;
      renderAddDeviceModal();
      handled = true;
    }
    if (handled) ev.preventDefault();
  });

  async function refreshDevice() {
    try {
      const bundle = await rpc("refresh");
      applyBundle(bundle);
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
    }
  }
  document.getElementById("btn-refresh").onclick = () => store.connected ? refreshDevice() : boot();

  document.getElementById("btn-theme").onclick = () => {
    setUiPrefs({ theme: store.config.theme === "glass" ? "solid" : "glass" });
  };

  document.getElementById("btn-lang").onclick = () => {
    setUiPrefs({ lang: store.config.lang === "vi" ? "en" : "vi" });
  };

  document.getElementById("btn-demo-toggle").onclick = async () => {
    const action = store.connected && store.state?.is_demo ? "connect_real" : "enter_demo";
    try {
      const bundle = await rpc(action);
      applyBundle(bundle);
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
    }
  };

  window.addEventListener("DOMContentLoaded", boot);

  Object.assign(app, { pages, navigate, animateNumber, getLoadouts, applyLoadout, applySettings });
  Object.assign(app, { renderAll, renderChrome, applyBundle, boot, setUiPrefs, syncSupremeMode, patchConnection, patchTelemetry });
})();
