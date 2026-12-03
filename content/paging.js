// Page addresses and the "next page" control, for turning pages on a results list.
// pageOf('https://x.test/list?page=3') -> 3; withPage(url, 4) -> the same address on page 4;
// searchKey(url) -> the address without its page number, to tell one search from another;
// findNext(document) -> { how: 'go', url } | { how: 'click', el } | { how: 'more', el } | null.
(function (PS) {
  const PAGE_KEYS = ['page', 'pg', 'p'];
  const SKIP_KEYS = [...PAGE_KEYS, 'offset', 'start']; // offset / start are positions, not page numbers
  const PATH_PAGE = /\/(page|pg)\/(\d+)(?=\/|$)/i;
  const CONTROLS = 'a, button, [role=button], [role=link]';
  const BLOCKED = /retry later|too many requests|rate.?limit|slow down|try again later|temporarily unavailable/i;

  function parse(url) {
    try { return new URL(url); } catch { return null; }
  }

  function searchKey(url) {
    const u = parse(url);
    if (!u) return String(url);
    const path = u.pathname.replace(new RegExp(PATH_PAGE.source, 'gi'), '').replace(/\/+$/, '');
    const kept = [...u.searchParams.entries()].filter(([k]) => !SKIP_KEYS.includes(k.toLowerCase()));
    kept.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const q = new URLSearchParams(kept).toString();
    return u.origin + path + (q ? '?' + q : '');
  }

  function pageKey(u) {
    return [...u.searchParams.keys()].find(k => PAGE_KEYS.includes(k.toLowerCase()) && /^\d+$/.test(u.searchParams.get(k)));
  }

  function pageOf(url) {
    const u = parse(url);
    if (!u) return null;
    const k = pageKey(u);
    if (k) return +u.searchParams.get(k);
    const m = u.pathname.match(PATH_PAGE);
    return m ? +m[2] : null;
  }

  function withPage(url, n) {
    const u = parse(url);
    if (!u || pageOf(url) === null) return null;
    const k = pageKey(u);
    if (k) u.searchParams.set(k, String(n));
    else u.pathname = u.pathname.replace(PATH_PAGE, (_, word) => `/${word}/${n}`);
    return u.href;
  }

  const noHash = href => String(href).split('#')[0];
  const textOf = el => PS.values.clean(el.textContent);
  const boiled = s => PS.values.clean(s).replace(/[›»>→\s]/g, '').toLowerCase();

  function isDisabled(el) {
    const off = e => !!e && (e.hasAttribute('disabled') || e.getAttribute('aria-disabled') === 'true' || e.classList.contains('disabled'));
    return off(el) || off(el.parentElement);
  }

  function isVisible(el) {
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }

  const usable = el => !el.closest('ps-panel, ps-overlay') && isVisible(el) && !isDisabled(el);

  // What using this element means: follow its address, or click it.
  function act(el, here) {
    const raw = el.tagName === 'A' || el.tagName === 'LINK' ? el.getAttribute('href') : null;
    if (raw && !raw.startsWith('#') && !/^\s*javascript:/i.test(raw)) {
      const url = el.href;
      if (noHash(url) === noHash(here)) return null; // points back at this very page
      return { how: 'go', url };
    }
    return { how: 'click', el };
  }

  function isNextName(el) {
    const names = [textOf(el), el.getAttribute('aria-label'), el.getAttribute('title')];
    if (names.some(n => n && ['next', 'nextpage'].includes(boiled(n)))) return true;
    return /^[›»>]$/.test(textOf(el));
  }

  function findNext(root, saved, here) {
    here = here || location.href;
    const all = sel => [...root.querySelectorAll(sel)];

    if (saved && saved.sel) {
      let matches = [];
      try { matches = all(saved.sel); } catch { /* a selector the page no longer accepts */ }
      const cleaned = PS.values.clean(saved.text);
      // The one match with the saved label (or, if the label changed, the only match at all). Several with
      // the same label can't be told apart, so those fall through to the automatic search.
      const same = matches.filter(el => PS.values.labelOf(el) === cleaned);
      const hit = same.length ? (same.length === 1 ? same[0] : null) : matches.length === 1 ? matches[0] : null;
      if (hit) return usable(hit) ? act(hit, here) : null;
    }

    for (const el of all('link[rel~=next], a[rel~=next]')) {
      if (el.tagName === 'LINK' ? el.closest('ps-panel, ps-overlay') : !usable(el)) continue;
      const r = act(el, here);
      if (r) return r;
    }

    const controls = all(CONTROLS).filter(usable);
    for (const pass of [el => isNextName(el), el => /next/i.test(el.getAttribute('class') || '')]) {
      for (const el of controls.filter(pass)) {
        const r = act(el, here);
        if (r) return r;
      }
    }

    const more = controls.find(el => /^(load|show|view|see) more\b/i.test(textOf(el)));
    return more ? { how: 'more', el: more } : null;
  }

  function pageVerdict(cards, text) {
    if (cards > 0) return null;
    return BLOCKED.test(String(text || '')) ? 'blocked' : 'nocards';
  }

  function catchUpDone(added, lastPage) {
    return added[added.length - 1] === 0 || added.length >= Math.min(5, lastPage);
  }

  function pause(rnd = Math.random) {
    return 4000 + Math.floor(rnd() * 4001);
  }

  PS.paging = { searchKey, pageOf, withPage, findNext, pageVerdict, catchUpDone, pause };
})(window.__PS);
