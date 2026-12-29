// Toolbar click / keyboard shortcut -> tell the page's content script to show or hide the panel.
// Tabs that were open before the extension was installed have no content script yet, so inject it on demand.

const FILES = [
  'content/ns.js',
  'content/values.js',
  'content/formula.js',
  'content/selectors.js',
  'content/extract.js',
  'content/pagedata.js',
  'content/filters.js',
  'content/pagefilter.js',
  'content/paging.js',
  'content/store.js',
  'content/picker.js',
  'content/theme.js',
  'content/fonts.js',
  'content/layout.js',
  'content/symbols.js',
  'content/list.js',
  'content/presets.js',
  'content/panel.js',
  'content/autopage.js',
  'content/main.js',
];

// content/netwatch.js reads the data every page loads, so it isn't in the manifest: it runs only once the user
// has agreed to the notice in the panel (store.js, ps:consent). Chrome drops the registration when the
// extension updates, so it is checked each time this script starts.
const SITES = ['http://*/*', 'https://*/*'];
const NETWATCH = { id: 'ps-netwatch', js: ['content/netwatch.js'], matches: SITES, runAt: 'document_start', world: 'MAIN' };
const agreed = async () => !!(await chrome.storage.local.get('ps:consent'))['ps:consent'];

let queue = Promise.resolve();
const watchData = () =>
  (queue = queue.then(async () => {
    if (!(await agreed())) return;
    const on = await chrome.scripting.getRegisteredContentScripts({ ids: [NETWATCH.id] });
    if (!on.length) await chrome.scripting.registerContentScripts([NETWATCH]);
  }).catch(e => console.warn('Page data is off:', e)));
watchData();

const injectNetwatch = tabId =>
  chrome.scripting.executeScript({ target: { tabId }, files: NETWATCH.js, world: 'MAIN' });

// Just agreed: tabs already open get it too (from now on; a reload catches their first data).
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes['ps:consent']?.newValue) return;
  watchData();
  for (const tab of await chrome.tabs.query({ url: SITES })) injectNetwatch(tab.id).catch(() => {});
});

async function toggle(tab) {
  if (!tab || tab.id == null) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'ps:toggle' });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: FILES });
      // Sees only responses from now on; reloading the tab catches the page's first data too.
      if (await agreed()) await injectNetwatch(tab.id);
      await chrome.tabs.sendMessage(tab.id, { type: 'ps:toggle' });
    } catch {
      // chrome:// pages, the Web Store, PDFs etc. can't be scripted — nothing to do.
    }
  }
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-panel') toggle(tab);
});

// The guide & playground page: switch to it if it's already open, otherwise open it next to the current tab.
async function openGuide(from) {
  const url = chrome.runtime.getURL('guide.html');
  try {
    const [open] = await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [url] });
    if (open && open.tabId >= 0) {
      const tab = await chrome.tabs.update(open.tabId, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      return;
    }
  } catch {
    // getContexts needs Chrome 116+; older versions just open a new tab.
  }
  chrome.tabs.create({ url, ...(from && from.index != null ? { index: from.index + 1, windowId: from.windowId } : {}) });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'ps:guide') openGuide(sender.tab);
  // A page asks which tab it is in, to keep its turning-pages run for that tab.
  if (msg && msg.type === 'ps:tab') sendResponse(sender.tab ? sender.tab.id : null);
  // The panel's fonts, as base64: only the bundled font files, never another path.
  if (msg && msg.type === 'ps:font' && /^fonts\/[\w-]+\.woff2$/.test(msg.path)) {
    fetch(chrome.runtime.getURL(msg.path))
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then(buf => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        sendResponse(btoa(bin));
      })
      .catch(() => sendResponse(null));
    return true; // answers after the fetch
  }
});

// Content scripts keep a turning-pages run in session storage, which is closed to them by default.
// (Chrome before 102 has no session storage: turning pages then ends quietly, and the rest still works.)
try {
  chrome.storage.session?.setAccessLevel?.({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })?.catch?.(() => {});
} catch {}

// Right-click on the toolbar icon → Guide & playground.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'ps-guide', title: 'Guide & playground', contexts: ['action'] });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'ps-guide') openGuide(tab);
});
