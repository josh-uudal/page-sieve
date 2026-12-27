// The guide page: reading column + sample catalog, with the real panel docked on the right.
(function (PS) {
  const PROGRESS = 'ps-guide:progress'; // localStorage: ids of the Try-it steps done
  const TRIES = ['pick', 'filter', 'page', 'calc', 'remove'];
  const RECIPE_ID = 'guide';
  const $ = sel => document.querySelector(sel);

  // Same colours and fonts as the panel.
  const style = document.createElement('style');
  style.textContent = PS.theme.css(':root');
  document.head.appendChild(style);
  PS.fonts.load(path => chrome.runtime.getURL(path));

  // ---------- page ----------

  const done = new Set(JSON.parse(localStorage.getItem(PROGRESS) || '[]'));

  function renderNav() {
    const items = window.GUIDE_SECTIONS.map(([id, title]) => {
      const tried = done.has(id === 'start' ? 'pick' : id === 'list' ? 'remove' : id);
      const hasTry = ['start', 'filter', 'page', 'calc', 'list'].includes(id);
      return `<a href="#${id}" data-nav="${id}" class="${hasTry && tried ? 'done' : ''}">
        <span class="ck">${hasTry && tried ? '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg>' : ''}</span>${title}</a>`;
    });
    const n = TRIES.filter(t => done.has(t)).length;
    $('#nav-list').innerHTML = items.join('');
    $('#progress').innerHTML = `${n} of ${TRIES.length} tried<div class="meter"><i style="width:${(n / TRIES.length) * 100}%"></i></div>`;
  }

  function renderRead() {
    $('#read').innerHTML =
      window.GUIDE_SECTIONS.map(([id, title, html]) => `<section id="${id}"><h2>${title}</h2>${html}</section>`).join('') +
      `<p class="mut ver">${(chrome.runtime.getManifest && chrome.runtime.getManifest().version) ? 'Page Sieve v' + chrome.runtime.getManifest().version : ''}</p>`;
    for (const box of document.querySelectorAll('.tryit')) box.classList.toggle('done', done.has(box.dataset.try));
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 2600);
  }

  // Scroll the reading column only (a hash change would also make the content scripts think the page changed).
  function goTo(id) {
    const el = document.getElementById(id);
    if (el) $('#read').scrollTo({ top: el.offsetTop - 24, behavior: 'smooth' });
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
    const ids = Object.keys(await PS.store.getRecipes());
    await chrome.storage.local.remove([PS.store.RECIPES, PS.store.UI, ...ids.map(PS.store.itemsKey)]);
    localStorage.removeItem(PROGRESS);
    location.reload();
  }

  async function openPanel() {
    if (!PS.panel.isOpen()) await PS.panel.show();
    PS.panel.expand(); // from the minimised badge, if it was minimised
  }

  // Which Try-it steps are done, read from the playground's own storage and the panel.
  async function check() {
    const recipes = await PS.store.getRecipes();
    const items = await PS.store.getItems(RECIPE_ID);
    const st = PS.panel.state();
    const mine = recipes[RECIPE_ID];
    const now = {
      pick: Object.keys(recipes).length > 1,
      filter: !!((st.colFilters.Rating || '').trim() && (st.colFilters.Readers || '').trim()),
      page: st.open && st.pageMode !== 'off',
      calc: !!(mine && mine.fields.some(f => f.formula)),
      remove: Object.values(items).some(it => it.removed),
    };
    let changed = false;
    for (const t of TRIES) {
      if (now[t] && !done.has(t)) {
        done.add(t);
        changed = true;
        toast('Nice — that step is done.');
      }
    }
    if (changed) {
      localStorage.setItem(PROGRESS, JSON.stringify([...done]));
      renderNav();
      for (const box of document.querySelectorAll('.tryit')) box.classList.toggle('done', done.has(box.dataset.try));
    }
  }

  // ---------- events ----------

  document.addEventListener('click', async e => {
    const navLink = e.target.closest('a[href^="#"]');
    if (navLink && !navLink.closest('#catalog')) {
      e.preventDefault();
      return goTo(navLink.getAttribute('href').slice(1));
    }
    if (e.target.closest('#catalog a')) return e.preventDefault(); // sample links go nowhere
    const exBtn = e.target.closest('.ex');
    if (exBtn) {
      await openPanel();
      const ok = PS.panel.applyFilter(exBtn.dataset.col, exBtn.dataset.v);
      if (!ok && PS.panel.state().view === 'wizard') toast('Save or cancel the tracker editor first, then try the example again.');
      else if (!ok) toast(`The playground tracker has no ${exBtn.dataset.col} column any more. Reset the playground to get it back.`);
      return;
    }
    const act = e.target.closest('[data-act]') && e.target.closest('[data-act]').dataset.act;
    if (act === 'newtracker') {
      await openPanel();
      PS.panel.newTracker();
    } else if (act === 'fillfilter') {
      await openPanel();
      if (!PS.panel.applyFilter('Rating', '>3.5') || !PS.panel.applyFilter('Readers', '>200')) {
        toast(PS.panel.state().view === 'wizard' ? 'Save or cancel the tracker editor first.' : 'Reset the playground to get its Rating and Readers columns back.');
      }
    } else if (act === 'edittracker') {
      await openPanel();
      PS.panel.editTracker();
    } else if (act === 'reset') {
      if (confirm('Reset the playground? Its trackers and your progress here go back to the start. Your own trackers are not affected.')) reset();
    } else if (act === 'showpanel') {
      await openPanel();
    }
  });

  // Highlight the section being read.
  const seen = new IntersectionObserver(
    entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        for (const a of document.querySelectorAll('[data-nav]')) a.classList.toggle('cur', a.dataset.nav === en.target.id);
      }
    },
    { root: $('#read'), rootMargin: '-10% 0px -75% 0px' },
  );

  // ---------- start ----------

  window.renderGuideCatalog($('#catalog'));
  renderNav();
  renderRead();
  for (const s of document.querySelectorAll('#read section')) seen.observe(s);
  (async () => {
    await seed();
    await PS.app.refresh();
    await openPanel();
    check();
    setInterval(check, 800);
  })();
})(window.__PS);
