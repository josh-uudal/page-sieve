// Loads the chrome.* stand-in and the extension's content scripts into a site fixture page, so the
// page can be tried by hand with the real panel (the "Toggle panel" button calls psToggle()).
// test/sites.html reads only each page's #site element and runs its own checks.
(function () {
  const ROOT = '../../../';
  const FILES = [
    'test/harness.js',
    'content/ns.js', 'content/values.js', 'content/formula.js', 'content/selectors.js', 'content/extract.js',
    'content/pagedata.js', 'content/filters.js', 'content/pagefilter.js', 'content/paging.js', 'content/store.js', 'content/picker.js',
    'content/theme.js', 'content/fonts.js', 'content/layout.js', 'content/symbols.js', 'content/list.js', 'content/presets.js', 'content/panel.js', 'content/autopage.js', 'content/main.js',
  ];
  for (const f of FILES) document.write(`<script src="${ROOT}${f}"><\/script>`);
  document.write(`<div class="testbar">TEST FIXTURE · <button onclick="psToggle()">Toggle panel</button>
    <button onclick="psReset()">Reset tracker data</button> <a href="../../sites.html">site tests</a></div>`);
})();
