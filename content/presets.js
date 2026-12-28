// A preset is a starting selection of ordinary tracker fields. Only offer
// fields that have a sample on this page. Detection reads the current DOM.
(function (PS) {
  const sites = [
    {
      domain: 'goodreads.com', name: 'Goodreads', items: 'books',
      card: '.Book:has(.Text__title3 a[href*="/book/show/"])',
      defaults: ['Title', 'Author', 'Average rating', 'Rating count'],
      fields: [
        ['Title', '.Text__title3 a[href*="/book/show/"]'],
        ['Author', '.ContributorLink__name'],
        ['Average rating', '.BookStats strong'],
        ['Rating count', '.BookStats__counts .Text:first-child'],
        ['Book cover', '.Book__cover img', { attr: 'src' }],
        ['Publication year', '.BookStats--publication > .Text', { regex: '(\\d{4})' }],
        ['Review count', '.BookStats__counts .Text:nth-child(2)'],
        ['Series', '.Text__title4 a'],
        ['Edition count', '.BookStats--publication a'],
      ],
    },
    {
      domain: 'amazon.com', name: 'Amazon', items: 'products',
      card: '[data-component-type="s-search-result"]:has(a h2)',
      defaults: ['Title', 'Price', 'Rating', 'Rating count'],
      fields: [
        ['Title', 'a h2'],
        ['Price', '.a-price:not(.a-text-price) .a-offscreen'],
        ['Rating', '[data-cy="reviews-block"] .a-size-small.a-color-base'],
        ['Rating count', '[data-cy="reviews-block"] .s-underline-text', { regex: '([\\d,.]+[KkMm]?)' }],
        ['Image', 'img.s-image', { attr: 'src' }],
        ['Original price', '.a-text-price .a-offscreen'],
        ['Monthly purchases', '[data-cy="reviews-block"] .a-row.a-size-base > span.a-color-secondary', { regex: '([\\d,.]+[KkMm]?\\+?) bought in past month' }],
        ['Delivery', '[data-cy="delivery-recipe"]', { type: 'text' }],
      ],
    },
    {
      domain: 'royalroad.com', name: 'Royal Road', items: 'stories',
      card: '.fiction-list-item:has(.fiction-title a)',
      defaults: ['Title', 'Rating', 'Followers', 'Chapters'],
      fields: [
        ['Title', '.fiction-title a'],
        ['Rating', '.stats .star'],
        ['Followers', '.stats .fa-users + span'],
        ['Chapters', '.stats .fa-list + span'],
        ['Pages', '.stats .fa-book + span'],
        ['Views', '.stats .fa-eye + span'],
        ['Updated', '.stats time'],
        ['Tags', '.tags:has(.fiction-tag)', { type: 'tags' }],
        ['Cover', 'img.img-responsive', { attr: 'src' }],
      ],
    },
    {
      domain: 'novelupdates.com', name: 'Novel Updates', items: 'novels',
      card: '.search_main_box_nu:has(.search_title a)',
      defaults: ['Title', 'Rating', 'Chapters', 'Readers'],
      fields: [
        ['Title', '.search_title a'],
        ['Rating', '.search_ratings', { regex: '\\(([\\d.]+)\\)' }],
        ['Chapters', '.ss_desk:has(.fa-list-alt, .icon-list-alt)'],
        ['Readers', '.ss_desk:has(.fa-user-o, .icon-user)'],
        ['Reviews', '.ss_desk:has(.fa-pencil-square-o, .icon-edit)'],
        ['Updated', '.ss_desk:has(.fa-calendar, .icon-calendar)'],
        ['Frequency', '.ss_desk:has(.fa-bolt, .icon-flash)'],
        ['Cover', '.search_img_nu img', { attr: 'src' }],
      ],
    },
    {
      domain: 'scribblehub.com', name: 'Scribble Hub', items: 'stories',
      card: '.search_main_box:has(.search_title a)',
      defaults: ['Title', 'Rating', 'Chapters', 'Readers'],
      fields: [
        ['Title', '.search_title a'],
        ['Rating', '.search_ratings, .nl_stat:has(.fa-star)', { regex: '([0-9.]+)' }],
        ['Chapters', '.nl_stat:has(.fa-list-alt, .fa-list)'],
        ['Readers', '.nl_stat:has(.fa-user-o, .fa-user)'],
        ['Author', '.nl_stat[title="Author"] a'],
        ['Views', '.nl_stat:has(.fa-eye)'],
        ['Favorites', '.nl_stat:has(.fa-heart)'],
        ['Words', '.nl_stat:has(.fa-book)'],
        ['Updated', '.nl_stat:has(.fa-clock-o)'],
        ['Cover', 'img', { attr: 'src' }],
      ],
    },
    {
      domain: 'store.steampowered.com', name: 'Steam', items: 'games',
      card: 'a.search_result_row:has(.title)',
      defaults: ['Title', 'Price', 'Discount', 'Released'],
      fields: [
        ['Title', '.title'],
        ['Price', '.discount_final_price'],
        ['Discount', '.discount_pct'],
        ['Released', '.search_released'],
        ['Original price', '.discount_original_price'],
        ['Cover', '.search_capsule img', { attr: 'src' }],
      ],
    },
    {
      domain: 'myanimelist.net', name: 'MyAnimeList', items: 'anime',
      card: 'tr.ranking-list:has(.anime_ranking_h3 a)',
      defaults: ['Title', 'Rating', 'Rank', 'Members'],
      fields: [
        ['Title', '.anime_ranking_h3 a'],
        ['Rating', 'td.score .score-label'],
        ['Rank', '.top-anime-rank-text'],
        ['Members', '.information', { regex: '([\\d,]+) members' }],
        ['Episodes', '.information', { regex: '\\((\\d+) eps?\\)' }],
        ['Format', '.information', { regex: '^([^()]+)\\s*\\(' }],
        ['Cover', 'a.hoverinfo_trigger img', { attr: 'src' }],
      ],
    },
    {
      domain: 'archiveofourown.org', name: 'AO3', items: 'works',
      card: 'li.work.blurb:has(h4.heading a[href*="/works/"])',
      defaults: ['Title', 'Author', 'Rating', 'Pairing', 'Warnings', 'Status'],
      fields: [
        ['Title', 'h4.heading a[href*="/works/"]'],
        ['Author', 'h4.heading a[rel="author"]'],
        ['Words', 'dd.words'],
        ['Chapters', 'dd.chapters'],
        ['Kudos', 'dd.kudos'],
        ['Hits', 'dd.hits'],
        ['Updated', '.datetime'],
        ['Tags', 'ul.tags', { type: 'tags' }],
      ],
    },
    {
      domain: 'fanfiction.net', name: 'FanFiction.net', items: 'stories',
      card: '.z-list:has(a.stitle)',
      defaults: ['Title', 'Author', 'Chapters', 'Words'],
      fields: [
        ['Title', 'a.stitle'],
        ['Author', 'a[href*="/u/"]'],
        ...['Chapters', 'Words', 'Reviews', 'Favs', 'Follows'].map(name =>
          [name, '.z-padtop2', { regex: name + ': ([\\d,]+)' }]),
        ['Content rating', '.z-padtop2', { regex: 'Rated: ([^ ]+)', type: 'text' }],
        ['Published', '.z-padtop2 [data-xutime]:last-of-type'],
        ['Cover', 'a.stitle img', { attr: 'src' }],
      ],
    },
    {
      domain: 'wattpad.com', name: 'Wattpad', items: 'stories',
      card: 'li:has(a[href*="/story/"]):has(a[href*="/user/"])',
      defaults: ['Title', 'Author', 'Reads', 'Parts'],
      fields: [
        ['Title', 'a[href*="/story/"]:not(:has(img))'],
        ['Author', 'a[href*="/user/"]'],
        ['Reads', 'li:first-child > .sr-only', { regex: 'Reads ([\\d,]+)' }],
        ['Parts', 'li:nth-child(2) > .sr-only', { regex: 'Parts ([\\d,]+)' }],
        ['Cover', 'a[href*="/story/"] img', { attr: 'src' }],
      ],
    },
    {
      // Search results: the whole card is one link, with no author. It also holds a hidden phone copy.
      domain: 'wattpad.com', name: 'Wattpad', items: 'stories',
      card: 'li:has(> a.story-card[href*="/story/"])',
      defaults: ['Title', 'Reads', 'Votes', 'Parts'],
      fields: [
        ['Title', '.hidden-xxs .title'],
        ...['Reads', 'Votes', 'Parts', 'Time'].map((name, i) =>
          [name, `.hidden-xxs .stats-item:nth-child(${i + 1}) > .sr-only`, { regex: name + ' (.+)', ...(name === 'Time' && { type: 'text' }) }]),
        ['Status', '.hidden-xxs .completed'],
        ['Cover', '.hidden-xxs .cover img', { attr: 'src' }],
      ],
    },
  ];

  function detect(host = location.hostname) {
    for (const site of PS.practice ? [PS.practice.preset] : sites) {
      if (host !== site.domain && !host.endsWith('.' + site.domain)) continue;
      const cards = PS.sel.findCards(site.card);
      if (!cards.length) continue;
      const options = [];
      const fields = [...site.fields];
      if (site.name === 'AO3') {
        const card = cards.find(c => c.querySelector('.required-tags'));
        const squares = card && PS.symbols.pick(card.querySelector('.required-tags'), card);
        if (squares) fields.splice(2, 0, ...squares.map(f => [f.name, f.sel, f]));
      }
      for (const [name, sel, extra] of fields) {
        const field = { name, sel, attr: 'text', type: name === 'Title' ? 'text' : 'auto', ...extra };
        let sample;
        for (const card of cards) {
          sample = PS.extract.shown(PS.extract.field(card, field), field);
          if (sample) break;
        }
        if (!sample) continue;
        if (name === 'Title') field.key = true;
        options.push({ field, sample: sample.kind === 'image' ? 'Image' : sample.display || sample.raw,
          selected: site.defaults.includes(name) });
      }
      if (options[0]?.field.key && options.length > 1) return {
        ...site, cards, options, title: site.name + ' · ' + site.items[0].toUpperCase() + site.items.slice(1),
      };
    }
    return null;
  }

  PS.presets = { detect };
})(window.__PS);
