(() => {
  "use strict";
  const app = window.VgnApp;
  const { CODE_TO_HID, store, tr, escHtml, hidLabel, openConfirm, activeLedColor } = app;
  const { mutate } = app;

  function connectButtons(canvas) {
    const svg = canvas.querySelector(".keybind-connectors");
    const pairs = Array.from(canvas.querySelectorAll(".callout-badge"), badge => {
      const slot = badge.dataset.slot;
      const dot = canvas.querySelector(`.mouse-hotspot[data-slot="${slot}"] .hotspot-dot`);
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.dataset.connector = slot;
      svg.append(path);
      return { badge, dot, path };
    });
    const draw = () => {
      const bounds = canvas.getBoundingClientRect();
      for (const { badge, dot, path } of pairs) {
        const card = badge.getBoundingClientRect();
        const target = dot.getBoundingClientRect();
        const left = card.left < target.left;
        const x = (left ? card.right : card.left) - bounds.left;
        const y = card.top + card.height / 2 - bounds.top;
        const tx = target.left + target.width / 2 - bounds.left;
        const ty = target.top + target.height / 2 - bounds.top;
        path.setAttribute("d", `M${x} ${y} H${x + (left ? 1 : -1) * Math.min(12, Math.abs(tx - x) / 2)} V${ty} H${tx}`);
      }
    };
    draw();
    const observer = new ResizeObserver(() => {
      if (canvas.isConnected) draw();
      else observer.disconnect();
    });
    observer.observe(canvas);
    observer.observe(canvas.querySelector(".mouse-photo-wrap"));
    pairs.forEach(({ badge }) => observer.observe(badge));
  }

  function flashButtons(hero) {
    const timers = new Map();
    hero.onmousedown = ev => {
      if (ev.target.closest("button, .callout-badge")) return;
      const slot = [0, 2, 1, 4, 3][ev.button];
      if (slot === undefined) return;
      const nodes = hero.querySelectorAll(`[data-slot="${slot}"]`);
      nodes.forEach(node => node.classList.add("is-pulsed"));
      clearTimeout(timers.get(slot));
      timers.set(slot, setTimeout(() => nodes.forEach(node => node.classList.remove("is-pulsed")), 320));
    };
  }

  function paletteHtml(activeBtn, t, lang) {
    let paletteBody = "";
    const q = store.keySearch.trim().toLowerCase();
    const actions = store.catalog.actions.filter((a) => {
      if (!q) return true;
      return a.label_en.toLowerCase().includes(q) || a.label_vi.toLowerCase().includes(q) || a.id.includes(q);
    });

    const renderGroup = (title, cats) => {
      const list = actions.filter((a) => cats.includes(a.category));
      if (!list.length) return "";
      return `
        <div class="cat-heading">${title}</div>
        <div class="action-grid">
          ${list
            .map((a) => {
              const lbl = lang === "vi" ? a.label_vi : a.label_en;
              const isCur = activeBtn.action_id === a.id;
              return `<button class="action-tile ${isCur ? "is-current" : ""}" data-act="${a.id}">${lbl}</button>`;
            })
            .join("")}
        </div>`;
    };
    if (store.keyTab === "system") {
      paletteBody =
        renderGroup(t.keybinding.catMouse, ["disable", "mouse"]) +
        renderGroup(t.keybinding.catDpi, ["dpi"]) +
        renderGroup(t.keybinding.catScroll, ["scroll"]);
    } else if (store.keyTab === "media") {
      paletteBody =
        renderGroup(t.keybinding.catMedia, ["media"]) +
        renderGroup(t.keybinding.catSystem, ["system"]);
    } else if (store.keyTab === "keyboard") {
      const comboText = store.comboKeys.map(hidLabel).join(" + ");
      paletteBody = `
        <p class="card-sub">${t.keybinding.comboHint}</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <input id="combo-capture" class="text-input" style="min-width:260px;" readonly
                 value="${escHtml(comboText)}" placeholder="${t.keybinding.comboPlaceholder}"/>
          <button id="combo-apply" class="btn-primary" ${store.comboKeys.length ? "" : "disabled"}>${t.keybinding.applyCombo}</button>
          <button id="combo-clear" class="btn-secondary">${t.keybinding.clearCombo}</button>
        </div>
      `;
    } else if (store.keyTab === "macros") {
      const macroOptions = store.config.macros
        .map((m) => `<option value="${m.slot}" ${store.selectedMacroForBind === m.slot ? "selected" : ""}>${m.name} (${m.events.length})</option>`)
        .join("");
      paletteBody = `
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <select id="bind-macro-select" class="select-input">${macroOptions}</select>
          <select id="bind-macro-loop" class="select-input">
            <option value="2" ${store.macroLoop === 2 ? "selected" : ""}>${t.keybinding.macroModeRepeat}</option>
            <option value="1" ${store.macroLoop === 1 ? "selected" : ""}>${t.keybinding.macroModeHold}</option>
          </select>
          <button id="bind-macro-apply" class="btn-primary">${t.keybinding.assignMacro}</button>
        </div>
      `;
    }

    return paletteBody;
  }

  function renderKeysPage() {
    const t = tr();
    const s = store.state;
    const lang = store.config.lang;
    const stage = document.getElementById("main-stage");

    const calloutsHtml = s.buttons
      .map((b) => {
        const slotName = lang === "vi" ? b.label_vi : b.label_en;
        const actionName = lang === "vi" ? b.action_label_vi : b.action_label_en;
        return `
          <button class="callout-badge callout-slot-${b.slot} ${store.selectedSlot === b.slot ? "is-active" : ""}" data-slot="${b.slot}">
            <div class="callout-name">${slotName}</div>
            <div class="callout-val">${actionName}</div>
          </button>`;
      })
      .join("");

    stage.innerHTML = `
      <section class="keybind-hero">
        <div class="keybind-canvas">
          ${window.VgnMouseSvg.renderTop({
            ledColor: activeLedColor(),
            activeSlot: store.selectedSlot,
            interactive: true,
          })}
          <svg class="keybind-connectors" aria-hidden="true"></svg>
          ${calloutsHtml}
        </div>
        <button id="btn-restore-default" class="ghost-btn">${t.restoreDefault}</button>
      </section>

      <section class="stage-lower binding-panel">
        <div class="palette-toolbar">
          <div class="tab-strip">
            ${["system", "keyboard", "media", "macros"]
              .map((k) => `<button class="tab-btn ${store.keyTab === k ? "is-active" : ""}" data-ktab="${k}">${t.keybinding.tabs[k]}</button>`)
              .join("")}
          </div>
          <input id="key-search" class="search-input" type="search" value="${escHtml(store.keySearch)}" placeholder="${t.keybinding.searchPlaceholder}" />
        </div>
        <div class="palette-meta">
          <span class="palette-slot-label">${t.keybinding.editingSlot}: <strong class="palette-slot-accent"></strong></span>
          <span class="palette-hint">${t.keybinding.hint}</span>
        </div>
        <div class="action-groups"></div>
      </section>
    `;

    stage.querySelectorAll("[data-slot]").forEach((el) => {
      el.onclick = () => {
        store.selectedSlot = Number(el.getAttribute("data-slot"));
        refreshPalette();
      };
    });

    stage.querySelectorAll("[data-ktab]").forEach((el) => {
      el.onclick = () => {
        store.keyTab = el.getAttribute("data-ktab");
        refreshPalette();
      };
    });

    const searchInput = document.getElementById("key-search");
    searchInput.oninput = () => {
      store.keySearch = searchInput.value;
      refreshPalette();
    };

    connectButtons(stage.querySelector(".keybind-canvas"));
    flashButtons(stage.querySelector(".keybind-hero"));
    function refreshPalette() {
      const current = store.state.buttons[store.selectedSlot] || store.state.buttons[0];
      stage.querySelectorAll("[data-slot], [data-connector]").forEach(node => {
        node.classList.toggle("is-active", Number(node.dataset.slot ?? node.dataset.connector) === store.selectedSlot);
      });
      stage.querySelectorAll("[data-ktab]").forEach(node => {
        node.classList.toggle("is-active", node.dataset.ktab === store.keyTab);
      });
      stage.querySelector(".palette-slot-accent").textContent = lang === "vi" ? current.label_vi : current.label_en;
      stage.querySelector(".action-groups").innerHTML = paletteHtml(current, t, lang);
      bindPalette();
    }
    refreshPalette();

    document.getElementById("btn-restore-default").onclick = () => {
      openConfirm(t.restoreConfirmTitle, t.restoreConfirmBody, () => mutate("restore_factory"));
    };

    function bindPalette() {
      stage.querySelectorAll("[data-act]").forEach((el) => {
        el.onclick = () =>
          mutate("set_button_binding", {
            slot: store.selectedSlot,
            action_id: el.getAttribute("data-act"),
          });
      });

      const comboCap = document.getElementById("combo-capture");
      if (comboCap) {
        comboCap.onkeydown = (ev) => {
          ev.preventDefault();
          const hid = CODE_TO_HID[ev.code];
          if (!hid) return;
          if (!store.comboKeys.includes(hid) && store.comboKeys.length < 3) {
            store.comboKeys.push(hid);
            refreshPalette();
            document.getElementById("combo-capture")?.focus();
          }
        };
        document.getElementById("combo-apply").onclick = () =>
          mutate("set_button_binding", { slot: store.selectedSlot, keys: store.comboKeys });
        document.getElementById("combo-clear").onclick = () => {
          store.comboKeys = [];
          refreshPalette();
        };
      }

      const bindMacroSel = document.getElementById("bind-macro-select");
      if (bindMacroSel) {
        bindMacroSel.onchange = () => { store.selectedMacroForBind = Number(bindMacroSel.value); };
        document.getElementById("bind-macro-loop").onchange = (ev) => {
          store.macroLoop = Number(ev.target.value);
        };
        document.getElementById("bind-macro-apply").onclick = () =>
          mutate("set_button_binding", {
            slot: store.selectedSlot,
            macro_id: store.selectedMacroForBind,
            macro_loop: store.macroLoop,
          });
      }
    }
  }

  Object.assign(app, { renderKeysPage });
})();
