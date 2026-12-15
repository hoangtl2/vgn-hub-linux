(() => {
  "use strict";
  const app = window.VgnApp = {};

  const POLLING_HEIGHTS = {
    125: 28,
    250: 38,
    500: 48,
    1000: 58,
    2000: 68,
    4000: 80,
    8000: 94,
  };

  const DEBOUNCE_OPTIONS = [1, 2, 3, 4, 8, 15, 20];
  const SLEEP_OPTIONS = [
    { sec: 10, label: "10s" },
    { sec: 30, label: "30s" },
    { sec: 60, label: "1m" },
    { sec: 120, label: "2m" },
    { sec: 300, label: "5m" },
    { sec: 600, label: "10m" },
  ];

  // Browser KeyboardEvent.code -> USB HID Usage ID
  const CODE_TO_HID = (() => {
    const m = {};
    for (let i = 0; i < 26; i++) {
      m["Key" + String.fromCharCode(65 + i)] = 0x04 + i;
    }
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    digits.forEach((d, idx) => {
      m["Digit" + d] = 0x1e + idx;
    });
    for (let f = 1; f <= 12; f++) m["F" + f] = 0x3a + (f - 1);
    Object.assign(m, {
      Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c,
      Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f, BracketRight: 0x30, Backslash: 0x31,
      Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36, Period: 0x37, Slash: 0x38,
      CapsLock: 0x39, PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48,
      Insert: 0x49, Home: 0x4a, PageUp: 0x4b, Delete: 0x4c, End: 0x4d, PageDown: 0x4e,
      ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
      NumLock: 0x53, NumpadDivide: 0x54, NumpadMultiply: 0x55, NumpadSubtract: 0x56,
      NumpadAdd: 0x57, NumpadEnter: 0x58,
      Numpad1: 0x59, Numpad2: 0x5a, Numpad3: 0x5b, Numpad4: 0x5c, Numpad5: 0x5d,
      Numpad6: 0x5e, Numpad7: 0x5f, Numpad8: 0x60, Numpad9: 0x61, Numpad0: 0x62,
      NumpadDecimal: 0x63, ContextMenu: 0x65,
      ControlLeft: 224, ShiftLeft: 225, AltLeft: 226, MetaLeft: 227,
      ControlRight: 228, ShiftRight: 229, AltRight: 230, MetaRight: 231,
    });
    return m;
  })();

  const WALLPAPER_PRESETS = [
    "vgn-crimson",
    "obsidian-aurora",
    "cyber-indigo",
    "dragonfly-gold",
    "emerald-pulse",
    "pure-minimal",
  ];
  const MOUSE_FINISHES = ["obsidian", "frost", "sakura", "sunset"];
  const DEFAULT_DPI_COLORS = ["#ff0000", "#0000ff", "#00ff00", "#ffff00", "#00ffff", "#7d00ff"];
  const DEFAULT_WALLPAPER = {
    mode: "preset",
    preset: "vgn-crimson",
    custom_path: "",
    custom_url: "",
    blur: 0,
    dim: 28,
    opacity: 88,
  };

  const store = {
    view: "lobby",
    connected: false,
    connection: "disconnected",
    error: "",
    state: null,
    devices: [],
    config: {
      lang: "vi",
      theme: "glass",
      mouse_finish: "obsidian",
      wallpaper: { ...DEFAULT_WALLPAPER },
      macros: [],
    },
    catalog: { actions: [], hid_keys: [], supported_models: [], udev_rule_installed: true },
    page: "keys",
    selectedSlot: 0,
    keyTab: "system",
    keySearch: "",
    comboKeys: [],
    macroLoop: 2,
    selectedMacroForBind: 0,
    selectedMacroSlot: 0,
    isRecording: false,
    lastRecTime: 0,
    xySplit: false,
    wallpaperOpen: false,
    addDeviceOpen: false,
    scanningDevices: false,
  };

  function tr() {
    return window.VGN_I18N[store.config.lang] || window.VGN_I18N.vi;
  }

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function hidLabel(code) {
    const found = store.catalog.hid_keys.find((k) => k.code === code);
    return found ? found.label : `0x${code.toString(16)}`;
  }

  function showToast(msg, isErr = false) {
    const box = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${isErr ? "is-err" : ""}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function openConfirm(title, body, onConfirm) {
    const backdrop = document.getElementById("modal-backdrop");
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").textContent = body;
    const cancelBtn = document.getElementById("modal-cancel");
    const okBtn = document.getElementById("modal-confirm");
    cancelBtn.textContent = tr().cancel;
    okBtn.textContent = tr().confirm;
    backdrop.hidden = false;
    const close = () => { backdrop.hidden = true; };
    cancelBtn.onclick = close;
    okBtn.onclick = () => {
      close();
      onConfirm();
    };
  }

  function formatSleep(sec) {
    return sec >= 60 && sec % 60 === 0 ? `${sec / 60}m` : `${sec}s`;
  }

  function activeLedColor() {
    if (!store.state || !store.state.dpi_stages.length) return "#ffff00";
    const st = store.state.dpi_stages[store.state.active_dpi] || store.state.dpi_stages[0];
    return st.color || "#ffff00";
  }

  Object.assign(app, { POLLING_HEIGHTS, DEBOUNCE_OPTIONS, SLEEP_OPTIONS, CODE_TO_HID, WALLPAPER_PRESETS, MOUSE_FINISHES, DEFAULT_DPI_COLORS, DEFAULT_WALLPAPER, store, tr, escHtml, hidLabel, showToast, openConfirm, formatSleep, activeLedColor });
})();
