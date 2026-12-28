// The guide's text (moved here from the old in-panel help). Examples are buttons: clicking one puts it
// in the playground's filter for that column ("*" = the search box).
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ex = (expr, col) => `<button class="ex" data-col="${esc(col)}" data-v="${esc(expr)}" title="Try it on the playground">${esc(expr)}</button>`;
  const c = s => `<code>${esc(s)}</code>`;
  const table = list => `<div class="ht">${list.map(([a, b]) => `<div class="k">${a}</div><div>${b}</div>`).join('')}</div>`;
  // [id, nav title, html]
  window.GUIDE_SECTIONS = [
    ['start', 'Quick start', `
      <p class="lead">Page Sieve collects the details you pick from catalog pages into one list you can sort and
      filter, across every page you visit. Close Reference to practice with the sample catalog. Your own trackers stay separate.</p>
      <ol>
        <li>Open a catalog, search or browse page and click the toolbar icon, then <b>New tracker</b>.</li>
        <li>If a preset appears, select <b>Choose fields</b>. Check the examples, select the details you want and
          click <b>Start tracking</b>. The title links to the item. Missing details like a book’s series stay blank.</li>
      </ol>
      <h3>Pick fields yourself</h3>
      <p>If there’s no preset, the picker starts automatically. You can also choose <b>Pick fields on the page</b> under Custom setup.</p>
      <ol>
        <li><b>Pick the card:</b> hover over any item. The highlight snaps to the whole card and the similar cards get a
          dashed outline. Click.</li>
        <li><b>Pick fields:</b> click the title first, then rating, chapters, status, cover… in any outlined card.
          Click <b>Done picking</b>, then <b>Save</b>.</li>
        <li>Keep browsing. Every matching page adds its items, with no duplicates (items are matched by their link).</li>
      </ol>`],

    ['preset', 'Using presets', `
      <p class="lead">A preset finds the items and suggests fields for the page you’re on.</p>
      <ol>
        <li>Open a results page, such as a Goodreads book search. Choose <b>New tracker</b>, then <b>Choose fields</b>.</li>
        <li>Name the tracker. Checked fields are outlined on the page. Hover or focus a field to see just its source. The title stays checked so each row can open its item.</li>
        <li>Use <b>Reset to defaults</b> to undo your choices, or <b>Start tracking</b> to save. Collect more items by visiting other matching pages.</li>
      </ol>
      <p>Only fields found on the current page appear. If some books have no series, they stay in the list with that field blank.</p>
      <p>Choose <b>Customize fields and pages</b> to keep your selections while adding fields, renaming columns or changing which pages to collect. If no preset fits, the picker starts automatically.</p>
      <p>To change your fields later, choose <b>⋯ → Edit this tracker</b> on a page the preset supports. Items you already collected get a new field when you visit their page again.</p>
      <p>Try adding Status to the sample list. This preview won’t change your tracker.</p>`],

    ['pick', 'Picking', `
      ${table([
        ['Hover', 'Outlines what will be picked. Picking the card snaps to the whole card; picking fields follows the exact element.'],
        [`${c('↑')} / ${c('↓')}`, 'Make the highlight bigger (parent) or smaller (back toward what is under the mouse).'],
        [c('Tab'), 'Without a mouse: highlight the next link or button on the page.'],
        [`${c('←')} / ${c('→')}`, 'While picking fields: go through the parts of the card.'],
        [`Click or ${c('Enter')}`, 'Pick it. Field picking keeps going until you click Done picking.'],
        [c('Esc'), 'Stop picking.'],
      ])}
      <p>The title should be the first field: its link identifies the item. Links, buttons and menus on the page don't
      react while you're picking.</p>`],

    ['list', 'The list', `
      ${table([
        ['Tracker name', 'Switch trackers. Each shows its item count, its page pattern, and "This page" if it collects here.'],
        ['Collecting dot', 'Click to pause collecting while you browse; click again to resume.'],
        ['List / Table', 'Switch between compact rows and resizable columns. Pick a sort field above the results and use the arrow to reverse it.'],
        ['Table header', 'Sort. Numbers and dates start high→low (newest first), text starts A→Z. A third click turns sorting off. Blank cells always go last.'],
        ['Search box', 'Searches every column at once, with the same syntax as a text column.'],
        ['Filters', 'Add rules by field. Collapse Filters to see active rules as chips. Click a chip to edit it or × to remove it.'],
        ['On page', `Applies your filters to the site's own cards. See <a href="#page">Filter the page</a>.`],
        ['Row', "Opens the item in a new tab. × removes it, and it won't be added again."],
        ['Bar on a row', 'That item is on the page you are looking at.'],
        ['⋯ menu', 'This guide, New / Edit tracker, Export CSV / JSON (exports what the filters show, in the shown order), Clear list, Delete.'],
        ['View', 'Floating (drag the header, resize from the corner), Docked right (full height, drag its left edge), or Minimise to a small badge you can drag anywhere. Appearance and Theme change the colors on every site and in this guide.'],
      ])}`],

    ['filter', 'Filter the list', `
      <p>Open <b>Filters</b> and click <b>Add filter</b>. Choose a field, a comparison and a value. For example, choose <b>Rating</b>, <b>At least</b> and <b>4</b>. For short lists like Status, tick one or more values.</p>
      <h3>Tags</h3>
      <p>Choose <b>Tags</b>, then open <b>Choose</b> to search for tags and tick as many as you like.
      <b>Has any</b> accepts one or more of them, <b>Has all</b> requires every selected tag and <b>Excludes</b>
      hides items with any selected tag. Add another rule to combine inclusions and exclusions.</p>
      <p>Try searching for <b>Parallel Worlds</b>. The preview shows matches first. Click <b>+ more</b> to reveal the rest.
      Search and filters always use the full captured list.</p>
      <h3>AO3's squares</h3>
      <p>On AO3, choose a work, then click its title. Click any of the four outlined squares beside the title or choose <b>Add AO3 squares</b> in the panel. This adds rating, pairing, warnings and status.
      Filters then has a button for each value. Click it once to show only that, again to hide it, and a third time to clear.</p>
      <p><b>Match all</b> requires every rule. <b>Match any</b> accepts any one rule. Search always narrows the results. Filters are saved per tracker.</p>
      <p>Switch to <b>Expressions</b> for the examples below. Each column reads what you type the way its values work. A column counts as a <b>number</b> column when most
      cells contain a number (${c('★ 4.6')}, ${c('Ch. 213')}, ${c('1.2M views')}, ${c('1,234')}), as a <b>date</b> column
      when most cells are dates (${c('3 days ago')}, ${c('Oct 12, 2025')}), otherwise as <b>text</b>. You can force a type in
      Field settings.
      <b>Click any coral example to try it on the playground.</b></p>
      <h3>Numbers</h3>
      ${table([
        [ex('>4', 'Rating'), 'greater than (also <code>&lt;</code> <code>&gt;=</code> <code>&lt;=</code>)'],
        [ex('100..500', 'Readers'), 'between, inclusive'],
        [ex('500..', 'Readers') + ' ' + ex('..3.5', 'Rating'), 'at least / at most'],
        [ex('3.5', 'Rating') + ' ' + ex('!=3.5', 'Rating'), 'equals / not equal'],
        [ex('>=1K', 'Readers'), 'K, M, B suffixes and 1,234 commas work'],
      ])}
      <h3>Dates</h3>
      ${table([
        [ex('<7d', 'Updated'), 'newer than 7 days (units: h d w m y; m = month)'],
        [ex('>3m', 'Updated'), 'older than 3 months'],
        [ex('1d..2w', 'Updated'), 'between 1 day and 2 weeks old'],
        [c('>2025-01-01'), 'after a calendar date'],
      ])}
      <h3>Text (and the search box)</h3>
      ${table([
        [ex('dragon', '*'), 'contains (not case-sensitive)'],
        [ex('!regressor', '*'), "doesn't contain"],
        [ex('"temple master"', '*'), 'a phrase with spaces'],
        [ex('="Ongoing"', 'Status'), 'exactly equals'],
        [ex('the tower', '*'), 'both words, anywhere (space = AND)'],
      ])}
      <h3>Any column</h3>
      ${table([
        [ex('/^the \\w+ dragon/i', '*'), 'regular expression (see Regex)'],
        [ex('!/dragon|tower/i', '*'), "doesn't match the regex"],
        [ex('empty', 'Rating') + ' ' + ex('!empty', 'Rating'), 'cell is blank / has a value'],
        [ex('Ongoing | Hiatus', 'Status'), '<code>|</code> means OR'],
        [ex('>3 <4', 'Rating'), 'space = AND'],
      ])}
      <p class="mut">A filter turns red while its regex is unfinished, and it hides nothing until the regex is valid.</p>`],

    ['page', 'Filter the page', `
      <p><b>On page</b> in the panel applies the same filters to the cards on the site itself:</p>
      ${table([
        ['Show all', 'The site is left alone (default).'],
        ['Dim', "Cards that don't match fade; hover one to see it better."],
        ['Hide', "Cards that don't match disappear, so the site's list shows only matches."],
      ])}
      <p>Items you removed with × count as not matching. It follows infinite-scroll pages as new cards load, and works
      while collecting is paused. The page goes back to normal when you clear the filters, pick Show all, or close the
      panel (minimising keeps it on). It pauses while you edit a tracker. The setting is saved per tracker.</p>`],

    ['turn', 'Turn pages', `
      <p>In the playground, try two turns. Page 1 starts with four books. Pages 2 and 3 add four each, for 12 books in all. The practice run stays on this tab and uses a shorter wait.</p>
      <p><b>Turn pages</b> in the panel pages through a search for you. Set how many pages to turn (1 to 50; the page
      you're on is collected too, but not counted) and click <b>Start</b>. On each page it waits until the cards are collected, then 4–8 seconds more, and
      goes to the next page. Where a site has no pages, one "page" is one scroll to the bottom or one <b>Load more</b>.
      The line under the tracker name shows how far it got, with <b>Stop</b>; minimising keeps it going.</p>
      <p>It remembers where each search stopped. Back on that search, the button offers <b>Continue from page 11</b>:
      it first rereads from page 1 while pages still bring new items (up to 5 pages, not counted), so works updated
      since last time are picked up, then carries on from where it stopped.</p>
      <p>It stops early when there's no next page, a page has no cards or asks it to slow down, you go to another page,
      switch tracker, close the panel, or press Stop, and says why. It only turns pages you can see, in this tab, and
      never fetches pages in the background.</p>
      <p>If it stops with "no Next link" on a site that does have one, click <b>Point at the Next link</b> (in that
      line, or in the Turn pages menu) and then click the site's Next link or button once. The tracker remembers it.</p>`],

    ['calc', 'Calculated fields', `
      <p>Choose <b>Calculated field</b> beside the sort menu or beside <b>Add filter</b>.
      Name the field, insert field names into your formula and check the preview.
      <b>Save &amp; filter</b> adds a numeric filter and keeps your existing rules.
      Saved formulas appear under <b>Calculated fields</b> in the filter field menu.
      Hover over a calculated value or filter field to see the formula. Click the calculator
      beside the value, table heading or filter to keep it visible. Press Escape to dismiss it.
      Use <b>⋯ → Edit this tracker</b> to change a formula.</p>
      ${table([
        [c('{Readers} / {Rating}'), 'readers per rating point'],
        [c('{Follows} / {Views} * 100'), 'follows as a percentage of views'],
        [c('({Rating} - 3) * {Reviews}'), '<code>+ - * /</code> and parentheses'],
        [c('today - {Updated}'), 'days since the last update (date columns count in days)'],
        [c('{Updated} - {Started}'), 'days between two dates'],
      ])}
      <p>Column names go in ${c('{ }')}; case doesn't matter. A cell is blank when a column it uses is blank or has no
      number, or when dividing by 0. Renaming a column in the editor updates the formulas that use it.</p>`],

    ['fields', 'Field settings', `
      <p>In <b>⋯ → Edit this tracker</b>, the sliders button next to a field opens its settings. Changes apply to items
      you already collected too.</p>
      ${table([
        ['<b>Type</b> Tags', 'Pick a tag or its group. Page Sieve looks for named groups, tag links and repeated labels. Set Tags manually for a missed list or Text for a mistaken match. Revisit old pages to capture previously shortened lists.'],
        ['<b>Type</b> Auto', 'Shows the text as it is; sorts and filters by the number or date inside it if there is one.'],
        ['<b>Type</b> Number', `Shows just the number: ${c('Ch. 213')} → ${c('213')}, ${c('1.2M views')} → ${c('1,200,000')}.`],
        ['<b>Type</b> Date', `Treats the value as a date (${c('3 days ago')}, ${c('2025-03-01')}) for sorting and date filters.`],
        ['<b>Type</b> Text', 'Never treated as a number (a title like "86" or "1984").'],
        ['<b>Extract</b> (regex)', 'Keeps only part of the text: the first ( group ), or the whole match. No match = blank cell.'],
      ])}
      <p>Extract examples (no slashes; never case-sensitive):</p>
      ${table([
        [c('Ch\\.\\s*(\\d+)'), `${c('Vol. 3 Ch. 45')} → ${c('45')}`],
        [c('(\\d+)\\s*views'), `${c('Rank 2 · 900 views')} → ${c('900')}`],
        [c('by (.+)'), `${c('by Jane Doe')} → ${c('Jane Doe')}`],
        [c('^([^,]+)'), `${c('Action, Fantasy')} → ${c('Action')}`],
        [c('(\\d+(?:\\.\\d+)?)\\s*/\\s*10'), `${c('Score 8.7/10')} → ${c('8.7')}`],
      ])}`],

    ['regex', 'Regex in 60 seconds', `
      <p>Write a regex as ${c('/pattern/')}. Add ${c('i')} after it to ignore case: ${c('/pattern/i')}.</p>
      ${table([
        [c('.'), 'any character'],
        [`${c('\\d')} ${c('\\w')} ${c('\\s')}`, 'a digit / a letter, digit or _ / a space'],
        [`${c('+')} ${c('*')} ${c('?')}`, 'one or more / zero or more / optional (applies to what is before it)'],
        [c('{2,4}'), 'between 2 and 4 of the thing before it'],
        [`${c('^')} ${c('$')}`, 'start / end of the text'],
        [c('a|b'), 'a or b'],
        [`${c('[abc]')} ${c('[^abc]')}`, 'one of these characters / any character except these'],
        [c('( )'), 'group; in Field settings the first group is what gets kept'],
        [c('\\.'), 'a literal dot (put \\ before . + * ? ( ) [ ] { } ^ $ | / to mean the character itself)'],
      ])}
      <p>Examples: ${ex('/^the /i', '*')} starts with "the" · ${ex('/\\d{3,}/', '*')} has a number with 3+ digits ·
      ${ex('/(dragon|tower)/i', '*')} either word.</p>`],

    ['data', 'Page data', `
      <p>Many sites load more about each item than they show: dates, funding source, coordinates, or details that
      only appear when you click a row. In <b>⋯ → Edit this tracker</b>, <b>Page data</b> lists the fields the site
      loaded for the cards on the page. Click one to add it as a column.</p>
      <p>Cards are matched to their data automatically, by an id that shows up in the card (a contract number, or the id
      in its link). Page data columns have the usual Type and Extract settings, and calculated fields can use them.</p>
      <p class="mut">It reads only what the site already loaded, as JSON, and sends no requests of its own. If nothing
      shows up, reload the page or go to the next page so the site loads its list again. (The sample catalog here has
      no page data.)</p>`],

    ['pages', 'Which pages', `
      <p>Each tracker is for one site and a page pattern, set in step 3 of the editor:</p>
      ${table([
        [c('/search/**'), '/search and everything below it (/search/page/2, …). Query strings like ?page=3 are ignored.'],
        [c('/list/*/top'), '* = exactly one path part: /list/2024/top, /list/all/top'],
        [c('/**'), 'the whole site'],
      ])}
      <p>Every tracker that matches a page collects there, not only the selected one. Click the collecting dot to pause the selected tracker.</p>`],

    ['trouble', 'Troubleshooting', `
      ${table([
        ['"No cards found here"', 'This page is laid out differently. Use ⋯ → Edit → Re-pick card here, or narrow the page pattern.'],
        ['A column shows the wrong value for some items', 'Some cards are missing a part, so the position shifts. Re-pick that field on a card that has everything, or add an Extract regex.'],
        ['A number column sorts like text', 'Set its Type to Number, or add an Extract regex that keeps just the number.'],
        ['Two different items merged', 'They share the same link. Pick the title (with its link) as the first field.'],
        ['The docked panel covers part of a site', 'Sites with their own fixed bars ignore the push. Use View → Floating there, or turn off Push page aside if the site\'s layout breaks.'],
        ['Nothing happens on a page', "Browser pages (chrome://, the Web Store) can't run extensions. On other tabs, reload once after installing."],
      ])}
      <p class="mut">Data stays in this browser (extension storage). Export CSV/JSON to keep a copy.</p>`],
  ];
})();
