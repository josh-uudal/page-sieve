// The guide page: reading column + sample catalog, with the real panel docked on the right.
(function (PS) {
  const PROGRESS = 'ps-guide:progress'; // localStorage: completed exercise IDs
  const RECIPE_ID = 'guide';
  const $ = sel => document.querySelector(sel);

  // Same colours and fonts as the panel, including the theme picked in its View menu.
  const style = document.createElement('style');
  const paint = look => (style.textContent = PS.theme.css(':root', look));
  paint();
  document.head.appendChild(style);
  PS.store.getTheme().then(paint);
  PS.store.onChange(changes => changes[PS.store.THEME] && paint(changes[PS.store.THEME].newValue));
  PS.fonts.load(path => chrome.runtime.getURL(path));

  // ---------- page ----------

  const done = new Set(JSON.parse(localStorage.getItem(PROGRESS) || '[]'));

  const MODE = 'ps-guide:mode';
  const LAST = 'ps-guide:exercise';
  const steps = [
    {
      id: 'preset', title: 'Start with a preset',
      tasks: ['Open More (⋯).', 'Choose New tracker.', 'Select Choose fields.', 'Check Status and review the tracker name.', 'Click Start tracking.'],
      hint: 'The title is always included. Hover or focus a field to see its source. The checkboxes choose what to save.',
    },
    {
      id: 'turn', title: 'Turn pages automatically',
      tasks: ['Open Turn pages.', 'Set the number of pages to 2.', 'Click Start.', 'Watch the catalog reach page 3.'],
      hint: 'Each of these three practice pages has four books. Two turns collect the next eight. No websites will open.',
    },
    {
      id: 'filter', title: 'Find popular books',
      tasks: ['Select Sample catalog and open Filters.', 'Set Rating to Above 3.5', 'Set Readers to Above 200'],
      hint: 'Use Add filter once per rule. Choose the field on the left, the comparison in the middle and the number on the right.',
    },
    {
      id: 'page', title: 'Dim books outside the list',
      tasks: ['Open On page.', 'Choose Dim them.'],
      hint: 'Look below the search bar. Dimmed books stay on the page so you can still read their titles.',
    },
    {
      id: 'remove', title: 'Remove a book',
      tasks: ['Click × at the top right of a result in the panel.'],
      hint: 'Pick any book. The tracker remembers your choice and skips that book on later visits. Reset restores the sample.',
    },
    {
      id: 'calc', title: 'Days since update',
      tasks: ['Open Calculated field.', 'Name the field Days ago.', 'Enter <code>today - {Updated}</code>', 'Save the field.'],
      hint: 'Type “today - ” and click Updated to insert the field. A 12-hour update is half a day, so its value is 0.5.',
    },
    {
      id: 'pick', title: 'Build your own tracker',
      tasks: ['Open More (⋯).', 'Choose New tracker.', 'Choose Pick fields on the page and click a book card.', 'Pick the title.', 'Pick the star rating.', 'Click Done picking.', 'Save &amp; start tracking.'],
      hint: 'On supported sites, Choose fields opens a preset. Here you’ll practice picking by hand. Click the blue title, then the stars or rating number.',
    },
  ];
  let guided = localStorage.getItem(MODE) !== 'explore';
  const firstPending = () => steps.findIndex(step => !done.has(step.id));
  const last = steps.findIndex(step => step.id === localStorage.getItem(LAST));
  let index = guided ? firstPending() : Math.max(0, last);
  const next = $('[data-act=next]');

  function navigation() {
    $('#guided').setAttribute('aria-pressed', guided);
    $('#explore').setAttribute('aria-pressed', !guided);
    $('#progress').textContent = index < 0 ? 'All complete' : guided ? `Step ${index + 1} of ${steps.length}` : 'Free practice';
    $('#steps').innerHTML = steps.map(({id, title}, i) => {
      const locked = guided && !done.has(id) && i !== firstPending();
      return `<button data-step="${i}" ${locked ? 'disabled' : ''} aria-current="${i === index ? 'step' : 'false'}">
        <span>${done.has(id) ? '✓' : i + 1}</span>${title}</button>`;
    }).join('');
    $('#bars').innerHTML = steps.map(({id}, i) =>
      `<i class="${done.has(id) ? 'done' : i === index ? 'current' : ''}"></i>`).join('');
    next.hidden = index < 0;
    next.disabled = guided && index >= 0 && !done.has(steps[index].id);
    next.textContent = guided && firstPending() < 0 ? 'Finish' : 'Next exercise →';
  }

  function selectStep(i, focus = true) {
    index = i;
    if (!guided) localStorage.setItem(LAST, steps[i].id);
    $('#menu').open = false;
    navigation();
    const step = steps[i];
    if (PS.autopage.status()?.running) PS.autopage.stop();
    PS.autopage.dismiss();
    const firstPage = ['turn', 'preset'].includes(step?.id) ? 1 : 0;
    if (page !== firstPage && !PS.panel.state().draft) showPage(firstPage);
    $('#task').innerHTML = step ? `
      <h2 tabindex="-1">${step.title}</h2>
      <ol>${step.tasks.map((task, n) => `<li><span>${n+1}</span><div>${task}</div></li>`).join('')}</ol>
      <div id="feedback" role="status"></div>
      <details><summary>Show a hint</summary>${step.hint}</details>` :
      '<h2 tabindex="-1">All seven complete</h2><p>Your sample trackers stay here. Try any exercise again in Explore.</p><button class="btn" data-act="explore">Explore freely</button>';
    $('#read').scrollTop = 0;
    if (focus) $('#task h2').focus({ preventScroll: true });
    update();
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 2600);
  }

  // ---------- playground ----------

  const FIELDS = [
    { name: 'Title', sel: 'a.title', attr: 'text' },
    { name: 'Cover', sel: 'a.cover img', attr: 'src' },
    { name: 'Rating', sel: '.rating', attr: 'text' },
    { name: 'Readers', sel: '.readers', attr: 'text' },
    { name: 'Status', sel: '.status', attr: 'text' },
    { name: 'Updated', sel: '.updated', attr: 'text' },
    { name: 'Tags', sel: '.tags', attr: 'text', type: 'tags' },
  ];

  // The exercise uses the actual picker, storage and page-turning loop. The
  // only Next control it can follow replaces four local sample cards in place.
  let page = 0;
  const sampleNext = $('#sample-next');
  function showPage(n) {
    page = n;
    $('#practice-pages').hidden = !n;
    $('#page-number').textContent = n ? `Sample page ${n} of 3 · 4 books` : '';
    sampleNext.disabled = n >= 3;
    window.renderGuideCatalog($('#catalog'), n);
  }
  sampleNext.onclick = () => {
    if (page && page < 3) showPage(page + 1);
  };
  PS.practice = {
    preset: {
      domain: location.hostname, name: 'Sample catalog', items: 'books', card: 'article.book',
      defaults: ['Title', 'Rating', 'Readers'],
      fields: FIELDS.map(f => [f.name, f.sel, f]),
    },
    next: sampleNext,
    prepare() { showPage(1); },
  };

  function preset(st) {
    if (!st.draft) {
      const saved = PS.app.recipes.find(r => r.id === st.recipeId && r.preset);
      if (saved && picked(saved.fields, '.status')) return complete('Preset saved. Your books are in the panel.');
      const menu = find('[data-v=more]');
      if (menu && menu.getAttribute('aria-expanded') !== 'true') return prompt(0, menu, 'Open the ⋯ menu.');
      return prompt(1, find('[data-pop=more] [data-act=new]') || action('new'), 'Choose New tracker.');
    }
    if (action('choosepreset')) return prompt(2, action('choosepreset'), 'Choose fields to see the suggested selection.');
    const name = find('#preset-name');
    if (!name) return prompt(2, action('wcancel'), 'Cancel and open New tracker to use the preset.');
    if (!name.value.trim()) return prompt(3, name, 'Give your tracker a name.');
    const status = find('[data-role=preset][data-field="Status"]');
    if (!status?.checked) return prompt(3, status, 'Check Status. Look for the outlines on the books.');
    return prompt(4, action('wsave'), 'Keep the suggested name or change it, then start tracking.');
  }

  function turn() {
    const run = PS.autopage.status();
    if (run?.running) return prompt(3, null, 'Watch the sample catalog change.', 'Page ' + page + ' of 3');
    if (run?.reason === 'done' && run.pages === 2 && page === 3) {
      return complete('Two turns took you from page 1 to page 3. The starting page counts toward your list too.');
    }
    const menu = find('.bar [data-v=turn]');
    if (menu?.getAttribute('aria-expanded') !== 'true') return prompt(0, menu, 'Open Turn pages below the search bar.');
    const input = find('[data-role=turnn]');
    if (Number(input?.value) !== 2) return prompt(1, input, 'Enter 2 to visit two more pages.');
    return prompt(2, action('turnstart'), 'Start the practice run. It begins on page 1.');
  }

  // First visit (or after Reset): one tracker for the sample catalog, panel open and docked.
  async function seed() {
    const recipes = await PS.store.getRecipes();
    // Upgrade only the untouched sample from the previous guide.
    const sample = recipes[RECIPE_ID];
    if (sample && JSON.stringify(sample.fields) === JSON.stringify(FIELDS.slice(0, -1))) {
      await PS.store.saveRecipe({ ...sample, fields: FIELDS });
    }
    if (Object.keys(recipes).length) return;
    await PS.store.saveRecipe({
      id: RECIPE_ID, host: location.host, pathPattern: '/**', name: 'Sample catalog', card: 'article.book',
      fields: FIELDS, collecting: true, created: Date.now(),
    });
    await PS.store.setUI({ layout: 'dock', open: { [location.host]: true }, active: { [location.host]: RECIPE_ID } });
  }

  // Only the playground's own keys are read and removed (the real trackers can hold a lot of data).
  async function reset() {
    await PS.autopage.stop();
    const ids = Object.keys(await PS.store.getRecipes());
    await chrome.storage.local.remove([PS.store.RECIPES, PS.store.UI, PS.store.RUNS, ...ids.map(PS.store.itemsKey)]);
    localStorage.removeItem(PROGRESS);
    localStorage.removeItem(LAST);
    location.reload();
  }

  async function openPanel() {
    if (!PS.panel.isOpen()) await PS.panel.show();
    PS.panel.expand(); // from the minimised badge, if it was minimised
  }

  // Resolve the next action from the real panel, including changes made out of order.
  let root, marked;
  const find = selector => root.querySelector(selector);
  const action = name => find('[data-act="' + name + '"]');
  const prompt = (row, target, text, detail = '') => ({ row, target, text, detail });
  const complete = text => ({ complete: true, text });

  function filters(st, forPage) {
    const count = find('[data-role=count]')?.textContent.replace(/ items?$/, '');
    const goal = st.removed ? count + ' books' : count + ' books · Aim for 5';
    const rules = [['Rating', '3.5'], ['Readers', '200']];
    const matches = ([col, val]) => st.colFilters[col]?.replace(/\s/g, '') === '>' + val;
    const row = forPage ? 0 : matches(rules[0]) ? 2 : 1;
    if (st.filter) return prompt(row, find('[data-role=filter]'), 'Clear the search box.', goal);
    const extra = Object.keys(st.colFilters).find(k => !rules.some(([col]) => k === col) && st.colFilters[k]);
    if (rules.every(matches) && !extra && !st.any && st.ruleCount === 2) return null;
    if (action('filters')?.getAttribute('aria-expanded') !== 'true') {
      return prompt(0, action('filters'), forPage ? 'Open Filters to restore the two rules.' : 'Open Filters.', goal);
    }
    if (action('guided')?.getAttribute('aria-pressed') === 'false') {
      return prompt(row, action('guided'), 'Switch the filter editor to Guided.', goal);
    }
    if (st.any) return prompt(row, find('[data-role=match]'), 'Choose Match all.', goal);
    const fields = [...root.querySelectorAll('[data-role=rulefield]')];
    const duplicate = fields.find((field, i) => fields.some((other, j) => j < i && field.value === other.value));
    if (extra || duplicate || rules.every(matches)) {
      const field = duplicate || fields.find(f => f.value === extra) || fields.find(f => !rules.some(([col]) => col === f.value));
      return prompt(row, field?.closest('.rule').querySelector('[data-act=remove-rule]'), 'Remove the extra rule with ×.', goal);
    }
    const [col, value] = rules.find(rule => !matches(rule));
    const field = fields.find(f => f.value === col) || fields.find(f => !rules.some(([c]) => f.value === c));
    if (!field) return prompt(row, action('add-rule'), 'Click Add filter for ' + col + '.', goal);
    if (field.value !== col) return prompt(row, field, 'Choose ' + col + ' as the field.', goal);
    const rule = field.closest('.rule');
    const op = rule.querySelector('[data-role=ruleop]');
    if (op?.value !== '>') return prompt(row, op, 'Choose Above for ' + col + '.', goal);
    return prompt(row, rule.querySelector('[data-role=cf]'), 'Enter ' + value + ' for ' + col + '.', goal);
  }

  const isFormula = value => value?.replace(/\s/g, '') === 'today-{Updated}';
  function calculation(sample) {
    if (sample.fields.some(f => isFormula(f.formula))) return complete('Field saved. A value of 0.5 means 12 hours ago.');
    const name = find('#calc-name');
    if (!name) {
      if (action('filters')?.getAttribute('aria-expanded') === 'true') {
        return prompt(0, action('filters'), 'Close Filters to see the sort controls.');
      }
      return prompt(0, action('quickcalc'), 'Click Calculated field beside the sort menu.');
    }
    if (!name.value.trim()) return prompt(1, name, 'Type Days ago in Field name.');
    const formula = find('#calc-formula');
    if (!isFormula(formula.value)) return prompt(2, formula, 'Enter the formula exactly as shown.');
    if (action('wsave').disabled) return prompt(1, name, 'Check the preview and use a unique name.');
    return prompt(3, action('wsave'), 'Check the preview, then save.');
  }

  // Match picked selectors against actual sample elements, even if the user renamed them.
  function picked(fields, part) {
    const card = $('#catalog .book');
    return fields.some(f => f.sel && PS.sel.resolve(card, f.sel) === card.querySelector(part));
  }

  function tracker(st) {
    const w = st.draft;
    if (!w) {
      const saved = PS.app.recipes.find(r => r.id === st.recipeId && !r.preset && r.id !== RECIPE_ID);
      if (saved && picked(saved.fields, '.title') && picked(saved.fields, '.rating')) {
        return complete('Tracker saved with title and rating.');
      }
      const menu = find('[data-v=more]');
      if (menu && menu.getAttribute('aria-expanded') !== 'true') return prompt(0, menu, 'Open the ⋯ menu.');
      return prompt(1, find('[data-pop=more] [data-act=new]') || action('new'), 'Choose New tracker.');
    }
    if (action('manual')) return prompt(2, action('manual'), 'Choose Pick fields on the page for custom setup.');
    if (action('presetback')) return prompt(2, action('presetback'), 'Go back to choose custom setup.');
    const card = $('#catalog .book');
    if (w.picking === 'card') return prompt(2, card, 'Click anywhere on a book card.');
    if (!w.card || !card.matches(w.card)) return prompt(2, action('pickcard'), 'Pick the whole book card.');
    const title = picked(w.fields, '.title');
    const rating = picked(w.fields, '.rating');
    if ((!title || !rating) && !w.picking) return prompt(title ? 4 : 3, action('pickfields'), 'Resume picking fields.');
    if (!title) return prompt(3, card.querySelector('.title'), 'Click a blue book title.');
    if (!rating) return prompt(4, card.querySelector('.rating'), 'Click the star rating.');
    if (w.picking) return prompt(5, action('stoppick'), 'Both fields picked. Click Done picking.');
    return prompt(6, action('wsave'), 'Save your new tracker.');
  }

  function resolve(id) {
    const st = PS.panel.state();
    if (!st.open || st.collapsed) return prompt(0, $('[data-act=showpanel]'), 'Show the panel to continue.');
    if (st.view === 'wizard' && !(id === 'calc' && find('#calc-name') && st.recipeId === RECIPE_ID) &&
        !(['pick', 'preset'].includes(id) && st.draft && !st.draft.id)) {
      return prompt(0, action('wcancel'), 'Finish or cancel the open editor first.');
    }
    if (!st.draft && !PS.autopage.status()?.running && id !== 'turn' && id !== 'preset' && page) showPage(0);
    if (id === 'preset') return preset(st);
    if (id === 'turn') return turn();
    if (id === 'pick') return tracker(st);
    const sample = PS.app.recipes.find(r => r.id === RECIPE_ID);
    if (!sample || !['Rating','Readers','Updated'].every(col => sample.fields.some(f => f.name === col))) {
      return prompt(0, $('[data-act=reset]'), 'Reset to restore the sample tracker and restart.');
    }
    if (st.recipeId !== RECIPE_ID) {
      const open = action('tmenu')?.getAttribute('aria-expanded') === 'true';
      return prompt(0, open ? find('[data-id=guide]') : action('tmenu'), open ? 'Choose Sample catalog.' : 'Open the tracker menu to return to Sample catalog.');
    }
    if (id === 'calc') return calculation(sample);
    if (id === 'remove') {
      if (st.removed) return complete('Book removed. It will stay out on later visits.');
      if (!action('rm')) return prompt(0, action('clearf') || $('[data-act=reset]'), 'Clear filters or reset to see books.');
      return prompt(0, action('rm'), 'Remove any result with ×.', find('[data-role=count]').textContent);
    }
    const rule = filters(st, id === 'page');
    if (rule) return rule;
    if (id === 'filter') return complete(find('[data-role=count]').textContent + ' match both rules.');
    if (st.pageMode === 'dim') return complete('Books outside the list are now dimmed.');
    const menu = find('[data-v=page]');
    return menu.getAttribute('aria-expanded') === 'true'
      ? prompt(1, find('[data-v=dim]'), 'Choose Dim them and watch the catalog.')
      : prompt(0, menu, 'Open On page below the search box.');
  }

  function highlight(target) {
    if (target === marked) return;
    marked?.removeAttribute('data-coach');
    marked = target;
    if (!target) return;
    target.setAttribute('data-coach', '');
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function update() {
    const step = steps[index];
    if (!step) return highlight(null);
    const result = resolve(step.id);
    highlight(result.target);
    if (result.complete && !done.has(step.id)) {
      done.add(step.id);
      localStorage.setItem(PROGRESS, JSON.stringify([...done]));
      navigation();
    }
    const rows = $('#task ol').children;
    const current = result.complete ? rows.length : result.row;
    for (let n = 0; n < rows.length; n++) {
      const row = rows[n];
      const status = n < current ? 'done' : n === current ? 'active' : '';
      if (row.className === status) continue;
      row.className = status;
      row.firstElementChild.textContent = n < current ? '✓' : n + 1;
      if (status === 'active') row.setAttribute('aria-current', 'step');
      else row.removeAttribute('aria-current');
    }
    const feedback = $('#feedback');
    const text = (result.complete ? '✓ ' : '') + result.text;
    if (feedback.textContent !== (result.detail || '') + text) {
      feedback.replaceChildren();
      if (result.detail) {
        const detail = document.createElement('small');
        detail.textContent = result.detail;
        feedback.append(detail);
      }
      feedback.append(text);
      if (!$('#menu').open && !$('dialog').open && !$('#task details').open) {
        feedback.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function watchPanel() {
    root = $('ps-panel').shadowRoot;
    const css = document.createElement('style');
    css.textContent = `
      .resultbar [data-act=quickcalc] { padding-inline: 5px; }
      [data-coach] {
        outline: 3px solid var(--coach) !important;
        outline-offset: 1px;
        border-radius: 7px;
        box-shadow: 0 0 0 1px var(--bg), 0 0 0 7px color-mix(in srgb, var(--coach) 18%, transparent);
        scroll-margin: 8px;
        opacity: 1 !important;
      }
      .rule :focus-visible:not([data-coach]) { outline: 1px dashed var(--fg); outline-offset: 0; }
    `;
    root.append(css);
    // Panel renders replace whole rows. Batch mutations and input changes into one read per frame.
    let scheduled = false;
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; update(); });
    }
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['aria-expanded', 'hidden', 'disabled', 'aria-pressed'] });
    observer.observe(root.host, { attributes: true, attributeFilter: ['style', 'class'] });
    for (const event of ['input', 'change', 'click']) root.addEventListener(event, schedule, true);
  }

  // ---------- events ----------

  document.addEventListener('click', async e => {
    if (!e.target.closest('#menu')) $('#menu').open = false;
    const navLink = e.target.closest('a[href^="#"]');
    if (navLink && !navLink.closest('#catalog')) {
      e.preventDefault();
      return PS.reference.showTopic(navLink.getAttribute('href').slice(1));
    }
    if (e.target.closest('#catalog a')) return e.preventDefault(); // sample links go nowhere
    const exBtn = e.target.closest('.ex');
    if (exBtn) {
      $('dialog').close();
      await openPanel();
      const ok = PS.panel.applyFilter(exBtn.dataset.col, exBtn.dataset.v);
      if (!ok && PS.panel.state().view === 'wizard') toast('Save or cancel the tracker editor first, then try the example again.');
      else if (!ok) toast(`The playground tracker has no ${exBtn.dataset.col} column any more. Reset the playground to get it back.`);
      return;
    }
    const step = e.target.closest('[data-step]');
    if (step) return selectStep(Number(step.dataset.step));
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'guided' || act === 'explore') {
      if (guided === (act === 'guided')) return;
      guided = act === 'guided';
      localStorage.setItem(MODE, act);
      return selectStep(guided ? firstPending() : Math.max(0, index));
    }
    if (act === 'reference') return PS.reference.open(steps[index]?.id);
    if (act === 'close') return $('dialog').close();
    if (act === 'next') return selectStep(guided ? firstPending() : (index + 1) % steps.length);
    if (act === 'reset') {
      if (confirm('Reset the playground? Its trackers and your progress here go back to the start. Your own trackers are not affected.')) reset();
    } else if (act === 'showpanel') {
      await openPanel();
    }
  });

  showPage(['turn', 'preset'].includes(steps[index]?.id) ? 1 : 0);
  (async () => {
    await seed();
    await PS.app.refresh();
    await openPanel();
    watchPanel();
    selectStep(index, false);
  })();
})(window.__PS);
