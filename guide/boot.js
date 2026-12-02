// Runs before the content scripts on the guide page.
// The playground keeps its trackers under "ps-guide:" so it never touches the real ones.
window.__PS_STORE_PREFIX = 'ps-guide:';

// Served from the test server (python test/serve.py) instead of as an extension page: use the chrome.* stand-in.
if (!(globalThis.chrome && chrome.storage && chrome.storage.local)) {
  document.write('<script src="test/harness.js"><\/script>');
}
