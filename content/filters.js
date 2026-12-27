// Column filter syntax. compile(expr, kind) -> { test(value), error } or null for an empty filter.
// `value` is what PS.values.parseAs returns ({ raw, num, kind }) or null for a blank cell.
//
//   number columns  >4.5  <=100  10..50  213 (equals)  !=0  >=1.2M
//   date columns    <7d (newer than 7 days)  >1m (older than a month)  >2025-01-01  2025-01-01..2025-06-30
//   text columns    dragon (contains)  !hiatus (doesn't contain)  ="Ongoing" (exactly)  "dragon chef" (phrase)
//   any column      /regex/i  !/regex/  empty  !empty
//   combining       space = AND, | = OR:   >3 <5     Ongoing | Hiatus
(function (PS) {
  const DAY = PS.values.DAY;
  const UNITS = { h: 36e5, d: DAY, w: 7 * DAY, m: 30 * DAY, mo: 30 * DAY, y: 365 * DAY };

  // Terms: /regex/flags (may contain spaces), "quoted phrases", or runs of non-spaces.
  function tokenize(expr) {
    // Split OR outside quotes and regexes. Join a separated comparison with its operand.
    const tokens = expr.match(/!?\/(?:\\.|[^/\\])+\/[a-z]*|!?=?"[^"]*"|\||[^\s|]+/gi) || [];
    const result = [];
    for (const token of tokens) {
      if (token !== '|' && /^(>=|<=|!=|>|<|=)$/.test(result.at(-1))) result[result.length - 1] += token;
      else result.push(token);
    }
    return result;
  }

  const isEmpty = v => !v || (!v.raw && v.kind !== 'image');
  const lower = s => String(s ?? '').toLowerCase();

  // A comparison operand: { age: ms } for durations on date columns, { abs: n } otherwise.
  function operand(s, kind) {
    s = s.trim();
    if (kind === 'date') {
      const d = s.match(/^(\d+(?:\.\d+)?)\s*(mo|[hdwmy])$/i);
      if (d) return { age: +d[1] * UNITS[d[2].toLowerCase()] };
      if (/^\d{4}-\d{2}(-\d{2})?$/.test(s) || /[a-z]{3}/i.test(s)) {
        const t = Date.parse(s);
        if (!isNaN(t)) return { abs: t };
      }
      return null;
    }
    if (s.includes('..') || !/^-?[\d.,]+\s*[kmb]?$/i.test(s)) return null;
    const n = PS.values.parseNumber(s);
    return n == null ? null : { abs: n };
  }

  // Number to compare for a value against an operand (age for durations).
  function measure(v, op, now) {
    if (!v || v.num == null) return null;
    return op.age != null ? now - v.num : v.num;
  }
  const target = op => (op.age != null ? op.age : op.abs);

  const COMPARE = {
    '>': (a, b) => a > b,
    '<': (a, b) => a < b,
    '>=': (a, b) => a >= b,
    '<=': (a, b) => a <= b,
    '=': (a, b) => Math.abs(a - b) < 1e-9,
    '!=': (a, b) => Math.abs(a - b) >= 1e-9,
  };

  function positive(tok, kind, now) {
    // /regex/flags — tested against the cell's text
    let m = tok.match(/^\/(.+)\/([a-z]*)$/i);
    if (m) {
      const re = new RegExp(m[1], m[2].replace(/g/g, '')); // throws on a bad pattern -> reported as error
      return v => !!v && re.test(v.raw);
    }
    // a..b range; either end may be left open (10.. = at least 10, ..50 = at most 50)
    m = tok.match(/^(.*?)\.\.(.*)$/);
    if (m && (m[1] || m[2])) {
      const a = m[1] ? operand(m[1], kind) : null;
      const b = m[2] ? operand(m[2], kind) : null;
      const ok = (!m[1] || a) && (!m[2] || b) && (!a || !b || (a.age != null) === (b.age != null));
      if (ok) {
        const ref = a || b;
        const ends = [a, b].filter(Boolean).map(target);
        const lo = a && b ? Math.min(...ends) : a ? target(a) : -Infinity;
        const hi = a && b ? Math.max(...ends) : b ? target(b) : Infinity;
        return v => {
          const x = measure(v, ref, now);
          return x != null && x >= lo && x <= hi;
        };
      }
    }
    // A lone operator while typing ("<", ">=") filters nothing yet.
    if (/^(>=|<=|!=|>|<|=)$/.test(tok)) return () => true;
    // >x  <x  >=x  <=x  =x  !=x
    m = tok.match(/^(>=|<=|!=|>|<|=)(.+)$/);
    if (m) {
      const op = operand(m[2], kind);
      if (op) {
        const fn = COMPARE[m[1]];
        return v => {
          const x = measure(v, op, now);
          return x != null && fn(x, target(op));
        };
      }
      if (m[1] === '=') {
        const want = lower(m[2].replace(/^"(.*)"$/, '$1'));
        return v => !!v && lower(v.raw) === want;
      }
    }
    // a bare number on a number column means "equals"
    if (kind === 'number') {
      const op = operand(tok, kind);
      if (op) return v => v != null && v.num != null && COMPARE['='](v.num, op.abs);
    }
    // contains (quotes allow spaces)
    const needle = lower(tok.replace(/^"(.*)"$/, '$1'));
    return v => !!v && lower(v.raw).includes(needle);
  }

  // { f, neg }: the positive test and whether the term was negated with a leading "!".
  function term(tok, kind, now) {
    const low = tok.toLowerCase();
    if (low === 'empty') return { f: isEmpty, neg: false };
    if (low === '!empty') return { f: isEmpty, neg: true };
    if (tok.length > 1 && tok[0] === '!' && (tok[1] !== '=' || tok[2] === '"')) return { f: positive(tok.slice(1), kind, now), neg: true };
    return { f: positive(tok, kind, now), neg: false };
  }

  // test(value)      — one column's cell.
  // testAny(values)  — the top search box: each term must hold within some single cell
  //                    (a "!" term: no cell matches it), so ^ and $ anchor to a cell.
  function compile(expr, kind = 'text', now = Date.now()) {
    if (!expr || !expr.trim()) return null;
    try {
      const groups = [[]];
      for (const t of tokenize(expr.trim())) {
        if (t === '|') groups.push([]);
        else groups[groups.length - 1].push(term(t, kind, now));
      }
      const ors = groups.filter(g => g.length);
      if (!ors.length) return null;
      // AND may span different tags. Negation requires that no tag matches that term.
      const hits = (t, v) => v?.tags ? v.tags.some(raw => t.f({ raw })) : t.f(v);
      return {
        highlights: raw => ors.some(g => g.some(t => !t.neg && t.f({ raw }))),
        test: v => ors.some(g => g.every(t => hits(t, v) !== t.neg)),
        testAny: vs => ors.some(g => g.every(t => vs.some(v => hits(t, v)) !== t.neg)),
        error: null,
      };
    } catch (e) {
      // A half-typed regex shouldn't hide every row.
      return { test: () => true, testAny: () => true, error: e.message };
    }
  }

  // Guided rules serialize to ordinary expressions, including old saved column filters.
  const operators = {
    number: { '>=': 'At least', '>': 'Above', '<=': 'At most', '<': 'Below', '=': 'Equals', '!=': 'Not equal', range: 'Between' },
    date: { recent: 'Within days', older: 'Older (days)', after: 'After date', before: 'Before date' },
    text: { contains: 'Contains', excludes: 'Excludes', exact: 'Equals' },
    tags: { one: 'Has any', all: 'Has all', none: 'Excludes' },
    choices: { one: 'Is one of', none: 'Is none of' },
  };

  function expression({ op, value }) {
    const literal = (s, exact) => {
      if (!s.includes('"')) return (exact ? '=' : '') + '"' + s + '"';
      const escaped = s.replace(/[.*+?^$()|[\]\\{}\/]/g, '\\$&');
      return '/' + (exact ? '^' + escaped + '$' : escaped) + '/i';
    };
    if (op === 'one' || op === 'all' || op === 'none') {
      return value.map(s => (op === 'none' ? '!' : '') + literal(s, true)).join(op === 'one' ? ' | ' : ' ');
    }
    if (op === 'raw') return value;
    // A space would split the number or range into separate conditions.
    if (op === 'range') return value.replace(/\s+/g, '');
    if (!value.trim()) return '';
    switch (op) {
      case 'recent': return '<' + value.trim() + 'd';
      case 'older': return '>' + value.trim() + 'd';
      case 'after': return '>' + value;
      case 'before': return '<' + value;
      case 'contains': return literal(value, false);
      case 'exact': return literal(value, true);
      case 'excludes': return '!' + literal(value, false);
      default: return op + value.replace(/\s+/g, '');
    }
  }

  // Only convert expressions we can represent without changing their meaning.
  function guided(col, expr, kind) {
    const raw = { col, op: 'raw', value: expr };
    const s = expr.trim();
    if (kind === 'number') {
      if (/^-?[\d,]+(?:\.\d+)?\.\.-?[\d,]+(?:\.\d+)?$/.test(s)) return { col, op: 'range', value: s };
      const m = !s.includes('..') && s.match(/^(>=|<=|!=|>|<|=)?\s*(-?[\d.,]+[kmb]?)$/i);
      if (m) return { col, op: m[1] || '=', value: m[2] };
    }
    if (kind === 'date') {
      const m = s.match(/^([<>])\s*(\d+(?:\.\d+)?)d$/);
      if (m) return { col, op: m[1] === '<' ? 'recent' : 'older', value: m[2] };
    }
    if (kind === 'text') {
      const m = s.match(/^([!=]?)"([^"]+)"$/);
      if (m) return { col, op: m[1] === '!' ? 'excludes' : m[1] ? 'exact' : 'contains', value: m[2] };
    }
    return raw;
  }

  function validate(rule, kind) {
    const { op, value } = rule;
    if (op === 'one' || op === 'all' || op === 'none') return '';
    if (!value.trim()) return '';
    if (op === 'after' || op === 'before') {
      const date = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value)
        return 'Enter a date like 2025-01-31.';
    }
    if (op === 'recent' || op === 'older') return /^\d+(\.\d+)?$/.test(value.trim()) ? '' : 'Enter a number of days.';
    if (op === 'range') {
      const ends = value.split('..');
      return ends.length === 2 && ends.every(x => operand(x, 'number')) ? '' : 'Enter a range like 10..50.';
    }
    if (Object.hasOwn(operators.number, op) && !operand(value, 'number')) return 'Enter a number like 4.5 or 1K.';
    if (op === 'raw' && /^!?\/[^/]*$/.test(value.trim())) return 'Finish the pattern with a closing slash.';
    if (op === 'raw' && kind !== 'text' && kind !== 'tags') {
      for (const token of tokenize(value.trim())) {
        const m = token.match(/^(>=|<=|!=|>|<|=)(.*)$/);
        if (m && !operand(m[2], kind) && !/^!?="/.test(token)) {
          return kind === 'date' ? 'Try <7d or >2025-01-01.' : 'Enter a number after the comparison.';
        }
      }
    }
    return '';
  }

  // Search always narrows the result. Match any applies to the valid column rules only.
  function rowMatcher(colFilters, search, kinds, now = Date.now(), any = false) {
    const errors = {};
    const tests = [];
    const highlights = new Map();
    const indexed = Array.isArray(colFilters);
    const rules = indexed ? colFilters : Object.entries(colFilters || {}).map(([col, value]) => ({ col, op: 'raw', value }));
    rules.forEach((rule, i) => {
      const name = rule.col;
      const kind = kinds[name];
      const key = indexed ? i : name;
      if (!kind || kind === 'image') {
        if (indexed) errors[key] = 'Choose an available field.';
        return;
      }
      const error = validate(rule, kind);
      if (error) {
        errors[key] = error;
        return;
      }
      if (kind === 'tags' && Array.isArray(rule.value)) {
        if (!rule.value.length) return;
        const wanted = new Set(rule.value.map(lower));
        const selected = tag => wanted.has(lower(tag));
        tests.push([name, v => {
          const tags = v?.tags || [];
          if (rule.op === 'all') return tags.filter(selected).length === wanted.size;
          return tags.some(selected) !== (rule.op === 'none');
        }]);
        if (rule.op !== 'none') {
          if (!highlights.has(name)) highlights.set(name, []);
          highlights.get(name).push(selected);
        }
        return;
      }
      const c = compile(expression(rule), kind, now);
      if (!c) return;
      if (c.error) errors[key] = 'Check the regular expression or remove this rule.';
      else {
        tests.push([name, c.test]);
        if (kind === 'tags') {
          if (!highlights.has(name)) highlights.set(name, []);
          highlights.get(name).push(c.highlights);
        }
      }
    });
    const g = compile(search, 'text', now);
    if (g && g.error) errors['*'] = 'Check the search pattern.';
    const useSearch = !!g && !g.error;
    return {
      active: tests.length > 0 || useSearch,
      count: tests.length,
      highlights(name, tag) {
        return (useSearch && g.highlights(tag)) || highlights.get(name)?.some(test => test(tag));
      },
      errors,
      test(vals) {
        if (useSearch && !g.testAny(Object.values(vals).filter(v => v && v.kind !== 'image'))) return false;
        if (any && tests.length) return tests.some(([name, t]) => t(vals[name]));
        return tests.every(([name, t]) => t(vals[name]));
      },
    };
  }

  // 'date' | 'number' | 'text' from a column's (parsed) values: 70%+ of filled cells decide.
  function columnKind(values) {
    let filled = 0;
    let dates = 0;
    let tags = 0;
    let nums = 0;
    for (const v of values) {
      if (!v || !v.raw) continue;
      filled++;
      if (v.kind === 'date') dates++;
      if (v.kind === 'tags') tags++;
      if (v.num != null) nums++;
    }
    if (!filled) return 'text';
    if (tags / filled >= 0.7) return 'tags';
    if (dates / filled >= 0.7) return 'date';
    if (nums / filled >= 0.7) return 'number';
    return 'text';
  }

  PS.filters = { compile, rowMatcher, columnKind, tokenize, operators, expression, guided };
})(window.__PS);
