# Design notes

How the site looks and why. The numbers are documented in `data-audit.md`; this file covers the interface.

## Direction

An editorial data story, not a dashboard: serif headlines, plain sans for everything else, charts that sit on the page
instead of in cards, and one recurring motif, **the line**: a road for distance, a measurement for burden, crossing lines
for overlapping barriers, a gap for disparity, a line across a boundary for state lines. The Harvard Medical School palette
gives the identity; the data stays visually neutral.

## Three layers of colour (`css/style.css`)

1. **Brand palette (`--hms-*`)**, defined once from the HMS identity guide.
2. **Interface tokens**: page (Parchment), text (Ink and two darkened neutrals), rules, `--accent` (Crimson; a lifted
   variant in dark mode), `--control` (control outlines, 3:1), surfaces (`--surface-1` white plate, `--surface-2`, `--accent-wash`
   Creme, `--rail-bg`), `--chart-bg` (what chart halos and separators use). Indigo and Lemon appear only on the hero, the closing
   band and the key-finding panel.
3. **Data tokens**, kept apart on purpose and identical in meaning in both themes: `--pol-1..7` (ochre to violet policy scale),
   `--hl` (the ochre "greater burden" emphasis), `--origin` / `--dest` / `--path` (home state, clinic state, connection),
   `--b11..b33` (the bivariate grid). Never red versus blue.

Dark mode is built on Ink, not inverted. `section.plate`, `section.wash`, the hero and the closing band redefine `--chart-bg`
so chart halos match the band they sit on.

## Type and spacing

Source Serif 4 (headings, large figures, the lede) and Inter (everything else, including chart text). No monospace, no uppercase
labels. Tabular, lining numerals for figures. A 4 to 64px spacing scale (`--s-1` to `--s-8`); prose runs the full content width.

## The motif, used selectively

| Where | What the line means |
|---|---|
| Hero | A road leaves the word "Line" and fades out (edge lines, dashed centre line) |
| Journey rail | Chapters are stops on one line; the solid part grows with scroll |
| Visualization 1 | The curved road: length is distance |
| Transitions | A ruler (miles), two crossing roads (overlap), a broken line (gap), a line across a boundary (state lines) |
| Visualization 2 | Measuring brackets on both axes |
| Visualization 3 | The scatterplot's reference lines are the matrix grid |
| Visualization 4 | The gap between two groups drawn as a measured road, with the metro gap repeated on the nonmetro row |
| Visualization 5 | Home and clinic symbols joined by a band; the selected state's outline solid, clinic states dashed |
| Closing | The hero's road returns and arrives at a pin |

## Per-visualization notes

- **1. Road and trend.** Curved road (unchanged) with the distance and date as the focal point; county search sits on the same row.
  The month-by-month chart is the supporting view: a washed post-Dobbs region, a persistence note computed from the series, and a
  labelled July 2026 endpoint.
- **2. Added distance.** Width x height = area is taught by the measuring marks on the active state (Texas by default), plus a
  comparison with Texas for any other state (exact ratios).
- **3. Local care.** The matrix is a control and the legend of nine regions of the scatterplot; a sentence built from the live selection
  states what is isolated. Emphasised counties wear the map's own colour in the scatterplot.
- **4. Rurality.** Dumbbells with the gap as the finding (+22.2 metro, +21.1 nonmetro points, from unrounded shares).
- **5. State lines.** Home state = where women live; clinic state = where their nearest open clinic is. Everything is modelled from
  county distances; no symbol, curve or trace marks a real place, route or crossing point.

## Accessibility

Text contrast was checked for both themes (body 10:1, secondary text at least 4.4:1; control outlines at least 3.3:1 in light mode).
State is never colour alone (fill, weight, outline style). Focus ring uses `--focus`. `prefers-reduced-motion` is honoured by the
road, the zoom and the map trace. Known gaps: map counties, scatterplot dots and map states are not keyboard-focusable (search, the
matrix, the chips and the panel lists are the keyboard routes); no screen-reader testing beyond the browser.

## Testing used

Headless Chrome (puppeteer-core) against a local server: interaction scripts for every chart, light and dark, widths 1440 down to 390,
a horizontal-overflow check at five widths, and `python3 scripts/validate.py` (52 checks, including every `data-h` number in the HTML).
Screenshots from the work are not committed.

## Known limitations

- Fonts load from the Google Fonts CDN (fallbacks are defined, but there is no self-hosted copy).
- Below 560px the added-distance chart is the simpler share-bar layout and does not get the measuring marks.
- The narrow-screen intro is long (about 1.5 screens before the road).
- Several statements in the narrative (for example "one in four women aged 15-44") are rounded from validated numbers but are typed
  into the HTML rather than checked by `validate.py`; `data-audit.md` lists them.
