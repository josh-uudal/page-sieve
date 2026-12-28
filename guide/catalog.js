// The playground's sample catalog: twelve made-up novels drawn as cards the playground tracker reads.
(function () {
  const BOOKS = [
    ['A Broadcast Was Forcibly Started', 'KR', 3.5, 202, 'Ongoing', '2 days ago', ['#4C1E4F', '#FA7E61']],
    ['The Dragon of the Quiet Valley', 'KR', 3.8, 113, 'Ongoing', '5 days ago', ['#FA7E61', '#B5A886']],
    ['A Gamer Reborn in the Iron Tower', 'KR', 3.3, 478, 'Completed', '3 months ago', ['#B5A886', '#4C1E4F']],
    ['The Office Worker Who Became a Sage', 'KR', 3.9, 616, 'Ongoing', '1 day ago', ['#F44174', '#FEE1C7']],
    ['A Man With a Thousand Skills', 'JP', 3.4, 134, 'Hiatus', '8 months ago', ['#7a4a7d', '#FA7E61']],
    ["The Regressor's Guide to Hunting", 'KR', 4.3, 142, 'Ongoing', '6 hours ago', ['#e0a37f', '#4C1E4F']],
    ['The Villainess Keeps Her Tower', 'KR', 3.8, 7143, 'Completed', '1 year ago', ['#3b2b40', '#F44174']],
    ['Innkeeper of the Heavenly Road', 'CN', 3.5, 26, 'Ongoing', '3 weeks ago', ['#c9b99a', '#7a4a7d']],
    ['The Little Temple Master', 'CN', 3.5, 61, 'Ongoing', '2 weeks ago', ['#d9586f', '#FEE1C7']],
    ['Dragon Chef of the Northern Pass', 'CN', 4.6, 957, 'Completed', '4 months ago', ['#8b6f86', '#FA7E61']],
    ['Twelve Seasons in a Small Town', 'JP', 4.1, 312, 'Ongoing', '4 days ago', ['#f2b49a', '#5d3a61']],
    ['The Archivist Who Read Too Much', 'KR', 4.4, 1204, 'Ongoing', '12 hours ago', ['#5d3a61', '#B5A886']],
  ];

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const initials = t => t.split(/\s+/).filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('');

  // A small SVG cover: two-colour gradient with the title's initials.
  function cover(title, [a, b]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="84"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <rect width="60" height="84" fill="url(#g)"/><text x="30" y="50" font-family="Georgia,serif" font-size="18" fill="#fff"
      text-anchor="middle" opacity=".9">${initials(title)}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  const TAGS = [
    ['Fantasy', 'Adventure', 'Slow Burn', 'Found Family', 'Magic Academy', 'Political Intrigue', 'Time Travel',
      'Friends to Lovers', 'Secret Identity', 'Alternate Universe', 'Hurt/Comfort', 'Character Development',
      'Worldbuilding', 'Mystery', 'Coming of Age', 'Second Chances', 'Unreliable Narrator', 'Supernatural',
      'Unexpected Friendship', 'Enemies to Allies', 'Hidden Powers', 'Parallel Worlds'],
    ['Fantasy', 'Dragons', 'Adventure', 'Found Family', 'Slow Burn'],
    ['Game World', 'Adventure', 'Time Loop', 'Magic Academy'],
    ['Slice of Life', 'Comedy', 'Fantasy', 'Office Life', 'Slow Burn'],
    ['Action', 'Fantasy', 'Martial Arts'],
    ['Time Travel', 'Adventure', 'Survival', 'Second Chances', 'Mystery'],
    ['Romance', 'Political Intrigue', 'Fantasy', 'Slow Burn'],
    ['Slice of Life', 'Cooking', 'Found Family'],
    ['Martial Arts', 'Coming of Age', 'Adventure'],
    ['Cooking', 'Fantasy', 'Dragons', 'Adventure', 'Found Family'],
    ['Slice of Life', 'Romance', 'Slow Burn', 'Small Town'],
    ['Fantasy', 'Mystery', 'Magic Academy', 'Time Travel', 'Secret Identity', 'Found Family'],
  ];

  window.GUIDE_BOOKS = BOOKS;
  window.renderGuideCatalog = function (box, page = 0) {
    const start = page ? (page - 1) * 4 : 0;
    box.scrollTop = 0;
    box.innerHTML = BOOKS.slice(start, page ? start + 4 : BOOKS.length).map(
      ([title, origin, rating, readers, status, updated, colors], i) => `
      <article class="book">
        <a class="cover" href="#book-${start + i + 1}"><img src="${cover(title, colors)}" alt=""></a>
        <div class="info">
          <a class="title" href="#book-${start + i + 1}">${esc(title)}</a>
          <div class="meta"><span class="origin">${origin}</span><span class="rating">★ ${rating}</span><span class="readers">${readers.toLocaleString('en-US')} readers</span></div>
          <div class="meta"><span class="status">${status}</span><span class="updated">Updated ${updated}</span></div>
          <div class="tags">${TAGS[start + i].map(tag => `<span>${esc(tag)}</span>`).join(' ')}</div>
        </div>
      </article>`,
    ).join('');
  };
})();
