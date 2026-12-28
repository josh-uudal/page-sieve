// Colour tokens for the panel and guide, one light and one dark set per theme. Plum is the default (palette
// 4C1E4F · B5A886 · FEE1C7 · FA7E61 · F44174, softened in dark mode) and Mono is black and white. The others adapt
// MIT-licensed palettes, with some colours moved lighter or darker for contrast: Flexoki (stephango.com/flexoki),
// Everforest (github.com/sainnhe/everforest) and Nord (nordtheme.com).
// Fill is for shapes that carry fillfg text or sit inside an --acc edge: it is too light on its own in light mode.
// Line divides content; control outlines anything you can use. test/unit.html checks every theme's contrast.
(function (PS) {
  const themes = {
    plum: { name: 'Plum', light: {
      control: '#946F7D', bg: '#FFF8F1', soft: '#FBEBDC', hover: '#F6E0CC', line: '#CDAF97', fg: '#4C1E4F', mut: '#745968',
      acc: '#B03F27', fill: '#FA7E61', fillfg: '#2A1030', accsoft: '#FDE3D6', rose: '#C21F55', ok: '#366B40',
    }, dark: {
      control: '#A88C9F', bg: '#2A1E2E', soft: '#3B2C40', hover: '#46354C', line: '#665068', fg: '#EBD8C8', mut: '#BFB09C',
      acc: '#F29C84', fill: '#F29C84', fillfg: '#2A1030', accsoft: '#4B2F39', rose: '#FB93AC', ok: '#A3CC97',
    } },
    mono: { name: 'Mono', light: {
      control: '#757575', bg: '#F7F7F7', soft: '#EAEAEA', hover: '#DFDFDF', line: '#AEAEAE', fg: '#333333', mut: '#595959',
      acc: '#333333', fill: '#3A3A3A', fillfg: '#F7F7F7', accsoft: '#DADADA', rose: '#A82A20', ok: '#1C6239',
    }, dark: {
      control: '#949494', bg: '#1F1F1F', soft: '#2E2E2E', hover: '#393939', line: '#565656', fg: '#D2D2D2', mut: '#ABABAB',
      acc: '#E2E2E2', fill: '#D2D2D2', fillfg: '#1F1F1F', accsoft: '#404040', rose: '#F59A9A', ok: '#86C79B',
    } },
    paper: { name: 'Paper', light: {
      control: '#83817C', bg: '#FFFCF0', soft: '#F2F0E5', hover: '#E6E4D9', line: '#B9B6AE', fg: '#282726', mut: '#676661',
      acc: '#04726B', fill: '#3AA99F', fillfg: '#100F0F', accsoft: '#DDF1E4', rose: '#AF3029', ok: '#566D00',
    }, dark: {
      control: '#878580', bg: '#1C1B1A', soft: '#282726', hover: '#343331', line: '#4E4D4A', fg: '#CECDC3', mut: '#9F9D96',
      acc: '#3DACA1', fill: '#3AA99F', fillfg: '#100F0F', accsoft: '#122F2C', rose: '#F97162', ok: '#91A444',
    } },
    forest: { name: 'Forest', light: {
      control: '#758474', bg: '#F8F5E4', soft: '#EDEADA', hover: '#E1E4BD', line: '#ABB3A2', fg: '#475258', mut: '#57666F',
      acc: '#5C6A00', fill: '#93B259', fillfg: '#232A2E', accsoft: '#EAEDC8', rose: '#C41B26', ok: '#027250',
    }, dark: {
      control: '#909D94', bg: '#2D353B', soft: '#343F44', hover: '#3D484D', line: '#596463', fg: '#D3C6AA', mut: '#B3C0B6',
      acc: '#ADC686', fill: '#A7C080', fillfg: '#232A2E', accsoft: '#425047', rose: '#FFA6A6', ok: '#8BC8C0',
    } },
    frost: { name: 'Frost', light: {
      control: '#6B7890', bg: '#ECEFF4', soft: '#E0E5EE', hover: '#D3DAE6', line: '#A4ADBD', fg: '#2E3440', mut: '#4C566A',
      acc: '#40618A', fill: '#81A1C1', fillfg: '#242933', accsoft: '#D3E3EA', rose: '#9C424D', ok: '#4F6638',
    }, dark: {
      control: '#81A1C1', bg: '#2E3440', soft: '#3B4252', hover: '#434C5E', line: '#57697F', fg: '#ECEFF4', mut: '#B4BDCC',
      acc: '#8DC5D5', fill: '#88C0D0', fillfg: '#2E3440', accsoft: '#3A4F5E', rose: '#FFA4AA', ok: '#AAC693',
    } },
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

  const DROP = {
    light: '0 12px 32px -8px color-mix(in srgb,var(--fg) 22%,transparent), 0 32px 64px -20px color-mix(in srgb,var(--fg) 18%,transparent)',
    dark: '0 12px 32px -8px rgba(0,0,0,.55), 0 32px 64px -20px rgba(0,0,0,.5)',
  };
  const vars = t => Object.entries(t).map(([k, v]) => `--${k}:${v};`).join('');
  // selector: where the tokens live (":host" in the panel's shadow root, ":root" on the guide page).
  // choice: what the user picked in the View menu; anything unknown means Plum, following the system.
  const css = (selector = ':host', choice) => {
    const { theme, mode } = choice || {};
    const t = Object.hasOwn(themes, theme) ? themes[theme] : themes.plum;
    // num / numfg: a number in a coloured circle, always light on dark.
    const num = { light: '--num:var(--acc);--numfg:var(--bg);', dark: '--num:var(--accsoft);--numfg:var(--fg);' };
    const block = m => `${selector}{${vars(t[m])}${num[m]}--shadow:0 0 0 1px var(--control),${DROP[m]};--scheme:${m};}`;
    if (mode === 'light' || mode === 'dark') return block(mode);
    return block('light') + `@media (prefers-color-scheme: dark){${block('dark')}}`;
  };

  PS.theme = { themes, contrast, css };
})(window.__PS);
