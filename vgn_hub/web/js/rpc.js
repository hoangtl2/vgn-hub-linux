(() => {
  "use strict";
  const app = window.VgnApp;
  const { store, tr, showToast } = app;

  let nextReqId = 1;
  const pending = new Map();

  function rpc(action, params = {}) {
    return new Promise((resolve, reject) => {
      const id = nextReqId++;
      pending.set(id, { resolve, reject });
      const msg = JSON.stringify({ id, action, params });
      if (window.webkit?.messageHandlers?.vgn) {
        window.webkit.messageHandlers.vgn.postMessage(msg);
      } else {
        pending.delete(id);
        reject(new Error("WebKit bridge unavailable"));
      }
    });
  }

  window.__vgnResolve = (id, payload) => {
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (payload.ok) entry.resolve(payload.data);
    else entry.reject(new Error(payload.error || "Unknown error"));
  };

  window.__vgnEvent = (name, data) => {
    if (name === "devices_changed") {
      store.devices = data.devices;
      if (store.view === "lobby") app.renderLobby();
      if (store.addDeviceOpen) app.renderAddDeviceModal();
    } else if (name === "state_synced") {
      app.applyBundle({ connected: true, state: data.state });
    } else if (name === "connection_state") {
      if (data.state === "disconnected") app.cancelDpiSelection();
      store.connection = data.state;
      store.connected = data.state !== "disconnected" && Boolean(store.state);
      if (store.state) store.state.is_sleep = data.state === "sleeping";
      app.patchConnection();
    } else if (name === "battery" && store.state) {
      if (typeof data.battery === "number") store.state.battery = data.battery;
      if (typeof data.is_sleep === "boolean") store.state.is_sleep = data.is_sleep;
      app.patchConnection();
    } else if (name === "dpi_changed" && store.state?.dpi_stages[data.active_dpi]) {
      app.cancelDpiSelection();
      store.state.active_dpi = data.active_dpi;
      store.xySplit = false;
      app.syncDpiVisuals();
    }
  };

  async function mutate(action, params = {}, quiet = false, update = app.renderAll) {
    try {
      const res = await rpc(action, params);
      if (res && res.state) {
        store.state = res.state;
        update();
      }
      if (!quiet) showToast(tr().saved);
      return res;
    } catch (err) {
      showToast(tr().errorPrefix + err.message, true);
      throw err;
    }
  }

  Object.assign(app, { rpc, mutate });
})();
