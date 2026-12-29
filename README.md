# Page Sieve

Turn catalog pages into one list you can search, sort and filter. Start with a [preset](#built-in-presets) or pick fields on the page yourself.

I built Page Sieve to find novels by combining filters like rating and reader count, even when a site only lets me search by one at a time.

<table>
  <tr>
    <td><a href="docs/images/filters-on-page.png"><img src="docs/images/filters-on-page.png" alt="Guided filters for at least 10 chapters and a rating above 4 show four matching titles and dim the rest" width="520"></a></td>
    <td><a href="docs/images/panel-list.png"><img src="docs/images/panel-list.png" alt="The compact list with two editable filter chips, four titles and their ratings" width="260"></a></td>
  </tr>
</table>

As you browse, your tracker adds items from matching pages to your list.

- **Sort and filter** by anything you picked: rating above 4.5, over 100 chapters, updated this month.
- **Calculate your own fields,** like views per chapter.
- **Dim or hide** the cards on the site that don't match.
- **Turn pages** automatically, at an unhurried pace.

## Install (Chrome, Edge or Brave, version 123 or newer)

1. Download [page-sieve.zip](https://github.com/josh-uudal/page-sieve/releases/latest/download/page-sieve.zip) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped `page-sieve` folder.

## Use

1. On a catalog page, click the icon (or press **Alt+Shift+T**), then **New tracker**.
   The first time, a short notice says what it reads and saves. Nothing is read until you click **Agree**.
2. If a preset appears, select **Choose fields**, review the examples and click **Start tracking**.
   Name your tracker before saving. Hover or focus a field to see its source. **Customize fields and pages** keeps your selection in the full editor.
   To start from scratch, choose **Pick fields on the page**. Click a card, then its title and any other details you want, and save.
3. Keep browsing. Matching pages add items to the list.

<a href="docs/images/pick-card.png"><img src="docs/images/pick-card.png" alt="Picking a novel card on the page and choosing the fields to track" width="560"></a>

**Everything else is in the guide:** right-click the icon → **Guide & playground**. It has short exercises on a sample
catalog and a reference for filters, formulas, tags and settings.

## Built-in presets

On these pages, choose the fields you want from a checklist.

| Category | Supported pages |
| --- | --- |
| Books and web novels | Goodreads book searches, Royal Road fiction lists, Novel Updates and Scribble Hub rankings, Wattpad searches and story lists |
| Fanfiction | Archive of Our Own (AO3) work lists and FanFiction.net archives |
| Anime | MyAnimeList Top Anime |
| Games | Steam store searches |
| Shopping | Amazon.com product searches |

On other sites or layouts, choose **Pick fields on the page** to build a custom tracker.

Page Sieve is independently developed and has no affiliation with these sites.

## Good to know

- Your lists stay in your browser. No server, account or analytics. Cover images load from the site itself.
  See the [privacy policy](PRIVACY.md).
- It only reads pages you open or ask it to turn, and can't read text inside images or iframes.
- Prices aren't converted between currencies, and a range like $128k–$155k counts as its lower amount.

## Development

No build step: load this folder as an unpacked extension. For the tests, run `python test/serve.py` and open
[unit](http://localhost:8766/test/unit.html), [sites](http://localhost:8766/test/sites.html) and
[autopage](http://localhost:8766/test/autopage.html).

Changes are in the [changelog](CHANGELOG.md). Theme colors are adapted from [Flexoki](https://stephango.com/flexoki),
[Everforest](https://github.com/sainnhe/everforest) and [Nord](https://www.nordtheme.com) (MIT). Fonts are Literata and
Instrument Sans (OFL).

Page Sieve is free. If it's useful to you, you can [buy me a coffee](https://buymeacoffee.com/jdotdev).
