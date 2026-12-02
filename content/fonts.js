// The panel's two bundled fonts, registered on the page under names no site uses.
// @font-face inside a shadow root is ignored by Chrome, so they're added with the FontFace API instead.
// A font that fails to load (site CSP, missing file) just leaves the fallback stack in place.
(function (PS) {
  const FACES = [
    ['PS Display', 'fonts/Fraunces-latin-opsz.woff2', '100 900'],
    ['PS Sans', 'fonts/InstrumentSans-latin-wght.woff2', '400 700'],
  ];
  let loading = null;

  // urlFor turns a path inside the extension into a URL (chrome.runtime.getURL in the extension).
  function load(urlFor) {
    if (loading) return loading;
    loading = Promise.all(
      FACES.map(async ([family, path, weight]) => {
        try {
          const face = new FontFace(family, `url("${urlFor(path)}") format("woff2")`, { weight, display: 'swap' });
          document.fonts.add(face);
          await face.load();
        } catch {}
      })
    ).then(() => {});
    return loading;
  }

  PS.fonts = { load };
})(window.__PS);
