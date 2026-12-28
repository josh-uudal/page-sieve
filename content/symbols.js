// AO3's four squares on every work (its "Symbols key"): rating, pairing, warnings and status. A field picked
// from one carries `symbol`, and the list, sorting and filters use that mark, so columns can be renamed.
// The words come from AO3's own source (otwcode/otwarchive: tags_helper.rb and config.yml). A value that isn't
// listed here still works, as a gray "?" square.
(function (PS) {
  const colors = {
    red: '#B3202C', green: '#2F7D3B', orange: '#B84A00', ochre: '#866500', blue: '#2C62B5', purple: '#7A3FA0', rose: '#B02A5B', gray: '#4A4A4A',
  };
  // The squares keep their colors in dark themes, with a lighter edge to stand off the background.
  const edge = c => `color-mix(in srgb, ${c} 55%, #fff)`;

  const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
  const venus = x => `<circle cx="${x}" cy="7" r="3"/><path d="M${x} 10v6.4M${x - 2} 13.4h4"/>`;
  const mars = (x, y) => `<circle cx="${x}" cy="${y}" r="2.9"/><path d="M${x + 2.1} ${y - 2.1}l3-3M${x + 2.5} ${y - 5.3}h2.8v2.8"/>`;
  const DASH = svg('<path d="M7 10h6"/>');
  const CHECK = svg('<path d="M5 10.5l3.4 3.4L15 6.8"/>');
  const STOP = svg('<circle cx="10" cy="10" r="5.4"/><path d="M6.2 13.8l7.6-7.6"/>');

  const look = (label, color, glyph) => ({ label, color, glyph });
  const MULTI = look('Multi', 'multi', svg('<path d="M10 5.5v9M5.5 10h9"/>'));
  const CHOSE = look('Chose not to warn', 'orange', '!?');

  // In AO3's order. Known values are listed in the order the filter shows them; color 'none' is an outline.
  const kinds = {
    rating: { name: 'Rating', sel: '.required-tags .rating', type: 'auto', known: {
      'general audiences': look('General', 'green', 'G'),
      'teen and up audiences': look('Teen', 'ochre', 'T'),
      mature: look('Mature', 'orange', 'M'),
      explicit: look('Explicit', 'red', 'E'),
      'not rated': look('Not Rated', 'none', DASH),
    } },
    category: { name: 'Pairing', sel: '.required-tags .category', type: 'tags', known: {
      'f/f': look('F/F', 'rose', svg(venus(6) + venus(14))),
      'f/m': look('F/M', 'purple', svg(venus(5.5) + mars(12, 11))),
      'm/m': look('M/M', 'blue', svg(mars(4.8, 12.4) + mars(12.2, 12.4))),
      gen: look('Gen', 'green', svg('<circle cx="10" cy="10" r="5.2"/><circle cx="10" cy="10" r="1" fill="currentColor"/>')),
      multi: MULTI,
      other: look('Other', 'gray', svg('<path d="M5.5 10h.01M10 10h.01M14.5 10h.01" stroke-width="2.6"/>')),
      'no category': look('No category', 'none', DASH),
    } },
    warnings: { name: 'Warnings', sel: '.required-tags .warnings', type: 'tags', known: {
      'no archive warnings apply': look('No warnings', 'none', DASH),
      'creator chose not to use archive warnings': CHOSE,
      'choose not to use archive warnings': CHOSE,
      'graphic depictions of violence': look('Violence', 'red', '!'),
      'major character death': look('Character death', 'red', '!'),
      'rape/non-con': look('Rape/Non-Con', 'red', '!'),
      'underage sex': look('Underage Sex', 'red', '!'),
      underage: look('Underage', 'red', '!'),
    } },
    // An external work has its own icon in the fourth place.
    status: { name: 'Status', sel: '.required-tags .iswip, .required-tags .external-work', type: 'auto', known: {
      'complete work': look('Complete', 'green', CHECK),
      'work in progress': look('In progress', 'red', STOP),
      'complete series': look('Complete series', 'green', CHECK),
      'series in progress': look('Series in progress', 'red', STOP),
      'prompt fulfilled': look('Prompt fulfilled', 'green', CHECK),
      'prompt unfulfilled': look('Prompt unfulfilled', 'red', STOP),
      'external work': look('External work', 'blue',
        svg('<circle cx="10" cy="10" r="5.6"/><path d="M4.4 10h11.2M10 4.4c-3 3.2-3 8 0 11.2M10 4.4c3 3.2 3 8 0 11.2" stroke-width="1.3"/>')),
    } },
  };
  const order = Object.keys(kinds);

  // Use the same checks for highlighting a block and picking any part of it.
  function block(el, card) {
    const box = el.closest('.required-tags');
    return box && card.contains(box) && box.querySelector('.rating') && box.querySelector('.warnings') ? box : null;
  }

  function pick(el, card) {
    if (!block(el, card)) return null;
    return order.map(symbol => ({ name: kinds[symbol].name, sel: kinds[symbol].sel, attr: 'text', type: kinds[symbol].type, regex: '', symbol }));
  }

  const valuesOf = v => (v ? v.tags || [v.raw] : []);
  const known = kind => (Object.hasOwn(kinds, kind) ? kinds[kind].known : {});
  function lookOf(kind, value) {
    const key = String(value).toLowerCase();
    return Object.hasOwn(known(kind), key) ? known(kind)[key] : { label: value, color: 'gray', glyph: '?', unknown: true };
  }

  // One square for all of a work's values, chosen the way AO3 does.
  function square(kind, values, title, esc) {
    const looks = values.map(v => lookOf(kind, v));
    const l = kind === 'category' && looks.length > 1 ? MULTI
      : ['red', 'gray', 'orange'].map(c => looks.length > 1 && looks.find(x => x.color === c)).find(Boolean) || looks[0];
    return `<span class="sq ${l.color}"${title ? ` title="${esc(title)}"` : ''} aria-hidden="true">${l.glyph}</span>`;
  }

  // A table cell: the square, then the short words. The full words are in its tooltip.
  function cell(kind, v, esc) {
    const values = valuesOf(v);
    if (!values.length) return '<td></td>';
    return `<td title="${esc(values.join(', '))}">${square(kind, values, '', esc)}${esc(values.map(x => lookOf(kind, x).label).join(', '))}</td>`;
  }

  // Place in the rating order. Not Rated has none, so it sorts last like a blank.
  function rank(v) {
    if (!v?.raw) return null;
    const i = Object.keys(kinds.rating.known).indexOf(v.raw.toLowerCase());
    return i < 0 ? 4 : i < 4 ? i : null;
  }

  // Known values first in their own order, then new ones by name.
  function sortValues(kind, values) {
    const keys = Object.keys(known(kind));
    const at = v => (keys.indexOf(v.toLowerCase()) + 1 || keys.length + 1);
    return values.sort((a, b) => at(a) - at(b) || a.localeCompare(b));
  }

  // ---------- the filter buttons ----------

  // The buttons keep their choices as ordinary "Is one of" / "Is none of" rules.
  const owns = (rule, col) => rule.col === col && Array.isArray(rule.value) && (rule.op === 'one' || rule.op === 'none');
  const includes = (rule, value) => rule.value.some(v => v.toLowerCase() === value.toLowerCase());

  // 0 = off, 1 = show only, 2 = hide.
  function state(rules, col, value) {
    const rule = rules.find(r => owns(r, col) && includes(r, value));
    return !rule ? 0 : rule.op === 'one' ? 1 : 2;
  }

  function cycle(rules, col, value) {
    const op = ['one', 'none', null][state(rules, col, value)];
    const next = rules.map(r => (owns(r, col) && includes(r, value) ? { ...r, value: r.value.filter(v => v.toLowerCase() !== value.toLowerCase()) } : r));
    const i = next.findIndex(r => owns(r, col) && r.op === op);
    if (op && i >= 0) next[i] = { ...next[i], value: [...next[i].value, value] };
    else if (op) next.push({ col, op, value: [value] });
    return next.filter(r => !owns(r, col) || r.value.length);
  }

  const css = `
    .sq { display:inline-grid; place-items:center; flex:none; width:21px; height:21px; border-radius:4px; background:var(--c); color:#fff;
      font:700 13px/1 var(--ui); box-shadow:inset 0 0 0 1px light-dark(var(--c),${edge('var(--c)')}); }
    .sq svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
    ${Object.entries(colors).map(([name, c]) => `.sq.${name} { --c:${c}; }`).join(' ')}
    td > .sq { margin-right:7px; vertical-align:middle; }
    .sq.multi { --c:${colors.purple}; background:conic-gradient(${colors.blue} 0 25%,${colors.green} 0 50%,${colors.rose} 0 75%,${colors.purple} 0); }
    .sq.none { background:none; color:var(--mut); box-shadow:inset 0 0 0 1px var(--control); }
    .sqs { display:grid; grid-template-columns:21px 21px; grid-auto-rows:21px; gap:2px; flex:none; align-self:flex-start; padding:0; border:0;
      background:none; cursor:pointer; border-radius:5px; }
    .sqs.one { grid-template-columns:21px; }
    .sqs:focus-visible { outline:2px solid var(--acc); outline-offset:2px; }
    .sqwords { font-size:12px; margin-top:4px; color:var(--fg); }
    .sqwords:empty { display:none; }
    .sqrow { display:grid; grid-template-columns:58px 1fr; gap:4px 8px; padding:7px 0; border-bottom:1px solid var(--line); }
    .sqrow b { font-size:12px; line-height:29px; font-weight:650; color:var(--mut); overflow-wrap:anywhere; }
    .sqset { display:flex; flex-wrap:wrap; gap:5px; min-width:0; }
    @container (max-width:370px) { .sqrow { grid-template-columns:1fr; } .sqrow b { line-height:1.4; } }
    .sqb { display:inline-flex; align-items:center; gap:5px; min-height:29px; max-width:100%; padding:3px 7px 3px 4px; font-size:12.5px;
      text-align:left; cursor:pointer; background:var(--bg); border:0; border-radius:7px; box-shadow:inset 0 0 0 1px var(--control); }
    .sqb span:nth-child(2) { min-width:0; overflow-wrap:anywhere; }
    .sqb small { color:var(--mut); font-size:12px; }
    .sqb:hover { background:var(--hover); }
    .sqb:focus-visible { outline:2px solid var(--acc); outline-offset:2px; }
    .sqb.show { background:var(--accsoft); box-shadow:inset 0 0 0 2px var(--acc); }
    .sqb.show small { color:var(--fg); }
    .sqb.hide { box-shadow:inset 0 0 0 2px var(--rose); }
    .sqb.hide span:nth-child(2) { text-decoration:line-through 2px var(--rose); }
  `;

  PS.symbols = { colors, edge, order, block, pick, valuesOf, look: lookOf, square, cell, rank, sortValues, owns, state, cycle, css };
})(window.__PS);
