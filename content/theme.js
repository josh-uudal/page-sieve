// Colour tokens for the panel and guide, from the palette 4C1E4F · B5A886 · FEE1C7 · FA7E61 · F44174.
// Coral (fill) and sand are for fills and lines only: they're too light to carry text on the light theme.
(function (PS) {
  const light = {
    control: '#946F7D', bg: '#FFF8F1', soft: '#FBEBDC', hover: '#F6E0CC', line: '#EEDCCB', fg: '#4C1E4F', mut: '#745968',
    acc: '#B03F27', fill: '#FA7E61', fillfg: '#2A1030', accsoft: '#FDE3D6', rose: '#C21F55', sand: '#B5A886', ok: '#366B40',
  };
  const dark = {
    control: '#9B7F92', bg: '#1D0F20', soft: '#2A1730', hover: '#35203B', line: '#3A2440', fg: '#FEE1C7', mut: '#B5A886',
    acc: '#FA7E61', fill: '#FA7E61', fillfg: '#2A1030', accsoft: '#3A1E2A', rose: '#F7688F', sand: '#B5A886', ok: '#9BCB8E',
  };

  // WCAG 2 contrast ratio between two #rrggbb colours.
  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  const vars = t => Object.entries(t).map(([k, v]) => `--${k}:${v};`).join('');
  // selector: where the tokens live (":host" in the panel's shadow root, ":root" on the guide page).
  const css = (selector = ':host') =>
    `${selector}{${vars(light)}--scheme:light;}` +
    `@media (prefers-color-scheme: dark){${selector}{${vars(dark)}--scheme:dark;}}`;

  PS.theme = { light, dark, contrast, css };
})(window.__PS);
