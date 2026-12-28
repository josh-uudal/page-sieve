// Reading a tracker's fields out of one card.
(function (PS) {
  // Royal Road stores the five-star fill in a per-story pseudo-element rule.
  // Only accept the star's own selector. Older captures contain the rule alone.
  function starFill(css, el) {
    const rule = /^\s*\.(star-\d+-overall-[\w-]+)\s*::?after\s*\{\s*width\s*:\s*(\d+(?:\.\d+)?)%\s*;?\s*\}\s*$/i.exec(css);
    if (!rule || (el && !el.classList.contains(rule[1])) || Number(rule[2]) > 100) return '';
    return String(Math.round(Number(rule[2]) * 5) / 100);
  }

  const overallStar = '.star[class*="-overall-"]';

  function ratingStar(el) {
    if (el.matches(overallStar)) return el;
    if (el.childElementCount === 1 && el.matches('[aria-label], [title]') &&
        el.firstElementChild.matches(overallStar)) return el.firstElementChild;
    return null;
  }

  function ratingLabel(el) {
    for (const attr of ['data-rating', 'aria-label', 'title', 'data-original-title']) {
      const label = el.getAttribute(attr) || '';
      const score = /^\s*(?:rating\s*:?\s*)?(\d+(?:\.\d+)?)\s*(?:(?:out of|\/)\s*5|stars?)?\s*$/i.exec(label);
      if (score && Number(score[1]) <= 5) return score[1];
    }
    return '';
  }

  function starScore(el) {
    // On the homepage the wrapper's published score can differ from the graphic.
    const parent = el.parentElement;
    return ratingLabel(el) || (parent?.childElementCount === 1 && ratingLabel(parent)) ||
      starFill(el.querySelector('style')?.textContent || '', el);
  }

  // An element's text. Icons drawn with CSS (a star rating, a status badge) often have no text at all and
  // keep their value in aria-label or title, on themselves or on the one thing inside them that has it.
  function textOf(el) {
    const star = ratingStar(el);
    if (star) {
      const score = starScore(star);
      if (score || el.querySelector('style')) return score;
    }
    const text = el.innerText || el.textContent || '';
    if (text.trim()) return text;
    const labelled = el.matches('[aria-label], [title]') ? el : el.querySelector('[aria-label], [title]');
    return (labelled && (labelled.getAttribute('aria-label') || labelled.getAttribute('title'))) || '';
  }

  function abs(u) {
    try {
      return u ? new URL(u, location.href).href : null;
    } catch {
      return null;
    }
  }

  function hrefOf(a) {
    const h = a.getAttribute('href');
    if (!h || h.startsWith('#') || /^javascript:/i.test(h)) return null;
    return a.href.split('#')[0];
  }

  // The tracker's cards and how many of them carry each link, worked out once while item() runs over every
  // card in a row, and again as soon as that is over or the number of cards changed.
  let pass = null;
  function cardsFor(sel) {
    if (!pass) {
      pass = new Map();
      queueMicrotask(() => (pass = null));
    }
    let p = pass.get(sel);
    if (!p || document.querySelectorAll(sel).length !== p.found) {
      p = { cards: PS.sel.findCards(sel), found: document.querySelectorAll(sel).length, count: new Map() };
      pass.set(sel, p);
    }
    return p;
  }

  // A link most of the tracker's cards carry (AO3's "Symbols key" help link around every rating icon) says
  // nothing about this item. One found in a few places (the same work listed twice, or linked from a
  // sidebar) still names it.
  function shared(a, cardSel) {
    if (!cardSel) return false;
    let p;
    try {
      p = cardsFor(cardSel);
    } catch {
      return false;
    }
    if (p.cards.length < 2) return false;
    const h = a.getAttribute('href');
    if (!p.count.has(h)) {
      let n = 0;
      try {
        const q = `a[href="${CSS.escape(h)}"]`;
        for (const c of p.cards) if (c.closest(q) || c.querySelector(q)) n++;
      } catch {}
      p.count.set(h, n);
    }
    const n = p.count.get(h);
    return n >= 2 && n * 2 > p.cards.length;
  }
  const own = (a, cardSel) => (shared(a, cardSel) ? null : hrefOf(a));

  // With the only card on the page (a search with one result) there are no others to compare with: a link
  // found more than once inside the card (the Symbols key around each of AO3's four icons) is passed over
  // for the card's first link. Where a cover and a title share the work's link, that first link is it anyway.
  function repeatedInLone(a, card, cardSel) {
    if (!cardSel) return false;
    try {
      if (cardsFor(cardSel).cards.length !== 1) return false;
      return card.querySelectorAll(`a[href="${CSS.escape(a.getAttribute('href'))}"]`).length > 1;
    } catch {
      return false;
    }
  }

  // Link that identifies the item: the link around/inside `el` that belongs to this card and isn't one most
  // cards carry (`cardSel` finds the tracker's cards; without it, any link of the card).
  function linkOf(el, card, cardSel) {
    const around = el.closest('a[href]');
    if (around && (card.contains(around) || around.contains(card)) && !(el !== card && repeatedInLone(around, card, cardSel))) {
      const h = own(around, cardSel);
      if (h) return h;
    }
    for (const a of el.querySelectorAll('a[href]')) {
      const h = own(a, cardSel);
      if (h) return h;
    }
    return null;
  }

  function imageSrc(el) {
    const img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (!img) return null;
    const lazy = img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('data-original');
    const src = img.currentSrc || img.getAttribute('src');
    return abs(!src || src.startsWith('data:') ? lazy || src : src);
  }

  // Keep tag boundaries from the page. A comma inside a linked label is part of the tag.
  const tagName = /(?:^|[\s_.:-])(?:tags?|genres?|keywords?|tropes?|themes?|categories)(?:$|[\s_.:-])/i;
  const tagText = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  const splitTags = text => String(text).replace(/^\s*(?:tags?|genres?|keywords?|tropes?|themes?|categories)\s*:\s*/i, '')
    .split(/[,;|·•、，\n]+/).map(tagText).filter(Boolean);
  function uniqueTags(values) {
    const seen = new Set();
    return values.filter(s => {
      const key = s.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // Not tags themselves: a heading ("Genres:"), a separator, or a link to the rest of the list ("+5 more").
  const notTag = s => /^(?:tags?|genres?|keywords?):?$/i.test(s) || /^[,;|·•]+$/.test(s) || moreLink.test(s);
  const moreLink = /^(?:\+\s*\d+(?:\s+more)?|\d+\s+more|more|(?:show|see|view)\s+(?:more|less|all)(?:\s+(?:tags?|genres?))?)[\s.…»›>]*$/i;

  function tagHint(el) {
    const hint = ['class', 'id', 'itemprop', 'aria-label', 'data-field'].map(k => el.getAttribute(k)).join(' ');
    return !/required-tags|genre.rank|tag.count/i.test(hint) && (tagName.test(hint) ||
      el.matches('[rel~="tag"],[data-tag]') || /(?:^|[/#?&])(?:genres?|tags?|tagsAdd)[/=~-]/i.test(el.getAttribute('href') || ''));
  }

  // A class like "theme-light" or "tag-fantasy" can sit on a wrapper around the whole card. In a real group the
  // parts are alike (same element and a class in common) or are tag links.
  function alikeParts(node) {
    let parts = Array.from(node.children);
    while (parts.length === 1 && parts[0].childElementCount) parts = Array.from(parts[0].children);
    parts = parts.filter(c => !c.matches('br,script,style,button,input,label[for]') && !notTag(tagText(textOf(c))));
    const first = parts[0];
    return parts.every(c => tagHint(c) || Array.from(c.querySelectorAll('a')).some(tagHint) ||
      (c.tagName === first.tagName && (c.className === first.className || Array.from(c.classList).some(x => first.classList.contains(x)))));
  }

  // Limit the climb to a local group. Never promote a whole card, a stats row or an author list.
  function tagGroup(card, el) {
    let node = el;
    let found = null;
    for (let i = 0; i < 4 && node && node !== card; i++, node = node.parentElement) {
      if (node.matches('.required-tags,nav,footer') || node.querySelector('img, time, h1, h2, h3, h4')) break;
      // Collapsed tag lists can have a hidden checkbox to show the remaining chips.
      const inputs = node.querySelectorAll('input');
      if (inputs.length && !(tagHint(node) && node.querySelector('a[href]') &&
          Array.from(inputs).every(c => c.type === 'checkbox' && (c.hidden || c.offsetWidth === 0)))) break;
      const children = Array.from(node.children);
      if (!node.matches('a') &&
          ((tagHint(node) && (node === el || alikeParts(node))) || (children.length >= 2 && children.every(c => tagHint(c) || c.querySelector('a[rel~="tag"]'))))) {
        found = node;
        if (children.length > 1) break;
      }
    }
    return found;
  }

  function tagValues(el) {
    const LINK = 'a, [rel~="tag"], [data-tag]';
    const label = c => tagText(textOf(c));
    const isTag = c => label(c) && !notTag(label(c));
    const links = Array.from(el.querySelectorAll(LINK)).filter(isTag);
    const children = Array.from(el.children).filter(c => !c.matches('br,script,style,button,input,label[for]') && isTag(c));
    // Plain labels beside links are tags when they outnumber them. Fewer are counts or notes.
    const plain = children.filter(c => !c.matches(LINK) && !c.querySelector(LINK));
    const parts = links.length && plain.length <= links.length ? links : children;
    if (links.length || parts.length > 1) return uniqueTags(parts.map(label));
    const more = Array.from(el.querySelectorAll('*')).find(c => moreLink.test(label(c)));
    const text = textOf(el);
    return uniqueTags(splitTags(more ? text.replace(textOf(more), '') : text));
  }

  // Unlabelled chips need corroboration: short sibling labels, reused across at least two cards.
  // This bounded sample is taken once when picking, not during every collection.
  function detectTags(card, el, cards) {
    const group = tagGroup(card, el);
    if (group) return group;
    if (/^\s*(tags?|genres?|keywords?|tropes?|themes?|categories)\s*:/i.test(textOf(el))) return el;
    for (const candidate of [el, el.parentElement]) {
      if (!candidate || candidate === card || !card.contains(candidate)) break;
      // A title line ("Title by author") can look like chips when an author appears on several cards.
      if (candidate.closest('nav,.required-tags,h1,h2,h3,h4') || /author|stats|metadata|pagination|breadcrumb/i.test(candidate.className)) continue;
      const first = candidate.firstElementChild;
      if (!first || candidate.children.length < 2 || !first.matches('a,span,li') ||
          !Array.from(candidate.children).every(c => c.tagName === first.tagName && !c.querySelector('img,time'))) continue;
      const labels = tagValues(candidate);
      const short = arr => arr.length >= 2 && arr.every(s => s.length <= 48 && !/\d/.test(s));
      if (!short(labels)) continue;
      const sel = PS.sel.fieldSelector(card, candidate, cards.slice(0, 12));
      for (const other of cards.slice(0, 12)) {
        if (other === card) continue;
        const peer = PS.sel.resolve(other, sel);
        if (!peer) continue;
        const values = tagValues(peer);
        if (short(values) && values.some(v => labels.includes(v)) && values.some(v => !labels.includes(v))) return candidate;
      }
    }
    return null;
  }

  function isTags(f) {
    return f.type === 'tags' || ((!f.type || f.type === 'auto') && !f.regex && /^(?:tags?|genres?|keywords?|tropes?|themes?|categories)(?: \d+)?$/i.test(f.name));
  }

  // What gets stored: the element's text as captured ({ text }) or an image URL ({ src }).
  // Parsing into numbers/dates happens when the list is shown (PS.values.parseAs), so changing a
  // field's type or extract regex later also applies to items saved earlier.
  function field(card, f) {
    const el = PS.sel.resolve(card, f.sel);
    if (!el) return null;
    if (f.attr === 'src') {
      const src = imageSrc(el);
      return src ? { src } : null;
    }
    if (isTags(f)) {
      const tags = tagValues(tagGroup(card, el) || el);
      return tags.length ? { tags } : null;
    }
    const text = PS.values.clean(textOf(el));
    return text ? { text } : null;
  }

  // Stored value -> what the list shows/sorts/filters: { raw, num, kind, display } or { kind: 'image', src }.
  // Accepts items saved by older versions ({ raw, num, kind }).
  function shown(v, f, seenAt) {
    if (!v) return null;
    if (v.src || v.kind === 'image') return { kind: 'image', src: v.src || v.raw, raw: '' };
    if (isTags(f)) {
      let tags = v.tags || uniqueTags(splitTags(v.text ?? v.raw ?? ''));
      if (f.regex) {
        const re = PS.values.extractRe(f.regex);
        if (re) tags = uniqueTags(tags.map(s => {
          const match = re.exec(s);
          return match ? tagText(match[1] ?? match[0]) : '';
        }));
      }
      if (!tags.length) return null;
      const raw = tags.join(', ');
      return { tags, raw, display: raw, kind: 'tags', num: null };
    }
    const text = v.tags ? v.tags.join(', ') : v.text ?? v.raw;
    return PS.values.parseAs(starFill(text) || text, f, seenAt);
  }

  // Derived columns are computed from the other columns ({ name, formula }); they have no selector.
  const isCalc = f => f.formula != null;
  // Page data fields come from the record the site loaded for the card ({ name, data: path }).
  const isData = f => f.data != null;
  // Fields picked on the card itself.
  const isPicked = f => !isCalc(f) && !isData(f);

  // Stored values -> what the list shows, per field settings. Picked fields first, then derived
  // columns in order, so a formula can use any picked column and the derived columns above it.
  function shownValues(values, fields, seenAt, now = Date.now()) {
    const vals = {};
    for (const f of fields) if (!isCalc(f)) vals[f.name] = shown(values[f.name], f, seenAt);
    for (const f of fields) if (isCalc(f)) vals[f.name] = PS.formula.value(f.formula, vals, now);
    return vals;
  }

  // A whole item's values, parsed per the recipe's field settings.
  const shownItem = (it, recipe, seenAt, now) => shownValues(it.values, recipe.fields, seenAt, now);

  // The captured values of a card's picked and page data fields. A data field whose record hasn't
  // been seen (yet) is left out, so a value saved earlier is kept (see store.upsertItems).
  function capture(card, fields, join) {
    const out = {};
    let rec;
    for (const f of fields) {
      if (isPicked(f)) out[f.name] = field(card, f);
      else if (isData(f)) {
        if (rec === undefined) rec = PS.data.recordFor(card, join);
        if (rec) {
          const labels = isTags(f) && PS.data.arrayValues(rec, f.data);
          out[f.name] = labels ? { tags: uniqueTags(labels.map(tagText)) } : rec[f.data] != null ? { text: rec[f.data] } : null;
        }
      }
    }
    return out;
  }

  function item(card, recipe) {
    const values = capture(card, recipe.fields, recipe.join);
    // The key field (normally the title; else the first text field) supplies the item link; the card's
    // own link is the fallback.
    const text = recipe.fields.filter(f => f.attr !== 'src' && isPicked(f) && !isTags(f) && !f.symbol);
    const first = text.find(f => f.key) || text[0];
    const firstEl = first && PS.sel.resolve(card, first.sel);
    const url = (firstEl && linkOf(firstEl, card, recipe.card)) || linkOf(card, card, recipe.card);
    const key = url || (first && values[first.name] && values[first.name].text);
    if (!key) return null;
    return { key, url, values, sourcePage: location.href };
  }

  const KEYWORDS = [
    ['title', 'Title'], ['name', 'Title'], ['rating', 'Rating'], ['score', 'Score'], ['chapter', 'Chapters'],
    ['episode', 'Episodes'], ['status', 'Status'], ['genre', 'Genres'], ['tag', 'Tags'], ['author', 'Author'],
    ['artist', 'Artist'], ['update', 'Updated'], ['date', 'Date'], ['view', 'Views'], ['follow', 'Follows'],
    ['bookmark', 'Bookmarks'], ['rank', 'Rank'], ['type', 'Type'], ['year', 'Year'], ['volume', 'Volumes'],
    ['like', 'Likes'], ['comment', 'Comments'], ['word', 'Words'], ['kudos', 'Kudos'], ['review', 'Reviews'], ['reader', 'Readers'],
  ];

  // Prefer an explicit field label. Use card context only for ambiguous amounts.
  function listingName(el, text) {
    const hint = ['class', 'id', 'itemprop', 'aria-label', 'data-field'].map(k => el.getAttribute(k))
      .join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').toLowerCase();
    if (/\b(salary|compensation|wage|pay|base salary)\b/.test(hint)) return 'Salary';
    if (/\b(rent|rental price)\b/.test(hint)) return 'Rent';
    if (/\b(beds?|bedrooms?)\b/.test(hint) || /^\d+\s*(beds?|bedrooms?|bd)$/i.test(text)) return 'Beds';
    if (/\bprice\b/.test(hint)) return 'Price';
    if (/^(remote|hybrid|on[- ]site)$/i.test(text)) return 'Status';
    if (!/\d/.test(text) || !PS.values.currency.test(text)) return '';
    if (/\b(salary|annual|yearly|hourly|per (year|hour))\b|\/\s*(yr|year|hr|hour)\b/i.test(text) ||
        el.closest('.job-card, .job-listing, [itemtype$="/JobPosting"]')) return 'Salary';
    if (/\brent\b/i.test(text) || (/(?:\/|per )\s*(?:mo|month)\b/i.test(text) &&
        el.closest('.property, .rental, .listing, [itemtype$="/Apartment"]'))) return 'Rent';
    return 'Price';
  }

  // A sensible default column name for a picked element.
  function guessName(el, index) {
    if (ratingStar(el)) return 'Rating';
    if (el.tagName === 'IMG') return 'Cover';
    const t = PS.values.clean(textOf(el));
    let m = t.match(/^([A-Za-z][A-Za-z ]{1,18}):/);
    if (m) return m[1].trim();
    const prev = el.previousElementSibling;
    if (prev) {
      m = PS.values.clean(textOf(prev)).match(/^([A-Za-z][A-Za-z ]{1,18}):$/);
      if (m) return m[1].trim();
    }
    const listing = listingName(el, t);
    if (listing) return listing;
    const hay = [
      el.getAttribute('class'), el.getAttribute('itemprop'), el.getAttribute('aria-label'),
      el.parentElement && el.parentElement.getAttribute('class'),
    ].join(' ').toLowerCase();
    for (const [k, name] of KEYWORDS) if (hay.includes(k)) return name;
    // "1.2M views", "340 follows", "12 reviews" — a keyword right after the number
    m = t.toLowerCase().match(/\d\s*[kmb]?\s+([a-z]+)/);
    if (m) for (const [k, name] of KEYWORDS) if (m[1].startsWith(k)) return name;
    if (/^ch(apter|\.)?\s*\d/i.test(t)) return 'Chapters';
    if (/\bago$|^updated\b/i.test(t)) return 'Updated';
    if (/^[★⭐]/.test(t)) return 'Rating';
    return index === 0 ? 'Title' : 'Field ' + (index + 1);
  }

  PS.extract = { field, capture, item, shown, shownValues, shownItem, isCalc, isData, isPicked, guessName, textOf, isTags, detectTags };
})(window.__PS);
