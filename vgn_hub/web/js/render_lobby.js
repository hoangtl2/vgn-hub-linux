(() => {
  "use strict";
  const app = window.VgnApp;
  const { MOUSE_FINISHES, store, tr, escHtml, showToast } = app;
  const { rpc } = app;
  const { openAddDeviceModal } = app;

  function renderCrest() {
    return `
      <svg class="lobby-crest" viewBox="0 0 180 104" aria-hidden="true">
        <defs>
          <linearGradient id="lobby-rim" x1="0%" y1="100%" x2="85%" y2="0%">
            <stop offset="0%" stop-color="var(--blade)"/>
            <stop offset="32%" stop-color="var(--metal)"/>
            <stop offset="48%" stop-color="var(--blade)"/>
            <stop offset="72%" stop-color="#fff"/>
            <stop offset="81%" stop-color="var(--blade)"/>
            <stop offset="100%" stop-color="var(--metal)"/>
          </linearGradient>
        </defs>
        <g fill="var(--blade)" fill-opacity=".14" stroke="url(#lobby-rim)"
           stroke-width=".85" stroke-linejoin="miter" stroke-miterlimit="6">
          <polygon points="${app.VGN_WING_POINTS}"/>
          <polygon points="${app.VGN_WING_POINTS}" transform="translate(180 0) scale(-1 1)"/>
        </g>
      </svg>`;
  }

  function bindSheen(card) {
    const enabled = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    card.onpointermove = ev => {
      if (!enabled.matches || ev.pointerType === "touch") return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", (ev.clientX - rect.left) + "px");
      card.style.setProperty("--my", (ev.clientY - rect.top) + "px");
    };
    card.onpointerleave = card.onpointercancel = () => {
      card.style.removeProperty("--mx");
      card.style.removeProperty("--my");
    };
  }

  function syncCrestMotion() {
    document.getElementById("lobby-stage").classList.toggle("is-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncCrestMotion);

  function lobbyTier(s) {
    return { basic: "ECO", supreme: "20K", apex: "APEX" }[app.heroTier(s)];
  }

  function patchLobbyTier() {
    const card = document.getElementById("lobby-device-card");
    const strip = card?.querySelector(".lobby-spec-strip");
    if (!strip) return;
    const tier = lobbyTier(store.state);
    card.dataset.tier = strip.dataset.tier = tier;
    strip.querySelector("strong").textContent = tier;
  }

  function renderLobby() {
    syncCrestMotion();
    const t = tr();
    const stage = document.getElementById("lobby-stage");
    const finish = MOUSE_FINISHES.includes(store.config.mouse_finish)
      ? store.config.mouse_finish
      : "obsidian";

    const finishDotsHtml = MOUSE_FINISHES.map(
      (f) =>
        `<button type="button" class="finish-dot ${finish === f ? "is-active" : ""}" data-finish-btn="${f}" title="${escHtml(t.lobby.finishNames[f] || f)}"></button>`
    ).join("");

    let cardHtml = "";
    if (store.connected && store.state) {
      const s = store.state;
      const tier = lobbyTier(s);
      const connLabel = s.is_demo
        ? t.lobby.demoConn
        : s.is_wireless
          ? t.lobby.wirelessConn
          : t.lobby.wiredConn;
      const batPct = Math.max(0, Math.min(100, Number(s.battery ?? 100)));
      const connSvg = s.is_wireless
        ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`
        : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v13"/><path d="m8 11 4 4 4-4"/><rect x="8" y="17" width="8" height="4" rx="1"/></svg>`;

      cardHtml = `
        <div id="lobby-device-card" class="lobby-device-card" data-tier="${tier}" data-finish="${finish}" role="button" tabindex="0" title="${escHtml(t.lobby.cardHint)}">
          <div class="lobby-card-top">
            <div class="lobby-card-title">${escHtml(s.device_name)}</div>
            <div class="finish-dots">${finishDotsHtml}</div>
            ${s.is_demo ? `<span class="lobby-demo-badge">${escHtml(t.demoMode)}</span>` : ""}
          </div>

          <div class="lobby-mouse-wrap">
            ${renderCrest()}
            <img class="lobby-mouse-img" src="assets/dragonfly3-top.png" alt="${escHtml(s.device_name)}" draggable="false"/>
            <span class="lobby-cta-pill">${escHtml(t.lobby.configureCta)} →</span>
          </div>

          <div class="lobby-spec lobby-spec-strip" data-tier="${tier}">
            <span>${escHtml(s.sensor)}<br><span data-telemetry="activeDpi">${s.dpi_stages[s.active_dpi]?.x ?? 0}</span> DPI · <span data-telemetry="polling">${s.polling_hz} Hz</span></span>
            <strong>${tier}</strong>
          </div>
          <div class="lobby-card-status">
            <span class="lobby-status-item">
              <span class="lobby-bat-pill"><span class="lobby-bat-fill" style="width:${Math.max(10, batPct)}%"></span></span>
              <span id="lobby-battery">${batPct}%</span>
            </span>
            <span class="lobby-status-sep">|</span>
            <span class="lobby-status-item">
              ${connSvg}
              <span id="lobby-mode" data-mode="${escHtml(connLabel)}">${escHtml(connLabel)}</span>
            </span>
          </div>
        </div>
      `;
    } else {
      cardHtml = `
        <div class="lobby-device-card is-offline" data-finish="${finish}">
          <div class="lobby-card-top">
            <div class="lobby-card-title">${escHtml(t.lobby.standbyTitle)}</div>
            <div class="finish-dots">${finishDotsHtml}</div>
          </div>

          <div class="lobby-mouse-wrap">
            ${renderCrest()}
            <img class="lobby-mouse-img" src="assets/dragonfly3-top.png" alt="Dragonfly 3 Ultra" draggable="false"/>
          </div>

          <div style="width:100%;z-index:1;">
            <p class="lobby-offline-desc">${escHtml(store.error || t.lobby.standbyDesc)}</p>
            <div class="lobby-offline-actions">
              <button id="lobby-retry" class="btn-primary">${escHtml(t.retryBtn)}</button>
              <button id="lobby-demo" class="btn-secondary">${escHtml(t.tryDemo)}</button>
            </div>
          </div>
        </div>
      `;
    }

    stage.innerHTML = `
      <div class="lobby-content">
        ${cardHtml}
        <div class="lobby-actions">
          <button id="lobby-add-device" class="btn-lobby-add">${escHtml(t.lobby.addDevice)}</button>
          <p class="lobby-bt-note">${escHtml(t.lobby.btNotice)}</p>
        </div>
      </div>
    `;

    stage.querySelectorAll("[data-finish-btn]").forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        app.setUiPrefs({ mouse_finish: btn.dataset.finishBtn });
      };
      btn.onkeydown = (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.stopPropagation();
        }
      };
    });

    const card = document.getElementById("lobby-device-card");
    if (card) {
      bindSheen(card);
      const enterEditor = () => {
        store.view = "editor";
        app.renderAll();
      };
      card.onclick = enterEditor;
      card.onkeydown = (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          enterEditor();
        }
      };
    }

    app.patchConnection();
    const retryBtn = document.getElementById("lobby-retry");
    if (retryBtn) retryBtn.onclick = app.boot;

    const demoBtn = document.getElementById("lobby-demo");
    if (demoBtn) {
      demoBtn.onclick = async () => {
        try {
          const res = await rpc("enter_demo");
          app.applyBundle(res);
          showToast(tr().lobby.enterDemoToast);
        } catch (err) {
          showToast(tr().errorPrefix + err.message, true);
        }
      };
    }

    document.getElementById("lobby-add-device").onclick = openAddDeviceModal;
  }

  function renderDisconnected() {
    const t = tr();
    const stage = document.getElementById("main-stage");
    stage.innerHTML = `
      <div class="empty-state card">
        ${window.VgnMouseSvg.renderTop({ compact: false })}
        <h2>${t.disconnectedTitle}</h2>
        <p style="color:var(--text-muted);max-width:440px;">${store.error || t.disconnectedDesc}</p>
        <div style="display:flex;gap:10px;margin-top:8px;">
          <button id="empty-retry" class="btn-primary">${t.retryBtn}</button>
          <button id="empty-demo" class="btn-secondary">${t.tryDemo}</button>
        </div>
      </div>
    `;
    document.getElementById("empty-retry").onclick = app.boot;
    document.getElementById("empty-demo").onclick = async () => {
      const res = await rpc("enter_demo");
      app.applyBundle(res);
    };
  }

  Object.assign(app, { patchLobbyTier, renderLobby, renderDisconnected });
})();
