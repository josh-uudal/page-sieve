// The floating panel: tracker list (sortable, filterable table), the new/edit tracker wizard,
// and the editor. The guide is its own page (guide.html). Lives in a shadow root so the site's CSS can't reach it.
(function (PS) {
  const S = {
    built: false,
    open: false,
    collapsed: false,
    notice: false, // showing the data notice: the user hasn't agreed yet
    view: 'list', // 'list' | 'wizard'
    recipeId: null,
    items: {},
    sort: { col: null, dir: 0 },
    filter: '', // top box: all columns
    expanded: new Map(), // item key -> expanded tag columns
    rules: [], // ordered { col, op, value } filters
    any: false,
    advanced: false,
    table: false,
    filtersFor: null, // recipe id the filters above belong to
    errors: {}, // { [rule index | '*']: message } from the last filter compile
    pageMode: 'off', // apply filters to the site's own cards: 'off' | 'dim' | 'hide' (per tracker)
    pageResult: null, // { hidden, total } from the last time cards were hidden/dimmed
    removedKeys: new Set(), // items removed with × — hidden on the page too when pageMode is on
    pop: null, // open popover: 'view' | 'more' | 'page' | 'turn'
    turnPages: 10, // the Turn pages number box (the last number used is kept as ui.turnPages)
    turnMem: null, // where this search stopped last time, when Continue is offered: { lastPage, ... }
    layout: 'float', // 'float' | 'dock'
    dockWidth: 400,
    dockPush: true, // docked: shrink the page instead of covering it (per site)
    pos: null, // floating spot { x, y }
    floatSize: null, // floating size { w, h }
    showFilters: false, // the filter editor is expanded
    tmenu: false, // the tracker switcher is open
    counts: {}, // { [recipe id]: item count } for the tracker switcher
    // { id, card, cards, fields: [{ name, sel, attr, type, regex, key }], name, pattern, picking, open: Set<field> }
    wiz: null,
  };
  let host, root, panel, pill;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const esc = s =>
    String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  const STYLE = `
    :host { --mono: ui-monospace, "Cascadia Mono", SFMono-Regular, Consolas, monospace;
      --ui: "PS Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --display: "PS Display", Georgia, "Times New Roman", serif; }
    /* color-scheme set below, not on :host: the host's inline all:initial would override it there. */
    .panel, .pill { color-scheme: var(--scheme); }
    * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--control) transparent; }
    button, input, select { font: inherit; color: inherit; letter-spacing: inherit; }
    :focus { outline: none; }
    /* Selected text: the browser default is a faint grey in the dark theme (and when the window isn't focused). */
    ::selection { background: var(--fill); color: var(--fillfg); }
    :focus-visible { outline: 2px solid var(--acc); outline-offset: 1px; }
    .i { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5;
      stroke-linecap: round; stroke-linejoin: round; display: block; }

    .panel { position: relative; width: 440px; height: 540px; min-width: 320px; min-height: 200px;
      max-width: 96vw; max-height: 92vh; resize: both; overflow: hidden; display: flex; flex-direction: column;
      background: var(--bg); color: var(--fg); border-radius: 14px; box-shadow: var(--shadow);
      font: 13px/1.45 var(--ui); -webkit-font-smoothing: antialiased; }

    /* header */
    .hd { display: flex; align-items: flex-start; gap: 2px; min-height: 52px; padding: 10px 10px 10px 16px;
      cursor: grab; user-select: none; }
    .hd:active { cursor: grabbing; }
    .hd > .ttl, .hd > .btn.ghost { align-self: center; }
    .who { min-width: 0; flex: 1; display: flex; flex-direction: column; align-items: flex-start; }
    .ttl { font: 650 15px/1.3 var(--display); letter-spacing: -.01em; white-space: nowrap; overflow: hidden;
      text-overflow: ellipsis; }
    .sp { flex: 1; }
    .ib { display: inline-grid; place-items: center; border: 0; background: none; width: 32px; height: 32px;
      border-radius: 8px; cursor: pointer; color: var(--mut); flex: none; padding: 0; transition: background .12s, color .12s; }
    .ib:hover { background: var(--hover); color: var(--fg); }
    .ib.on { color: var(--acc); }
    .ib.on:hover, .ib[aria-expanded=true] { background: var(--accsoft); color: var(--acc); }
    .ib[aria-expanded=true], .tsel[aria-expanded=true] { box-shadow: inset 0 0 0 1px var(--control); }
    .tsel { display: flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; margin-left: -6px;
      padding: 2px 6px; border: 0; border-radius: 7px; background: none; cursor: pointer;
      font: 650 15px/1.3 var(--display); letter-spacing: -.01em; transition: background .12s; }
    .tsel:hover, .tsel[aria-expanded=true] { background: var(--hover); }
    .tsel span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tsel .i { color: var(--mut); transition: transform .15s; }
    .tsel[aria-expanded=true] .i { transform: rotate(180deg); }
    .live { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; margin-top: 2px; color: var(--mut);
      font-size: 12.5px; font-variant-numeric: tabular-nums; cursor: default; }
    .live .new { color: var(--ok); font-weight: 600; }
    .live .warn { color: var(--acc); font-weight: 600; }
    .live code { font-size: 12px; }
    .live .link { text-decoration: underline; text-underline-offset: 2px; }
    .dot { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; padding: 2px 4px;
      margin-left: -4px; border-radius: 6px; cursor: pointer; color: var(--fg); font-weight: 600; font-size: 12.5px; }
    .dot:hover { background: var(--hover); }
    .dot::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--acc);
      box-shadow: 0 0 0 3px var(--accsoft); }
    .dot.paused { color: var(--mut); }
    .dot.paused::before { background: none; box-shadow: inset 0 0 0 1.5px var(--mut); }
    /* turning pages: the run's line takes the Collecting line's place */
    .live b { color: var(--fg); font-weight: 600; }
    .live .go { color: var(--acc); }
    .live .btn.sm { height: 26px; padding: 0 10px; margin: 2px 0; }

    /* tracker switcher */
    .tmenu { position: absolute; left: 8px; top: 46px; z-index: 3; display: flex; flex-direction: column;
      width: min(320px, calc(100% - 16px)); max-height: calc(100% - 56px); overflow: auto; padding: 6px;
      background: var(--bg); border-radius: 12px; box-shadow: var(--shadow); }
    .tmenu[hidden] { display: none; }
    .tmenu hr { border: 0; border-top: 1px solid var(--line); margin: 6px -6px; }
    .topt { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 1px 8px; align-items: center;
      width: 100%; padding: 7px 10px 7px 8px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
    .topt:hover, .topt:focus-visible { background: var(--soft); outline: none; }
    .topt .i { width: 14px; height: 14px; color: var(--acc); stroke-width: 2; }
    .topt .nm { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .topt.cur .nm { color: var(--acc); }
    .topt .sub { grid-column: 2 / 4; color: var(--mut); font-size: 12px; overflow: hidden; text-overflow: ellipsis;
      white-space: nowrap; font-variant-numeric: tabular-nums; }
    .topt .here { font-size: 12px; font-weight: 600; color: var(--ok); }
    .topt.new .nm { color: var(--acc); font-weight: 600; }

    /* popovers: view, ⋯, on page */
    .pop { position: absolute; right: 10px; top: 46px; z-index: 3; display: flex; flex-direction: column; min-width: 212px;
      max-height: calc(100% - 56px); overflow: auto; padding: 6px; background: var(--bg); border-radius: 12px;
      box-shadow: var(--shadow); }
    .pop[hidden] { display: none; }
    .pop .h { padding: 4px 10px 6px; font-size: 12px; font-weight: 650; color: var(--mut); }
    .pop button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 10px; border: 0; border-radius: 8px;
      background: none; text-align: left; cursor: pointer; }
    .pop button:hover, .pop button:focus-visible { background: var(--soft); outline: none; }
    .pop button > .i { color: var(--mut); }
    .pop button.cur { color: var(--acc); font-weight: 650; }
    .pop button.cur .i { color: var(--acc); }
    .pop small { margin-left: auto; color: var(--mut); font-size: 12px; font-variant-numeric: tabular-nums; }
    .pop hr { border: 0; border-top: 1px solid var(--line); margin: 6px -6px; }
    .pop button[hidden] { display: none; }
    /* View popover: Auto / Light / Dark, and a swatch per theme (its background and accent) */
    .pop .seg { display: flex; margin: 0 4px 6px; padding: 3px; border-radius: 9px; background: var(--hover); }
    .pop .seg button { flex: 1; justify-content: center; min-height: 32px; padding: 0; border-radius: 7px; color: var(--mut); font-weight: 600; }
    .pop .seg button:hover { background: none; color: var(--fg); }
    .pop .seg [aria-checked=true] { background: var(--bg); color: var(--fg); box-shadow: 0 0 0 1px var(--control); }
    .pop .looks { display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px; }
    .pop .looks button { flex-direction: column; gap: 5px; padding: 7px 0 5px; font-size: 12px; }
    .looks i { width: 30px; height: 30px; border-radius: 8px; box-shadow: 0 0 0 1px var(--control); }
    .looks [aria-checked=true] { color: var(--acc); font-weight: 700; }
    .looks [aria-checked=true] i { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--acc); }
    .pop .seg button:focus-visible, .pop .looks button:focus-visible { outline: 2px solid var(--acc); outline-offset: -1px; }
    /* Turn pages popover: number box + Start, or Continue / Start here instead */
    .pop[data-pop=turn] { width: min(272px, calc(100% - 20px)); }
    .tp { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 2px 4px 4px; }
    .tp label { display: inline-flex; align-items: center; gap: 8px; color: var(--mut); }
    .tp input { width: 64px; height: 32px; padding: 0 6px 0 10px; border: 1px solid var(--control); border-radius: 8px;
      background: var(--soft); color: var(--fg); font-weight: 600; font-variant-numeric: tabular-nums;
      transition: background .12s, border-color .12s; }
    .tp input:hover { background: var(--hover); }
    .tp input:focus { background: var(--bg); border-color: var(--acc); }
    .pop .tp .btn { width: auto; height: 32px; padding: 0 14px; justify-content: center; background: var(--soft); }
    .pop .tp .btn:hover { background: var(--hover); }
    .pop .tp .btn.primary, .pop .tp .btn.primary:hover { background: var(--fill); }
    .pop .tp .btn:focus-visible { outline: 2px solid var(--acc); outline-offset: 1px; }
    .tp .end { margin-left: auto; }
    .tp .wide { flex: 1 0 100%; }
    .tp .prog { padding-left: 4px; color: var(--mut); font-variant-numeric: tabular-nums; }
    .tp .prog .new { color: var(--ok); font-weight: 600; }
    .pop .tnote { margin: 0; padding: 2px 8px 6px; color: var(--mut); font-size: 12px; max-width: 34ch; }
    .danger, .danger .i { color: var(--rose) !important; }

    /* toolbar */
    .bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 0 12px 10px; }
    .search { position: relative; flex: 1 1 140px; min-width: 0; display: flex; align-items: center; }
    .search .i { position: absolute; left: 10px; color: var(--mut); pointer-events: none; }
    .search input { width: 100%; height: 34px; padding: 0 10px 0 32px; border: 1px solid transparent; border-radius: 9px;
      background: var(--soft); transition: background .12s, border-color .12s; }
    .search input:hover { background: var(--hover); }
    .search input:focus { background: var(--bg); border-color: var(--acc); }
    .search input:not(:placeholder-shown):not(:focus) { background: var(--accsoft); }
    input::placeholder { color: var(--mut); opacity: 1; }
    .tb { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 0; border-radius: 9px;
      background: var(--soft); cursor: pointer; font-weight: 600; font-size: 12.5px; white-space: nowrap; flex: none;
      box-shadow: inset 0 0 0 1px var(--control);
      transition: background .12s, color .12s; }
    .tb:hover { background: var(--hover); }
    .tb .i { color: var(--mut); }
    .tb .k { color: var(--mut); font-weight: 500; }
    .tb[aria-pressed=true], .tb.on { background: var(--accsoft); color: var(--acc); box-shadow: inset 0 0 0 1px var(--acc); }
    .tb[aria-pressed=true] .i, .tb.on .i { color: var(--acc); }
    .tb:disabled { opacity: .45; cursor: default; }
    .tb:disabled:hover { background: var(--soft); }
    .badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; background: var(--num); color: var(--numfg); box-shadow: inset 0 0 0 1px var(--acc);
      font-size: 12px; font-weight: 700; display: inline-grid; place-items: center; font-variant-numeric: tabular-nums; }
    .badge[hidden] { display: none; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 0 12px 10px; }
    .chips[hidden] { display: none; }
    .chip { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-height: 26px; padding: 0 3px 0 10px;
      border-radius: 99px; background: var(--accsoft); box-shadow: inset 0 0 0 1px var(--control); font-size: 12px; font-weight: 550; }
    .chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chip b { color: var(--acc); font-weight: 700; font-variant-numeric: tabular-nums; }
    .chip.bad b { color: var(--rose); }
    .chip button { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%;
      background: none; color: var(--mut); cursor: pointer; flex: none; }
    .chip button:hover { background: var(--bg); color: var(--fg); }
    .chip button .i { width: 12px; height: 12px; stroke-width: 2; }

    ${PS.symbols.css}
    ${PS.list.css}
    /* table */
    .tw { flex: 1; overflow: auto; border-top: 1px solid var(--line); }
    .tw table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .tw thead { position: sticky; top: 0; z-index: 2; background: var(--bg); }
    .tw th { text-align: left; font-weight: 600; padding: 9px 8px 8px; white-space: nowrap; user-select: none;
      color: var(--mut); font-size: 12px; }
    .tw tr.names th { box-shadow: inset 0 -1px var(--line); }
    .tw th:first-child, .tw td:first-child { padding-left: 16px; }
    .tw th.num { text-align: right; }
    .tw th[data-sort] { cursor: pointer; transition: color .12s; }
    .tw th[data-sort]:hover, .tw th.sorted { color: var(--fg); }
    .tw th .arr { display: inline-block; vertical-align: -2px; margin-left: 3px; color: var(--acc); }
    .tw th .arr .i { width: 13px; height: 13px; stroke-width: 2; }
    /* column widths: drag the edge of a column's name (double-click it to go back to the automatic width) */
    .tw tr.names th { position: relative; }
    .cg { position: absolute; right: -4px; top: 0; bottom: 0; width: 8px; z-index: 1; cursor: col-resize; touch-action: none; }
    .cg::after { content: ""; position: absolute; left: 3px; top: 25%; bottom: 25%; width: 2px; border-radius: 1px;
      background: var(--control); opacity: 0; transition: opacity .12s, background .12s; }
    .tw tr.names th:hover .cg::after { opacity: 1; }
    .cg:hover::after, .cg:focus-visible::after, .cg.on::after { opacity: 1; background: var(--acc); }
    .cg:focus-visible { outline: none; }
    input.bad, .search input.bad { border-color: var(--rose) !important; color: var(--rose) !important; }
    .tw th.x, .tw td.x { width: 40px; padding: 0 8px 0 2px; }
    .tw td { height: 52px; padding: 6px 8px; border-bottom: 1px solid var(--line); max-width: 220px; overflow: hidden;
      text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
    .tw td.x { vertical-align: top; }
    .tw td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .tw tbody tr:last-child td { border-bottom: 0; }
    tr.row { cursor: pointer; }
    tr.row:hover td, tr.row:focus-visible td { background: var(--soft); }
    tr.row:focus-visible { outline: none; }
    tr.row:focus-visible td:first-child { box-shadow: inset 2px 0 var(--acc); }
    tr.here td:first-child { box-shadow: inset 3px 0 var(--acc); }
    .tw td img { width: 28px; height: 40px; object-fit: cover; border-radius: 4px; display: block;
      box-shadow: 0 0 0 1px rgba(0,0,0,.08); }
    .rm { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 7px;
      background: none; color: var(--mut); cursor: pointer; opacity: 0; }
    .rm .i { width: 14px; height: 14px; }
    tr.row:hover .rm, tr.row:focus-within .rm, .rm:focus-visible { opacity: 1; }
    .rm:hover { color: var(--rose); background: var(--hover); }

    /* footer */
    .ft { display: flex; gap: 4px 6px; align-items: center; flex-wrap: wrap; padding: 10px 16px; font-size: 12.5px;
      color: var(--mut); border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; }
    .ft b { color: var(--fg); font-weight: 650; }
    .ft .lg { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; }
    .ft .lg::before { content: ""; width: 3px; height: 12px; border-radius: 2px; background: var(--acc); }
    .link { border: 0; background: none; color: var(--acc); cursor: pointer; padding: 0; font-size: 12.5px; font-weight: 600; }
    .link:hover { text-decoration: underline; text-underline-offset: 2px; }

    /* empty state */
    .empty { padding: 10px 18px 22px; color: var(--mut); }
    .empty h2 { margin: 0 0 6px; color: var(--fg); font: 650 15px/1.35 var(--display); letter-spacing: -.005em; }
    .empty p { margin: 0 0 16px; max-width: 46ch; }
    .empty .row2 { gap: 14px; }
    .empty h2:has(+ .row2) { margin-bottom: 12px; }
    .others { flex: 1; min-height: 0; overflow: auto; scroll-padding-top: 26px; border-top: 1px solid var(--line);
      padding: 0 8px 12px; } /* no top padding: rows would show above the pinned site name */
    .others h2 { margin: 12px 10px 0; font: 650 15px/1.35 var(--display); letter-spacing: -.005em; }
    .others h3 { position: sticky; top: 0; margin: 4px 0 0; padding: 4px 10px 1px; background: var(--bg);
      font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .oth { display: grid; grid-template-columns: minmax(0, 1fr) auto 16px; gap: 10px; align-items: center; width: 100%;
      min-height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
    @media (pointer: coarse) { .oth { min-height: 44px; } } /* room for a finger */
    .oth:hover, .oth:focus-visible { background: var(--soft); }
    .oth:focus-visible { outline-offset: -2px; }
    .oth .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .oth .sub { color: var(--mut); font-size: 12px; font-variant-numeric: tabular-nums; }
    .oth .i { color: var(--acc); }

    /* the notice shown before anything is read */
    :host(:not(.docked)) .panel:has(.notice) { height: auto !important; resize: none; } /* as tall as its text */
    .notice { flex: 0 1 auto; min-height: 0; overflow: auto; padding: 6px 18px 14px; font-size: 14px; line-height: 1.5; }
    .notice h2 { margin: 0 0 8px; font: 650 17px/1.35 var(--display); letter-spacing: -.005em; }
    .notice dl, .notice dd { margin: 0; }
    .notice div { display: grid; grid-template-columns: 56px 1fr; gap: 10px; padding: 10px 0; }
    .notice div + div { border-top: 1px solid var(--line); }
    .notice dt { font: 650 14px/1.5 var(--display); color: var(--acc); }
    .notice-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 18px; border-top: 1px solid var(--line); }
    .notice-actions .link { margin-left: auto; text-decoration: underline; text-underline-offset: 2px; }

    /* buttons */
    .btn { display: inline-flex; align-items: center; gap: 6px; height: 34px; border: 0; background: var(--soft);
      padding: 0 14px; border-radius: 9px; cursor: pointer; font-weight: 600; box-shadow: inset 0 0 0 1px var(--control);
      transition: background .12s, filter .12s; }
    .btn:hover { background: var(--hover); }
    .btn.primary { background: var(--fill); color: var(--fillfg); box-shadow: inset 0 0 0 1px var(--acc); font-weight: 700; }
    .btn.primary:hover { filter: brightness(1.1); }
    .btn:disabled { opacity: .4; cursor: default; filter: none; }
    .btn.on { color: var(--acc); background: var(--accsoft); box-shadow: none; }
    .btn.sm { height: 30px; padding: 0 11px; font-size: 12.5px; border-radius: 8px; }
    .btn.ghost { background: none; box-shadow: none; color: var(--mut); padding: 0 8px 0 4px; margin-left: -6px; gap: 2px; }
    .btn.ghost:hover { background: var(--hover); color: var(--fg); }

    /* wizard */
    .calculation { padding-top:14px; }
    .calculation label.lb { margin-top:18px; color:var(--fg); font-weight:600; }
    .calculation label.lb + input { height:38px; }
    .calculation #calc-formula { font:13px var(--mono); }
    .calculation .hint { margin:9px 0; }
    .calculation .ref { min-height:32px; height:auto; max-width:100%; overflow-wrap:anywhere; background:var(--soft); }
    .calc-preview { padding:14px; margin-top:20px; border-radius:10px; background:var(--soft); }
    #calc-feedback { margin-top:6px; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
    #calc-feedback div { display:flex; justify-content:space-between; gap:12px; padding:7px 0; }
    #calc-feedback div + div { border-top:1px solid var(--line); }
    #calc-feedback strong { color:var(--acc); }
    #calc-feedback.bad { color:var(--rose); }
    .preset h2 { font: 600 16px/1.4 var(--display); margin: 0; }
    .preset .hint { margin: 6px 0 12px; }
    .preset .link { margin-left: auto; }
    .hint.dup { margin: 10px 0 14px; padding: 10px 12px; border: 1px solid var(--acc); border-radius: 10px; color: var(--fg); }
    .hint.dup .link { margin-left: 0; }
    .preset-example { padding: 12px; background: var(--soft); border-radius: 10px; margin-bottom: 14px; overflow-wrap: anywhere; }
    .preset-example strong { font: 600 14px/1.4 var(--display); }
    .preset-example div { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .preset-example div, .preset label span { color: var(--mut); font-size: 12.5px; }
    .preset .morefields { margin: 12px 0 4px; padding-top: 12px; border-top: 1px solid var(--line); }
    .preset h3 { font-size: 13px; color: var(--mut); }
    .preset label:not(.lb) { display: flex; gap: 8px; align-items: center; min-height: 35px; font-weight: 550; cursor: pointer; }
    .preset label:not(.lb):hover { background: var(--soft); }
    .preset input[type=checkbox] { margin: 0; width: 17px; height: 17px; flex: none; accent-color: var(--fill); }
    .preset label span { margin-left: auto; max-width: 45%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 400; }
    .preset .name { margin: 0 0 14px; }
    .preset-actions { align-items: center; flex-wrap: wrap; }
    .preset-actions span { color: var(--mut); margin-right: auto; font-size: 12px; }
    .wiz { flex: 1; overflow: auto; padding: 0 16px 8px; }
    .step { position: relative; padding: 14px 0 18px 34px; }
    .step + .step { border-top: 1px solid var(--line); }
    .step.off { opacity: .4; pointer-events: none; }
    .step h3 { margin: 0 0 4px; font: 600 14px/1.35 var(--display); letter-spacing: -.005em; }
    .n { position: absolute; left: 0; top: 13px; display: grid; place-items: center; width: 22px; height: 22px;
      border-radius: 50%; font-size: 12px; font-weight: 700; color: var(--mut); box-shadow: inset 0 0 0 1.5px var(--control);
      font-variant-numeric: tabular-nums; }
    .step.cur .n { background: var(--num); color: var(--numfg); box-shadow: inset 0 0 0 1.5px var(--acc); }
    .step.done .n { background: var(--accsoft); color: var(--acc); box-shadow: inset 0 0 0 1px var(--acc); }
    .step.done .n .i { width: 12px; height: 12px; stroke-width: 2.25; }
    .hint { margin: 0 0 12px; color: var(--mut); font-size: 12.5px; max-width: 62ch; }
    .hint .i.inl { display: inline-block; width: 13px; height: 13px; vertical-align: -2px; }
    .row2 { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .ok { display: inline-flex; align-items: center; gap: 6px; color: var(--ok); font-weight: 550; font-size: 12px; }
    .ok.live::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor;
      animation: ps-pulse 1.4s ease-in-out infinite; }
    @keyframes ps-pulse { 50% { opacity: .25; } }
    .warn { color: var(--acc); font-size: 12px; }
    .fields { display: flex; flex-direction: column; gap: 4px; margin: 2px 0 10px; }
    .fields:empty { display: none; }
    .row2 + .fields { margin-top: 10px; }
    .fields { position: relative; }
    .fitem { border-radius: 8px; }
    .fitem.moving { position: relative; z-index: 1; background: var(--bg); box-shadow: var(--shadow); }
    .fitem .fset { margin-left: 26px; }
    .field { display: grid; grid-template-columns: 18px 120px 1fr 32px 32px; gap: 4px 6px; align-items: center; }
    .grip { display: grid; place-items: center; width: 18px; height: 32px; padding: 0; border: 0; border-radius: 5px;
      background: none; color: var(--mut); cursor: grab; touch-action: none; }
    .grip:hover { color: var(--fg); background: var(--hover); }
    .fitem.moving .grip { cursor: grabbing; color: var(--acc); }
    .field input { width: 100%; height: 32px; padding: 0 9px; border: 1px solid transparent; border-radius: 8px;
      background: var(--soft); font-weight: 550; }
    .field input:hover, label.lb + input:hover { background: var(--hover); }
    .field input:focus, label.lb + input:focus, .fset input:focus, .fset select:focus { background: var(--bg);
      border-color: var(--acc); }
    .samples { color: var(--mut); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fset { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; align-items: center; margin: 2px 0 6px;
      padding: 12px; background: var(--soft); border-radius: 10px; font-size: 12.5px; }
    .fset label { color: var(--mut); }
    .fset select, .fset input { height: 30px; padding: 0 8px; border: 1px solid var(--line); border-radius: 7px;
      background: var(--bg); width: 100%; }
    .fset input { font-family: var(--mono); font-size: 12px; }
    .fset .note { grid-column: 2; color: var(--mut); font-size: 12px; }
    .fset .note.err { color: var(--rose); }
    .dbox { margin: 2px 0 10px; padding: 8px; border-radius: 10px; background: var(--soft); font-size: 12px; }
    .dbox .dh { padding: 2px 6px 6px; color: var(--mut); }
    .dbox .dh b { color: var(--fg); font-weight: 600; }
    .dlist { display: flex; flex-direction: column; max-height: 230px; overflow: auto; }
    .drow { display: grid; grid-template-columns: minmax(96px, 38%) minmax(0, 1fr) 16px; gap: 10px; align-items: center;
      padding: 5px 6px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
    .drow:hover, .drow:focus-visible { background: var(--hover); outline: none; }
    .drow .dk, .drow .dv { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .drow .dk { font-weight: 600; }
    .drow .dv { color: var(--mut); font-variant-numeric: tabular-nums; }
    .drow .i { width: 14px; height: 14px; color: var(--acc); }
    .field.data input[data-role=fname] { box-shadow: inset 2px 0 var(--acc); }
    .refs { grid-column: 2; display: flex; flex-wrap: wrap; gap: 4px; }
    .ref { height: 26px; padding: 0 10px; border: 0; border-radius: 99px; background: var(--bg); cursor: pointer;
      font-size: 12px; box-shadow: inset 0 0 0 1px var(--control); transition: color .12s, box-shadow .12s; }
    .ref:hover { color: var(--acc); box-shadow: inset 0 0 0 1px var(--acc); }
    .field.calc .samples::before { content: "= "; }
    label.lb { display: block; font-size: 12.5px; color: var(--mut); margin: 10px 0 4px; }
    label.lb + input { width: 100%; height: 34px; padding: 0 10px; border: 1px solid var(--control); border-radius: 9px;
      background: var(--soft); }
    code { font: 12px var(--mono); background: var(--soft); padding: 1px 5px; border-radius: 4px; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--line); }

    /* minimized badge */
    .pill { display: none; align-items: center; gap: 7px; border: 0; background: var(--bg); color: var(--fg);
      border-radius: 999px; height: 34px; padding: 0 14px 0 11px; cursor: grab; box-shadow: var(--shadow); touch-action: none;
      user-select: none; white-space: nowrap; font: 650 13px/1 var(--ui); font-variant-numeric: tabular-nums; }
    .pill .i { color: var(--acc); }
    .pill:hover { background: var(--soft); }
    .pill.dragging { cursor: grabbing; }

    .toast { position: absolute; left: 50%; bottom: 52px; transform: translateX(-50%); background: var(--fg); color: var(--bg);
      padding: 7px 12px; border-radius: 8px; font-size: 12px; font-weight: 550; pointer-events: none; white-space: nowrap;
      box-shadow: 0 6px 16px rgba(0,0,0,.2); animation: ps-in .18s ease-out; }
    @keyframes ps-in { from { opacity: 0; transform: translate(-50%, 4px); } }
    @media (prefers-reduced-motion: reduce) {
      *, *::before { transition: none !important; animation: none !important; }
    }
    :host(.collapsed) .panel { display: none; }
    :host(.collapsed) .pill { display: inline-flex; }

    /* docked: full height on the right, resized from the left edge */
    :host(.docked) .panel { height: 100%; max-height: none; max-width: none; border-radius: 0; resize: none;
      box-shadow: -1px 0 0 var(--control), -12px 0 32px -16px color-mix(in srgb, var(--fg) 25%, transparent); }
    :host(.docked) .hd { cursor: default; }
    .dgrip { display: none; }
    :host(.docked) .dgrip { display: block; position: absolute; left: -4px; top: 0; bottom: 0; width: 8px; z-index: 5;
      cursor: ew-resize; touch-action: none; }
    :host(.docked) .dgrip::after { content: ""; position: absolute; left: 3px; top: 50%; width: 2px; height: 40px;
      margin-top: -20px; border-radius: 2px; background: var(--control); }
    .dgrip:hover::after, .dgrip:focus-visible::after { background: var(--acc); }
    .dgrip:focus-visible { outline: none; }
    .pop .chk { width: 16px; height: 16px; display: grid; place-items: center; border-radius: 4px; flex: none;
      box-shadow: inset 0 0 0 1.5px var(--mut); }
    .pop [aria-checked=true] .chk { background: var(--fill); box-shadow: inset 0 0 0 1px var(--acc); color: var(--fillfg); }
    .pop .chk .i { width: 12px; height: 12px; color: inherit; stroke-width: 2.25; }
  `;

  // Small stroked icons, so they look the same whatever fonts the site has.
  const ICONS = {
    filter: '<path d="M2.5 4h11M4.5 8h7M6.5 12h3"/>',
    eye: '<path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8z"/><circle cx="8" cy="8" r="1.75"/>',
    turn: '<path d="M5.75 4.5V3.25c0-.55.45-1 1-1h5.5c.55 0 1 .45 1 1v7.5c0 .55-.45 1-1 1H10.5"/><rect x="2.75" y="4.5" width="7.75" height="9.25" rx="1"/><path d="M4.75 9.25h3.5M7 7.75l1.5 1.5-1.5 1.5"/>',
    float: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><rect x="7.5" y="5" width="4.5" height="4" rx="1"/>',
    dock: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M9.5 2.5v11"/>',
    book: '<path d="M3 3.5h4a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 0 7 11.5H3zM13 3.5H9.5A1.5 1.5 0 0 0 8 5"/>',
    edit: '<path d="M10.5 3l2.5 2.5L6 12.5H3.5V10z"/>',
    out: '<path d="M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10"/>',
    open: '<path d="M7 3.5H4a1 1 0 0 0-1 1V12a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9M9.5 3H13v3.5M13 3L7.5 8.5"/>',
    trash: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 9h6l.5-9"/>',
    help: '<circle cx="8" cy="8" r="6.25"/><path d="M6.3 6.2a1.75 1.75 0 0 1 3.4.6c0 1.2-1.7 1.4-1.7 2.6M8 11.6v.05"/>',
    min: '<path d="M4 8h8"/>',
    close: '<path d="M4.5 4.5l7 7m0-7l-7 7"/>',
    more: '<path d="M3.5 8h.01M8 8h.01M12.5 8h.01" stroke-width="2.4"/>',
    tune: '<path d="M2.5 5h6.5m3 0h1.5M2.5 11h1.5m3 0h6.5"/><circle cx="10.5" cy="5" r="1.5"/><circle cx="5.5" cy="11" r="1.5"/>',
    back: '<path d="M9.5 3.5L5 8l4.5 4.5"/>',
    search: '<circle cx="7" cy="7" r="4.25"/><path d="M10.25 10.25L13.5 13.5"/>',
    chev: '<path d="M4.5 6.5L8 10l3.5-3.5"/>',
    up: '<path d="M8 13V3.5M4 7.5l4-4 4 4"/>',
    down: '<path d="M8 3v9.5M4 8.5l4 4 4-4"/>',
    check: '<path d="M3.5 8.5l3 3 6-7"/>',
    star: '<path d="M8 1l2.1 4.5 5 .6-3.7 3.4.95 5L8 12l-4.35 2.5.95-5L.9 6.1l5-.6Z"/>',
    list: '<path d="M6 4.5h7M6 8h7M6 11.5h7M3 4.5h.01M3 8h.01M3 11.5h.01"/>',
    plus: '<path d="M8 3.5v9M3.5 8h9"/>',
    grip: '<path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" stroke-width="2.4"/>',
    data: '<ellipse cx="8" cy="4" rx="5" ry="2"/><path d="M3 4v8c0 1.1 2.24 2 5 2s5-.9 5-2V4M3 8c0 1.1 2.24 2 5 2s5-.9 5-2"/>',
    calc: '<path d="M2.5 4.75h4.5M4.75 2.5v4.5M9 4.75h4.5M2.9 9.4l3.7 3.7m0-3.7l-3.7 3.7M9 10.25h4.5M9 12.75h4.5"/>',
  };
  const icon = name => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`;

  const listUI = PS.list.create(esc, icon);
  const TIP = {
    number: 'Number filter:  >4.5   <=100   10..50   10..   213   !=0   >=1.2M\nAlso: /regex/   empty   !empty\nSpace = AND, " | " = OR. See Guide in the More menu.',
    date: 'Date filter:  <7d (newer than 7 days)   >1m (older than a month)   1d..2w   >2025-01-01\nUnits: h d w m y\nAlso: /regex/   empty   !empty. See Guide in the More menu.',
    text: 'Text filter:  word (contains)   !word (not)   "a phrase"   ="Exact"   /regex/i   !/regex/\nempty   !empty   Space = AND, " | " = OR. See Guide in the More menu.',
  };

  // ---------- data ----------

  const recipes = () => PS.app.recipes;
  const current = () => recipes().find(r => r.id === S.recipeId) || null;
  const orderedCols = r => [...r.fields.filter(f => f.attr === 'src'), ...r.fields.filter(f => f.attr !== 'src')];

  function pickRecipe() {
    const list = recipes();
    if (list.some(r => r.id === S.recipeId)) return;
    const matching = list.find(r => PS.app.matches(r));
    S.recipeId = (matching || list[0] || {}).id || null;
  }

  async function loadItems() {
    const r = current();
    const all = r ? await PS.store.getItems(r.id) : {};
    S.items = {};
    S.removedKeys = new Set();
    for (const [k, it] of Object.entries(all)) {
      if (it.removed) S.removedKeys.add(k);
      else S.items[k] = it;
    }
    if (S.filtersFor !== S.recipeId) {
      const ui = await PS.store.getUI();
      const saved = (ui.filters && ui.filters[S.recipeId]) || {};
      S.expanded.clear();
      S.rules = saved.rules || Object.entries(saved.cols || {}).map(([col, expr]) =>
        PS.filters.guided(col, expr, derived(r).kinds[col]));
      S.any = !!saved.any;
      S.filter = saved.global || '';
      S.pageMode = (ui.pageMode && ui.pageMode[S.recipeId]) || 'off';
      S.colW = { ...((ui.colWidths && ui.colWidths[S.recipeId]) || {}) };
      S.filtersFor = S.recipeId;
    }
  }

  // ---------- column widths ----------

  // Columns given a width (by dragging the edge of their name) keep it in the header, the filter row and
  // every row; the others share what is left. Saved per tracker, by column name.
  function applyWidths() {
    let st = root.querySelector('style.colw');
    if (!st) {
      st = document.createElement('style');
      st.className = 'colw';
      root.appendChild(st);
    }
    const r = current();
    st.textContent = (r && S.table ? orderedCols(r) : [])
      .map((f, i) => {
        const w = S.colW && S.colW[f.name];
        const n = i + 1;
        return w ? `.tw tr.names > :nth-child(${n}), .tw tbody td:nth-child(${n}) { width: ${w}px; min-width: ${w}px; max-width: ${w}px; }` : '';
      })
      .join(' ');
  }
  function setColWidth(col, w) {
    S.colW = S.colW || {};
    if (w == null) delete S.colW[col];
    else S.colW[col] = Math.round(Math.max(48, Math.min(800, w)));
    applyWidths();
  }
  async function saveWidths() {
    const id = S.recipeId;
    const ui = await PS.store.getUI();
    await PS.store.setUI({ colWidths: { ...(ui.colWidths || {}), [id]: { ...(S.colW || {}) } } });
  }
  const colGrip = col => panel.querySelector(`tr.names th[data-sort="${CSS.escape(col)}"] .cg`);

  function onColGripDown(e) {
    const g = e.target.closest('.cg');
    if (!g || e.button !== 0) return;
    e.preventDefault();
    const col = g.dataset.col;
    const x0 = e.clientX;
    const w0 = g.parentElement.getBoundingClientRect().width;
    let moved = false;
    g.classList.add('on');
    const move = ev => {
      if (!moved && Math.abs(ev.clientX - x0) < 3) return;
      moved = true;
      setColWidth(col, w0 + ev.clientX - x0);
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      colGrip(col)?.classList.remove('on');
      if (!moved) return;
      // The click that ends the drag lands on the column's name: it must not sort.
      S.noSort = true;
      setTimeout(() => (S.noSort = false), 0);
      saveWidths();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }
  function onColGripKey(e) {
    const g = e.target.closest && e.target.closest('.cg');
    if (!g || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return false;
    e.preventDefault();
    const step = (e.shiftKey ? 64 : 16) * (e.key === 'ArrowRight' ? 1 : -1);
    setColWidth(g.dataset.col, g.parentElement.getBoundingClientRect().width + step);
    saveWidths();
    return true;
  }

  async function savePageMode() {
    const ui = await PS.store.getUI();
    await PS.store.setUI({ pageMode: { ...(ui.pageMode || {}), [S.recipeId]: S.pageMode } });
  }

  // Hide or dim the site's cards that fail the current filters (and items removed with ×).
  // Off while the tracker editor is open, on pages the tracker doesn't cover, and when the panel is closed.
  function applyToPage(matcher) {
    const r = current();
    if (!S.open || S.view === 'wizard' || !r || S.pageMode === 'off' || !PS.app.matches(r)) {
      PS.pageFilter.clear();
      S.pageResult = null;
      return;
    }
    const m = matcher || PS.filters.rowMatcher(S.rules, S.filter, derived(r).kinds, Date.now(), S.any);
    if (!m.active && !S.removedKeys.size) {
      PS.pageFilter.clear();
      S.pageResult = null;
      return;
    }
    const now = Date.now();
    S.pageResult = PS.pageFilter.apply(
      PS.sel.findCards(r.card),
      card => {
        const it = PS.extract.item(card, r);
        if (!it) return true;
        if (S.removedKeys.has(it.key)) return false;
        return !m.active || m.test(PS.extract.shownItem(it, r, now));
      },
      S.pageMode,
    );
  }

  const saveTimers = new Map();
  const columnExpressions = () => Object.fromEntries(S.rules.map(rule => [rule.col, PS.filters.expression(rule)]));
  function saveFilters(immediate = false) {
    const id = S.recipeId;
    clearTimeout(saveTimers.get(id));
    const data = { rules: structuredClone(S.rules), any: S.any, global: S.filter };
    const save = async () => {
      saveTimers.delete(id);
      const ui = await PS.store.getUI();
      await PS.store.setUI({ filters: { ...(ui.filters || {}), [id]: data } });
    };
    if (immediate) return save();
    saveTimers.set(id, setTimeout(save, 250));
  }

  // Items with values parsed per the tracker's field settings, plus each column's kind.
  // Cached until the items or the field settings change.
  let cache = {};
  function derived(r) {
    const key = r.id + JSON.stringify(r.fields.map(f => [f.name, f.attr, f.type, f.regex, f.formula, f.symbol]));
    if (cache.items === S.items && cache.key === key) return cache;
    const now = Date.now();
    // The playground always shows the same relative labels. Real captures age from their last observation.
    const sample = window.__PS_STORE_PREFIX === 'ps-guide:';
    const rows = Object.values(S.items).map(it => ({
      it, vals: PS.extract.shownItem(it, r, sample ? now : (it.seenAt || it.firstSeen), now),
    }));
    const kinds = {};
    for (const f of r.fields) {
      kinds[f.name] =
        f.attr === 'src' ? 'image'
        : PS.extract.isCalc(f) ? 'number'
        : PS.extract.isTags(f) ? 'tags'
        : f.type && f.type !== 'auto' ? f.type
        : PS.filters.columnKind(rows.map(x => x.vals[f.name]));
    }
    const calculated = new Map(r.fields.filter(PS.extract.isCalc).map(f => [f.name, f]));
    const symbols = r.fields.filter(f => f.symbol);
    cache = { items: S.items, key, rows, kinds, calculated, symbols };
    return cache;
  }

  function visibleRows() {
    const r = current();
    if (!r) return { list: [], total: 0, kinds: {} };
    const d = derived(r);
    const m = PS.filters.rowMatcher(S.rules, S.filter, d.kinds, Date.now(), S.any);
    S.errors = m.errors;
    let list = m.active ? d.rows.filter(x => m.test(x.vals)) : d.rows;
    const { col, dir } = S.sort;
    if (col && dir && d.kinds[col]) {
      const rating = d.symbols.some(f => f.name === col && f.symbol === 'rating');
      const numeric = rating || d.kinds[col] === 'number' || d.kinds[col] === 'date';
      const val = x => {
        if (rating) return PS.symbols.rank(x.vals[col]);
        const v = x.vals[col];
        if (!v) return null;
        return numeric ? v.num : v.display || v.raw || null;
      };
      list = list.slice().sort((a, b) => {
        const av = val(a);
        const bv = val(b);
        if (av == null && bv == null) return 0;
        if (av == null) return 1; // blanks always last
        if (bv == null) return -1;
        return (numeric ? av - bv : collator.compare(av, bv)) * dir;
      });
    }
    return { list, total: d.rows.length, kinds: d.kinds, count: m.count, matcher: m };
  }

  // ---------- export ----------

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    root.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  const fileBase = r => (r.name || 'tracker').replace(/[^\w-]+/g, '_').slice(0, 40);
  const cellText = v => (!v ? '' : v.kind === 'image' ? v.src : v.display ?? v.raw);

  function exportCSV() {
    const r = current();
    if (!r) return;
    const q = s => (/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
    const lines = [[...r.fields.map(f => f.name), 'URL', 'First seen'].map(q).join(',')];
    for (const x of visibleRows().list) {
      const cells = r.fields.map(f => String(cellText(x.vals[f.name])));
      cells.push(x.it.url || '', new Date(x.it.firstSeen).toISOString());
      lines.push(cells.map(q).join(','));
    }
    download(fileBase(r) + '.csv', '﻿' + lines.join('\n'), 'text/csv;charset=utf-8');
  }

  function exportJSON() {
    const r = current();
    if (!r) return;
    const { list, kinds } = visibleRows();
    const data = list.map(x => {
      const o = {};
      for (const f of r.fields) {
        const v = x.vals[f.name];
        const k = kinds[f.name];
        o[f.name] = !v ? null : k === 'number' && v.num != null ? v.num : k === 'date' && v.num != null ? new Date(v.num).toISOString() : cellText(v);
      }
      return { ...o, url: x.it.url, firstSeen: new Date(x.it.firstSeen).toISOString() };
    });
    download(fileBase(r) + '.json', JSON.stringify(data, null, 2), 'application/json');
  }

  // ---------- rendering ----------

  // The picked look, on the panel and in the View menu. Saved for every site and the guide (store.js).
  let look = { theme: 'plum', mode: 'auto' };
  function setTheme(saved) {
    look = { theme: 'plum', mode: 'auto', ...saved };
    if (!S.built) return;
    root.querySelector('style.theme').textContent = PS.theme.css(':host', look);
    for (const b of panel.querySelectorAll('[data-act=theme], [data-act=mode]')) {
      b.setAttribute('aria-checked', look[b.dataset.act] === b.dataset.v);
    }
  }

  // The View button (float / dock / minimise, colours) and close, on the right of every header. `extra` goes between them.
  function header(inner, extra = '') {
    const docked = S.layout === 'dock';
    return `<div class="hd" data-drag>${inner}${inner.includes('class="who"') ? '' : '<span class="sp"></span>'}
      <button class="ib" data-act="pop" data-v="view" aria-haspopup="menu" aria-expanded="${S.pop === 'view'}" title="View" aria-label="View">${icon(docked ? 'dock' : 'float')}</button>
      ${extra}
      <button class="ib" data-act="close" title="Close (Alt+Shift+T)" aria-label="Close">${icon('close')}</button></div>
      <div class="pop" data-pop="view" role="menu" ${S.pop === 'view' ? '' : 'hidden'}>
        <div class="h">View</div>
        <button role="menuitemradio" aria-checked="${!docked}" data-act="layout" data-v="float" class="${docked ? '' : 'cur'}">${icon('float')}Floating</button>
        <button role="menuitemradio" aria-checked="${docked}" data-act="layout" data-v="dock" class="${docked ? 'cur' : ''}">${icon('dock')}Docked right</button>
        <button role="menuitem" data-act="collapse">${icon('min')}Minimise to badge</button>
        ${docked ? `<hr><button role="menuitemcheckbox" aria-checked="${S.dockPush}" data-act="push"
          title="Shrink the page so the panel doesn't cover it. Turn off if this site's layout breaks."><span class="chk">${S.dockPush ? icon('check') : ''}</span>Push page aside</button>` : ''}
        <hr><div class="h">Appearance</div>
        <div class="seg" role="group" aria-label="Appearance">${['auto', 'light', 'dark'].map(v =>
          `<button role="menuitemradio" data-act="mode" data-v="${v}" ${v === 'auto' ? 'title="Follow the system"' : ''}
            aria-checked="${v === look.mode}">${{ auto: 'Auto', light: 'Light', dark: 'Dark' }[v]}</button>`).join('')}</div>
        <div class="h">Theme</div>
        <div class="looks" role="group" aria-label="Theme">${Object.entries(PS.theme.themes).map(([v, { name, light, dark }]) =>
          `<button role="menuitemradio" data-act="theme" data-v="${v}" aria-checked="${v === look.theme}"><i style="background:linear-gradient(135deg,
            light-dark(${light.bg},${dark.bg}) 50%,light-dark(${light.fill},${dark.fill}) 50%)"></i>${name}</button>`).join('')}</div>
      </div>`;
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    panel.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  // Open one popover (or none), keeping the rest of the panel as it is.
  function setPop(name, focusBack) {
    const was = S.pop;
    S.pop = name;
    for (const el of panel.querySelectorAll('.pop')) el.toggleAttribute('hidden', el.dataset.pop !== name);
    for (const b of panel.querySelectorAll('[data-act=pop]')) b.setAttribute('aria-expanded', b.dataset.v === name);
    placePop();
    if (name) panel.querySelector(`.pop[data-pop="${name}"] input, .pop[data-pop="${name}"] button`)?.focus();
    else if (focusBack && was) panel.querySelector(`[data-act=pop][data-v="${was}"]`)?.focus();
  }

  // Anchor each toolbar popover below its button at every panel width.
  function placePop() {
    const pop = ['turn', 'page'].includes(S.pop) && panel.querySelector(`.pop[data-pop=${S.pop}]`);
    const btn = pop && panel.querySelector(`.bar [data-act=pop][data-v=${S.pop}]`);
    if (!pop || !btn) return;
    pop.style.top = btn.offsetTop + btn.offsetHeight + 6 + 'px';
    pop.style.left = Math.max(10, Math.min(btn.offsetLeft, panel.clientWidth - pop.offsetWidth - 10)) + 'px';
    pop.style.right = 'auto';
  }

  // ---------- turning pages ----------

  const STOP_WORDS = {
    nonext: 'no Next link',
    nocards: 'no cards on the page',
    blocked: 'the site asked to slow down',
    left: 'you left the search',
    stop: 'you pressed Stop',
    closed: 'the panel was closed',
    tracker: 'you switched tracker',
    edit: 'you started editing the tracker',
    end: 'no more items load',
  };
  const runStatus = () => {
    try {
      return (PS.autopage && PS.autopage.status()) || null;
    } catch {
      return null;
    }
  };
  const isRunning = () => !!(runStatus() || {}).running;

  // How far a run got: "4 of 10 · +87 new" (or "Catching up · …").
  const runProgress = run => `${run.catchUp ? 'Catching up' : `${run.done} of ${run.total}`} · <span class="new">+${run.added} new</span>`;
  // What the run is doing this second: "Collecting page 4", "Next page in 6 s", "Opening page 5"…
  function stepText(run) {
    const s = run.step;
    if (!s) return 'Turning pages';
    const n = s.page ? ` ${s.page}` : '';
    const left = Math.max(0, Math.ceil((s.until - Date.now()) / 1000));
    switch (s.what) {
      case 'collect': return `Collecting page${n}`;
      case 'check': return `Checking page${n} for updates`;
      case 'wait': return s.page == null ? `Finishing in ${left} s` : `Next page in ${left} s`;
      case 'skip': return `Skipping ahead in ${left} s`;
      case 'open': return `Opening page${n}`;
      case 'more': return 'Loading more';
      default: return 'Turning pages';
    }
  }
  // How long the run has been going: 0:42, 12:05, 1:02:05.
  function elapsed(run) {
    const t = Math.max(0, Math.floor((Date.now() - (run.startedAt || Date.now())) / 1000));
    const h = Math.floor(t / 3600);
    const m = Math.floor(t / 60) % 60;
    const sec = String(t % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  }
  // The countdown and the time so far move every second while a run goes and the panel shows it.
  let ticker = 0;
  function tick(on) {
    if (on && !ticker) {
      ticker = setInterval(() => {
        const run = runStatus();
        const box = S.open && panel.querySelector('.live');
        if (!run || !run.running || !box) return tick(false);
        const st = box.querySelector('.stp');
        const el = box.querySelector('.el');
        if (st) st.textContent = stepText(run);
        if (el) el.textContent = elapsed(run);
      }, 1000);
    } else if (!on && ticker) {
      clearInterval(ticker);
      ticker = 0;
    }
  }
  // The header's line while a run goes (with Stop) or after it ended (until the next click in the panel).
  function runLine(run) {
    if (run.running) {
      return `<span><b><span class="go" aria-hidden="true">▶&#xFE0E;</span> <span class="stp">${stepText(run)}</span></b> · ${runProgress(run)}` +
        ` · <span class="el" title="Time so far">${elapsed(run)}</span></span>` +
        '<button class="btn sm" data-act="turnstop">Stop</button>';
    }
    if (run.reason === 'done') {
      return `<span><b>Done</b> · ${run.pages} page${run.pages === 1 ? '' : 's'} · <span class="new">+${run.added} new</span></span>`;
    }
    const point = run.reason === 'nonext' ? '<button class="link" data-act="picknext">Point at the Next link</button>' : '';
    return `<span><b>Stopped at page ${run.page}:</b> ${esc(STOP_WORDS[run.reason] || run.reason)}</span>${point}`;
  }

  // The Turn pages popover: the number box and Start, or Continue and Start here instead.
  // While a run goes, only how far it got and Stop.
  function turnPop() {
    const run = runStatus();
    if (run && run.running) {
      return `<div class="h">Turn pages for you</div>
        <div class="tp"><span class="prog" data-role="turnprog">${runProgress(run)}</span><button class="btn end" data-act="turnstop">Stop</button></div>`;
    }
    const m = S.turnMem;
    const start = `<button class="btn${m ? ' wide' : ' primary end'}" data-act="turnstart">${m ? 'Start here instead' : 'Start'}</button>`;
    return `<div class="h">Turn pages for you</div>
      <div class="tp">
        <label><input type="number" data-role="turnn" min="1" max="${PS.practice ? 2 : 50}" step="1" value="${esc(S.turnPages)}" aria-label="Number of pages">pages</label>
        ${m ? `<button class="btn primary wide" data-act="turncont">Continue from page ${m.lastPage + 1}</button>` : ''}${start}
      </div>
      ${PS.practice ? '<p class="tnote">Practice on three local pages, starting at page 1. Choose 1 or 2 turns.</p>' : `
      <p class="tnote">It waits 4–8 seconds on each page. At most 50 pages.</p>
      <hr>
      <button data-act="picknext">Point at the Next link…</button>`}`;
  }

  // The user points at the page's Next link or button once; the run then uses it where it can't find one itself.
  function pickNext(r) {
    stopForEdit();
    PS.picker.start({
      mode: 'next',
      hint: 'Click the Next link or button',
      async onPick(el) {
        PS.picker.stop();
        const a = el.closest('a, button') || el;
        const next = { sel: PS.sel.pageSelector(a), text: PS.values.labelOf(a) };
        await PS.store.saveRecipe({ ...(current() || r), next });
        toast('Next link saved');
      },
      onCancel: () => panel.querySelector('.bar [data-v=turn]')?.focus(),
    });
  }

  // Before the popover opens: the last number used, and whether this search can be continued.
  async function loadTurn(r) {
    const [ui, m] = await Promise.all([PS.store.getUI(), PS.autopage ? PS.autopage.memory(r.id) : null]);
    S.turnPages = PS.practice ? 1 : ui.turnPages ?? 10;
    S.turnMem = !PS.practice && m && (PS.paging.pageOf(location.href) ?? 1) <= m.lastPage ? m : null;
    const pop = panel.querySelector('.pop[data-pop=turn]');
    if (pop) pop.innerHTML = turnPop();
  }

  // The open popover follows the run: its progress while it goes, the number box and Start once it ends.
  function refreshTurnPop() {
    const pop = S.pop === 'turn' && panel.querySelector('.pop[data-pop=turn]');
    if (!pop) return;
    const run = runStatus();
    const going = !!(run && run.running);
    const prog = pop.querySelector('[data-role=turnprog]');
    if (going && prog) prog.innerHTML = runProgress(run);
    else if (going !== !!prog) {
      pop.innerHTML = turnPop();
      const r = current();
      if (!going && r) loadTurn(r).catch(() => {}); // the search may now be one to continue
    }
  }

  // Editing the tracker, or pointing at its Next link, stops a run first: its next page would lose the edit.
  function stopForEdit() {
    if (isRunning()) PS.autopage.stop('edit');
  }

  const PAGE_LABEL = { off: 'Show all', dim: 'Dim', hide: 'Hide' };

  // Asked once, before anything is read or collected (main.js, background.js). PRIVACY.md has the full version.
  const NOTICE = `<div class="hd" data-drag><span class="ttl">Page Sieve</span><span class="sp"></span>
      <button class="ib" data-act="close" title="Close (Alt+Shift+T)" aria-label="Close">${icon('close')}</button></div>
    <div class="notice"><h2>What happens to your data</h2><dl>
      <div><dt>Reads</dt><dd>Pages you visit, and data they load but don’t show. Anything you don’t pick is gone when you leave.</dd></div>
      <div><dt>Saves</dt><dd>Your trackers and settings, the details you pick, and the links and page addresses they came from. Only to show you your lists.</dd></div>
      <div><dt>Sends</dt><dd><strong>Nothing.</strong> It all stays in this browser.</dd></div>
    </dl></div>
    <div class="notice-actions"><button class="btn primary" data-act="agree">Agree</button><button class="btn" data-act="close">Not now</button>
      <a class="link" href="https://github.com/josh-uudal/page-sieve/blob/main/PRIVACY.md" target="_blank" rel="noopener noreferrer">Privacy policy</a></div>`;

  function render() {
    if (!S.built) return;
    host.classList.toggle('collapsed', S.collapsed);
    if (S.notice) {
      panel.innerHTML = NOTICE;
      return renderPill();
    }
    if (S.view === 'wizard') return renderWizard();
    pickRecipe();
    const list = recipes();
    if (!list.length) {
      panel.innerHTML =
        header('<span class="ttl">Page Sieve</span>') +
        `<div class="empty">
          <h2>No tracker for this site yet</h2>
          ${PS.app.others.length ? '' : '<p>Choose a preset when available or pick fields on the page. Each matching page you visit adds items to your list.</p>'}
          <div class="row2"><button class="btn primary" data-act="new">New tracker</button>
          <button class="link" data-act="guide">Read the guide</button></div>
        </div>${otherSites()}`;
      renderPill();
      loadCounts(PS.app.others);
      return;
    }
    const r = current();
    if (S.pop === 'turn' && !PS.app.matches(r)) S.pop = null;
    const d = derived(r);
    const { kinds } = d;
    const cols = orderedCols(r);
    panel.innerHTML =
      header(
        `<div class="who"><button class="tsel" data-act="tmenu" aria-haspopup="listbox" aria-expanded="${S.tmenu}" title="Switch tracker">
          <span>${esc(r.name)}</span>${icon('chev')}</button><div class="live"></div></div>`,
        `<button class="ib" data-act="pop" data-v="more" aria-haspopup="menu" aria-expanded="${S.pop === 'more'}" title="More" aria-label="More">${icon('more')}</button>`,
      ) +
      `<div class="tmenu" role="listbox" aria-label="Trackers" ${S.tmenu ? '' : 'hidden'}>${trackerOptions()}</div>
      <div class="pop" data-pop="more" role="menu" ${S.pop === 'more' ? '' : 'hidden'}>
        <button role="menuitem" data-act="guide">${icon('book')}Guide &amp; playground</button>
        <hr>
        <button role="menuitem" data-act="new">${icon('plus')}New tracker…</button>
        <button role="menuitem" data-act="edit">${icon('edit')}Edit this tracker…</button>
        <hr>
        <button role="menuitem" data-act="csv">${icon('out')}Export CSV<small data-role="nrows"></small></button>
        <button role="menuitem" data-act="json">${icon('out')}Export JSON</button>
        <hr>
        <button role="menuitem" data-act="clear">${icon('trash')}Clear list</button>
        <button role="menuitem" data-act="delete" class="danger">${icon('trash')}Delete tracker…</button>
      </div>
      <div class="pop" data-pop="page" role="menu" style="top:96px" ${S.pop === 'page' ? '' : 'hidden'}>
        <div class="h">Cards on the page that don't match</div>
        ${['off', 'dim', 'hide'].map(v => `<button role="menuitemradio" data-act="pagemode" data-v="${v}">${{ off: 'Leave them', dim: 'Dim them', hide: 'Hide them' }[v]}</button>`).join('')}
      </div>
      <div class="pop" data-pop="turn" role="dialog" aria-label="Turn pages" style="top:96px" ${S.pop === 'turn' ? '' : 'hidden'}>${turnPop()}</div>
      <div class="bar">
        <label class="search">${icon('search')}<input type="search" data-role="filter"
          value="${esc(S.filter)}" title="${esc(TIP.text)}" spellcheck="false" autocomplete="off" aria-label="Search all columns" aria-describedby="search-error"></label>
        <button class="tb" data-act="filters" aria-expanded="${S.showFilters}" title="Filter by field">${icon('tune')}Filters<span class="badge" hidden></span></button>
        <div class="search-error" id="search-error" role="status"></div>
        <div class="list-actions"><button class="tb" data-act="pop" data-v="page" aria-haspopup="menu" aria-expanded="${S.pop === 'page'}"
          title="Apply your filters to the cards on the page itself">${icon('eye')}<span class="k">On page</span><span data-role="pagelabel"></span></button>
        <button class="tb${isRunning() ? ' on' : ''}" data-act="pop" data-v="turn" aria-haspopup="dialog" aria-expanded="${S.pop === 'turn'}"
          ${PS.app.matches(r) ? 'title="Turn the pages of this search for you"' : 'disabled title="This tracker doesn&#39;t collect on this page"'}>${icon('turn')}Turn pages</button>
        <button class="tb view" data-act="view" title="Switch results view">${S.table ? 'List' : 'Table'}</button></div>
      </div>
      ${listUI.editor(S, d)}
      <div class="chips" hidden></div>
      <div id="formula-info" class="formula-info" hidden>
        <div role="status"><b></b><code tabindex="0"></code></div>
        <button class="ib" data-act="closeformula" aria-label="Close formula">${icon('close')}</button>
      </div>
      ${listUI.resultsBar(d, S.showFilters)}
      <div class="tw${S.table ? '' : ' compact'}"><table>
        <thead${S.table ? '' : ' hidden'}>
          <tr class="names">${cols.map(f => `<th data-sort="${esc(f.name)}" class="${kinds[f.name] === 'number' ? 'num' : ''}"></th>`).join('')}<th class="x"></th></tr>
        </thead>
        <tbody></tbody></table><div class="nohits" hidden></div></div>
      <div class="ft"></div>`;
    S.editor = { choices: d.choices };
    renderData();
    placePop();
  }

  // Header line: a turning-pages run (going or just ended), or the collecting dot + what happened on this page.
  function renderLive() {
    const r = current();
    const box = panel.querySelector('.live');
    if (!r || !box) return;
    const run = runStatus();
    panel.querySelector('.bar [data-v=turn]')?.classList.toggle('on', !!(run && run.running));
    tick(!!(run && run.running));
    let html;
    if (run) html = runLine(run);
    else {
      const stats = PS.app.pageStats[r.id];
      const dot = `<button class="dot${r.collecting ? '' : ' paused'}" data-act="pause"
        title="${r.collecting ? 'Collecting: click to pause' : 'Paused: click to collect from pages you visit'}">${r.collecting ? 'Collecting' : 'Paused'}</button>`;
      let live;
      if (!PS.app.matches(r)) {
        live = Object.keys(S.items).length ? `<span>· not on this page</span>
          <button class="link" data-act="openpage" data-id="${esc(r.id)}" title="Opens the last page it added items from, in a new tab. It covers ${esc(r.pathPattern)}">Open its page</button>`
          : `<span class="warn">Not on this page</span><span>· covers <code>${esc(r.pathPattern)}</code></span>`;
      }
      else if (!r.collecting) live = '<span>· not adding this page</span>';
      else if (stats && stats.cards === 0) live = '<span class="warn">No cards found here</span><span>· ⋯ → Edit to re-pick</span>';
      else live = `<span>· ${stats ? stats.cards : 0} here</span>` + (stats && stats.added ? `<span class="new">· +${stats.added} new</span>` : '');
      html = dot + live;
    }
    const focused = root.activeElement && root.activeElement.closest && root.activeElement.closest('.live [data-act]');
    box.innerHTML = html;
    if (focused) box.querySelector(`[data-act="${focused.dataset.act}"]`)?.focus();
  }

  // Everything that changes as items are collected or filters typed, updated in place so inputs keep focus.
  function renderData() {
    if (!S.built || S.view !== 'list') return;
    const r = current();
    renderPill();
    if (!r || !panel.querySelector('tbody')) return;
    const { list, total, kinds, count, matcher } = visibleRows();
    S.matcher = matcher;
    applyToPage(matcher);

    renderLive();

    // Toolbar: search placeholder, filter count, page mode.
    const search = panel.querySelector('input[data-role=filter]');
    search.placeholder = 'Search all columns';
    search.setAttribute('aria-invalid', !!S.errors['*']);
    search.classList.toggle('bad', !!S.errors['*']);
    panel.querySelector('#search-error').textContent = S.errors['*'] ? 'Invalid pattern. Search not applied.' : '';
    const badge = panel.querySelector('.tb .badge');
    badge.textContent = count;
    badge.hidden = !count;
    panel.querySelector('[data-role=pagelabel]').textContent = PAGE_LABEL[S.pageMode];
    panel.querySelector('[data-v=page]').classList.toggle('on', S.pageMode !== 'off' && (count > 0 || (!!S.filter.trim() && !S.errors['*'])));
    for (const b of panel.querySelectorAll('[data-act=pagemode]')) {
      b.classList.toggle('cur', b.dataset.v === S.pageMode);
      b.setAttribute('aria-checked', b.dataset.v === S.pageMode);
    }
    panel.querySelector('[data-role=nrows]').textContent = `${list.length} row${list.length === 1 ? '' : 's'}`;

    const chipBox = panel.querySelector('.chips');
    chipBox.innerHTML = listUI.chips(S, derived(r));
    chipBox.hidden = !chipBox.innerHTML;
    panel.querySelector('[data-role=count]').textContent = list.length + ' of ' + total + (total === 1 ? ' item' : ' items');
    panel.querySelector('[data-role=sort]').value = S.sort.col || '';
    const direction = panel.querySelector('[data-act=direction]');
    direction.hidden = !S.sort.dir;
    direction.innerHTML = icon(S.sort.dir > 0 ? 'up' : 'down');
    direction.title = S.sort.dir > 0 ? 'Ascending. Switch to descending' : 'Descending. Switch to ascending';
    direction.setAttribute('aria-label', direction.title);
    S.rules.forEach((rule, i) => {
      const error = S.errors[i];
      const msg = panel.querySelector('#error' + i);
      if (!msg) return;
      msg.textContent = error ? 'Skipped. ' + error : '';
      const control = msg.previousElementSibling.querySelector('input[data-role=cf], summary');
      control.classList.toggle('bad', !!error);
      control.setAttribute('aria-invalid', !!error);
      if (S.advanced || rule.op === 'raw') control.title = TIP[kinds[rule.col]] || '';
    });

    // Header names + sort arrows (updated in place so the filter inputs keep focus), each with the edge
    // that sets its width.
    const sortFocus = root.activeElement?.closest?.('.sortname')?.parentElement;
    const gripFocus = root.activeElement && root.activeElement.matches && root.activeElement.matches('.cg') && root.activeElement.dataset.col;
    for (const th of panel.querySelectorAll('thead:not([hidden]) th[data-sort]')) {
      const name = th.dataset.sort;
      const sorted = S.sort.col === name && S.sort.dir;
      const arr = sorted ? `<span class="arr">${icon(S.sort.dir > 0 ? 'up' : 'down')}</span>` : '';
      th.innerHTML = '<button class="sortname">' + esc(name) + arr + '</button>' +
        `<span class="cg" role="separator" aria-orientation="vertical" tabindex="0" aria-label="${esc(name)} column width"
          title="Drag to resize · double-click for the automatic width" data-col="${esc(name)}"></span>`;
      const calc = r.fields.find(f => f.name === name && PS.extract.isCalc(f));
      if (calc) th.querySelector('.sortname').insertAdjacentHTML('afterend', listUI.formulaButton(calc));
      th.title = `Sort by ${name} (${kinds[name] || 'text'})` + (calc ? `
= ${calc.formula}` : '');
      th.classList.toggle('sorted', !!sorted);
      th.classList.toggle('num', kinds[name] === 'number');
    }
    sortFocus?.querySelector('.sortname')?.focus();
    if (gripFocus) colGrip(gripFocus)?.focus();
    if (S.table || root.querySelector('style.colw')?.textContent) applyWidths();
    const cols = orderedCols(r);
    const here = PS.app.pageKeys;
    const compact = !S.table && listUI.compactRow(cols, kinds, matcher);
    const focusedRow = root.activeElement && root.activeElement.closest && root.activeElement.closest('tr.row');
    const focusKey = focusedRow && focusedRow.dataset.key;
    const focusRm = focusKey && root.activeElement.matches('.rm');
    panel.querySelector('tbody').innerHTML = list
      .map(x => {
        const cls = here.has(r.id + '|' + x.it.key) ? 'row here' : 'row';
        const start = `<tr class="${cls}" tabindex="0" data-key="${esc(x.it.key)}">`;
        const remove = `<button class="rm" data-act="rm" title="Remove (won't be added again)" aria-label="Remove">${icon('close')}</button>`;
        if (compact) return start + compact(x.vals, remove, S.expanded.get(x.it.key)) + '</tr>';
        const cells = cols
          .map(f => {
            const v = x.vals[f.name];
            if (PS.extract.isCalc(f)) return `<td class="num" title="${esc(f.name + ' = ' + f.formula)}">${esc(v?.display ?? v?.raw ?? '')}</td>`;
            if (!v) return '<td></td>';
            if (f.symbol) return PS.symbols.cell(f.symbol, v, esc);
            if (v.kind === 'image') return `<td><img src="${esc(v.src)}" loading="lazy" referrerpolicy="no-referrer" alt=""></td>`;
            const k = kinds[f.name];
            const num = (k === 'number' || k === 'date') && v.num != null;
            const shown = v.display ?? v.raw;
            return `<td class="${k === 'number' && num ? 'num' : ''}" title="${esc(shown)}">${esc(shown)}</td>`;
          })
          .join('');
        return start + cells + '<td class="x">' + remove + '</td></tr>';
      })
      .join('');
    if (inspection) {
      const field = inspection.id === r.id && r.fields.find(f => PS.extract.isCalc(f) && f.name === inspection.name);
      showFormula(field || null, inspection.origin);
    }
    if (focusKey) {
      const row = panel.querySelector(`tr.row[data-key="${CSS.escape(focusKey)}"]`);
      if (row) (focusRm ? row.querySelector('.rm') : row).focus();
    }

    const pr = S.pageResult;
    const pageNote = pr?.hidden ? pr.hidden + (S.pageMode === 'hide' ? ' hidden' : ' dimmed') + ' on page' : '';
    const empty = panel.querySelector('.nohits');
    empty.hidden = list.length > 0;
    empty.innerHTML = total ? '<strong>No matching items</strong>' + (pageNote || 'Your collected items are still here.') +
      '<div><button class="link" data-act="undo-filter">' + (S.filter ? 'Clear search' : 'Remove last filter') +
      '</button><button class="link" data-act="clearf">Clear all</button></div>' : '<strong>No items yet</strong>Open a matching page to collect items.';
    panel.querySelector('.ft').innerHTML =
      (pageNote ? '<span>' + pageNote + '</span>' : '') +
      (here.size ? '<span class="lg">This page</span>' : '');
  }

  // ---------- tracker switcher ----------

  const countText = id => {
    const n = id === S.recipeId ? Object.keys(S.items).length : S.counts[id];
    return n == null ? '…' : `${n} item${n === 1 ? '' : 's'}`;
  };

  function trackerOptions() {
    return (
      recipes()
        .map(x => {
          const cur = x.id === S.recipeId;
          return `<button class="topt${cur ? ' cur' : ''}" role="option" aria-selected="${cur}" data-act="pick" data-id="${esc(x.id)}">
            ${cur ? icon('check') : '<span></span>'}<span class="nm">${esc(x.name)}</span>
            ${PS.app.matches(x) ? '<span class="here" title="Collects on this page">This page</span>' : '<span></span>'}
            <span class="sub" data-count="${esc(x.id)}">${countText(x.id)} · ${esc(x.pathPattern)}</span></button>`;
        })
        .join('') +
      `<hr><button class="topt new" data-act="new">${icon('plus')}<span class="nm">New tracker…</span></button>`
    );
  }

  function setTrackerMenu(open) {
    S.tmenu = open;
    const box = panel.querySelector('.tmenu');
    const btn = panel.querySelector('.tsel');
    if (!box || !btn) return;
    btn.setAttribute('aria-expanded', open);
    if (!open) return box.setAttribute('hidden', '');
    box.innerHTML = trackerOptions();
    box.removeAttribute('hidden');
    (box.querySelector('.topt.cur') || box.querySelector('.topt')).focus();
    loadCounts();
  }

  // Trackers on other sites, shown where this site has none. Each opens the page it last added items from.
  function otherSites() {
    const sites = Map.groupBy(PS.app.others, x => x.host);
    if (!sites.size) return '';
    return `<section class="others" aria-label="Your trackers"><h2>Your trackers</h2>${[...sites]
      .map(([site, list]) => `<h3 title="${esc(site)}">${esc(site.replace(/^www\./, ''))}</h3>` + list
        .map(x => `<button class="oth" data-act="openpage" data-id="${esc(x.id)}" title="${esc(x.name)}: opens in a new tab">
          <span class="nm">${esc(x.name)}</span><span class="sub" data-count="${esc(x.id)}">${countText(x.id)}</span>${icon('open')}</button>`)
        .join(''))
      .join('')}</section>`;
  }

  async function openPage(id) {
    const r = [...recipes(), ...PS.app.others].find(x => x.id === id);
    if (!r) return;
    const seen = Object.values(await PS.store.getItems(id)).filter(it => it.sourcePage);
    const last = seen.reduce((a, b) => (a && a.seenAt >= b.seenAt ? a : b), null);
    // The panel opens there too, on this tracker.
    const ui = await PS.store.getUI();
    await PS.store.setUI({ open: { ...ui.open, [r.host]: true }, active: { ...ui.active, [r.host]: id } });
    window.open(last ? last.sourcePage : `https://${r.host}/`, '_blank', 'noopener,noreferrer');
  }

  // Item counts of the other trackers, filled in once read.
  async function loadCounts(list = recipes()) {
    for (const x of list) {
      if (x.id === S.recipeId) continue;
      const items = await PS.store.getItems(x.id);
      S.counts[x.id] = Object.values(items).filter(it => !it.removed).length;
      const sub = panel.querySelector(`.sub[data-count="${CSS.escape(x.id)}"]`);
      if (sub) sub.textContent = x.host === location.host ? `${countText(x.id)} · ${x.pathPattern}` : countText(x.id);
    }
  }

  async function switchTracker(id) {
    setTrackerMenu(false);
    if (id === S.recipeId) return panel.querySelector('.tsel')?.focus();
    if (isRunning()) await PS.autopage.stop('tracker');
    S.recipeId = id;
    S.sort = { col: null, dir: 0 };
    await setActive(id);
    await loadItems();
    render();
    panel.querySelector('.tsel')?.focus();
  }

  // ↑ ↓ Home End move between options; Esc closes and returns to the button.
  function trackerMenuKey(e) {
    const opts = [...panel.querySelectorAll('.tmenu .topt')];
    const i = opts.indexOf(root.activeElement);
    const go = j => opts[(j + opts.length) % opts.length].focus();
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(-1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      setTrackerMenu(false);
      if (e.key === 'Escape') panel.querySelector('.tsel')?.focus();
      if (e.key === 'Tab') return;
    } else return;
    e.preventDefault();
  }

  function renderPill() {
    const r = current();
    const run = runStatus();
    if (run && run.running) {
      // Minimised during a run: the badge shows how far it got.
      pill.innerHTML = `${icon('turn')}<span>${run.done}/${run.total}</span>`;
      pill.title = `Turning pages: ${run.catchUp ? 'catching up' : `${run.done} of ${run.total}`}. Click to expand, drag to move`;
      return;
    }
    pill.innerHTML = `${icon('list')}<span>${r ? Object.keys(S.items).length : 0}</span>`;
    pill.title = `${r ? r.name + ' — ' : ''}click to expand, drag to move`;
  }

  // Filter one column (or the search box, col "*") from outside the panel: the guide's examples.
  function applyFilter(col, expr) {
    const r = current();
    if (!r || S.view === 'wizard' || (col !== '*' && !r.fields.some(f => f.name === col))) return false;
    if (col === '*') S.filter = expr;
    else {
      const rule = PS.filters.guided(col, expr, derived(r).kinds[col]);
      const i = S.rules.findIndex(x => x.col === col);
      if (i < 0) S.rules.push(rule);
      else S.rules[i] = rule;
    }
    S.view = 'list';
    saveFilters(true); // A guide button applies a complete rule in one click.
    render();
    return true;
  }

  // The guide page, in its own tab (the background reuses an open one).
  function openGuide() {
    if (chrome.runtime.sendMessage) {
      // Fails quietly if the extension was reloaded since this page loaded (its scripts are orphaned).
      try {
        const sent = chrome.runtime.sendMessage({ type: 'ps:guide' });
        if (sent && sent.catch) sent.catch(() => {});
      } catch {}
    }
    else window.open(chrome.runtime.getURL('guide.html'), '_blank'); // test pages have no background
  }

  // ---------- wizard ----------

  function renderPreset(w) {
    const p = w.preset;
    const head = header(`<span class="ttl">${w.id ? 'Edit tracker' : w.choosing ? esc(p.title) : 'New tracker'}</span>`);
    const basics = p.options.filter(o => o.selected);
    if (!w.choosing) {
      panel.innerHTML = head + `<div class="wiz preset">
        <p class="ok">${icon('check')} ${p.cards.length} ${esc(p.items)} found on ${esc(p.name)}</p>
        ${duplicateNote(w, p.cards)}
        <h2>Use the ${esc(p.name)} preset</h2>
        <p class="hint">Start with ${esc(basics.map(o => o.field.name.toLowerCase()).join(', '))}. You can change the selection before saving.</p>
        <div class="preset-example"><strong>${esc(basics[0].sample)}</strong>
          <div>${esc(basics.slice(1).map(o => {
            if (/^(average )?rating$/i.test(o.field.name) && !o.field.symbol) return '★ ' + o.sample;
            return /^[\d,.]+$/.test(o.sample) ? o.field.name + ' ' + o.sample : o.sample;
          }).join(' · '))}</div></div>
        <button class="btn primary" data-act="choosepreset">Choose fields →</button>
        <h2 class="morefields">Custom setup</h2>
        <p class="hint">Click an item on the page, then pick the parts you want to track.</p>
        <button class="btn" data-act="manual">Pick fields on the page</button>
        </div><div class="actions"><button class="btn" data-act="wcancel">Cancel</button></div>`;
      return;
    }
    const rows = selected => p.options.map(({ field, sample, selected: basic }, i) => basic !== selected ? '' :
      `<label><input type="checkbox" data-role="preset" data-field="${esc(field.name)}" data-i="${i}" ${w.fields.includes(field) ? 'checked' : ''} ${field.key ? 'disabled' : ''}>
        ${esc(field.name)}<span title="${esc(sample)}">${field.key ? 'Required' : esc(sample)}</span></label>`).join('');
    panel.innerHTML = head + `<div class="wiz preset">
      <label class="lb" for="preset-name">Tracker name</label>
      <input class="name" id="preset-name" data-role="wname" value="${esc(w.name)}" placeholder="${esc(p.title)}">
      <div class="row2"><h2>Fields to track</h2><button class="link" data-act="resetpreset">${w.id ? 'Undo changes' : 'Reset to defaults'}</button></div>
      <p class="hint">Checked fields are outlined on the page. Hover or focus a field to see where it comes from.</p>
      ${rows(true)}
      ${basics.length < p.options.length ? '<h3 class="morefields">More fields</h3>' + rows(false) : ''}
      <button class="link morefields" data-act="customize">Customize fields and pages</button>
      </div><div class="actions preset-actions"><span role="status">${esc(presetStatus(w))}</span>
        ${w.id ? '<button class="btn" data-act="wcancel">Cancel</button>' : '<button class="btn" data-act="presetback">Back</button>'}
        <button class="btn primary" data-act="wsave">${w.id ? 'Save' : 'Start tracking'}</button></div>`;
  }

  // Every tracker that matches a page collects there, so two for the same cards fill two identical lists.
  function duplicateNote(w, cards) {
    if (w.id || PS.practice) return ''; // the guide's exercises make a second tracker on purpose
    const on = new Set(cards);
    const old = recipes().find(r => PS.app.matches(r) && PS.sel.findCards(r.card).some(c => on.has(c)));
    return old ? `<p class="hint dup" role="status">“${esc(old.name)}” already tracks these items. A second tracker makes a second list.
      <button class="link" data-act="editdup" data-id="${esc(old.id)}">Edit it instead</button></p>` : '';
  }

  // Unchecking a field can break a calculated field that uses it, so that is said here.
  function presetStatus(w) {
    for (const [i, f] of w.fields.entries()) {
      const error = PS.extract.isCalc(f) && formulaError(f, i);
      if (error) return `${f.name}: ${error}`;
    }
    return `${w.fields.length} of ${w.preset.options.length} selected`;
  }

  // The preset for a tracker being edited: its saved fields first, as they are and in their order,
  // then the preset's other fields.
  function presetFor(preset, fields) {
    const same = (a, b) => a.sel === b.sel && a.attr === b.attr && a.symbol === b.symbol && (a.regex || '') === (b.regex || '');
    const rows = sampleRows();
    const sampleOf = f => {
      const v = rows.map(row => row[f.name]).find(Boolean);
      return !v ? '—' : v.kind === 'image' ? 'Image' : v.display ?? v.raw;
    };
    const saved = fields.map(field => ({ field, selected: true,
      sample: preset.options.find(o => same(o.field, field))?.sample || sampleOf(field) }));
    const others = preset.options.filter(o => !fields.some(f => same(o.field, f)))
      .map(o => ({ ...o, selected: false, field: { ...o.field, name: uniqueName(o.field.name), key: undefined } }));
    return { ...preset, options: [...saved, ...others] };
  }

  function choosePreset(reset = false) {
    const w = S.wiz;
    if (!w.card) w.name = w.preset.title;
    w.choosing = true;
    if (reset || !w.fields.length) w.fields = w.preset.options.filter(o => o.selected).map(o => o.field);
    w.cards = w.preset.cards;
    w.card = w.preset.card;
    renderPreset(w);
    showWizMarks();
    panel.querySelector(reset ? '[data-act=resetpreset]' : '#preset-name')?.focus();
  }

  function startWizard(recipe, quick = null, manual = false) {
    stopForEdit();
    const cards = recipe ? PS.sel.findCards(recipe.card) : [];
    S.wiz = recipe
      ? {
          id: recipe.id,
          card: recipe.card,
          cards,
          fields: withKey(recipe.fields.map(f => (PS.extract.isCalc(f) ? { ...f } : { type: 'auto', regex: '', ...f }))),
          name: recipe.name,
          pattern: recipe.pathPattern,
          join: recipe.join || null,
          dataOpen: false,
          picking: null,
          open: new Set(),
        }
      : {
          id: null,
          card: null,
          cards: [],
          fields: [],
          name: '',
          pattern: PS.sel.suggestPattern(location.pathname),
          join: null,
          dataOpen: false,
          picking: null,
          open: new Set(),
        };
    if (quick) {
      S.wiz.quick = quick;
      const d = derived(recipe);
      S.wiz.preview = d.rows.slice(0, 3).map(row => row.vals);
      S.wiz.previewKey = recipe.fields.find(f => f.key)?.name;
      // A title starting with a street number can look numeric.
      S.wiz.inputs = recipe.fields.filter(f => !isTitle(f) && ['number', 'date'].includes(d.kinds[f.name])).map(f => f.name);
      S.wiz.fields.push({ name: '', formula: '' });
    }
    if (!recipe && !manual) S.wiz.preset = PS.presets?.detect();
    if (recipe && !quick) {
      const preset = PS.presets?.detect();
      if (preset?.card === recipe.card) {
        S.wiz.preset = presetFor(preset, S.wiz.fields);
        S.wiz.choosing = true;
      }
    }
    if (!quick) S.wiz.blocks = squareBlocks(cards);
    S.view = 'wizard';
    S.pop = null;
    S.tmenu = false;
    if (S.collapsed) {
      S.collapsed = false;
      applyLayout();
    }
    PS.pageFilter.clear(); // every card visible while picking
    render();
    if (S.wiz.preset && recipe) return choosePreset();
    if (S.wiz.preset) return panel.querySelector('[data-act=choosepreset]').focus();
    if (quick) return panel.querySelector('#calc-name').focus();
    showWizMarks();
    if (!recipe) pickCard();
  }

  function endWizard() {
    PS.picker.stop();
    PS.picker.clearMatches();
    const quick = S.wiz?.quick;
    S.wiz = null;
    S.view = 'list';
    render();
    if (quick) panel.querySelector('[data-act=quickcalc]')?.focus();
  }

  const picked = w => w.fields.filter(PS.extract.isPicked);

  function squareBlocks(cards) {
    const blocks = [];
    for (const card of cards) {
      const box = card.querySelector('.required-tags');
      if (box && PS.symbols.block(box, card)) blocks.push(box);
    }
    return blocks;
  }

  function showWizMarks(preview = null) {
    const w = S.wiz;
    if (!w) return PS.picker.clearMatches();
    const marks = w.cards.map(el => ({ el, kind: 'card' }));
    for (const f of preview ? [preview] : picked(w)) {
      for (const c of w.cards) {
        const el = PS.sel.resolve(c, f.sel);
        if (el) marks.push({ el: w.preset ? el.closest('.a-price') || el : el, kind: preview ? 'target' : 'field' });
      }
    }
    PS.picker.showMatches(marks);
  }

  function pickCard() {
    const w = S.wiz;
    w.picking = 'card';
    PS.picker.start({
      mode: 'card',
      hint: document.querySelector('.blurb .required-tags .rating') ? 'Click a work to select it, then click its title' : 'Click one item card',
      onPick(el) {
        PS.picker.stop();
        w.card = PS.sel.cardSelector(el);
        w.cards = PS.sel.findCards(w.card);
        w.blocks = squareBlocks(w.cards);
        // Fields picked against an older card choice may not fit any more.
        w.fields = w.fields.filter(f => !PS.extract.isPicked(f) || w.cards.some(c => PS.sel.resolve(c, f.sel)));
        w.open = new Set();
        showWizMarks();
        pickFields();
      },
      onCancel() {
        w.picking = null;
        renderWizard();
        panel.querySelector('[data-act=pickcard]')?.focus();
      },
    });
    renderWizard();
  }

  function pickFields() {
    const w = S.wiz;
    w.picking = 'field';
    PS.picker.start({
      mode: 'field',
      scope: w.cards,
      hint: picked(w).some(f => !f.symbol) ? 'Click more parts of any outlined card' : 'Click the title of any outlined card',
      onPick: addField,
      onCancel() {
        w.picking = null;
        renderWizard();
        panel.querySelector('[data-act=pickfields]')?.focus();
      },
    });
    renderWizard();
  }

  function addField(el) {
    const w = S.wiz;
    const card = w.cards.find(c => c === el || c.contains(el));
    if (!card) return;
    const img = el.tagName !== 'IMG' && !PS.extract.textOf(el).trim() && el.querySelector('img');
    if (img) el = img;
    // Any one of AO3's four squares adds all of them.
    const squares = PS.symbols.pick(el, card);
    if (squares) {
      for (const f of squares) if (!w.fields.some(x => x.symbol === f.symbol)) w.fields.push({ ...f, name: uniqueName(f.name) });
      withKey(w.fields);
      showWizMarks();
      return renderWizard();
    }
    const group = el.tagName === 'IMG' ? null : PS.extract.detectTags(card, el, w.cards);
    if (group) el = group;
    const sel = PS.sel.fieldSelector(card, el, w.cards);
    const attr = el.tagName === 'IMG' ? 'src' : 'text';
    if (w.fields.some(f => f.sel === sel && f.attr === attr)) return;
    const guess = PS.extract.guessName(el, picked(w).filter(f => !f.symbol).length);
    const name = uniqueName(group && guess !== 'Genres' ? 'Tags' : guess);
    w.fields.push({ name, sel, attr, type: group ? 'tags' : 'auto', regex: '' });
    if (group) w.open.add(w.fields.at(-1));
    withKey(w.fields);
    showWizMarks();
    renderWizard();
  }

  // The field whose link identifies each item is marked `key`, so moving fields around doesn't change
  // which one it is. Older trackers didn't mark it: it was the first text field, so that one gets it.
  function withKey(fields) {
    for (const f of fields) if (f.key && (PS.extract.isTags(f) || f.symbol)) delete f.key;
    if (!fields.some(f => f.key && PS.extract.isPicked(f) && f.attr !== 'src')) {
      const first = fields.find(f => PS.extract.isPicked(f) && f.attr !== 'src' && !PS.extract.isTags(f) && !f.symbol);
      if (first) first.key = true;
    }
    return fields;
  }

  function uniqueName(name) {
    const taken = new Set(S.wiz.fields.map(f => f.name.toLowerCase()));
    for (let i = 2, base = name; taken.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    return name;
  }

  // The first sample cards' values for every column, as the list will show them.
  function sampleRows() {
    const w = S.wiz;
    const now = Date.now();
    return w.cards.slice(0, 3).map(c => PS.extract.shownValues(PS.extract.capture(c, w.fields, w.join), w.fields, now, now));
  }

  const isTitle = f => /^(title|name)$/i.test(f.name) && f.type !== 'number';

  // A calculated field, started as {A} / {B} from the first two number columns.
  function addCalc() {
    const w = S.wiz;
    const rows = sampleRows();
    const nums = w.fields.filter(f => !isTitle(f) && !PS.extract.isCalc(f) && f.attr !== 'src' && rows.some(v => v[f.name] && v[f.name].kind === 'number'));
    const [a, b] = nums;
    const formula = a && b ? `{${a.name}} / {${b.name}}` : '';
    w.fields.push({ name: uniqueName(a && b ? `${a.name} / ${b.name}` : 'Calculated field'), formula });
    w.open.add(w.fields[w.fields.length - 1]);
    renderWizard();
    const inp = panel.querySelector(`input[data-role=fformula][data-i="${w.fields.length - 1}"]`);
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }

  // Columns a calculated field can use: every picked text column, and calculated fields above it.
  const refNames = i =>
    S.wiz.fields.filter((g, j) => g.attr !== 'src' && (!PS.extract.isCalc(g) || j < i)).map(g => g.name);

  const formulaError = (f, i) => (f.formula.trim() ? PS.formula.compile(f.formula, refNames(i)).error : null);

  // ---------- moving fields ----------

  function moveField(from, to) {
    const w = S.wiz;
    if (to < 0 || to >= w.fields.length || to === from) return false;
    w.fields.splice(to, 0, ...w.fields.splice(from, 1));
    w.renaming = null;
    return true;
  }

  // Re-draws just the field list (the editor keeps its scroll position) and slides the other rows
  // from where they were to their new spots.
  function renderFields(moving) {
    const box = panel.querySelector('.fields');
    if (!box) return;
    const before = new Map([...box.children].map(el => [el.dataset.uid, el.offsetTop]));
    box.innerHTML = fieldsHtml(moving);
    for (const el of box.children) {
      const dy = (before.get(el.dataset.uid) ?? el.offsetTop) - el.offsetTop;
      if (!dy || el.classList.contains('moving')) continue;
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px)`;
      el.offsetWidth; // start from the old spot
      el.style.transition = 'transform .16s ease';
      el.style.transform = '';
    }
  }

  // Drag a row by its grip: it follows the pointer and the others make room.
  function onGripDown(e) {
    const g = e.target.closest('.grip');
    if (!g || e.button !== 0 || !S.wiz) return;
    e.preventDefault();
    const f = S.wiz.fields[+g.dataset.i];
    const box = panel.querySelector('.fields');
    const scroller = panel.querySelector('.wiz');
    const row = () => box.querySelector(`.fitem[data-uid="${uid(f)}"]`);
    const grab = e.clientY - row().getBoundingClientRect().top;
    renderFields(f);
    const move = ev => {
      const sr = scroller.getBoundingClientRect();
      if (ev.clientY < sr.top + 28) scroller.scrollTop -= 10;
      else if (ev.clientY > sr.bottom - 28) scroller.scrollTop += 10;
      const el = row();
      const top = ev.clientY - box.getBoundingClientRect().top - grab; // where the row is being held
      const mid = top + el.offsetHeight / 2;
      const others = [...box.children].filter(x => x !== el);
      const to = others.filter(x => x.offsetTop + x.offsetHeight / 2 < mid).length;
      if (moveField(S.wiz.fields.indexOf(f), to)) renderFields(f);
      const now = row();
      now.style.transform = `translateY(${top - now.offsetTop}px)`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      // Settle into its slot, then draw the list normally again.
      let settled = false;
      const settle = () => {
        if (settled || !box.isConnected) return;
        settled = true;
        renderFields();
        row()?.querySelector('.grip').focus();
      };
      const el = row();
      el.style.transition = 'transform .16s ease';
      el.style.transform = '';
      el.addEventListener('transitionend', settle, { once: true });
      setTimeout(settle, 250); // in case no transition ran
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }

  // With a grip focused, ↑ / ↓ move that field.
  function gripKey(e) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const i = +e.target.dataset.i;
    const f = S.wiz.fields[i];
    if (!moveField(i, i + (e.key === 'ArrowUp' ? -1 : 1))) return;
    renderFields();
    panel.querySelector(`.fitem[data-uid="${uid(f)}"] .grip`).focus();
  }

  // Renaming a column keeps the calculated fields that use it working.
  function renameRefs(from, to) {
    const low = from.trim().toLowerCase();
    S.wiz.fields.forEach((f, j) => {
      if (!PS.extract.isCalc(f)) return;
      f.formula = f.formula.replace(/\{([^}]*)\}/g, (m, n) => (n.trim().toLowerCase() === low ? `{${to}}` : m));
      const inp = panel.querySelector(`input[data-role=fformula][data-i="${j}"]`);
      if (inp && inp.value !== f.formula) inp.value = f.formula;
    });
    for (const ref of panel.querySelectorAll('.ref')) {
      if (ref.dataset.name === from) ref.dataset.name = ref.textContent = to;
    }
    S.wiz.fields.forEach((f, j) => PS.extract.isCalc(f) && updateFieldPreview(j));
  }

  // Sample values from the first cards, shown the way the list will show them (type + extract applied).
  function samples(f) {
    const now = Date.now();
    const vals = !PS.extract.isPicked(f)
      ? sampleRows().map(v => v[f.name])
      : S.wiz.cards.slice(0, 3).map(c => PS.extract.shown(PS.extract.field(c, f), f, now));
    return vals
      .map(v => (!v ? '—' : v.kind === 'image' ? '[image]' : trunc(v.display ?? v.raw, 28)))
      .join('  ·  ');
  }

  function regexError(src) {
    if (!src) return null;
    try {
      new RegExp(src, 'i');
      return null;
    } catch (e) {
      return e.message;
    }
  }

  function fieldNote(f, i) {
    if (PS.extract.isCalc(f)) {
      const err = formulaError(f, i);
      if (err) return `<span class="note err">⚠ ${esc(err)}</span>`;
      return '<span class="note">Use + - * / and ( ). Date columns count in days: <code>today - {Updated}</code> = days since. A blank input or dividing by 0 gives a blank cell.</span>';
    }
    const err = regexError(f.regex);
    if (err) return `<span class="note err">⚠ ${esc(err)} — ignored until fixed</span>`;
    if (PS.extract.isTags(f)) return '<span class="note">Each tag is searchable. Extract runs per tag. Choose Text to read this as a single value.</span>';
    if (f.regex) return '<span class="note">Keeps the first ( group ), or the whole match. No match = blank cell.</span>';
    return '<span class="note">Optional. Example: <code>Ch\\.\\s*(\\d+)</code> keeps 45 from "Vol. 3 Ch. 45".</span>';
  }

  // Calculated fields depend on the others, so every column's samples are refreshed.
  function updateFieldPreview(i) {
    if (S.wiz.quick) return previewCalculation(S.wiz);
    S.wiz.fields.forEach((g, j) => {
      const s = panel.querySelector(`.samples[data-i="${j}"]`);
      if (s) s.textContent = s.title = samples(g);
    });
    const f = S.wiz.fields[i];
    const note = panel.querySelector(`.fset[data-i="${i}"] .note`);
    if (note) note.outerHTML = fieldNote(f, i);
    const calc = PS.extract.isCalc(f);
    const inp = panel.querySelector(`input[data-role=${calc ? 'fformula' : 'fregex'}][data-i="${i}"]`);
    if (inp) inp.classList.toggle('bad', !!(calc ? formulaError(f, i) : regexError(f.regex)));
  }

  // Field rows get a stable id so a re-drawn list can slide rows from their old spots.
  const uids = new WeakMap();
  let uidN = 0;
  const uid = f => uids.get(f) || (uids.set(f, ++uidN), uidN);
  const fitemClass = (f, moving) => 'fitem' + (f === moving ? ' moving' : '');
  const grip = (f, i) =>
    `<button class="grip" data-role="grip" data-i="${i}" title="Drag to move (or ↑ ↓)" aria-label="Move ${esc(f.name)}: up or down arrow">${icon('grip')}</button>`;

  function fieldsHtml(moving) {
    const w = S.wiz;
    const types = ['auto', 'number', 'text', 'date', 'tags'];
    const typeLabel = { auto: 'Auto', number: 'Number', text: 'Text', date: 'Date', tags: 'Tags' };
    return w.fields
      .map((f, i) => {
        if (PS.extract.isCalc(f)) return calcRow(f, i, moving);
        const isImg = f.attr === 'src';
        const open = w.open.has(f) && !isImg;
        const s = samples(f);
        const set = open
          ? `<div class="fset" data-i="${i}">
              <label>Type</label>
              <select data-role="ftype" data-i="${i}">${types
                .map(t => `<option value="${t}"${(f.type || 'auto') === t ? ' selected' : ''}>${typeLabel[t]}</option>`)
                .join('')}</select>
              <label>Extract</label>
              <input data-role="fregex" data-i="${i}" value="${esc(f.regex || '')}" placeholder="regex, e.g. Ch\\.\\s*(\\d+)"
                spellcheck="false" autocomplete="off" class="${regexError(f.regex) ? 'bad' : ''}">
              ${fieldNote(f, i)}
            </div>`
          : '';
        const tuned = (f.type && f.type !== 'auto') || f.regex;
        const data = PS.extract.isData(f);
        const nameTip = f.key
          ? "Column name. This field's link identifies each item."
          : data ? `Column name. From the page's data: ${f.data}` : 'Column name';
        return `<div class="${fitemClass(f, moving)}" data-uid="${uid(f)}"><div class="field${data ? ' data' : ''}">
            ${grip(f, i)}
            <input data-role="fname" data-i="${i}" value="${esc(f.name)}" title="${nameTip}">
            <span class="samples" data-i="${i}" title="${esc(s)}">${esc(s)}</span>
            ${isImg ? '<span></span>' : `<button class="ib${open || tuned ? ' on' : ''}" data-act="fset" data-i="${i}" title="Field settings: type, extract regex" aria-label="Field settings" aria-expanded="${open}">${icon('tune')}</button>`}
            <button class="ib" data-act="fdel" data-i="${i}" title="Remove field" aria-label="Remove field">${icon('close')}</button>
          </div>${set}</div>`;
      })
      .join('');
  }

  // ---------- page data ----------

  // What the site loaded for these cards: how they're matched, and the fields that can be added.
  function dataBox() {
    const w = S.wiz;
    const wrap = inner => `<div class="dbox">${inner}</div>`;
    if (!PS.data.count()) {
      return wrap(`<div class="dh">No data seen on this page yet. It works on sites that load their lists as data,
        as most modern sites do. Reload the page (or go to the next page) so the site loads its list again.</div>`);
    }
    const j = PS.data.detectJoin(w.cards);
    if (!j) {
      return wrap(`<div class="dh">The site loaded data, but none of it matches these cards. Try the next page, or
        re-pick the card.</div>`);
    }
    w.join = j.path;
    const card = w.cards.find(c => PS.data.recordFor(c, j.path));
    const rec = card ? PS.data.recordFor(card, j.path) : {};
    const used = new Set(w.fields.filter(PS.extract.isData).map(f => f.data));
    const rows = Object.entries(rec)
      .filter(([path]) => !used.has(path))
      .map(
        ([path, v]) => `<button class="drow" data-act="adddata" data-path="${esc(path)}" title="Add ${esc(path)} as a column">
          <span class="dk">${esc(PS.data.label(path))}</span><span class="dv">${esc(trunc(v, 60))}</span>${icon('plus')}</button>`,
      )
      .join('');
    return wrap(`<div class="dh">Matched <b>${j.matched} of ${j.total}</b> cards by <code>${esc(j.path)}</code>.
      Click a field to add it as a column. Values shown are from the first card.</div>
      <div class="dlist">${rows || '<div class="dh">Every field is already a column.</div>'}</div>`);
  }

  function refreshData() {
    const w = S.wiz;
    if (!w || S.view !== 'wizard') return;
    const box = panel.querySelector('.dbox');
    if (box && w.dataOpen) box.outerHTML = dataBox();
    w.fields.forEach((f, j) => {
      const el = panel.querySelector(`.samples[data-i="${j}"]`);
      if (el && !PS.extract.isPicked(f)) el.textContent = el.title = samples(f);
    });
  }

  function addDataField(path) {
    const w = S.wiz;
    w.fields.push({ name: uniqueName(PS.data.label(path)), data: path, type: 'auto', regex: '' });
    renderFields();
    refreshData();
  }

  // The list shortcut edits one new formula without exposing the card picker.
  function renderCalculation(w) {
    const i = w.fields.length - 1;
    const f = w.fields[i];
    const refs = w.inputs.length || w.preview.length ? w.inputs : refNames(i);
    const chips = refs.map(name => `<button class="ref" data-act="fref" data-i="${i}" data-name="${esc(name)}">${esc(name)}</button>`);
    panel.innerHTML = header('<span class="ttl">Calculated field</span>') + `
      <div class="wiz calculation">
        <p class="hint">Use a formula to add a number you can sort and filter by.</p>
        <label class="lb" for="calc-name">Field name</label>
        <input id="calc-name" aria-describedby="calc-feedback" data-role="fname" data-i="${i}" value="${esc(f.name)}" placeholder="Name this field" autocomplete="off">
        <label class="lb" for="calc-formula">Formula</label>
        <input id="calc-formula" data-role="fformula" data-i="${i}" value="${esc(f.formula)}" aria-describedby="calc-help calc-feedback" autocomplete="off" spellcheck="false">
        <p class="hint" id="calc-help">${chips.length ? 'Select a field to insert it.' : 'No numeric or date fields detected.'} Use +, -, *, / and parentheses. Dates count in days.</p>
        <div class="refs">${chips.join('')}</div>
        <div class="calc-preview" aria-live="polite"><b>Preview</b><div id="calc-feedback"></div></div>
      </div>
      <div class="actions"><button class="btn" data-act="wcancel">Cancel</button>
        <button class="btn primary" data-act="wsave">${w.quick === 'filter' ? 'Save &amp; filter' : 'Save field'}</button></div>`;
    previewCalculation(w);
  }

  function previewCalculation(w) {
    const f = w.fields.at(-1);
    const name = f.name.trim();
    const duplicate = w.fields.slice(0, -1).some(g => g.name.toLowerCase() === name.toLowerCase());
    const error = duplicate ? 'That field name is already in use.' : formulaError(f, w.fields.length - 1);
    const ready = !!(name && f.formula.trim() && !error);
    const feedback = panel.querySelector('#calc-feedback');
    feedback.classList.toggle('bad', !!error);
    feedback.textContent = error || (!name ? 'Enter a field name.' : !f.formula.trim() ? 'Enter a formula to see sample values.' : 'No saved items to preview.');
    if (ready && w.preview.length) {
      const now = Date.now();
      feedback.innerHTML = w.preview.map((vals, i) => {
        const title = vals[w.previewKey]?.raw || 'Item ' + (i + 1);
        const value = PS.formula.value(f.formula, vals, now)?.display ?? '—';
        return '<div><span>' + esc(title) + '</span><strong>' + esc(value) + '</strong></div>';
      }).join('');
    }
    panel.querySelector('[data-act=wsave]').disabled = !ready || !!w.saving;
    panel.querySelector('#calc-name').setAttribute('aria-invalid', String(duplicate));
    panel.querySelector('#calc-formula').setAttribute('aria-invalid', String(!!error && !duplicate));
    return ready;
  }

  function renderWizard() {
    const w = S.wiz;
    if (!w) return;
    if (w.preset) return renderPreset(w);
    if (w.quick) return renderCalculation(w);
    const n = w.cards.length;
    const cardDone = !!w.card && n > 0;
    const fieldsDone = picked(w).length > 0;
    const ao3 = cardDone && w.blocks.length > 0 && w.picking !== 'card';
    const missing = ao3 && PS.symbols.order.some(symbol => !w.fields.some(f => f.symbol === symbol));
    const hasTitle = w.fields.some(f => f.key);
    if (w.picking === 'field') {
      const hint = !hasTitle ? 'Click the title of any outlined work'
        : missing ? 'Click any outlined square to add rating, pairing, warnings and status'
        : 'AO3 squares added. Pick more fields or choose Done picking.';
      PS.picker.guide(ao3 ? hint : picked(w).some(f => !f.symbol)
        ? 'Click more parts of any outlined card' : 'Click the title of any outlined card',
        missing && hasTitle ? w.blocks : []);
    }
    const squareHelp = missing
      ? `<p class="hint" id="square-help">${hasTitle ? '' : 'Click the title of an outlined work. '}The four squares beside the title show rating, pairing, warnings and status. ${w.picking === 'field' ? 'Click any one on the page or use this button.' : ''}</p>
         <div class="row2"><button class="btn" data-act="add-squares" aria-describedby="square-help">Add AO3 squares</button></div>`
      : '<p class="hint ok">AO3 squares added.' + (hasTitle ? '' : ' Pick a title next.') + '</p>';
    const step = !cardDone ? 1 : !fieldsDone ? 2 : 3;
    const num = i => `<span class="n">${i < step ? icon('check') : i}</span>`;
    const cardRow =
      w.picking === 'card'
        ? `<button class="btn sm" data-act="stoppick">Cancel</button> <span class="ok live">Hover a card on the page and click it</span>`
        : `<button class="btn sm${cardDone ? '' : ' primary'}" data-act="pickcard">${cardDone ? 'Re-pick card' : 'Pick card'}</button>
           ${cardDone ? `<span class="ok">${n} card${n === 1 ? '' : 's'} found on this page</span>` : ''}
           ${w.card && !n ? '<span class="warn">No cards match on this page — re-pick.</span>' : ''}
           ${n === 1 ? '<span class="warn">Only 1 — press ↑ while picking to grab a bigger box.</span>' : ''}`;
    const scroll = panel.querySelector('.wiz')?.scrollTop;
    const fieldBtn =
      w.picking === 'field'
        ? '<button class="btn sm primary" data-act="stoppick">Done picking</button> <span class="ok live">Click parts of any outlined card</span>'
        : `<button class="btn sm" data-act="pickfields">${fieldsDone ? 'Pick more fields' : 'Pick fields'}</button>
           <button class="btn sm" data-act="addcalc"${fieldsDone ? '' : ' disabled'} title="Create a formula using other fields, like {Views} / {Chapters}">${icon('calc')}Calculated field</button>
           <button class="btn sm${w.dataOpen ? ' on' : ''}" data-act="datatoggle"${cardDone ? '' : ' disabled'} aria-expanded="${w.dataOpen}" title="Details the site loaded for each card but doesn't show">${icon('data')}Page data</button>`;

    panel.innerHTML =
      header(
        `<span class="ttl">${w.id ? 'Edit tracker' : 'New tracker'}</span>`,
        `<button class="ib" data-act="guide" title="Guide" aria-label="Guide">${icon('help')}</button>`,
      ) +
      `<div class="wiz">
        <section class="step ${cardDone ? 'done' : 'cur'}">
          ${num(1)}<h3>Pick an item card</h3>
          <p class="hint">Hover anything in the list — the highlight snaps to the whole card and outlines the similar
          ones. Click to choose. <code>↑</code> <code>↓</code> make the box bigger or smaller.</p>
          <div class="row2">${cardRow}</div>
          ${w.picking === 'card' ? '' : duplicateNote(w, w.cards)}
        </section>
        <section class="step ${cardDone ? '' : 'off'} ${step > 2 ? 'done' : step === 2 ? 'cur' : ''}">
          ${num(2)}<h3>Pick the fields to track</h3>
          ${ao3 ? squareHelp : `<p class="hint">Click parts of any outlined card: the title first (its link identifies the item), then
          rating, chapters, status… Rename columns here, drag ${icon('grip').replace('class="i"', 'class="i inl"')} to reorder them; the sliders button
          sets a field's type or an extract regex. <b>Calculated field</b> adds one worked out from the others, like views per chapter.</p>`}
          <div class="fields">${fieldsHtml()}</div>
          <div class="row2">${fieldBtn}</div>
          ${w.dataOpen ? dataBox() : ''}
        </section>
        <section class="step ${fieldsDone ? 'cur' : 'off'}">
          ${num(3)}<h3>Name it</h3>
          <label class="lb">Tracker name</label>
          <input data-role="wname" value="${esc(w.name)}" placeholder="${esc(defaultName())}">
          <label class="lb">Collect on pages of <code>${esc(location.host)}</code> matching</label>
          <input data-role="wpattern" value="${esc(w.pattern)}">
          <p class="hint" style="margin-top:6px"><code>*</code> = any one path part, <code>/**</code> at the end = this page and
          everything below it. <code>/**</code> alone = the whole site.</p>
        </section>
      </div>
      <div class="actions">
        <button class="btn" data-act="wcancel">Cancel</button>
        <button class="btn primary" data-act="wsave"${cardDone && fieldsDone ? '' : ' disabled'}>${w.id ? 'Save' : 'Save & start tracking'}</button>
      </div>`;
    if (scroll) panel.querySelector('.wiz').scrollTop = scroll;
  }

  function calcRow(f, i, moving) {
    const open = S.wiz.open.has(f);
    const s = samples(f);
    const chips = refNames(i)
      .map(n => `<button class="ref" data-act="fref" data-i="${i}" data-name="${esc(n)}" title="Insert {${esc(n)}}">${esc(n)}</button>`)
      .join('');
    const err = formulaError(f, i);
    const set = open
      ? `<div class="fset" data-i="${i}">
          <label>Formula</label>
          <input aria-label="Formula" data-role="fformula" data-i="${i}" value="${esc(f.formula)}" placeholder="{Views} / {Chapters}"
            spellcheck="false" autocomplete="off" class="${err ? 'bad' : ''}">
          <span class="refs">${chips}</span>
          ${fieldNote(f, i)}
        </div>`
      : '';
    return `<div class="${fitemClass(f, moving)}" data-uid="${uid(f)}"><div class="field calc">
        ${grip(f, i)}
        <input data-role="fname" data-i="${i}" value="${esc(f.name)}" aria-label="Calculated field name" title="Calculated field name">
        <span class="samples" data-i="${i}" title="${esc(s)}">${esc(s)}</span>
        <button class="ib on" data-act="fset" data-i="${i}" title="Formula" aria-label="Formula" aria-expanded="${open}">${icon('calc')}</button>
        <button class="ib" data-act="fdel" data-i="${i}" title="Remove column" aria-label="Remove column">${icon('close')}</button>
      </div>${set}</div>`;
  }

  function defaultName() {
    const t = (document.title || location.host).split(/[|\-–—]/)[0].trim();
    return t.slice(0, 40) || location.host;
  }

  async function saveWizard() {
    const w = S.wiz;
    if (!w || w.saving || !w.card || !w.fields.length) return;
    if (w.quick && !previewCalculation(w)) return;
    if (w.quick) panel.querySelector('[data-act=wsave]').disabled = true;
    w.saving = true; // a second click on Save would make a second tracker
    const old = w.id && recipes().find(r => r.id === w.id);
    const recipe = {
      id: w.id || 'r' + Date.now().toString(36),
      host: location.host,
      pathPattern: w.pattern.trim() || '/**',
      name: w.name.trim() || w.preset?.title || defaultName(),
      ...(PS.practice && w.preset && { preset: w.preset.name }),
      card: w.card,
      fields: withKey(w.fields).map(f =>
        PS.extract.isCalc(f)
          ? { name: f.name.trim() || 'Calculated field', formula: f.formula.trim() }
          : { ...f, name: f.name.trim() || 'Field', regex: (f.regex || '').trim() },
      ),
      join: w.join || null,
      collecting: old ? old.collecting : true,
      created: old ? old.created : Date.now(),
      ...(old?.next && { next: old.next }), // the Next link pointed at for turning pages
    };
    // Saved and known to the page before the list is drawn: drawing it earlier picked the site's
    // first tracker, because the new one wasn't in the list yet.
    await PS.store.saveRecipe(recipe);
    await setActive(recipe.id);
    await PS.app.refresh();
    S.recipeId = recipe.id;
    if (!old) S.sort = { col: null, dir: 0 };
    await loadItems();
    const filter = w.quick === 'filter';
    if (filter) {
      S.showFilters = true;
      S.rules.push(listUI.fresh(derived(recipe), recipe.fields.at(-1).name));
      saveFilters();
    }
    endWizard();
    if (filter) focusRule(S.rules.length - 1);
  }

  async function setActive(id) {
    const ui = await PS.store.getUI();
    await PS.store.setUI({ active: { ...(ui.active || {}), [location.host]: id } });
  }

  // ---------- events ----------

  function focusRule(i) {
    const row = panel.querySelector(`.rule [data-i="${i}"]`)?.closest('.rule');
    // A rule made by the square buttons has no row of its own. With no rules yet, the first button comes first.
    const square = panel.querySelector(S.rules[i] ? `.sqb[data-col="${CSS.escape(S.rules[i].col)}"]:is(.show, .hide)` : '.sqb');
    (row?.querySelector('input[data-role=cf], summary') || square || panel.querySelector('[data-act=add-rule]'))?.focus();
  }

  function rebuildRules(i) {
    saveFilters();
    render();
    if (S.showFilters) focusRule(i);
    else panel.querySelector('[data-act=filters]')?.focus();
  }

  let inspection = null;

  function showFormula(field, origin) {
    const box = panel.querySelector('#formula-info');
    if (!box) return;
    inspection = field ? { id: S.recipeId, name: field.name, origin } : null;
    box.hidden = !field;
    box.querySelector('b').textContent = field?.name || '';
    box.querySelector('code').textContent = field?.formula || '';
    for (const button of panel.querySelectorAll('[data-act=inspect]')) {
      button.setAttribute('aria-expanded', String(button.dataset.col === field?.name));
    }
  }

  function closeFormula() {
    const origin = inspection?.origin;
    showFormula(null);
    if (origin?.isConnected) origin.focus({ preventScroll: true });
    else panel.querySelector('[data-act=quickcalc]')?.focus();
  }

  async function onClick(e) {
    // A click on a column's edge (or the one that ends dragging it) only sets its width.
    if (S.noSort || e.target.closest('.cg')) return;
    const t = e.target.closest('[data-act], th[data-sort], tr.row');
    const act = t && t.dataset.act;
    // The line saying how the last turning-pages run ended goes away with the next click on a control.
    if (act) PS.autopage?.dismiss();
    // Any click other than a popover's own button closes the open popover (an item inside it included;
    // in the Turn pages popover, only its buttons do, so its number box can be used). Picking colours keeps it open.
    if (S.pop && !['pop', 'theme', 'mode'].includes(act) && (act || !e.target.closest('.pop[data-pop=turn]'))) setPop(null, act === 'pagemode');
    if (S.tmenu && act !== 'tmenu' && act !== 'pick' && !e.target.closest('.tmenu')) setTrackerMenu(false);
    if (!t) return;
    const r = current();
    if (t.matches('th[data-sort]')) {
      const col = t.dataset.sort;
      const k = r ? derived(r).kinds[col] : 'text';
      const first = k === 'number' || k === 'date' ? -1 : 1; // numbers/dates start high→low (newest), text A→Z
      if (S.sort.col !== col) S.sort = { col, dir: first };
      else if (S.sort.dir === first) S.sort.dir = -first;
      else S.sort = { col: null, dir: 0 };
      return renderData();
    }
    if (!act && t.matches('tr.row')) {
      const it = S.items[t.dataset.key];
      if (it && it.url) window.open(it.url, '_blank', 'noopener');
      return;
    }
    switch (act) {
      case 'close':
        return hide();
      case 'agree':
        // Only a real click counts. main.js takes it from there.
        return e.isTrusted && PS.store.agree();
      case 'collapse':
        S.collapsed = true;
        PS.store.setUI({ collapsed: true });
        render();
        return applyLayout();
      case 'layout':
        return setLayout(t.dataset.v);
      case 'theme':
      case 'mode':
        setTheme({ ...look, [act]: t.dataset.v });
        return PS.store.setTheme({ [act]: t.dataset.v });
      case 'push': {
        S.dockPush = !S.dockPush;
        const ui = await PS.store.getUI();
        PS.store.setUI({ dockPush: { ...(ui.dockPush || {}), [location.host]: S.dockPush } });
        applyLayout();
        render();
        return;
      }
      case 'tmenu':
        return setTrackerMenu(!S.tmenu);
      case 'pick':
        return switchTracker(t.dataset.id);
      case 'openpage':
        return openPage(t.dataset.id);
      case 'pop':
        if (S.tmenu) setTrackerMenu(false);
        if (t.dataset.v === 'turn' && S.pop !== 'turn' && r) await loadTurn(r);
        return setPop(S.pop === t.dataset.v ? null : t.dataset.v);
      case 'turnstart':
      case 'turncont': {
        if (!r || !PS.autopage) return;
        const n = String(panel.querySelector('input[data-role=turnn]')?.value ?? S.turnPages).trim() || 10; // empty box: 10
        if (PS.practice) {
          const input = panel.querySelector('[data-role=turnn]');
          if (!input.value || !input.reportValidity()) return input.focus();
          PS.practice.prepare();
          await PS.autopage.start(r.id, n, { pace: [1100, 1100] });
        } else await PS.autopage.start(r.id, n, act === 'turncont' ? { from: 'continue' } : {});
        return panel.querySelector('.live [data-act=turnstop]')?.focus();
      }
      case 'picknext':
        return r && pickNext(r);
      case 'turnstop':
        await PS.autopage?.stop();
        return panel.querySelector('.bar [data-v=turn]')?.focus();
      case 'view':
        S.table = !S.table;
        PS.store.setUI({ table: S.table });
        render();
        return panel.querySelector('[data-act=view]')?.focus();
      case 'tags': {
        const row = t.closest('tr.row');
        const key = row.dataset.key;
        const col = t.dataset.col;
        const expanded = S.expanded.get(key) || new Set();
        if (expanded.has(col)) expanded.delete(col);
        else expanded.add(col);
        if (expanded.size) S.expanded.set(key, expanded);
        else S.expanded.delete(key);
        const parent = t.closest('.tagline');
        const tags = PS.extract.shownItem(S.items[key], r)[col]?.tags;
        if (tags) {
          parent.outerHTML = listUI.tagLine(tags, col, S.matcher, expanded.has(col));
          row.querySelector(`[data-act=tags][data-col="${CSS.escape(col)}"]`)?.focus({ preventScroll: true });
        }
        return;
      }
      case 'squares': {
        const key = t.closest('tr.row').dataset.key;
        const expanded = S.expanded.get(key) || new Set();
        const open = !expanded.delete(listUI.SQUARES);
        if (open) expanded.add(listUI.SQUARES);
        if (expanded.size) S.expanded.set(key, expanded);
        else S.expanded.delete(key);
        t.setAttribute('aria-expanded', open);
        t.closest('.entry').querySelector('.sqwords').textContent = open ? t.getAttribute('aria-label') : '';
        return;
      }
      case 'square': {
        const { col, value } = t.dataset;
        const top = panel.querySelector('.builder').scrollTop;
        S.rules = PS.symbols.cycle(S.rules, col, value);
        saveFilters();
        render();
        panel.querySelector('.builder').scrollTop = top;
        return panel.querySelector(`.sqb[data-col="${CSS.escape(col)}"][data-value="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
      }
      case 'more-choices': {
        const box = t.closest('details');
        const list = box.querySelector('.checklist');
        const first = list.querySelectorAll('input').length;
        const i = +t.dataset.i;
        list.innerHTML = listUI.checklist(S.rules[i], i, S.editor, box.querySelector('.findtag')?.value, +t.dataset.limit);
        list.querySelectorAll('input')[first]?.focus();
        return;
      }
      case 'direction':
        S.sort.dir *= -1;
        return renderData();
      case 'advanced':
      case 'guided':
        S.advanced = act === 'advanced';
        if (!S.advanced) {
          const { kinds } = derived(r);
          S.rules = S.rules.map(rule => rule.op === 'raw' ? PS.filters.guided(rule.col, rule.value, kinds[rule.col]) : rule);
        }
        render();
        return panel.querySelector('[data-act=' + act + ']')?.focus();
      case 'filters':
      case 'edit-rule':
        S.showFilters = act === 'edit-rule' || !S.showFilters;
        PS.store.setUI({ showFilters: S.showFilters });
        render();
        if (S.showFilters) return focusRule(+(t.dataset.i || 0));
        return panel.querySelector('[data-act=filters]')?.focus();
      case 'add-rule': {
        const d = derived(r);
        const cols = listUI.ruleCols(d, S.advanced);
        const col = cols.find(c => !S.rules.some(rule => rule.col === c)) || cols[0];
        if (!col) return;
        S.rules.push(listUI.fresh(d, col));
        render();
        return panel.querySelector(`[data-role=rulefield][data-i="${S.rules.length - 1}"]`)?.focus();
      }
      case 'remove-rule':
        S.rules.splice(+t.dataset.i, 1);
        return rebuildRules(+t.dataset.i);
      case 'undo-filter':
        if (S.filter) S.filter = '';
        else {
          const i = S.rules.findLastIndex((rule, i) => !S.errors[i] && PS.filters.expression(rule).trim());
          if (i >= 0) S.rules.splice(i, 1);
        }
        return rebuildRules(0);
      case 'pagemode':
        S.pageMode = t.dataset.v;
        savePageMode();
        return renderData();
      case 'pause':
        if (r) await PS.store.saveRecipe({ ...r, collecting: !r.collecting });
        return;
      case 'guide':
        return openGuide();
      case 'clearf':
        S.rules = [];
        S.filter = '';
        S.any = false;
        saveFilters();
        render();
        return panel.querySelector('input[data-role=filter]')?.focus();
      case 'choosepreset':
        return choosePreset();
      case 'resetpreset':
        return choosePreset(true);
      case 'customize':
        S.wiz.preset = null;
        S.wiz.blocks = squareBlocks(S.wiz.cards);
        withKey(S.wiz.fields);
        renderWizard();
        showWizMarks();
        return panel.querySelector('[data-role=fname]')?.focus();
      case 'presetback':
        PS.picker.clearMatches();
        S.wiz.choosing = false;
        renderPreset(S.wiz);
        return panel.querySelector('[data-act=choosepreset]').focus();
      case 'manual':
        return startWizard(null, null, true);
      case 'new':
        return startWizard(null);
      case 'editdup':
        PS.picker.stop();
        endWizard();
        await switchTracker(t.dataset.id);
        return startWizard(current());
      case 'inspect': {
        if (inspection?.name === t.dataset.col) return showFormula(null);
        const field = r.fields.find(f => PS.extract.isCalc(f) && f.name === t.dataset.col);
        if (field) showFormula(field, t);
        return;
      }
      case 'closeformula':
        return closeFormula();
      case 'quickcalc':
        return r && startWizard(r, S.showFilters ? 'filter' : 'list');
      case 'edit':
        return r && startWizard(r);
      case 'csv':
        return exportCSV();
      case 'json':
        return exportJSON();
      case 'clear':
        if (r && confirm(`Clear all ${Object.keys(S.items).length} items from "${r.name}"? The tracker itself is kept.`)) {
          await PS.store.clearItems(r.id);
        }
        return;
      case 'delete':
        if (r && confirm(`Delete the tracker "${r.name}" and its ${Object.keys(S.items).length} items?`)) {
          // A run on it stops first (so it doesn't remember a search for the deleted tracker), and its note goes too.
          if (isRunning()) await PS.autopage.stop();
          PS.autopage?.dismiss();
          S.recipeId = null;
          await PS.store.deleteRecipe(r.id);
        }
        return;
      case 'rm': {
        e.stopPropagation();
        const key = t.closest('tr').dataset.key;
        if (r) await PS.store.removeItem(r.id, key);
        return;
      }
      case 'pickcard':
        return pickCard();
      case 'add-squares':
        addField(S.wiz.blocks[0]);
        panel.querySelector(S.wiz.picking ? '[data-act=stoppick]' : '[data-act=pickfields]')?.focus({ preventScroll: true });
        return;
      case 'pickfields':
        return pickFields();
      case 'stoppick':
        PS.picker.stop();
        S.wiz.picking = null;
        return renderWizard();
      case 'fset': {
        const f = S.wiz.fields[+t.dataset.i];
        if (S.wiz.open.has(f)) S.wiz.open.delete(f);
        else S.wiz.open.add(f);
        return renderWizard();
      }
      case 'datatoggle':
        S.wiz.dataOpen = !S.wiz.dataOpen;
        return renderWizard();
      case 'adddata':
        return addDataField(t.dataset.path);
      case 'addcalc':
        return addCalc();
      case 'fref': {
        const i = +t.dataset.i;
        const inp = panel.querySelector(`input[data-role=fformula][data-i="${i}"]`);
        if (!inp) return;
        const ref = `{${t.dataset.name}}`;
        const a = inp.selectionStart ?? inp.value.length;
        const b = inp.selectionEnd ?? inp.value.length;
        inp.value = inp.value.slice(0, a) + ref + inp.value.slice(b);
        inp.focus();
        inp.setSelectionRange(a + ref.length, a + ref.length);
        S.wiz.fields[i].formula = inp.value;
        return updateFieldPreview(i);
      }
      case 'fdel':
        S.wiz.fields.splice(+t.dataset.i, 1);
        S.wiz.renaming = null;
        withKey(S.wiz.fields);
        showWizMarks();
        return renderWizard();
      case 'wcancel':
        return endWizard();
      case 'wsave':
        return saveWizard();
    }
  }

  function onInput(e) {
    const role = e.target.dataset.role;
    const i = +e.target.dataset.i;
    if (role === 'filter') {
      S.filter = e.target.value;
      saveFilters();
      renderData();
    } else if (role === 'cf') {
      const rule = S.rules[i];
      if (S.advanced) rule.op = 'raw';
      rule.value = e.target.value;
      saveFilters();
      renderData();
    } else if (role === 'findtag') {
      const list = e.target.closest('details').querySelector('.checklist');
      list.innerHTML = listUI.checklist(S.rules[i], i, S.editor, e.target.value);
      list.scrollTop = 0;
    } else if (role === 'choice') {
      const box = e.target.closest('details');
      const values = S.rules[i].value.filter(v => v.toLowerCase() !== e.target.value.toLowerCase());
      if (e.target.checked) values.push(e.target.value);
      S.rules[i].value = values;
      box.querySelector('summary span').textContent = listUI.choiceLabel(values);
      saveFilters();
      renderData();
    } else if (role === 'fname') {
      // The name before this edit; formulas using it are updated when the edit is done (onChange).
      if (!S.wiz.renaming || S.wiz.renaming.i !== i) S.wiz.renaming = { i, from: S.wiz.fields[i].name };
      S.wiz.fields[i].name = e.target.value;
      if (S.wiz.quick) previewCalculation(S.wiz);
    } else if (role === 'fregex') {
      S.wiz.fields[i].regex = e.target.value;
      updateFieldPreview(i);
    } else if (role === 'fformula') {
      S.wiz.fields[i].formula = e.target.value;
      updateFieldPreview(i);
    } else if (role === 'turnn') {
      S.turnPages = e.target.value;
    } else if (role === 'wname') {
      S.wiz.name = e.target.value;
    } else if (role === 'wpattern') {
      S.wiz.pattern = e.target.value;
    }
  }

  async function onChange(e) {
    const role = e.target.dataset.role;
    const i = +e.target.dataset.i;
    const value = e.target.value;
    if (role === 'preset') {
      const w = S.wiz;
      const checked = new Set(Array.from(panel.querySelectorAll('[data-role=preset]:checked'), el => +el.dataset.i));
      w.fields = w.preset.options.filter((o, index) => o.field.key || checked.has(index)).map(o => o.field);
      showWizMarks();
      panel.querySelector('.preset-actions span').textContent = presetStatus(w);
      return;
    }
    if (role === 'sort') {
      const kind = derived(current()).kinds[value];
      S.sort = { col: value || null, dir: !value ? 0 : kind === 'text' || kind === 'tags' ? 1 : -1 };
      return renderData();
    }
    if (role === 'match') {
      S.any = value === 'any';
      saveFilters();
      return renderData();
    }
    if (role === 'rulefield') {
      S.rules[i] = listUI.fresh(derived(current()), value);
      return rebuildRules(i);
    }
    if (role === 'ruleop') {
      const rule = S.rules[i];
      const multi = ['one', 'all', 'none'].includes(value);
      if (value === 'raw') rule.value = PS.filters.expression(rule);
      else if (multi !== Array.isArray(rule.value) || rule.op === 'raw') rule.value = multi ? [] : '';
      rule.op = value;
      return rebuildRules(i);
    }
    if (role === 'fname' && S.wiz?.quick) return;
    if (role === 'fname' && S.wiz && S.wiz.renaming) {
      const { i, from } = S.wiz.renaming;
      S.wiz.renaming = null;
      const to = S.wiz.fields[i] && S.wiz.fields[i].name;
      if (to != null && to !== from) renameRefs(from, to);
    } else if (role === 'ftype') {
      const i = +e.target.dataset.i;
      S.wiz.fields[i].type = e.target.value;
      updateFieldPreview(i);
    }
  }

  // Dragging by the header; position is remembered.
  function onDragStart(e) {
    const hd = e.target.closest('[data-drag]');
    if (!hd || S.layout === 'dock' || e.button !== 0 || e.target.closest('button, select, input')) return;
    e.preventDefault();
    const rect = host.getBoundingClientRect();
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;
    const move = ev => placeAt(ev.clientX - dx, ev.clientY - dy);
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      const r = host.getBoundingClientRect();
      S.pos = { x: r.left, y: r.top };
      PS.store.setUI({ pos: S.pos });
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  }

  // ---------- docked layout ----------

  // While docked, <html> gets a right margin the width of the panel so the page isn't covered.
  // The page's own inline margin-right (if any) is remembered and put back exactly.
  let pushed = null; // { value, priority } of <html>'s inline margin-right before we changed it
  function setPush(px) {
    const el = document.documentElement;
    if (px) {
      if (!pushed) pushed = { value: el.style.getPropertyValue('margin-right'), priority: el.style.getPropertyPriority('margin-right') };
      el.style.setProperty('margin-right', px + 'px', 'important');
    } else if (pushed) {
      if (pushed.value) el.style.setProperty('margin-right', pushed.value, pushed.priority);
      else el.style.removeProperty('margin-right');
      pushed = null;
    }
  }

  // Puts the panel where S.layout says: docked on the right, or floating at its saved spot.
  let wasDocked = false;
  function applyLayout() {
    if (!S.built) return;
    const docked = S.open && S.layout === 'dock' && !S.collapsed;
    host.classList.toggle('docked', docked);
    if (docked) {
      // Clamped for this window only: S.dockWidth keeps the width the person chose for wider windows.
      const w = PS.layout.clampDock(S.dockWidth, viewW());
      Object.assign(host.style, { left: 'auto', top: '0', right: '0', bottom: '0', visibility: 'visible' });
      panel.style.width = w + 'px';
      panel.style.height = '';
      const grip = root.querySelector('.dgrip');
      grip.setAttribute('aria-valuenow', w);
      grip.setAttribute('aria-valuemax', PS.layout.clampDock(Infinity, viewW()));
      setPush(S.dockPush ? w : 0);
    } else {
      setPush(0);
      if (wasDocked) {
        Object.assign(host.style, { right: '', bottom: '' });
        panel.style.width = S.floatSize ? S.floatSize.w + 'px' : '';
        panel.style.height = S.floatSize ? S.floatSize.h + 'px' : '';
        placeInitial(S.pos);
      }
    }
    wasDocked = docked;
  }

  async function setLayout(layout) {
    S.layout = layout === 'dock' ? 'dock' : 'float';
    S.collapsed = false;
    PS.store.setUI({ layout: S.layout, collapsed: false });
    render();
    applyLayout();
    panel.querySelector('[data-act=pop][data-v=view]')?.focus();
  }

  // Back from the badge to the panel (badge click, or the guide's Show panel).
  function expand() {
    S.collapsed = false;
    autoBadge = false;
    PS.store.setUI({ collapsed: false });
    render();
    applyLayout();
    if (S.layout !== 'dock') reclamp();
  }

  // A narrow window has no room for the dock beside the page: it shows as the badge until opened, and comes
  // back by itself when the window widens. Not saved, so other windows keep their dock.
  let narrow = false;
  let autoBadge = false;
  function fitDock() {
    const was = narrow;
    narrow = PS.layout.tooNarrow(viewW());
    if (narrow === was || S.layout !== 'dock' || S.view === 'wizard' || S.collapsed !== (autoBadge && !narrow)) return false;
    S.collapsed = autoBadge = narrow;
    return true;
  }

  // Dragging the left edge of the docked panel (or ←/→ on it) sets its width.
  function resizeDock(width) {
    S.dockWidth = PS.layout.clampDock(width, viewW());
    applyLayout();
  }
  function onDockGripDown(e) {
    if (e.button !== 0) return;
    e.preventDefault();
    let frame = 0;
    let x = 0;
    const move = ev => {
      x = ev.clientX;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        resizeDock(viewW() - x);
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      if (frame) {
        cancelAnimationFrame(frame); // apply the last position before saving it
        frame = 0;
        resizeDock(viewW() - x);
      }
      PS.store.setUI({ dockWidth: S.dockWidth });
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  }
  function onDockGripKey(e) {
    const step = e.shiftKey ? 64 : 16;
    if (e.key === 'ArrowLeft') resizeDock(S.dockWidth + step);
    else if (e.key === 'ArrowRight') resizeDock(S.dockWidth - step);
    else return;
    e.preventDefault();
    PS.store.setUI({ dockWidth: S.dockWidth });
  }

  // Visible area, not counting the page's scrollbars (innerWidth includes them).
  const viewW = () => document.documentElement.clientWidth || innerWidth;
  const viewH = () => document.documentElement.clientHeight || innerHeight;

  // Keep the whole panel (or badge) inside the window.
  function placeAt(x, y) {
    const w = host.offsetWidth || 460;
    const h = host.offsetHeight || 40;
    x = Math.max(0, Math.min(viewW() - w - 4, x));
    y = Math.max(0, Math.min(viewH() - h - 4, y));
    host.style.left = x + 'px';
    host.style.top = y + 'px';
  }

  // First placement: the saved spot, or top right. A tab that hasn't been laid out yet can report a
  // 0×0 window; then wait for the first resize instead of parking the panel in the corner.
  let pendingPos; // undefined = placed; null = default spot pending; { x, y } = saved spot pending
  function placeInitial(pos) {
    if (viewW() < 200 || viewH() < 150) {
      pendingPos = pos || null;
      return;
    }
    pendingPos = undefined;
    if (pos) placeAt(pos.x, pos.y);
    else placeAt(viewW() - host.offsetWidth - 20, 80);
    host.style.visibility = 'visible';
  }

  function reclamp() {
    if (pendingPos !== undefined) return placeInitial(pendingPos);
    const r = host.getBoundingClientRect();
    placeAt(r.left, r.top);
  }

  function build() {
    host = document.createElement('ps-panel');
    // Invisible until placeInitial() puts it in its spot: laid out (so it can be measured) but not shown.
    host.setAttribute('style', 'all:initial;position:fixed;z-index:2147483647;top:80px;left:0;display:block;visibility:hidden;');
    // Closed, so a site's scripts can't read the user's lists or the trackers they have on other sites.
    root = host.attachShadow({ mode: 'closed' });
    PS.fonts.load(PS.fonts.viaBackground);
    root.innerHTML = `<style class="theme"></style><style>${STYLE}</style><div class="panel"></div><button class="pill" data-act="expand"></button>
      <div class="dgrip" role="separator" aria-orientation="vertical" aria-label="Panel width" tabindex="0"
        aria-valuemin="${PS.layout.MIN_DOCK}" title="Drag to resize (or ← →)"></div>`;
    panel = root.querySelector('.panel');
    pill = root.querySelector('.pill');
    root.querySelector('.dgrip').addEventListener('pointerdown', onDockGripDown);
    root.querySelector('.dgrip').addEventListener('keydown', onDockGripKey);
    // The minimized badge: drag to move it, click to expand. A drag doesn't count as a click.
    let pillDraggedAt = 0;
    pill.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const rect = host.getBoundingClientRect();
      const sx = e.clientX;
      const sy = e.clientY;
      let dragging = false;
      const move = ev => {
        if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        dragging = true;
        pill.classList.add('dragging');
        placeAt(rect.left + ev.clientX - sx, rect.top + ev.clientY - sy);
      };
      const up = () => {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', up, true);
        pill.classList.remove('dragging');
        if (!dragging) return;
        pillDraggedAt = Date.now();
        const r = host.getBoundingClientRect();
        S.pos = { x: r.left, y: r.top };
        PS.store.setUI({ pos: S.pos });
      };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', up, true);
    });
    pill.addEventListener('click', e => {
      e.stopPropagation();
      if (Date.now() - pillDraggedAt < 400) return;
      expand();
    });
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    // Preview one field without changing the selection. Restore all checks on leaving its row.
    function previewField(e) {
      const w = S.wiz;
      if (!w?.preset || !w.choosing) return;
      const row = e.target.closest?.('.preset label:not(.lb)');
      if (!row || (e.relatedTarget instanceof Node && row.contains(e.relatedTarget))) return;
      const leaving = e.type === 'mouseout' || e.type === 'focusout';
      const input = row.querySelector('[data-role=preset]');
      if (input) showWizMarks(leaving ? null : w.preset.options[input.dataset.i].field);
    }
    for (const type of ['mouseover', 'mouseout', 'focusin', 'focusout']) root.addEventListener(type, previewField);
    root.addEventListener('pointerdown', onDragStart);
    root.addEventListener('pointerdown', onGripDown);
    root.addEventListener('pointerdown', onColGripDown);
    root.addEventListener('dblclick', e => {
      const g = e.target.closest('.cg');
      if (!g) return;
      setColWidth(g.dataset.col, null);
      saveWidths();
    });
    root.addEventListener('keydown', e => {
      if (onColGripKey(e)) return;
      if (inspection && S.view === 'list' && e.key === 'Escape' && !S.pop && !e.target.closest('details[open]')) {
        e.preventDefault();
        return closeFormula();
      }
      if (S.wiz?.quick && e.key === 'Escape' && !S.pop) {
        e.preventDefault();
        return endWizard();
      }
      if (e.key === 'Escape' && e.target.closest('.builder')) {
        const details = e.target.closest('details[open]');
        if (details) {
          details.open = false;
          return details.querySelector('summary').focus();
        }
        return panel.querySelector('[data-act=filters]').click();
      }
      if (S.pop && e.key === 'Escape') {
        e.preventDefault();
        return setPop(null, true);
      }
      // Enter in the Turn pages number box: the popover's main button (Start, or Continue).
      if (e.key === 'Enter' && e.target.dataset && e.target.dataset.role === 'turnn') {
        e.preventDefault();
        panel.querySelector('.pop[data-pop=turn] .btn.primary')?.click();
        return;
      }
      // ↑ ↓ Home End move through the open menu's items (in a number box, ↑ ↓ change the number).
      if (S.pop && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) && !(e.target.matches && e.target.matches('input'))) {
        const items = [...panel.querySelectorAll(`.pop[data-pop="${S.pop}"] button:not([hidden])`)];
        if (items.length) {
          const i = items.indexOf(root.activeElement);
          const go = { ArrowDown: i + 1, ArrowUp: i < 0 ? -1 : i - 1, Home: 0, End: -1 }[e.key];
          items[(go + items.length) % items.length].focus();
          e.preventDefault();
          return;
        }
      }
      if (e.key === 'Enter' && e.target.matches && e.target.matches('tr.row')) {
        const it = S.items[e.target.dataset.key];
        if (it && it.url) window.open(it.url, '_blank', 'noopener');
        return;
      }
      if (S.tmenu) trackerMenuKey(e);
      else if (e.target.dataset && e.target.dataset.role === 'grip') gripKey(e);
    });
    // Clicks inside the panel reach the page with the panel as their target (shadow DOM).
    document.addEventListener('pointerdown', e => {
      if (e.target === host) return;
      if (S.pop) setPop(null);
      if (S.tmenu) setTrackerMenu(false);
    }, true);
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.target === host || PS.picker.active()) return;
      if (S.pop) setPop(null);
      if (S.tmenu) setTrackerMenu(false);
    }, true);
    // Keep the site's keyboard shortcuts from firing while typing in the panel.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      root.addEventListener(type, e => {
        if (e.key !== 'Escape' || !PS.picker.active()) e.stopPropagation();
      });
    }
    let sizeTimer;
    new ResizeObserver(() => {
      clearTimeout(sizeTimer);
      if (!panel.offsetWidth || S.notice || host.classList.contains('docked')) return; // the dock's width is saved by its grip
      sizeTimer = setTimeout(() => {
        if (S.notice || host.classList.contains('docked')) return;
        S.floatSize = { w: panel.offsetWidth, h: panel.offsetHeight };
        PS.store.setUI({ size: S.floatSize });
      }, 400);
    }).observe(panel);
    window.addEventListener('resize', () => {
      if (!S.open) return;
      if (fitDock()) {
        render();
        applyLayout();
      } else if (host.classList.contains('docked')) applyLayout();
      else reclamp();
    });
    // Leaving the page: give <html> its margin back; coming back from the back/forward cache: dock again.
    window.addEventListener('pagehide', () => setPush(0));
    window.addEventListener('pageshow', e => e.persisted && S.open && applyLayout());
    // A tab opened in the background may only get its real size once it's shown.
    document.addEventListener('visibilitychange', () => S.open && pendingPos !== undefined && reclamp());
    S.built = true;
  }

  async function show() {
    if (!S.built) build();
    if (!host.isConnected) document.documentElement.appendChild(host);
    const [ui, saved] = await Promise.all([PS.store.getUI(), PS.store.getTheme()]);
    setTheme(saved);
    const opening = !S.open;
    if (opening) {
      S.collapsed = !!ui.collapsed;
      S.showFilters = !!ui.showFilters;
      S.table = !!ui.table;
      S.layout = ui.layout === 'dock' ? 'dock' : 'float';
      narrow = autoBadge = false;
      fitDock();
      S.dockWidth = ui.dockWidth || PS.layout.DEFAULT_DOCK;
      S.dockPush = (ui.dockPush || {})[location.host] !== false;
      S.pos = ui.pos || null;
      S.floatSize = ui.size || null;
      if (ui.size && S.layout !== 'dock') {
        panel.style.width = ui.size.w + 'px';
        panel.style.height = ui.size.h + 'px';
      }
      if (!PS.app.agreed) S.collapsed = false; // the notice is never opened as the badge
    }
    const asked = S.notice; // the notice was up, and may just have been agreed to
    if (opening || asked) S.recipeId = (ui.active && ui.active[location.host]) || S.recipeId;
    S.notice = !PS.app.agreed;
    S.open = true;
    if (opening) host.style.visibility = 'hidden'; // until placed, so it doesn't flash at its old spot
    host.style.display = 'block';
    if (!S.notice) {
      pickRecipe();
      await loadItems();
    }
    const focused = asked && root.activeElement;
    render();
    if (focused) (panel.querySelector('.btn.primary') || panel.querySelector('button')).focus();
    if (opening) {
      // Placed after rendering so the panel's real size is known.
      if (S.layout === 'dock' && !S.collapsed) applyLayout();
      else placeInitial(ui.pos);
    }
    if (!S.notice && !(ui.open || {})[location.host]) await PS.store.setUI({ open: { ...(ui.open || {}), [location.host]: true } });
  }

  async function hide() {
    // Closing the panel stops a turning-pages run (minimising doesn't): a run is always visible and stoppable.
    if (isRunning()) await PS.autopage.stop('closed');
    if (S.view === 'wizard') endWizard();
    S.open = false;
    S.pop = null;
    S.tmenu = false;
    PS.pageFilter.clear(); // closing the panel puts the site's page back as it was
    S.pageResult = null;
    // Undock while closed (margin back, floating styles restored): another tab may switch the layout
    // before this one opens again.
    applyLayout();
    if (host) host.style.display = 'none';
    const ui = await PS.store.getUI();
    // Before the user has agreed, a site they haven't used the panel on isn't written down.
    if (S.notice && !(ui.open || {})[location.host]) return;
    await PS.store.setUI({ open: { ...(ui.open || {}), [location.host]: false } });
  }

  let pending = false;
  PS.panel = {
    root: () => root, // for the guide and the tests; sites can't see PS
    show,
    hide,
    // Dock (true) or float (false), as if picked in the View menu.
    dock: on => setLayout(on ? 'dock' : 'float'),
    setTheme,
    applyFilter,
    newTracker: () => startWizard(null),
    editTracker: () => current() && startWizard(current()),
    // Live checkpoints for the playground.
    state: () => ({ open: S.open, collapsed: S.collapsed, view: S.view, recipeId: S.recipeId, colFilters: columnExpressions(), filter: S.filter,
      pageMode: S.pageMode, any: S.any, ruleCount: S.rules.length, removed: S.removedKeys.size,
      draft: S.wiz && { id: S.wiz.id, card: S.wiz.card, picking: S.wiz.picking, fields: S.wiz.fields.map(f => ({ sel: f.sel })) },
    }),
    expand: () => S.open && S.collapsed && expand(),
    toggle: () => (S.open ? hide() : show()),
    isOpen: () => S.open,
    // The extension was reloaded or removed while this page stayed open: this copy can't reach it any more,
    // so it takes away its panel and the docked margin (a copy opened after the reload starts clean).
    teardown() {
      setPush(0);
      host?.remove();
      S.open = false;
    },
    // A turning-pages run started, moved on or ended (autopage.js): redraw the header line and the badge.
    runChanged() {
      if (!S.built || !S.open || S.view !== 'list') return;
      const was = root.activeElement;
      const onStop = !!(was && was.dataset && was.dataset.act === 'turnstop');
      renderPill();
      renderLive();
      refreshTurnPop();
      // A run that ends by itself takes its Stop button away: the focus goes to the Turn pages button.
      const now = root.activeElement;
      if (onStop && !(now && now.dataset && now.dataset.act === 'turnstop')) panel.querySelector('.bar [data-v=turn]')?.focus();
    },
    // Coalesced refresh after collection or storage changes.
    update() {
      if (!S.open || S.notice || pending) return;
      pending = true;
      Promise.resolve().then(async () => {
        pending = false;
        if (S.view !== 'list') return;
        // Another tab added items: only the counts change, so the list of sites keeps its scroll and focus.
        if (!recipes().length && panel.querySelector('.others')) return loadCounts(PS.app.others);
        const before = S.recipeId;
        pickRecipe();
        await loadItems();
        if (before !== S.recipeId || !panel.querySelector('tbody')) render();
        else renderData();
      });
    },
    // Mark the page's cards again (the site may have re-drawn them) without redrawing the list.
    // The site loaded more data (content/pagedata.js).
    dataChanged: refreshData,
    refilter() {
      if (!S.open || S.view !== 'list') return;
      const before = JSON.stringify(S.pageResult);
      applyToPage();
      if (JSON.stringify(S.pageResult) !== before) renderData();
    },
    // Recipes list changed (saved, deleted, toggled) — rebuild the header and filter row too.
    async reload() {
      if (!S.open || S.notice || S.view !== 'list') return;
      pickRecipe();
      await loadItems();
      // A storage notification after Save & filter can redraw the focused input.
      const active = root.activeElement;
      const rule = active?.matches('[data-role=cf]') ? S.rules[active.dataset.i] : null;
      const shortcut = active?.matches('[data-act=quickcalc]');
      const note = panel.querySelector('.toast'); // a toast shown by the save that caused this stays up
      render();
      if (note) panel.appendChild(note);
      if (rule && S.rules.includes(rule)) focusRule(S.rules.indexOf(rule));
      else if (shortcut) panel.querySelector('[data-act=quickcalc]')?.focus();
    },
  };
})(window.__PS);
