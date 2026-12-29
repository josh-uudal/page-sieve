// Turning the text of a picked element into a sortable value.
// parse('★ 4.6') -> { raw: '★ 4.6', num: 4.6, kind: 'number' }
// parse('Updated 3 days ago') -> { raw, num: <timestamp>, kind: 'date' }
(function (PS) {
  const DAY = 864e5;
  const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';

  function clean(text) {
    return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  }

  function unitMs(u) {
    u = u.toLowerCase();
    if (u === 's' || u.startsWith('se')) return 1e3;
    if (u.startsWith('mo')) return 30 * DAY;
    if (u === 'm' || u.startsWith('mi')) return 6e4;
    if (u.startsWith('h')) return 36e5;
    if (u.startsWith('d')) return DAY;
    if (u.startsWith('w')) return 7 * DAY;
    if (u.startsWith('y')) return 365 * DAY;
    return null;
  }

  function parseDate(raw, now) {
    if (/\b(just now|today)\b/i.test(raw)) return now;
    if (/\byesterday\b/i.test(raw)) return now - DAY;
    let m = raw.match(/\b(\d+|an?|one)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?|mos?|years?|yrs?|[smhdwy])\.?\s*ago\b/i);
    if (m) {
      const n = /^\d+$/.test(m[1]) ? +m[1] : 1;
      const ms = unitMs(m[2]);
      if (ms) return now - n * ms;
    }
    const patterns = [
      new RegExp(`\\b(${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(st|nd|rd|th)?,?\\s+\\d{4}\\b`, 'i'),
      new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+(${MONTHS})[a-z]*\\.?,?\\s+\\d{4}\\b`, 'i'),
      /\b\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?\b/,
      /\b\d{1,2}\/\d{1,2}\/\d{4}\b/,
    ];
    for (const re of patterns) {
      m = raw.match(re);
      if (m) {
        const t = Date.parse(m[0].replace(/(\d)(st|nd|rd|th)/i, '$1'));
        if (!isNaN(t)) return t;
      }
    }
    // "10-18-2025" (month-day-year, as on NovelUpdates); "18-10-2025" when the first part can't be a month.
    m = raw.match(/\b(\d{1,2})-(\d{1,2})-(\d{4})\b/);
    if (m) {
      let [, a, b, y] = m.map(Number);
      if (a > 12 && b <= 12) [a, b] = [b, a];
      if (a >= 1 && a <= 12 && b >= 1 && b <= 31) return new Date(y, a - 1, b).getTime();
    }
    return null;
  }

  // Recognize common currency codes and Unicode currency symbols. Never infer
  // exchange rates. Keep the original label for display and search.
  const currency = /[\p{Sc}]|\b(?:USD|EUR|GBP|PHP|JPY|CNY|INR|CAD|AUD|NZD|HKD|SGD|CHF|BRL|KRW|MXN|ZAR|IDR|THB|MYR|AED|SEK|DKK|NOK)(?=\b|\d)/iu;
  const amount = /(-?\d+(?:[.,'’]\d+)*)\s*(?:([kmb])(?![a-z]))?/i;
  // "1 250,75 EUR": spaces group thousands only when a currency, a unit, a range or the end follows. In
  // "$5 100 sold" they separate two numbers.
  const spaced = new RegExp(`(?<![\\d.,])\\d{1,3}(?: \\d{3})+(?=(?:[.,]\\d{1,2})?\\s*(?:$|[/–—-]|(?:to|per)\\b|${currency.source}))`, 'giu');
  const unitPrice = /(?:\/|\bper)\s*(?:gal(?:lon)?|l|lit(?:er|re)|kwh|oz|lb|kg)\b/i;
  const scale = { k: 1e3, m: 1e6, b: 1e9 };

  function decimal(token, money) {
    // When both separators occur, the rightmost one marks the decimal.
    let s = token.replace(/['’]/g, '');
    const comma = s.lastIndexOf(',');
    const dot = s.lastIndexOf('.');
    if (comma >= 0 && dot >= 0) {
      s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (comma >= 0) {
      s = /,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    } else if (money && /^-?[1-9]\d{0,2}(?:\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    }
    return Number(s);
  }

  // A lowercase m is left out: "10-15m" is minutes.
  const scaledRange = /\d\s*(?:[–—-]|to)\s*\d+(?:[.,]\d+)?[kKMbB]\b/;

  function moneyRange(raw) {
    // Accept both "$90k–$120k" and shared units such as "€90–120k".
    const parts = raw.split(/\s*(?:[–—]|\bto\b|(?<=[\dkm\s])-(?=\s*[\p{Sc}\d]))\s*/iu);
    if (parts.length !== 2) return null;
    const [a, b] = parts.map(s => s.match(amount));
    if (!a || !b) return null;
    // "$1,200 – 2 beds": the second number is something else.
    if (!b[2] && !currency.test(parts[1]) && !/^\s*(?:$|\/|per\b)/i.test(parts[1].slice(b.index + b[0].length))) return null;
    const unit = m => scale[m[2]?.toLowerCase()] || 1;
    const left = decimal(a[1], true);
    const right = decimal(b[1], true);
    const shared = !a[2] && b[2] && left < 1000 && right < 1000;
    const bounds = [left * (shared ? unit(b) : unit(a)), right * unit(b)];
    return bounds.every(Number.isFinite) ? bounds.sort((x, y) => x - y) : null;
  }

  function parseNumber(raw) {
    raw = clean(raw);
    const money = currency.test(raw);
    if (money) raw = raw.replace(spaced, s => s.replace(/ /g, ''));
    if (money || scaledRange.test(raw)) {
      const range = moneyRange(raw);
      if (range) return range[0];
    }
    const m = raw.match(amount);
    if (!m) return null;
    const n = decimal(m[1], money && !unitPrice.test(raw)) * (scale[m[2]?.toLowerCase()] || 1);
    return Number.isFinite(n) ? n : null;
  }

  function parse(text, now = Date.now()) {
    const raw = clean(text);
    if (!raw) return null;
    const date = parseDate(raw, now);
    if (date != null) return { raw, num: date, kind: 'date' };
    const num = parseNumber(raw);
    if (num != null) return { raw, num, kind: 'number' };
    return { raw, num: null, kind: 'text' };
  }

  // Per-field "extract" regexes, compiled once. Invalid patterns are ignored (null).
  const reCache = new Map();
  function extractRe(src) {
    if (!reCache.has(src)) {
      let re = null;
      try {
        re = new RegExp(src, 'i');
      } catch {}
      reCache.set(src, re);
    }
    return reCache.get(src);
  }

  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

  // Parse captured text using a field's settings:
  //   field.regex — keep only the first capture group (or the whole match); no match -> null
  //   field.type  — 'auto' | 'number' | 'text' | 'date'
  // Returns { raw, num, kind, display } or null.
  function parseAs(text, field, now = Date.now()) {
    let raw = clean(text);
    if (!raw) return null;
    const re = field && field.regex ? extractRe(field.regex) : null;
    if (re) {
      const m = raw.match(re);
      if (!m) return null;
      raw = clean(m[1] ?? m[0]);
      if (!raw) return null;
    }
    const type = (field && field.type) || 'auto';
    if (type === 'text') return { raw, num: null, kind: 'text', display: raw };
    if (type === 'number') {
      const n = parseNumber(raw);
      return { raw, num: n, kind: 'number', display: n == null || currency.test(raw) || scaledRange.test(raw) ? raw : fmt(n) };
    }
    if (type === 'date') return { raw, num: parseDate(raw, now), kind: 'date', display: raw };
    return { ...parse(raw, now), display: raw };
  }

  // What a control is called: its text, else its aria-label, else its title. Text that is only symbols
  // (an arrow glyph) counts as no text when there is a better name; with none, the symbols are the label.
  function labelOf(el) {
    const text = clean(el.textContent);
    if (/[\p{L}\p{N}]/u.test(text)) return text;
    return clean(el.getAttribute('aria-label')) || clean(el.getAttribute('title')) || text;
  }

  // One CSV cell. Text from a page that a spreadsheet would run as a formula (=…, +…, -…, @…) gets a leading '
  // so it stays text; plain numbers like -5 are left alone.
  function csvCell(s) {
    if (/^[=+\-@\t\r＝＋－＠]/.test(s) && !/^[+-]?[\d.,]+%?$/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  PS.values = { currency, csvCell, labelOf, clean, extractRe, parse, parseAs, parseNumber, parseDate, DAY };
})(window.__PS);
