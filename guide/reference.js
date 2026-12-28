// Reference examples only read the sample books. No tracker or exercise state lives here.
(function (PS) {
  const dialog = document.querySelector('#reference');
  const $ = selector => dialog.querySelector(selector);
  const topics = window.GUIDE_SECTIONS;
  const example = $('#example');
  const controls = $('#exampleControls');
  const result = $('#exampleResult');
  const esc = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const select = (label, options) => `<label>${label}<select>${options.map(o => `<option>${esc(o)}</option>`).join('')}</select></label>`;
  const input = (label, value, type = 'text') => `<label>${label}<input type="${type}" value="${esc(value)}" autocomplete="off"></label>`;
  const pair = (label, value) => `<div class="ref-pair"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const buttons = (label, options) => `<div class="ref-options" role="group" aria-label="${label}">${options.map((o, i) =>
    `<button aria-pressed="${i === 0}">${o}</button>`).join('')}</div>`;
  const books = window.GUIDE_BOOKS.map(([Title, , Rating, Readers, Status, Updated], i) =>
    ({ Title, Rating, Readers, Status, Updated, i }));
  const book = (b, dim = false) => `<div class="ref-book${dim ? ' dim' : ''}">
    <img alt="" src="${document.querySelectorAll('#catalog img')[b.i].src}">
    <div><b>${esc(b.Title)}</b><small>${b.Readers.toLocaleString('en-US')} readers · ${b.Updated}</small></div>
    <b>★ ${b.Rating}</b></div>`;
  const list = rows => `<strong>${rows.length} of ${books.length} items</strong>` + rows.map(b => book(b)).join('');
  const demo = books[11];
  const picking = {
    title: 'Pick a card, then its fields',
    controls: buttons('Picking stage', ['Card', 'Title', 'Rating']),
    render(stage) {
      return `<div class="ref-pick stage-${stage}">${book(demo)}</div>` +
        pair(['Matching cards', 'Title', 'Rating'][stage], [books.length, demo.Title, demo.Rating][stage]);
    },
  };
  const examples = {
    start: picking, pick: picking,
    preset: {
      title: 'Choose fields for a sample tracker',
      controls: ['Title', 'Rating', 'Readers', 'Status', 'Updated'].map((name, i) =>
        `<label class="ref-choice"><input type="checkbox" ${i < 3 ? 'checked' : ''} ${i ? '' : 'disabled'}>${name}</label>`).join(''),
      render(title, rating, readers, status, updated) {
        return books.slice(0, 3).map(b => {
          const details = [readers && b.Readers.toLocaleString('en-US') + ' readers', status && b.Status, updated && b.Updated];
          return `<div class="ref-book"><div><b>${esc(b.Title)}</b><small>${esc(details.filter(Boolean).join(' · '))}</small></div>
            ${rating ? '<b>★ ' + b.Rating + '</b>' : ''}</div>`;
        }).join('');
      },
    },
    list: {
      title: 'Search the list',
      controls: input('Search all columns', 'tower', 'search') + select('Sort by', ['Unsorted', 'Rating', 'Readers']),
      render(query, sort) {
        const filter = PS.filters.compile(query);
        if (filter?.error) return 'Check your search expression.';
        const rows = books.filter(b => !filter || filter.testAny([b.Title, b.Status, b.Updated, b.Rating, b.Readers,
          document.querySelectorAll('#catalog .tags')[b.i].textContent].map(v => PS.values.parse(v))));
        if (sort !== 'Unsorted') rows.sort((a,b) => b[sort] - a[sort]);
        return list(rows);
      },
    },
    filter: {
      title: 'Build a filter',
      controls: '<div class="ref-rule">' + select('Field', ['Rating', 'Readers']) +
        select('Comparison', ['At least', 'Above', 'Below', 'At most']) + input('Value', '4', 'number') + '</div>',
      render(field, op, value) {
        const symbol = { 'At least': '>=', Above: '>', Below: '<', 'At most': '<=' }[op];
        const filter = PS.filters.compile(symbol + value, 'number');
        if (!value || filter?.error) return 'Enter a number to see matches.';
        return list(books.filter(b => filter.test(PS.values.parse(b[field]))));
      },
    },
    page: {
      title: 'On page',
      controls: '<p>Rating at least 4</p>' + buttons('On page', ['Dim them', 'Hide them', 'Leave them']),
      render(mode) {
        return [books[0], books[5], books[6], demo].map(b => {
          const miss = b.Rating < 4;
          return miss && mode === 1 ? '' : book(b, miss && mode === 0);
        }).join('');
      },
    },
    turn: {
      title: 'Turn pages',
      controls: input('Pages to turn', '5', 'number'),
      render(n) {
        if (!Number.isInteger(+n) || n < 1 || n > 50) return 'Choose 1 to 50 pages.';
        return pair('Starting page', 11) + pair('Last page if available', 11 + Number(n)) + '<p>Preview only. No pages will open.</p>';
      },
    },
    calc: {
      title: 'Calculated field',
      controls: input('Formula', 'today - {Updated}'),
      render(formula) {
        const now = Date.now();
        const rows = [demo, books[3], books[10]];
        const values = rows.map(b => {
          const fields = {};
          for (const key of ['Updated','Rating','Readers']) fields[key] = PS.values.parse(b[key], now);
          return PS.formula.value(formula, fields, now)?.display;
        });
        if (values.every(v => !v)) return 'Try {Updated}, {Rating} or {Readers} in a numeric formula.';
        return '<strong>Preview</strong>' + rows.map((b, i) => pair(b.Title + ' · ' + b.Updated, values[i] || 'Blank')).join('');
      },
    },
    fields: {
      title: 'Field settings',
      controls: input('Captured text', 'Vol. 3 Ch. 45') + select('Type', ['Number', 'Text', 'Auto']) +
        input('Extract (regex)', 'Ch\\.\\s*(\\d+)'),
      render(text, type, regex) {
        if (regex && !PS.values.extractRe(regex)) return 'Check the extract pattern.';
        const value = PS.values.parseAs(text, { type: type.toLowerCase(), regex });
        return pair('Displayed value', value?.display || 'Blank') + pair('Sort value', value?.num ?? value?.raw ?? 'Blank');
      },
    },
    regex: {
      title: 'Match book titles',
      controls: select('Expression', ['/(dragon|tower)/i', '/^the /i', '/tower$/i']),
      render(pattern) {
        const filter = PS.filters.compile(pattern);
        return list(books.filter(b => filter.test({ raw: b.Title })));
      },
    },
    data: {
      title: 'Example site data',
      controls: select('Page data field', ['Language', 'Chapters']),
      render(field) {
        return '<p>Illustrative data from a book site</p>' + pair('Book', demo.Title) +
          pair(field, field === 'Language' ? 'English' : '84');
      },
    },
    pages: {
      title: 'Which pages match?',
      controls: input('Collect on pages matching', '/search/**'),
      render(pattern) {
        const matches = PS.sel.compilePattern(pattern);
        return ['/search', '/search/page/2', '/list/2024/top', '/book/45'].map(path =>
          pair(path, matches.test(path) ? 'Matches' : 'Skipped')).join('');
      },
    },
  };

  let current;
  function preview() {
    const values = [...controls.querySelectorAll('select, input')].map(el => el.type === 'checkbox' ? el.checked : el.value);
    const pressed = controls.querySelector('[aria-pressed=true]');
    if (pressed) values.unshift([...pressed.parentElement.children].indexOf(pressed));
    result.innerHTML = examples[current].render(...values);
    result.scrollTop = 0;
  }

  function showTopic(id) {
    const topic = topics.find(t => t[0] === id);
    if (!topic) return;
    current = id;
    for (const button of dialog.querySelectorAll('[data-topic]')) {
      button.setAttribute('aria-current', button.dataset.topic === id ? 'page' : 'false');
    }
    $('#topicSelect').value = id;
    $('#topicTitle').textContent = topic[1];
    $('#topicText').innerHTML = topic[2];
    $('#reading').scrollTop = 0;
    $('#topicBody').scrollTop = 0;
    const demo = examples[id];
    example.hidden = !demo;
    $('#jumpExample').hidden = !demo;
    example.scrollTop = 0;
    if (demo) {
      $('#exampleTitle').textContent = demo.title;
      controls.innerHTML = demo.controls;
      if (id === 'filter') controls.querySelector('input').step = 'any';
      preview();
    }
  }

  $('#topics').innerHTML = topics.map(([id, title]) => `<button data-topic="${id}">${title}</button>`).join('');
  $('#topicSelect').innerHTML = topics.map(([id, title]) => `<option value="${id}">${title}</option>`).join('');
  $('#topicSelect').onchange = e => showTopic(e.target.value);
  $('#topics').onclick = e => { if (e.target.dataset.topic) showTopic(e.target.dataset.topic); };
  $('#jumpExample').onclick = () => {
    example.focus({ preventScroll: true });
    example.scrollIntoView({ block: 'start' });
  };
  controls.oninput = preview;
  controls.onclick = e => {
    if (!e.target.matches('button')) return;
    for (const btn of controls.querySelectorAll('button')) btn.setAttribute('aria-pressed', btn === e.target);
    preview();
  };
  PS.reference = {
    showTopic,
    open(step) {
      dialog.showModal();
      showTopic(step === 'remove' ? 'list' : step || 'start');
      $('#topics [aria-current=page]').scrollIntoView({ block: 'nearest' });
    },
  };
})(window.__PS);
