// The panel's two bundled fonts, registered on the page under names no site uses.
// @font-face inside a shadow root is ignored by Chrome, so they're added with the FontFace API instead.
// A font that fails to load (site CSP, missing file) just leaves the fallback stack in place.
(function (PS) {
  const FACES = [
    ['PS Display', 'fonts/Literata-latin-wght.woff2', '400 900'],
    ['PS Sans', 'fonts/InstrumentSans-latin-wght.woff2', '400 700'],
  ];
  let loading = null;

  // sourceFor turns a path inside the extension into a URL, or into the file's bytes (an ArrayBuffer, or a promise of one).
  function load(sourceFor) {
    if (loading) return loading;
    loading = Promise.all(
      FACES.map(async ([family, path, weight]) => {
        try {
          const src = await sourceFor(path);
          const face = new FontFace(family, typeof src === 'string' ? `url("${src}") format("woff2")` : src, { weight, display: 'swap' });
          document.fonts.add(face);
          await face.load();
        } catch {}
      })
    ).then(() => {});
    return loading;
  }

  // On web pages the bytes come through the background: the font files aren't web-accessible, so a site
  // can't request them to find out the extension is installed.
  async function viaBackground(path) {
    const b64 = await chrome.runtime.sendMessage({ type: 'ps:font', path });
    if (!b64) throw new Error('font not sent');
    return Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
  }

  PS.fonts = { load, viaBackground };
})(window.__PS);
