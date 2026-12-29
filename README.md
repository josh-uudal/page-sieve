# Page Sieve

Not enough filters when searching? Try Page Sieve.

Created this extension because I wanted to search novels in a more granular way (i.e., by ratings + readers, or by a calculated field)...

<table>
  <tr>
    <td><a href="docs/images/filters-on-page.png"><img src="docs/images/filters-on-page.png" alt="Guided filters for at least 10 chapters and a rating above 4 show four matching titles and dim the rest" width="520"></a></td>
    <td><a href="docs/images/panel-list.png"><img src="docs/images/panel-list.png" alt="The compact list with two editable filter chips, four titles and their ratings" width="260"></a></td>
  </tr>
</table>

Point at the details you care about on any catalog page (novels, manga, books, games, products). Page Sieve
collects them from every page you visit into one list.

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

Presets appear on supported layouts such as Goodreads book searches, AO3 works, Royal Road fiction lists,
Novel Updates and Scribble Hub rankings, Wattpad searches and story lists, FanFiction.net archives, MyAnimeList Top Anime,
Amazon.com product searches and Steam store searches. Other layouts open the manual picker.

<a href="docs/images/pick-card.png"><img src="docs/images/pick-card.png" alt="Picking a novel card on the page and choosing the fields to track" width="560"></a>

**Everything else is in the guide:** right-click the icon → **Guide & playground**. It has short exercises on a sample
catalog and a reference for filters, formulas, tags and settings.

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
