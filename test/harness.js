// Test-only stand-in for the chrome.* APIs, so the real content scripts run inside a normal page.
// storage.local is backed by localStorage (shared across the fixture pages on the same origin).
// storage.session is backed by sessionStorage (per tab, survives page loads, as in Chrome).
// window.psToggle() simulates clicking the toolbar icon.
(function () {
  const PFX = 'psshim:';
  const HARNESS_SRC = document.currentScript.src;
  const changeListeners = [];
  const msgListeners = [];

  const fire = (changes, areaName) => setTimeout(() => changeListeners.forEach(fn => fn(changes, areaName)));

  function area(backing, pfx, areaName) {
    const read = k => {
      const v = backing.getItem(pfx + k);
      return v == null ? undefined : JSON.parse(v);
    };
    return {
      async get(keys) {
        const list =
          keys == null
            ? Object.keys(backing).filter(k => k.startsWith(pfx)).map(k => k.slice(pfx.length))
            : [].concat(keys);
        const out = {};
        for (const k of list) {
          const v = read(k);
          if (v !== undefined) out[k] = v;
        }
        return out;
      },
      async set(obj) {
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          changes[k] = { oldValue: read(k), newValue: v };
          backing.setItem(pfx + k, JSON.stringify(v));
        }
        fire(changes, areaName);
      },
      async remove(keys) {
        const changes = {};
        for (const k of [].concat(keys)) {
          changes[k] = { oldValue: read(k) };
          backing.removeItem(pfx + k);
        }
        fire(changes, areaName);
      },
    };
  }

  const local = area(localStorage, PFX, 'local');
  const session = area(sessionStorage, 'psshim-session:', 'session');

  window.addEventListener('storage', e => {
    if (e.storageArea !== localStorage || !e.key || !e.key.startsWith(PFX)) return;
    const k = e.key.slice(PFX.length);
    changeListeners.forEach(fn => fn({ [k]: { newValue: e.newValue && JSON.parse(e.newValue) } }, 'local'));
  });

  const shim = {
    storage: { local, session, onChanged: { addListener: fn => changeListeners.push(fn) } },
    runtime: {
      onMessage: { addListener: fn => msgListeners.push(fn) },
      // Extension files are served from the project root, one level above test/.
      getURL: path => new URL('../' + path, HARNESS_SRC).href,
      // What background.js answers: this tab's id (every test page is "tab 1", or none when a test has set
      // sessionStorage 'psshim-tab' to 'none' before the page loads), or opens the guide. How many times a
      // page asked is counted in sessionStorage 'psshim-tab-asks'.
      async sendMessage(msg) {
        if (msg && msg.type === 'ps:tab') {
          sessionStorage.setItem('psshim-tab-asks', String(+(sessionStorage.getItem('psshim-tab-asks') || 0) + 1));
          return sessionStorage.getItem('psshim-tab') === 'none' ? null : 1;
        }
        if (msg && msg.type === 'ps:guide') window.open(shim.runtime.getURL('guide.html'), '_blank');
      },
    },
  };
  try {
    window.chrome = shim;
  } catch {}
  if (window.chrome !== shim) Object.defineProperty(window, 'chrome', { value: shim, configurable: true });

  window.psToggle = () => msgListeners.forEach(fn => fn({ type: 'ps:toggle' }, {}, () => {}));
  window.psReset = () => {
    Object.keys(localStorage).filter(k => k.startsWith(PFX)).forEach(k => localStorage.removeItem(k));
    location.reload();
  };
})();
