// Compact results and the filter editor. All catalog strings are escaped before rendering.
(function (PS) {
  const { operators, expression } = PS.filters;
  const labels = Object.assign({}, ...Object.values(operators));
  const css = `
    .resultbar [hidden], .ft:empty { display:none; }
    /* One preview line. Expanded labels can wrap even on the narrowest dock. */
    .tagline { display:flex; align-items:center; gap:5px; margin-top:6px; min-width:0; color:var(--fg); }
    .tagline .tag { display:block; max-width:100%; min-width:0; padding:2px 6px; border-radius:5px;
      background:var(--soft); font-size:12px; line-height:1.45; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .tagline .hit { background:var(--accsoft); color:var(--acc); font-weight:650; }
    .tw tr.row:hover .tagline .tag:not(.hit), .tw tr.row:focus-within .tagline .tag:not(.hit) { background:var(--bg); }
    .entry:has(.tagline) > img { align-self:flex-start; }
    .tagline.expanded { flex-wrap:wrap; }
    .tagline.expanded .tag { white-space:normal; overflow-wrap:anywhere; }
    .tagline .link { flex:none; min-height:24px; padding:0 2px; }
    .tagline .link:hover { text-decoration:underline; }
    .rule .checklist { max-height:164px; overflow-y:auto; }
    .rule .findtag { margin:5px 0 2px; }
    .rule .checkline small { flex:none; }
    .rule .checkline { font-size:12.5px; }
    .rule .tag-count { color:var(--mut); padding:4px; font-size:12px; }
    .rule .checkline[hidden] { display:none; }
    .panel .search input, .panel .rule input:not([type=checkbox]), .panel .rule select, .panel .rule summary,
    .panel .fset input, .panel .fset select, .panel .field input, .panel .end select, .panel .resultbar select {
      border:1px solid var(--control); }
    .panel .search input:focus, .panel .rule input:focus, .panel .rule select:focus, .panel .rule summary:focus-visible,
    .panel .fset input:focus, .panel .fset select:focus, .panel .field input:focus { border-color:var(--acc); }
    .bar .list-actions { display:flex; align-items:center; gap:6px; width:100%; }
    .list-actions .tb { font-size:12px; padding:0 7px; height:29px; gap:4px; }
    .list-actions .view { margin-left:auto; }
    .bar [data-act=filters][aria-expanded=true] { background:var(--fg); color:var(--bg); }
    .bar [data-act=filters][aria-expanded=true] .i { color:inherit; }
    .bar [data-act=filters][aria-expanded=true] .badge { background:light-dark(transparent,var(--bg)); color:light-dark(var(--bg),var(--fg)); box-shadow:inset 0 0 0 1px currentColor; }
    .builder, .chips { overflow:auto; max-height:45%; flex:none; }
    /* Only the filters scroll: Add filter and its neighbors (.end) stay in view, and a focused row stops above them. */
    .builder { --box:color-mix(in srgb,var(--soft) 55%,var(--bg)); background:var(--box); padding:10px 12px 0; border-block:1px solid var(--line);
      scroll-padding-bottom:48px; }
    .builder .line, .resultbar, .modes, .checkline { display:flex; gap:6px; align-items:center; }
    .modes { padding:3px; border-radius:8px; gap:0; background:var(--hover); }
    .modes button { border:0; cursor:pointer; color:var(--mut); background:none; font-size:12px; padding:5px 9px; font-weight:600; border-radius:6px; }
    .modes button[aria-pressed=true] { background:var(--bg); color:var(--fg); box-shadow:0 0 0 1px var(--control); }
    .modes button:hover, .modes button:focus-visible { color:var(--fg); }
    .rule { display:grid; align-items:center; grid-template-columns:1fr 1.13fr 1fr 25px; gap:5px; margin:8px 0 0; }
    .formula-btn { display:inline-flex; align-items:center; vertical-align:middle; gap:4px; background:transparent;
      padding:3px; min-height:26px; max-width:100%; border:0; border-radius:6px; cursor:pointer; font:inherit; color:var(--acc); }
    .formula-btn .i { flex:none; }
    .formula-btn:hover, .formula-btn[aria-expanded=true] { background:var(--accsoft); }
    .formula-btn:focus-visible { outline:2px solid var(--acc); outline-offset:1px; }
    .rule.formula .formula-btn { grid-row:2; grid-column:3; justify-content:center; }
    .formula-info { display:flex; align-items:flex-start; gap:6px; margin:2px 12px 6px; padding:8px 10px;
      background:var(--soft); border:1px solid var(--line); border-radius:9px; font-size:12px; }
    .formula-info[hidden] { display:none; }
    .formula-info div { min-width:0; flex:1; overflow-wrap:anywhere; }
    .formula-info code { display:block; font:13px/1.5 var(--mono); margin-top:3px; max-height:6em; overflow:auto; user-select:text; }
    .formula-info .ib { width:26px; height:26px; }
    .rule.formula { grid-template-columns:1fr 1fr 25px; }
    .rule.formula [data-role=rulefield] { grid-column:1 / 3; }
    .rule.formula .ib { grid-column:3; grid-row:1; }
    .rule.formula input { grid-column-end:3; }
    .rule.formula.raw input { grid-column:1 / 3; }
    .rule.raw:not(.formula) { grid-template-columns:1fr 2.13fr 25px; }
    .rule .ib { width:25px; height:30px; }
    .rule input, .rule select, .rule summary { min-width:0; width:100%; border:1px solid var(--control); background:var(--bg);
      border-radius:7px; height:33px; padding:0 5px; font-size:12.5px; font-weight:550; }
    .rule summary { display:flex; align-items:center; gap:5px; cursor:pointer; height:auto; min-height:33px; padding:6px; }
    .rule summary span { min-width:0; overflow-wrap:anywhere; white-space:normal; flex:1; }
    .rule.raw input { font:12px var(--mono); padding:0 8px; }
    .rule select, .builder select, .resultbar select { cursor:pointer; }
    .rule input:focus, .rule select:focus { border-color:var(--acc); }
    .rule:has(details) { grid-template-columns:1fr 1.13fr 25px; }
    .rule details { min-width:0; grid-column:1 / -1; grid-row:2; }
    .rule details + button { grid-column:3; grid-row:1; }
    .checkline { padding:4px 6px; cursor:pointer; overflow-wrap:anywhere; }
    .checkline:hover { background:var(--hover); }
    .checkline input { width:16px; height:16px; accent-color:var(--acc); flex:none; }
    .checkline small { color:var(--mut); margin-left:auto; }
    .rule-error, .search-error { color:var(--rose); font-size:12px; }
    .search-error { flex:0 0 100%; }
    .search-error:empty { margin-bottom:-6px; }
    .builder .end { position:sticky; bottom:0; z-index:1; margin:8px -12px 0; padding:4px 12px; background:var(--box); border-top:1px solid var(--line); }
    .sqrow:has(+ .end) { border-bottom:0; }
    .builder .end select { margin-left:auto; }
    .builder .end select, .resultbar select { background:var(--bg); color:var(--mut); border-radius:6px; padding:4px; font-size:12px; font-weight:600; }
    .builder .example { font-size:12px; color:var(--mut); margin-top:8px; }
    .chip:has(.edit:hover) { background:var(--bg); box-shadow:inset 0 0 0 1px var(--acc); }
    .chip button.edit { background:none; height:auto; padding:4px 0; min-width:0; flex:1; display:block; width:auto; white-space:normal; overflow-wrap:anywhere; text-align:left; border-radius:5px; color:var(--fg); }
    .chip.bad .edit { color:var(--rose); }
    .resultbar { padding:5px 12px; font-size:12.5px; font-weight:650; }
    .builder .end { flex-wrap:wrap; }
    .resultbar [data-role=count] { min-width:52px; overflow-wrap:anywhere; }
    .resultbar .link, .builder .end .link { display:inline-flex; align-items:center; gap:4px; min-height:30px; white-space:nowrap; }
    .resultbar .link { margin-right:auto; font-size:12px; }
    .resultbar select { min-width:0; max-width:32%; text-overflow:ellipsis; }
    .resultbar .ib { height:27px; width:27px; }
    .tw.compact table { table-layout:fixed; }
    .tw.compact td { padding:10px 10px 10px 15px; max-width:none; white-space:normal; }
    .entry { display:flex; gap:10px; align-items:center; }
    .entry .copy { min-width:0; flex:1; overflow-wrap:anywhere; }
    .entry strong { font:600 14px/1.35 var(--display); letter-spacing:-.015em; }
    .entry .details { color:var(--mut); font-size:12px; margin-top:4px; }
    .entry .details span + span::before { content:' · '; color:var(--mut); }
    .entry .score { align-self:flex-start; font-weight:650; font-variant-numeric:tabular-nums; max-width:26%; overflow-wrap:anywhere; }
    .entry .score .i { display:inline; width:13px; height:13px; fill:var(--acc); stroke:none; vertical-align:-1px; }
    .entry .rm { align-self:flex-start; flex:none; margin-left:-5px; }
    .tw .nohits { text-align:center; padding:20px 12px; color:var(--mut); }
    .nohits strong { color:var(--fg); display:block; margin-bottom:4px; }
    .nohits button { margin:8px 6px 0; }
    .tw .sortname { background:none; border:0; padding:0; cursor:pointer; }
    .panel:has(.resultbar) { container-type:inline-size; overflow-y:auto; }
    .panel:has(.resultbar) > :not(.tw) { flex-shrink:0; }
    .panel:has(.resultbar) .tw { min-height:68px; }
    @container (max-width:370px) {
      .list-actions .tb .k { display:none; }
      .resultbar { gap:3px; }
      .rule { gap:3px; }
      .rule input, .rule select { font-size:12px; padding:0 2px; }
      .entry { gap:6px; }
      .builder .end { gap:4px 12px; }
      .builder .end .link { font-size:12px; }
      .builder .end [data-act=quickcalc] .i { display:none; }
    }
  `;

  function create(esc, icon) {
    const options = (entries, selected) => Object.entries(entries).map(([value, label]) =>
      `<option value="${esc(value)}"${selected === value ? ' selected' : ''}>${esc(label)}</option>`).join('');
    const names = d => Object.keys(d.kinds).filter(name => d.kinds[name] !== 'image');
    const SQUARES = '\0squares'; // in a row's set of opened columns: the words of its squares (no column has this name)
    // Columns a filter row offers. AO3's squares have their own buttons, except when writing expressions.
    const ruleCols = (d, advanced) => names(d).filter(c => advanced || !d.symbols.some(f => f.name === c));

    // A row of buttons per square column: one for every value in the list or in a filter.
    function squareRows(S, d) {
      return d.symbols.map(f => {
        const counts = new Map();
        for (const row of d.rows) for (const v of PS.symbols.valuesOf(row.vals[f.name])) counts.set(v, (counts.get(v) || 0) + 1);
        const seen = new Set(Array.from(counts.keys(), v => v.toLowerCase()));
        for (const rule of S.rules) if (PS.symbols.owns(rule, f.name)) for (const v of rule.value) if (!seen.has(v.toLowerCase())) counts.set(v, 0);
        if (!counts.size) return '';
        return `<div class="sqrow" role="group" aria-label="${esc(f.name)}"><b>${esc(f.name)}</b><div class="sqset">` +
          PS.symbols.sortValues(f.symbol, [...counts.keys()]).map(v => {
            const on = PS.symbols.state(S.rules, f.name, v);
            const { label } = PS.symbols.look(f.symbol, v);
            const n = counts.get(v);
            return `<button class="sqb ${['', 'show', 'hide'][on]}" data-act="square" data-col="${esc(f.name)}" data-value="${esc(v)}"
              title="${esc(v)}: ${['click to show only this', 'showing only this. Click to hide it', 'hidden. Click to clear'][on]}"
              aria-label="${esc(v)}, ${n} item${n === 1 ? '' : 's'}${['', ', showing only', ', hidden'][on]}">${PS.symbols.square(f.symbol, [v], '', esc)}<span>${esc(label)}</span><small>${n}</small></button>`;
          }).join('') + '</div></div>';
      }).join('');
    }

    // Count distinct labels only when opening the editor, never per result or keystroke.
    function choices(d, col) {
      const counts = new Map();
      const tags = d.kinds[col] === 'tags';
      const spelling = new Map();
      for (const row of d.rows) {
        const v = row.vals[col];
        if (!v?.raw) continue;
        for (const s of v.tags || [v.raw]) {
          const key = s.toLowerCase();
          if (!spelling.has(key)) spelling.set(key, s);
          const label = spelling.get(key);
          counts.set(label, (counts.get(label) || 0) + 1);
        }
        if (!tags && counts.size > 16) return null;
      }
      return tags || (counts.size && counts.size < d.rows.length) ? counts : null;
    }

    // Keep the DOM bounded for catalogs with thousands of distinct tags. The search
    // runs against the entire index, including choices outside the current slice.
    function checklist(rule, i, d, query = '', limit = 60) {
      const all = d.choices.get(rule.col);
      const selected = new Set(rule.value.map(s => s.toLowerCase()));
      const needle = query.trim().toLowerCase();
      let count = 0;
      let html = '';
      for (const [s, n] of all) {
        const key = s.toLowerCase();
        if (!key.includes(needle)) continue;
        if (++count > limit) continue;
        html += `<label class="checkline"><input type="checkbox" data-role="choice" data-i="${i}"
          value="${esc(s)}" ${selected.has(key) ? 'checked' : ''}>${esc(s)}<small>${n}</small></label>`;
      }
      if (!count) return '<div class="tag-count" role="status">No matching values</div>';
      if (count > limit) html += `<button class="link" data-act="more-choices" data-i="${i}" data-limit="${limit + 60}">Show more (${count - limit} left)</button>`;
      return html;
    }

    function fresh(d, col) {
      const kind = d.kinds[col];
      if (kind === 'tags' || (kind === 'text' && choices(d, col))) return { col, op: 'one', value: [] };
      return { col, op: Object.keys(operators[kind])[0], value: '' };
    }

    function formulaButton(f, label = '') {
      const hint = f.name + ' = ' + f.formula;
      return `<button class="formula-btn" data-act="inspect" data-col="${esc(f.name)}" title="${esc(hint)}"
        aria-controls="formula-info" aria-expanded="false" aria-label="${esc((label ? label + '. ' : '') + 'Show formula for ' + f.name)}">${icon('calc')}${esc(label)}</button>`;
    }

    function ruleRow(rule, i, d, advanced) {
      const { col, op, value } = rule;
      const kind = d.kinds[col];
      const valid = kind && kind !== 'image';
      const raw = advanced || !valid || op === 'raw';
      const select = (role, label, entries, selected) =>
        `<select data-role="${role}" data-i="${i}" aria-label="${esc(label)}">${options(entries, selected)}</select>`;
      const cols = ruleCols(d, advanced);
      if (!cols.includes(col)) cols.unshift(col);
      const choicesFor = list => options(Object.fromEntries(list.map(c => [c, c])), col);
      const calculated = cols.filter(c => d.calculated.has(c));
      const calc = d.calculated.get(col);
      const hint = calc ? ' title="' + esc(col + ' = ' + calc.formula) + '"' : '';
      const field = '<select data-role="rulefield" data-i="' + i + '" aria-label="Field ' + (i + 1) + '"' + hint + '>' +
        choicesFor(cols.filter(c => !d.calculated.has(c))) +
        (calculated.length ? '<optgroup label="Calculated fields">' + choicesFor(calculated) + '</optgroup>' : '') + '</select>';
      const multi = Array.isArray(value);
      if (!d.choices.has(col)) d.choices.set(col, choices(d, col));
      const counts = d.choices.get(col);
      const ops = { ...(counts || multi ? operators.choices : {}), ...operators[kind], raw: 'Expression' };
      const comparison = advanced || !valid ? '' : select('ruleop', col + ' comparison', ops, op);
      const desc = `aria-describedby="error${i}" aria-label="${esc(col)} ${raw ? 'expression' : 'value'}"`;
      let control;
      if (!raw && multi) {
        const all = new Map(counts || []);
        const known = new Set(Array.from(all.keys(), s => s.toLowerCase()));
        for (const s of value) if (!known.has(s.toLowerCase())) all.set(s, 0);
        const selected = new Set(value.map(s => s.toLowerCase()));
        d.choices.set(col, new Map([...all].sort(([a, n], [b, m]) =>
          Number(selected.has(b.toLowerCase())) - Number(selected.has(a.toLowerCase())) || m - n || a.localeCompare(b))));
        const find = kind === 'tags' || all.size > 8
          ? `<input class="findtag" type="search" data-role="findtag" data-i="${i}" aria-label="Search ${esc(col)}" placeholder="Search ${esc(col)}">` : '';
        control = `<details><summary ${desc}><span>${esc(choiceLabel(value))}</span>${icon('chev')}</summary>
          ${find}<div class="checklist">${checklist(rule, i, d)}</div></details>`;
      } else {
        const hint = raw ? ({ number: '>4.5', date: '<7d', text: '!word', tags: 'Fantasy' }[kind] || '') :
          op === 'range' ? '10..50' : kind === 'date' ? (['after','before'].includes(op) ? 'YYYY-MM-DD' : '7') : 'Value';
        control = `<input data-role="cf" data-i="${i}" data-col="${esc(col)}" ${desc} spellcheck="false" autocomplete="off"
          placeholder="${hint}" value="${esc(raw ? expression(rule) : value)}">`;
      }
      return `<div class="rule${calc ? ' formula' : ''}${comparison ? '' : ' raw'}">${field}${comparison}${control}
        ${calc ? formulaButton(calc) : ''}
        <button class="ib" data-act="remove-rule" data-i="${i}" aria-label="Remove ${esc(col)} filter">${icon('close')}</button></div>
        <div class="rule-error" role="status" id="error${i}"></div>`;
    }

    const choiceLabel = values => values.length > 2 ? values.length + ' selected' : values.join(', ') || 'Choose';
    const calcButton = '<button class="link" data-act="quickcalc" title="Add a field using a formula">' +
      icon('calc') + 'Calculated field</button>';

    function editor(S, d) {
      if (!S.showFilters) return '';
      d.choices = new Map();
      return `<div class="builder">
        <div class="line"><div class="modes">
          <button data-act="guided" aria-pressed="${!S.advanced}">Guided</button>
          <button data-act="advanced" aria-pressed="${S.advanced}">Expressions</button></div>
          <span class="sp"></span><button class="link" data-act="clearf">Clear all</button></div>
        ${S.advanced ? '' : squareRows(S, d)}
        ${S.rules.map((rule, i) => !S.advanced && d.symbols.some(f => PS.symbols.owns(rule, f.name)) ? '' : ruleRow(rule, i, d, S.advanced)).join('')}
        ${S.advanced ? '<div class="example">Numbers &gt;4.5 · Dates &lt;7d · Text !word · <button class="link" data-act="guide">Guide</button></div>' : ''}
        <div class="line end"><button class="link" data-act="add-rule" ${ruleCols(d, S.advanced).length ? '' : 'disabled'}>${icon('plus')}Add filter</button>
          ${calcButton}<select aria-label="Combine filters" data-role="match">
          ${options({all:'Match all', any:'Match any'}, S.any ? 'any' : 'all')}</select></div></div>`;
    }

    function chips(S, d) {
      const chips = [];
      if (!S.showFilters) S.rules.forEach((rule, i) => {
        const { col, op, value } = rule;
        const error = S.errors[i];
        if (!error && !expression(rule).trim()) return;
        const comparison = (d.kinds[col] === 'tags' && operators.tags[op]) || labels[op];
        const text = op === 'raw' ? value : comparison.toLowerCase() + ' ' + (Array.isArray(value) ? value.join(', ') : value);
        const label = col + (error ? ' skipped' : ' ' + text);
        chips.push(`<span class="chip${error ? ' bad' : ''}"><button class="edit" data-act="edit-rule" data-i="${i}" title="${esc(error || label)}">${esc(label)}</button>
          <button data-act="remove-rule" data-i="${i}" aria-label="Remove ${esc(col)} filter">${icon('close')}</button></span>`);
      });
      if (!chips.length) return '';
      return (S.any && chips.length > 1 ? '<span>Match any</span>' : '') + chips.join('') + '<button class="link" data-act="clearf">Clear all</button>';
    }

    function resultsBar(d, filtersOpen) {
      const cols = names(d);
      return `<div class="resultbar"><span role="status" class="sp" data-role="count"></span>${filtersOpen ? "" : calcButton}
        <select data-role="sort" aria-label="Sort by"><option value="">Unsorted</option>
        ${cols.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
        <button class="ib" data-act="direction"></button></div>`;
    }

    function tagLine(tags, name, matcher, expanded) {
      // A collapsed row needs only two matches and up to two fallback labels.
      const matches = [], others = [];
      for (const tag of tags) {
        if (matcher.highlights(name, tag)) matches.push(tag);
        else if (expanded || others.length < 2) others.push(tag);
        if (!expanded && matches.length === 2) break;
      }
      const shown = expanded ? matches.concat(others) : matches.concat(others).slice(0, 2);
      const extra = tags.length - shown.length;
      const button = expanded ? 'Show less' : extra ? '+' + extra + ' more' : 'Show all';
      const toggle = expanded || extra || shown.some(s => s.length > 12);
      return `<div class="tagline${expanded ? ' expanded' : ''}" role="group" aria-label="${esc(name)}">` +
        shown.map((s, i) => `<span class="tag${i < matches.length ? ' hit' : ''}" title="${esc(s)}">${esc(s)}</span>`).join('') +
        (toggle ? `<button class="link" data-act="tags" data-col="${esc(name)}" aria-expanded="${expanded}"
          aria-label="${expanded ? 'Collapse' : 'Show all'} ${tags.length} ${esc(name)}">${button}</button>` : '') + '</div>';
    }

    // Resolve roles once per render. Unfamiliar schemas keep their field names and all values.
    function compactRow(cols, kinds, matcher) {
      const squares = PS.symbols.order.map(s => cols.find(f => f.symbol === s)).filter(Boolean);
      const plain = cols.filter(f => !squares.includes(f));
      const text = plain.filter(f => f.attr !== 'src' && kinds[f.name] !== 'tags');
      const tagFields = plain.filter(f => kinds[f.name] === 'tags');
      const title = text.find(f => f.key) || text.find(f => f.formula == null && /^(title|name)$/i.test(f.name)) || text.find(f => f.formula == null);
      const rating = text.find(f => f !== title && /^(average )?rating$/i.test(f.name));
      const rest = text.filter(f => f !== title && f !== rating);
      const images = cols.filter(f => f.attr === 'src');
      return (vals, remove, expanded) => {
        const show = f => f && (vals[f.name]?.display ?? vals[f.name]?.raw);
        const covers = images.map(f => vals[f.name]?.src ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(vals[f.name].src)}" alt="${esc(f.name)}">` : '').join('');
        const meta = rest.map(f => {
          const v = show(f);
          if (v == null || v === '') return '';
          const name = f.name.toLowerCase();
          const text = String(v);
          let label = text;
          if (name === 'updated') label = text.replace(/^updated\s+/i, '');
          else if (!['status', 'author', 'rating count', 'review count', 'edition count'].includes(name) && !text.toLowerCase().includes(name) &&
            !(name === 'chapters' && /^ch\.?\s*\d/i.test(text))) label = f.name + ' ' + text;
          if (f.formula != null) return `<span>${formulaButton(f, label)}</span>`;
          return `<span title="${esc(f.name)}">${esc(label)}</span>`;
        }).join('');
        const tags = tagFields.map(f => vals[f.name]?.tags?.length
          ? tagLine(vals[f.name].tags, f.name, matcher, expanded?.has(f.name) || false) : '').join('');
        const score = show(rating);
        const words = squares.flatMap(f => PS.symbols.valuesOf(vals[f.name])).join(' · ');
        const open = expanded?.has(SQUARES) || false;
        const block = words && `<button class="sqs${squares.length === 1 ? ' one' : ''}" data-act="squares" aria-expanded="${open}" aria-label="${esc(words)}">` +
          squares.map(f => {
            const values = PS.symbols.valuesOf(vals[f.name]);
            return values.length ? PS.symbols.square(f.symbol, values, f.name + ': ' + values.join(', '), esc) : '<span></span>';
          }).join('') + '</button>';
        return `<td><div class="entry">${covers}${block}<div class="copy"><strong>${esc(show(title) || 'Untitled')}</strong>
          ${meta ? `<div class="details">${meta}</div>` : ''}${words && `<div class="sqwords">${open ? esc(words) : ''}</div>`}${tags}</div>
          ${score && rating.formula != null ? formulaButton(rating, '★ ' + score) : score ? `<span class="score" title="Rating">${icon('star')} ${esc(String(score).replace(/^★\s*/, ''))}</span>` : ''}${remove}</div></td>`;
      };
    }
    return { SQUARES, formulaButton, editor, fresh, names, ruleCols, choiceLabel, checklist, chips, resultsBar, compactRow, tagLine };
  }
  PS.list = { create, css };
})(window.__PS);
