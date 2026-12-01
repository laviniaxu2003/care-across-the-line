# Care Across the Line

A data story on how potential access to abortion care after *Dobbs* depends on geography, local
healthcare resources, and provider networks that cross state lines. Built for Harvard CS 1710.

**Live site:** [_Care Across the Line_](https://laviniaxu2003.github.io/care-across-the-line/)

Claire Gutermuth · Chloe Qiu · Lavinia Xu

## What it shows

Five chapters, each with interactive D3 views: how far the nearest clinic moved in each state policy
group (2019–2026), which states carry most of the added distance, where long distances meet counties
with no OB-GYN, whether that is only a rural pattern, and how often the nearest clinic lies in
another state. Readers can search for their own county and follow it through the charts.

## Run it locally

**Requirements:** Python 3 (any recent version, used only as a local web server), a current
Chrome, Firefox, Safari, or Edge, and an internet connection (D3, TopoJSON, and fonts load from CDNs).
There is nothing to install or compile for the website itself.

```bash
git clone https://github.com/laviniaxu2003/care-across-the-line.git
cd care-across-the-line
python3 -m http.server 8000         # then open http://localhost:8000
```

Serve from the repository root. Opening `index.html` directly from disk (`file://`) does not work:
the charts fetch `data/derived/*` and `data/geo/*` over HTTP, and each chart shows an error instead.
If port 8000 is busy, use another (e.g. `8001`). Pages: `/` (the story), `/methods.html` (sources,
formulas, limitations), `/drafts/` (two unimplemented design sketches).

### Rebuild the data (optional)

The generated files in `data/derived/` are committed, so this step is only needed after changing a
script or a file in `data/source/`. Requires Python 3.9+.

```bash
pip install -r requirements.txt     # pandas>=2.0, numpy>=1.24
python3 scripts/build_data.py       # rebuild data/derived/ and run every validation check
```

`build_data.py` resolves paths from the repository root, so it can be run from any directory. It
exits non-zero if any check in `scripts/validate.py` fails (including a mismatch between a number
written in the HTML and the generated `headline.json`).

## Libraries

| Library | Version | Used for | Loaded from |
|---|---|---|---|
| [D3](https://d3js.org/) | 7.9.0 | all charts, CSV/JSON loading, map projections | cdnjs |
| [TopoJSON client](https://github.com/topojson/topojson-client) | 3.0.2 | converting the state and county TopoJSON | cdnjs |
| Google Fonts: Fraunces, Archivo, DM Mono | — | typography | fonts.googleapis.com |
| pandas, numpy | see `requirements.txt` | data build and validation only | pip |

Everything else (scroll-linked steps, section navigation, dark mode) is plain JavaScript in `js/`.
The site is static and GitHub Pages compatible (`.nojekyll` is kept). There is no bundled fallback:
if a file fails to load, the chart that needs it shows an error and a banner warns that the text
numbers could not be checked.

## Structure

```
index.html              the story (sections A–E)
methods.html            sources, formulas, coverage, limitations
css/style.css           shared styles (light + dark tokens)
js/data.js              explicit CSV parsing, loaders, loading/failure states, tooltip, event bus,
                        and the shared county selection (ns.selectCounty / ns.onCounty)
js/county-find.js       "Find your county": the one search box that drives every chart
js/road.js              A1 schematic growing road, an editorial companion to the trend line
js/distance-trend.js    A2 distance to nearest clinic by policy group, 2019–2026
js/burden-bars.js       B  state shares of added population-weighted distance
js/county-explorer.js   C  linked county map + scatterplot (from the Milestone 6 dashboard)
js/rurality.js          C2 metro/nonmetro paired dots
js/catchment-map.js     D  state map: home/clinic symbols, connection bands, state panel (modeled, not observed trips)
js/main.js              wiring
js/section-nav.js       sticky section rail (scroll spy; links work without it)
js/theme.js             light/dark mode switch
data/README.md          what every data file contains, its source, and its fields  <- start here for data
data/source/            supplied processed inputs (unchanged; see PROVENANCE.md, DATA_DICTIONARY.md)
data/derived/           generated chart tables + headline.json (do not edit by hand)
data/geo/               state and county TopoJSON (see README.md there)
scripts/build_data.py   build: trend, burden, county view, rurality, headline numbers
scripts/build_flows.py  build: state flows and receiving-state catchments (original script, revised)
scripts/validate.py     checks on inputs, outputs, and the HTML
docs/data-audit.md      every headline: source, formula, dates, denominator, exclusions, status
docs/pipeline.md        pipeline boundary, outputs, validation, geometry
drafts/                 two unimplemented visualization sketches (self-contained page)
```

## Adding a chart

Write `js/<name>.js` exporting `window.CATL.<name> = function(rows, ...)`. Add its file to the `SPECS`
table in `js/data.js` (listing which columns are numeric), give the figure a `.status` element, and
call it from `js/main.js` with `ns.run("#st-<name>", ["<dataset>"], draw)` so it gets loading and failure
states. Use CSS variables for every color so dark mode keeps working, and the shared
`ns.tip(event, html)` / `ns.hideTip` for tooltips. The color tokens carry meaning and should not be
picked for looks: `--pol-1` ochre is burden, `--pol-7` Indigo is access, `--pol-2..6` are the five groups
between them (salmon, olive, gray, light Indigo, mid Indigo), `--conn` (a deeper Indigo) is a cross-state connection, and `--accent` is reserved
for site chrome and one emphasized subset per chart. Anything that animates must check
`prefers-reduced-motion` and offer the same information without motion. If the chart's numbers appear in the text, add them
to `display` in `build_data.py` and mark the text with `data-h="<key>"`; `validate.py` will then check
them. `js/rurality.js` is a compact worked example.

## Sources

[Myers Abortion Facility Database](https://osf.io/8dg7r/) · [Guttmacher State Policy Database](https://states.guttmacher.org/policies/) ·
HRSA Area Health Resource File · CDC PLACES · CDC WONDER · [us-atlas 3.0.1](https://github.com/topojson/us-atlas) (US Census boundaries).
Which files use which source, and every field, is documented in [`data/README.md`](data/README.md).
