(() => {
  "use strict";
  const app = window.VgnApp;
  const { store, tr, escHtml } = app;
  const backdrop = document.getElementById("cmd-backdrop");
  const dialog = document.getElementById("cmd-dialog");
  const input = document.getElementById("cmd-input");
  const list = document.getElementById("cmd-list");
  const trigger = document.getElementById("btn-cmd-palette");
  let results = [];
  let selected = 0;
  let previousFocus;
  let lastMarkup;

  function commands() {
    const t = tr();
    const c = t.cmd;
    const s = store.state;
    const items = [];
    function add(category, title, run, keywords = "", active = false, subtitle = "") {
      items.push({ category, title, run, keywords, active, subtitle });
    }

    if (store.connected && s) {
      for (const item of app.getLoadouts(s)) {
        const apex = item.target.fps_mode && item.target.latency_mode;
        add(t.loadouts.title, item.title, () => app.applyLoadout(item.id),
          `loadout ${item.id} ${window.VGN_I18N.en.loadouts[item.id]}`, item.active,
          (apex ? "APEX · " : "") + item.subtitle);
      }
      function mode(title, field, value, keywords) {
        add(c.sensor, title, () => app.applySettings({ [field]: value }), keywords, s[field] === value);
      }
      if (s.supports_fps_20k) {
        mode(t.perf.basicTitle, "fps_mode", 0, "fps basic");
        mode(`${t.perf.supremeTitle} 20K`, "fps_mode", 1, "fps supreme");
      }
      if (s.supports_latency_mode) {
        mode(c.extreme, "latency_mode", 1, "extreme latency");
        mode(c.stable, "latency_mode", 0, "stable latency");
      }
      const rates = s.polling_options?.length ? s.polling_options : Object.keys(app.POLLING_HEIGHTS).map(Number);
      for (const hz of rates) {
        if (hz <= (s.max_polling_hz || 8000)) {
          mode(`${hz}Hz`, "polling_hz", hz, hz >= 1000 ? `polling ${hz / 1000}k` : "polling");
        }
      }
      const stage = s.dpi_stages[s.active_dpi];
      for (const dpi of [400, 800, 1600, 3200, 6400]) {
        if (stage && dpi >= (s.dpi_min ?? 0) && dpi <= (s.dpi_max ?? Infinity)) {
          add(c.dpi, `${dpi} DPI`, () => app.setQuickDpi(dpi), "dpi", stage.x === dpi && stage.y === dpi);
        }
      }
      for (let i = 0; i < Math.min(4, s.profile_count ?? 4); i++) {
        const label = `${t.profileItem} ${i + 1}`;
        const name = store.config.profile_names?.[i] || label;
        add(t.profileHeader, name, () => app.mutate("set_profile", { profile: i }).catch(() => {}),
          label, s.profile === i, name === label ? "" : label);
      }
    }
    for (const page of app.pages) {
      add(c.nav, t.nav[page], () => app.navigate(page), page, store.view === "editor" && store.page === page);
    }
    add(c.nav, t.lab.refresh, () => document.getElementById("btn-refresh").click(), "refresh", false, "Ctrl+R");
    add(c.nav, c.backup, app.exportBackup, "export backup json");
    add(c.nav, c.theme, () => document.getElementById("btn-theme").click(), "theme");
    add(c.nav, c.language, () => document.getElementById("btn-lang").click(), "language");
    add(c.nav, c.wallpaper, () => document.getElementById("btn-wallpaper").click(), "wallpaper studio");
    return items;
  }

  function select(index) {
    const rows = list.querySelectorAll("[role=option]");
    rows[selected]?.setAttribute("aria-selected", "false");
    selected = index;
    const row = rows[index];
    if (!row) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    row.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({ block: "nearest" });
  }

  function run(index) {
    const item = results[index];
    if (!item) return;
    closeCommandPalette();
    return item.run();
  }

  function refreshCommandPalette(reset = false) {
    if (backdrop.hidden) return;
    const query = input.value.trim().toLowerCase();
    const t = tr();
    const current = results[selected];
    results = commands().filter(({ title, subtitle, category, keywords }) =>
      [title, subtitle, category, keywords].some(text => text.toLowerCase().includes(query)));
    let group;
    const markup = results.map(({ title, subtitle, category, active }, i) => {
      const heading = group === category ? "" : `<div class="cmd-group">${escHtml(category)}</div>`;
      group = category;
      return `${heading}<div role="option" id="cmd-row-${i}" aria-selected="false">
        <span>${escHtml(title)}</span><small>${escHtml(subtitle)}</small>
        ${active ? `<strong>${t.cmd.active}</strong>` : ""}
      </div>`;
    }).join("") || `<div class="cmd-empty">${t.cmd.empty}</div>`;
    if (!reset && markup === lastMarkup) return;
    lastMarkup = markup;
    list.innerHTML = markup;
    list.querySelectorAll("[role=option]").forEach((row, i) => {
      row.onclick = () => run(i);
    });
    if (reset) list.scrollTop = 0;
    const match = results.findIndex(item => item.category === current?.category && item.title === current.title);
    select(reset || match < 0 ? 0 : match);
  }

  function openCommandPalette() {
    if (store.isRecording || !backdrop.hidden) return;
    const t = tr();
    previousFocus = document.activeElement;
    if (store.wallpaperOpen) {
      store.wallpaperOpen = false;
      document.getElementById("btn-wallpaper").classList.remove("is-open");
      app.renderWallpaperPopover();
    }
    dialog.setAttribute("aria-label", t.cmd.title);
    input.setAttribute("aria-label", t.cmd.search);
    input.placeholder = t.cmd.search;
    input.value = "";
    document.getElementById("cmd-footer").innerHTML =
      `<kbd>↑↓</kbd> ${t.cmd.navigate} · <kbd>Enter</kbd> ${t.cmd.run} · <kbd>Esc</kbd> ${t.lab.close}`;
    backdrop.hidden = false;
    refreshCommandPalette(true);
    input.focus();
  }

  function closeCommandPalette() {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    previousFocus?.focus();
    previousFocus = null;
    results = [];
  }

  function handleCommandKey(ev) {
    if (ev.isComposing || !["Escape", "Enter", "ArrowUp", "ArrowDown", "Tab"].includes(ev.key)) return;
    ev.preventDefault();
    if (ev.key === "Escape") return closeCommandPalette();
    if (ev.key === "Tab") return input.focus();
    if (ev.key === "Enter") return run(selected);
    const n = results.length;
    if (n) select((selected + (ev.key === "ArrowDown" ? 1 : -1) + n) % n);
  }

  trigger.onclick = openCommandPalette;
  input.oninput = () => refreshCommandPalette(true);
  list.onmousedown = ev => ev.preventDefault();
  backdrop.onclick = ev => {
    ev.stopPropagation();
    if (ev.target === backdrop) closeCommandPalette();
  };
  Object.assign(app, { openCommandPalette, closeCommandPalette, handleCommandKey,
    refreshCommandPalette, isCommandPaletteOpen: () => !backdrop.hidden });
})();
