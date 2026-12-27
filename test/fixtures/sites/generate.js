// node test/fixtures/sites/generate.js — writes the *.html pages next to it: static pages whose markup follows the structure of common
// catalog sites (made-up titles, authors and numbers). Run once; the output is committed.
const fs = require('fs');
const path = require('path');
const out = process.argv[2] || __dirname;

const page = (title, note, css, body) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    body { margin: 0; font: 14px/1.4 Georgia, serif; background: #f6f3ee; color: #222; }
    .testbar { position: fixed; left: 0; bottom: 0; z-index: 5; background: #222; color: #eee; padding: 6px 12px; font: 13px system-ui; }
    .fixture-note { margin: 12px 20px; font: 13px system-ui; color: #555; }
${css}
  </style>
</head>
<body>
  <p class="fixture-note">${note}</p>
  <div id="site">
${body}
  </div>
  <script src="load-extension.js"></script>
</body>
</html>
`;

const svgCover = (label, a, b) =>
  'data:image/svg+xml,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="84"><rect width="60" height="84" fill="${a}"/><rect y="56" width="60" height="28" fill="${b}"/><text x="30" y="40" font-family="Georgia" font-size="16" fill="#fff" text-anchor="middle">${label}</text></svg>`);

// ---------------------------------------------------------------- AO3 works index
// Required-tags square: rating / warnings / category / completion, each an icon span whose classes
// change per work (rating-teen, rating-explicit…) with the words in a visually hidden span.text.
const RATING = {
  general: ['rating-general-audience', 'General Audiences'],
  teen: ['rating-teen', 'Teen And Up Audiences'],
  mature: ['rating-mature', 'Mature'],
  explicit: ['rating-explicit', 'Explicit'],
  notrated: ['rating-notrated', 'Not Rated'],
};
const WARN = {
  none: ['warning-no', 'No Archive Warnings Apply'],
  choose: ['warning-choosenotto', 'Creator Chose Not To Use Archive Warnings'],
  mcd: ['warning-yes', 'Major Character Death'],
  violence: ['warning-yes', 'Graphic Depictions Of Violence'],
};
const CAT = {
  ff: ['category-femslash', 'F/F'], fm: ['category-het', 'F/M'], gen: ['category-gen', 'Gen'], mm: ['category-slash', 'M/M'],
  multi: ['category-multi', 'F/M, M/M'], none: ['category-none', 'No category'],
};
const WORKS = [
  // id, title, author, fandom, rating, warn, cat, complete, date, words, chapters, comments, kudos, bookmarks, hits
  [41001, 'The Lighthouse Keeper’s Ledger', 'quietharbor', 'Original Work', 'teen', 'none', 'ff', true, '12 Oct 2025', '12,345', '3/3', 45, '1,234', 89, '23,456'],
  [41002, 'Seven Winters', 'inkandembers', 'Sky Kingdoms (Video Game)', 'explicit', 'choose', 'mm', false, '28 Nov 2025', '84,210', '12/20', 310, '4,812', 702, '96,004'],
  [41003, 'A Map of Small Rooms', 'paperboats', 'Original Work', 'general', 'none', 'gen', true, '03 Mar 2024', '2,050', '1/1', null, 88, null, '1,140'],
  [41004, 'Salt and Iron', 'driftwood_and_rust', 'The Ninth Harbor (TV)', 'mature', 'violence', 'fm', false, '01 Dec 2025', '40,500', '7/?', 52, '903', 120, '12,870'],
  [41005, 'Where the River Bends', 'quietharbor', 'Original Work', 'notrated', 'choose', 'none', true, '15 Jun 2023', '6,700', '2/2', 4, 51, 3, 980],
  [41006, 'The Last Bell of Carrow', 'moth_lantern', 'Sky Kingdoms (Video Game)', 'teen', 'mcd', 'multi', true, '20 Aug 2025', '31,020', '9/9', 77, '2,210', 260, '30,115'],
  [41007, 'Tea for the Dragon Court', 'saffronquill', 'The Ninth Harbor (TV)', 'general', 'none', 'fm', false, '30 Nov 2025', '18,600', '5/12', null, 640, 41, '8,300'],
  [41008, 'Glass Orchard', 'inkandembers', 'Original Work', 'explicit', 'none', 'ff', true, '09 Jan 2025', '55,000', '15/15', 198, '3,050', 455, '51,230'],
];
const sym = (cls, kind, text) =>
  `<li><a class="help symbol question modal modal-attached" title="Symbols key" href="/help/symbols-key.html" aria-controls="modal"><span class="${cls} ${kind}" title="${text}"><span class="text">${text}</span></span></a></li>`;
const statDd = (name, label, val, link) =>
  val == null ? '' : `<dt class="${name}">${label}:</dt><dd class="${name}">${link ? `<a href="${link}">${val}</a>` : val}</dd>`;
const ao3 = WORKS.map(([id, title, author, fandom, r, w, c, done, date, words, ch, comments, kudos, bm, hits]) => {
  const [done1, done2] = ch.split('/');
  return `    <li id="work_${id}" class="work blurb group work-${id} user-${id - 40000}" role="article">
      <div class="header module">
        <h4 class="heading"><a href="/works/${id}">${title}</a> by <a rel="author" href="/users/${author}/pseuds/${author}">${author}</a></h4>
        <h5 class="fandoms heading"><span class="landmark">Fandoms:</span> <a class="tag" href="/tags/${encodeURIComponent(fandom)}/works">${fandom}</a></h5>
        <ul class="required-tags">
          ${sym(RATING[r][0], 'rating', RATING[r][1])}
          ${sym(WARN[w][0], 'warnings', WARN[w][1])}
          ${sym(CAT[c][0], 'category', CAT[c][1])}
          ${sym(done ? 'complete-yes' : 'complete-no', 'iswip', done ? 'Complete Work' : 'Work in Progress')}
        </ul>
        <p class="datetime">${date}</p>
      </div>
      <h6 class="landmark heading">Tags</h6>
      <ul class="tags commas">
        <li class="warnings"><strong><a class="tag" href="/tags/x/works">${WARN[w][1]}</a></strong></li>
        <li class="freeforms"><a class="tag" href="/tags/y/works">Slow Burn</a></li>
      </ul>
      <h6 class="landmark heading">Summary</h6>
      <blockquote class="userstuff summary"><p>A made-up summary for ${title}.</p></blockquote>
      <dl class="stats">
        <dt class="language">Language:</dt><dd class="language" lang="en">English</dd>
        <dt class="words">Words:</dt><dd class="words">${words}</dd>
        <dt class="chapters">Chapters:</dt><dd class="chapters"><a href="/works/${id}/chapters/1">${done1}</a>/${done2}</dd>
        ${statDd('comments', 'Comments', comments, `/works/${id}?show_comments=true`)}
        ${statDd('kudos', 'Kudos', kudos, `/works/${id}#kudos`)}
        ${statDd('bookmarks', 'Bookmarks', bm, `/works/${id}/bookmarks`)}
        ${statDd('hits', 'Hits', hits)}
      </dl>
    </li>`;
}).join('\n');
fs.writeFileSync(path.join(out, 'ao3.html'), page(
  'Works index (AO3-style fixture)',
  'Test fixture: markup follows the structure of an AO3 works listing (made-up works). The square of four icons per work is the required-tags list.',
  `    ol.work.index { list-style: none; margin: 0 20px; padding: 0; }
    li.blurb { position: relative; background: #fff; border: 1px solid #ddd; margin: 0 0 12px; padding: 10px 12px 10px 76px; }
    .header .heading a { color: #900; }
    ul.required-tags { position: absolute; left: 10px; top: 12px; width: 56px; margin: 0; padding: 0; list-style: none;
      display: grid; grid-template-columns: 25px 25px; gap: 3px; }
    ul.required-tags span[class] { display: block; width: 25px; height: 25px; border-radius: 3px; background: #ccc; }
    .rating-explicit { background: #900 !important; } .rating-mature { background: #e0732b !important; }
    .rating-teen { background: #e6c440 !important; } .rating-general-audience { background: #6a9a3a !important; }
    .warning-yes, .warning-choosenotto { background: #c33 !important; } .complete-yes { background: #6a9a3a !important; }
    .complete-no { background: #a33 !important; } .category-femslash { background: #b22 !important; } .category-slash { background: #2c58a8 !important; }
    ul.required-tags .text, .landmark { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .datetime { position: absolute; right: 12px; top: 10px; margin: 0; font-size: 12px; }
    ul.tags { list-style: none; padding: 0; margin: 4px 0; } ul.tags li { display: inline; margin-right: 8px; }
    dl.stats { margin: 6px 0 0; font-size: 12px; } dl.stats dt, dl.stats dd { display: inline; margin: 0 4px 0 0; }`,
  `    <h2 class="heading">1 - 8 of 8 Works in Original and Other Fandoms</h2>
    <ol class="work index group">
${ao3}
    </ol>
    <ol class="pagination actions" role="navigation">
      <li class="previous"><span class="disabled">← Previous</span></li>
      <li><span class="current">1</span></li>
      <li><a href="/works?page=2">2</a></li>
      <li><a href="/works?page=3">3</a></li>
      <li class="next" title="next"><a rel="next" href="/works?page=2">Next →</a></li>
    </ol>`,
));

// ---------------------------------------------------------------- NovelUpdates series finder
const NU = [
  ['The Innkeeper Is Hiding the Heavenly Demon', 'innkeeper-heavenly-demon', 'KR', '3.5', 17, '1.4', 26, 0, '10-18-2025', ['Action', 'Comedy', 'Martial Arts'], '#556', '#a33'],
  ['The Little Temple Master', 'little-temple-master', 'CN', '3.5', 45, '2.8', 61, 0, '10-17-2025', ['Adventure', 'Fantasy'], '#235', '#cb8'],
  ['A Regressor’s Tale of Cultivation', 'regressor-tale-cultivation', 'KR', '4.3', 312, '0.9', 4210, 38, '11-30-2025', ['Action', 'Xianxia'], '#622', '#e96'],
  ['My Quiet Life in the Capital', 'quiet-life-capital', 'JP', '3.9', 88, '6.2', 957, 12, '09-02-2025', ['Slice of Life', 'Romance'], '#363', '#aca'],
  ['Sword God of the Northern Pass', 'sword-god-northern-pass', 'CN', '4.6', 1204, '1.1', 12873, 205, '12-01-2025', ['Action', 'Wuxia'], '#333', '#b88'],
  ['The Archivist Who Read Too Much', 'archivist-read-too-much', 'KR', '4.1', 156, '3.0', 702, 9, '11-11-2025', ['Fantasy', 'Mystery'], '#447', '#9ab'],
];
const nu = NU.map(([title, slug, org, rate, ch, freq, readers, reviews, date, genres, a, b]) => `    <div class="search_main_box_nu">
      <div class="search_img_nu">
        <img src="${svgCover(org, a, b)}" alt="${title}">
        <div class="search_ratings"><span class="org${org.toLowerCase()}">${org}</span> (${rate})</div>
      </div>
      <div class="search_body_nu">
        <div class="search_title"><a href="/series/${slug}/">${title}</a> <span class="orgalign"><span class="genre_rank">#${ch % 97}</span></span></div>
        <div class="search_stats">
          <span class="ss_desk"><i class="icon-list-alt"></i> ${ch} Chapters</span>
          <span class="ss_desk"><i class="icon-flash"></i> Every ${freq} Day(s)</span>
          <span class="ss_desk"><i class="icon-user"></i> ${readers} Readers</span>
          <span class="ss_desk"><i class="icon-edit"></i> ${reviews} Reviews</span>
          <span class="ss_desk"><i class="icon-calendar"></i> ${date}</span>
        </div>
        <div class="search_genre">${genres.map(g => `<a class="gennew search" href="/genre/${g.toLowerCase().replace(/ /g, '-')}/">${g}</a>`).join('')}</div>
        <div class="search_desc">A made-up description for ${title}.</div>
      </div>
    </div>`).join('\n');
fs.writeFileSync(path.join(out, 'novelupdates.html'), page(
  'Series Finder (NovelUpdates-style fixture)',
  'Test fixture: markup follows the structure of the NovelUpdates series finder (made-up series). The stats are five spans with the same class, told apart only by position; the date is month-day-year.',
  `    .search_main_box_nu { display: flex; gap: 12px; margin: 0 20px 12px; padding: 12px; background: #fff; border-bottom: 1px dashed #ccc; }
    .search_img_nu img { width: 90px; height: 126px; display: block; }
    .search_ratings { margin-top: 4px; border: 1px solid #ccc; text-align: center; font-size: 12px; }
    .search_title a { font-weight: bold; color: #2a6db0; font-size: 16px; }
    .ss_desk { margin-right: 12px; font-size: 12px; color: #555; }
    .gennew { display: inline-block; background: #3d5a80; color: #fff; font-size: 11px; padding: 1px 6px; margin: 4px 3px 0 0; text-decoration: none; }`,
  `${nu}
    <div class="digg_pagination">
      <em class="current">1</em>
      <a href="./?sf=1&amp;pg=2">2</a>
      <a href="./?sf=1&amp;pg=3">3</a>
      <a class="next_page" href="./?sf=1&amp;pg=2">›</a>
    </div>`,
));

// ---------------------------------------------------------------- Royal Road fiction list
const RR = [
  [51201, 'The Wandering Cartographer', 'wandering-cartographer', '12,345', '4.52', '1,234,567', '2,345,678', 123, '2 days ago', ['Fantasy', 'Adventure']],
  [51202, 'Dungeon Accounting for Beginners', 'dungeon-accounting', '3,210', '4.71', '402,110', '880,450', 64, '5 hours ago', ['LitRPG', 'Comedy']],
  [51203, 'Ashes of the Seventh Star', 'ashes-seventh-star', '845', '3.98', '96,300', '120,004', 31, '3 weeks ago', ['Sci-fi', 'War']],
  [51204, 'A Witch Who Collects Clocks', 'witch-collects-clocks', '27,900', '4.85', '2,980,000', '6,104,220', 288, '1 day ago', ['Fantasy', 'Slice of Life']],
  [51205, 'Northbound', 'northbound', '96', '4.10', '12,400', '18,230', 9, '4 months ago', ['Drama']],
];
// The score can be in a label, or only in the fill percentage of a per-story rule.
function royalStar(id, rating, i) {
  const cls = `star-${id}-overall-916def6b94104227812c4f8d68172da7`;
  const pct = [90.4, 94.2, 79.62, 97.01, 82][i];
  const label = [
    `aria-label="Rating: ${rating} out of 5" title="${rating}"`,
    `data-original-title="Rating" title="${rating}"`,
    '', '', `aria-label="Rating: ${rating} out of 5"`,
  ][i];
  const style = i === 4 ? '' : `<style>.${cls}${i === 3 ? '::after' : ':after'}{ width: ${pct}% }</style>`;
  return `<span class="font-red-sunglo star ${cls}" ${label}>${style}</span>`;
}
const rr = RR.map(([id, title, slug, followers, rating, pages, views, chapters, ago, tags], i) => `    <div class="fiction-list-item row">
      <figure class="col-sm-2 text-center"><a href="/fiction/${id}/${slug}"><img class="img-responsive" src="${svgCover(title[0], '#2b3a55', '#d08b2e')}" alt="${title}"></a></figure>
      <div class="col-sm-10">
        <h2 class="fiction-title"><a href="/fiction/${id}/${slug}" class="font-red-sunglo bold">${title}</a></h2>
        <div class="margin-bottom-10"><span class="tags"><input type="checkbox" class="show-tags" hidden>${tags.map(t => `<a class="label label-default label-sm bg-blue-dark fiction-tag" href="/fictions/search?tagsAdd=${t}">${t}</a>`).join(' ')}</span></div>
        <div class="row stats">
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-users"></i> <span>${followers} Followers</span></div>
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-star"></i> ${royalStar(id, rating, i)}</div>
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-book"></i> <span>${pages} Pages</span></div>
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-eye"></i> <span>${views} Views</span></div>
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-list"></i> <span>${chapters} Chapters</span></div>
          <div class="col-sm-6 uppercase bold font-blue-dark"><i class="fa fa-calendar"></i> <span><time format="ago">${ago}</time></span></div>
        </div>
        <div class="hidden-content"><p>A made-up blurb for ${title}.</p></div>
      </div>
    </div>`).join('\n');
fs.writeFileSync(path.join(out, 'royalroad.html'), page(
  'Fiction list (Royal Road-style fixture)',
  'Test fixture: markup follows the structure of a Royal Road fiction list (made-up fictions). Tag groups include a hidden checkbox. Stars use labels or inline fill percentages.',
  `    .fiction-list-item { display: flex; gap: 14px; margin: 0 20px 14px; padding: 12px; background: #fff; }
    figure { margin: 0; } .img-responsive { width: 72px; height: 100px; display: block; }
    .fiction-title { margin: 0 0 6px; font-size: 18px; } .fiction-title a { color: #c0392b; text-decoration: none; }
    .fiction-tag { font: 11px system-ui; background: #2b3a55; color: #fff; padding: 1px 5px; margin-right: 3px; text-decoration: none; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 20px; font: 12px system-ui; text-transform: uppercase; color: #2b3a55; }
    .star { display: inline-block; width: 70px; height: 12px; background: #ddd; position: relative; vertical-align: middle; }
    .star::after { content: ""; display: block; height: 100%; width: 82%; background: #e6a817; }`,
  `${rr}
    <ul class="pagination">
      <li class="active"><a href="?page=1">1</a></li>
      <li><a href="?page=2">2</a></li>
      <li><a href="?page=3">3</a></li>
      <li><a href="?page=2">Next ›</a></li>
      <li><a href="?page=10">Last »</a></li>
    </ul>`,
));

// ---------------------------------------------------------------- Scribble Hub series finder
// One new series has no rating yet, so its stats start one span earlier (positions shift).
const SH = [
  [731001, 'Reincarnated as a Lighthouse', 'reincarnated-lighthouse', '4.5', '1.2M', '8,450', 120, '2.1k'],
  [731002, 'My Roommate Is a Retired Demon Lord', 'roommate-demon-lord', '4.2', '640k', '3,210', 88, '980'],
  [731003, 'Tavern at the Edge of the Map', 'tavern-edge-map', null, '12k', '140', 6, '55'],
  [731004, 'The Clockwork Gardener', 'clockwork-gardener', '4.8', '2.9M', '15,002', 301, '6.4k'],
];
const sh = SH.map(([id, title, slug, rating, views, favs, chapters, readers]) => `    <div class="search_main_box">
      <div class="search_img"><img src="${svgCover(title[0], '#4a2f6b', '#e8c07a')}" alt="${title}"></div>
      <div class="search_body">
        <div class="search_title"><a href="/series/${id}/${slug}/">${title}</a></div>
        <div class="search_stats">
          ${rating ? `<span class="nl_stat"><i class="fa fa-star"></i> ${rating}</span>` : ''}
          <span class="nl_stat"><i class="fa fa-eye"></i> ${views} Views</span>
          <span class="nl_stat"><i class="fa fa-heart"></i> ${favs} Favorites</span>
          <span class="nl_stat"><i class="fa fa-list"></i> ${chapters} Chapters</span>
          <span class="nl_stat"><i class="fa fa-user"></i> ${readers} Readers</span>
        </div>
        <div class="search_genre"><span class="fic_genre search">Fantasy</span><span class="fic_genre search">Slice of Life</span></div>
      </div>
    </div>`).join('\n');
fs.writeFileSync(path.join(out, 'scribblehub.html'), page(
  'Series finder (Scribble Hub-style fixture)',
  'Test fixture: markup follows the structure of a Scribble Hub series finder (made-up series). The third series has no rating yet, so its stats are shifted by one.',
  `    .search_main_box { display: flex; gap: 12px; margin: 0 20px 12px; padding: 12px; background: #fff; }
    .search_img img { width: 70px; height: 98px; display: block; }
    .search_title a { font-weight: bold; color: #4a2f6b; font-size: 16px; }
    .nl_stat { margin-right: 12px; font: 12px system-ui; color: #555; }
    .fic_genre { font: 11px system-ui; background: #eee; padding: 1px 6px; margin-right: 4px; }`,
  `${sh}
    <ul class="simple-pagination">
      <li class="active"><span class="current">1</span></li>
      <li><a href="#page-2" class="page-link">2</a></li>
      <li><a href="#page-3" class="page-link">3</a></li>
      <li><a href="#page-2" class="page-link next">Next</a></li>
    </ul>`,
));
console.log('wrote', fs.readdirSync(out).join(', '));
