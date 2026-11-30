# Care Across the Line

A data story on how potential access to abortion care after *Dobbs* depends on geography, local
healthcare resources, and provider networks that cross state lines. Built for Harvard CS 1710.

**Live site:** [_Care Across the Line_](https://laviniaxu2003.github.io/care-across-the-line/)

Claire Gutermuth · Chloe Qiu · Lavinia Xu

## Run it

```bash
pip install -r requirements.txt     # pandas, numpy
python3 scripts/build_data.py       # rebuild data/derived/ and run every validation check
python3 -m http.server 8000         # then open http://localhost:8000
```

`build_data.py` resolves paths from the repository root, so it can be run from any directory. It
exits non-zero if any check in `scripts/validate.py` fails (including a mismatch between a number
written in the HTML and the generated `headline.json`).

The pages must be served over HTTP: they fetch `data/derived/*` and `data/geo/*` with D3. There is no
bundled fallback; if a file fails to load, the chart that needs it shows an error and a banner warns
that the text numbers could not be checked. D3 7.9.0, TopoJSON 3.0.2 and the Google fonts load from
public CDNs, so the site also needs an internet connection. It is static and GitHub Pages compatible
(`.nojekyll` is kept).

## Structure

```
index.html              the story: five chapters (distance, burden, local care, state lines, together)
methods.html            sources, formulas, coverage, limitations
css/style.css           the design system: HMS brand tokens, interface tokens, data tokens, type and spacing (light + dark)
js/data.js              explicit CSV parsing, loaders, loading/failure states, tooltip, event bus,
                        and the shared county selection (ns.selectCounty / ns.onCounty)
js/county-find.js       "Find your county": the one search box that drives every chart
js/road.js              1  the curved road: schematic distance, with the county comparison
js/distance-trend.js    1b the month-by-month line chart that supports it (Dobbs line, persistence note, July 2026 endpoint)
js/burden-bars.js       2  variable-width rectangles: width x height = area = share of added distance (measuring marks)
js/county-explorer.js   3  linked county map + scatterplot + bivariate matrix (the matrix is also the scatterplot's region legend)
js/rurality.js          4  metro/nonmetro dumbbells with the gap in percentage points drawn as a measured road
js/catchment-map.js     5  home state / clinic state map: bands, endpoint symbols, state panel, optional schematic trace
js/main.js              wiring
js/section-nav.js       the journey rail (scroll spy and progress line; links work without it)
data/source/            supplied processed inputs (unchanged; see PROVENANCE.md)
data/derived/           generated chart tables + headline.json (do not edit by hand)
data/geo/               state and county TopoJSON (see README.md there)
scripts/build_data.py   build: trend, burden, county view, rurality, headline numbers
scripts/build_flows.py  build: state flows and receiving-state catchments (original script, revised)
scripts/validate.py     checks on inputs, outputs and the HTML
docs/data-audit.md      every headline: source, formula, dates, denominator, exclusions, status
docs/pipeline.md        pipeline boundary, outputs, validation, geometry
docs/design.md          the design system, the line motif, accessibility, testing, limitations
```

## Adding a chart

Write `js/<name>.js` exporting `window.CATL.<name> = function(rows, ...)`. Add its file to the `SPECS`
table in `js/data.js` (listing which columns are numeric), give the figure a `.status` element, and
call it from `js/main.js` with `ns.run("#st-<name>", ["<dataset>"], draw)` so it gets loading and failure
states. Use CSS variables for every colour so dark mode keeps working, and the shared
`ns.tip(event, html)` / `ns.hideTip` for tooltips. Interface colours (`--accent`, `--ink-*`, surfaces) are separate from data
colours (see `docs/design.md`). The data tokens carry meaning and should not be
picked for looks: `--pol-1` ochre is burden (and `--hl`, the emphasis colour), `--pol-7` violet is access, `--pol-2..6` are the five groups
between them (salmon, olive, grey, slate violet, orchid), `--conn` (a deeper violet) is a cross-state connection, `--origin` / `--dest` are home state / clinic state, and `--accent` (Crimson) is reserved
for site chrome and selected controls. Anything that animates must check
`prefers-reduced-motion` and offer the same information without motion. If the chart's numbers appear in the text, add them
to `display` in `build_data.py` and mark the text with `data-h="<key>"`; `validate.py` will then check
them. `js/rurality.js` is a compact worked example.

## Sources

Myers Abortion Facility Database (OSF `8dg7r`) · Guttmacher State Policy Database · HRSA Area Health
Resource File · CDC PLACES · CDC WONDER · us-atlas 3.0.1 (US Census boundaries).
