# Data

All data for *Care Across the Line*. There are three folders:

```
data/source/    processed input tables (the start of our pipeline; never edited)
     │  python3 scripts/build_data.py   (+ scripts/build_flows.py)
     ▼
data/derived/   small chart tables + headline.json, loaded by the website
data/geo/       state and county boundaries (TopoJSON), loaded by the website
```

The browser loads only `data/derived/` and `data/geo/`. The files in `data/source/` are needed to
rebuild `data/derived/` (see the main [README](../README.md)). Every `data/derived/` file is
generated, so don't edit it by hand.

**Join keys.** Counties join on `fips`, a 5-character, zero-padded string such as `"01001"`. Read
it as text or the leading zero is lost. States join on `state_abbr` (two-letter postal code).

**Shared conventions.** Distances are road miles from a county to the nearest open abortion
clinic, as supplied by the Myers database (the point within the county they are measured from is
not documented here; see [Open questions](#open-questions-for-the-team)). "Women 15–44" means women aged 15–44 (HRSA AHRF);
we use it as the population weight throughout. Policy groups are Guttmacher's seven categories
(`policy_rank` 1 = Most Restrictive … 7 = Most Protective). We apply the October 2026
classification to every month, so a group does not record when a state's laws changed. A blank
cell means missing, never zero.

## Sources

| Source | What we use | Period | Link |
|---|---|---|---|
| Myers Abortion Facility Database | monthly road miles from each county to the nearest open clinic; that clinic's state; open clinic counts by state | Jan 2019 – Jul 2026 | [OSF 8dg7r](https://osf.io/8dg7r/) |
| Guttmacher State Policy Database | state abortion-policy group (7 categories) | accessed Oct 2026 | [states.guttmacher.org](https://states.guttmacher.org/policies/) |
| HRSA Area Health Resource File (AHRF) 2024–25 | women 15–44, OB-GYNs, hospitals providing obstetric care, births, USDA Rural-Urban Continuum Codes | 2020–2024 (OB-GYN and hospital counts: 2023) | [data.hrsa.gov](https://data.hrsa.gov/topics/health-workforce/ahrf) |
| us-atlas 3.0.1 (US Census cartographic boundaries) | state and county shapes | 2017 boundaries | [github.com/topojson/us-atlas](https://github.com/topojson/us-atlas) |
| CDC PLACES, CDC WONDER, NCHS county teen births | preventive care, infant outcomes, teen birth rate | 2017–2024 | [PLACES](https://www.cdc.gov/places/) · [WONDER](https://wonder.cdc.gov/) |

The CDC sources appear only in a few columns of `source/counties.csv` and `source/states.csv` that
the site does not use (marked in the tables below).

The `data/source/` tables were built by the team on 14 Oct 2026 from the raw downloads above.
The raw downloads and that first build script are not in this repository, so that step cannot be
re-run here. Everything from `data/source/` onward can. See `source/PROVENANCE.md`.

---

## data/derived/ (loaded by the website)

### `derived/trend_by_tier.csv`
Monthly average distance for each policy group. **Used by:** the road and the line chart
("Distance by policy group, 2019–2026"), and the county finder. **Row:** one policy group in one
month (7 × 91 months = 637 rows). **Built from:** `source/access_trend_by_tier.csv`.

| Field | Meaning |
|---|---|
| `policy_rank` | 1 = Most Restrictive … 7 = Most Protective |
| `policy_tier` | group name |
| `ym` | month, `YYYY-MM` |
| `mean_drive_miles_weighted` | average road miles to the nearest clinic, weighted by women 15–44 |
| `n_counties` | counties in the group with distance data |

*Processing:* copied from the source table (weighted means are not recomputed); the median and
over-100-mile columns are dropped.

### `derived/county_monthly.csv`
One county's distance in every month. The site fetches it only once a reader picks a county, to draw
that county's road and line. **Row:** one county (3,142, including DC). **Built from:**
`source/county_distance_monthly.csv`, reshaped wide.

| Field | Meaning |
|---|---|
| `fips` | county code |
| `2019-01` … `2026-07` | road miles to the nearest clinic in that month (91 columns, one decimal) |

*Processing:* long → wide pivot on `fips` × `ym`, rounded to 0.1 mile; blank = no value.
Chugach (`02063`) and Copper River (`02066`), AK, are not in the panel.

### `derived/burden_by_state.csv`
Each state's share of the added distance. **Used by:** the burden chart's data table.
**Row:** one state (50). **Built from:** `source/counties.csv`.

| Field | Meaning |
|---|---|
| `rank` | rank by `burden` (ties at 0 ordered by state code) |
| `state_abbr`, `state` | state code and name |
| `burden` | Σ over counties of women 15–44 × max(miles Jul 2026 − miles May 2022, 0), in woman-miles. Decreases count as 0 |
| `share_pct` | `burden` as % of the national total |
| `women_affected` | women 15–44 in counties whose distance increased |
| `avg_added_miles` | `burden / women_affected`: average added miles for those women |
| `counties_increase` | counties whose distance increased |

*Processing:* uses the 3,140 counties with both a distance change and a population; the 3 excluded
Alaska counties (`02063`, `02066`, `02261`) hold 1,735 women 15–44. Decreases are clipped to 0, so a
state's share is of added distance only; DC has no county row and is not included.

### `derived/burden_chart.csv`
The rows drawn in the burden chart: the 7 largest states plus one "Other" row. **Used by:** the
burden chart ("Three states bear most of the added distance"). **Row:** one bar (8). Fields as in
`burden_by_state.csv`, plus:

| Field | Meaning |
|---|---|
| `label` | bar label (e.g. `Other 34 states`) |
| `is_other` | 1 for the combined "Other" row |
| `n_states` | states in the row |
| `highlight` | 1 for Texas, Louisiana and Tennessee (emphasised in the chart) |

*Processing:* the top 7 states by `burden` (`BURDEN_TOP_N` in `build_data.py`); "Other" sums the
remaining states with a positive burden, and its `avg_added_miles` is recomputed from those sums.

### `derived/counties_view.csv`
County facts for the county map and scatterplot. **Used by:** the county explorer ("Where longer
distances meet thin local care"), the county finder's list, and the "your county" arrow on the
catchment map. **Row:** one county (3,143). **Built from:** `source/counties.csv`.

| Field | Meaning |
|---|---|
| `fips`, `county`, `state`, `state_abbr` | identifiers |
| `metro` | 1 = metro (USDA Rural-Urban Continuum Code 1–3), 0 = nonmetro (4–9), blank = unknown (CT's 8 counties, 1 AK) |
| `rural_urban_code` | USDA Rural-Urban Continuum Code, 1 (large metro) … 9 (most rural) |
| `women_15_44` | women aged 15–44 |
| `policy_rank` | the state's policy group, 1–7 |
| `drive_miles_may2022` | road miles to the nearest clinic, May 2022 (last full month before *Dobbs*) |
| `drive_miles_jul2026` | same, July 2026 (latest month) |
| `drive_miles_change` | Jul 2026 − May 2022 (positive = farther) |
| `nearest_provider_state` | state holding the nearest clinic in July 2026 |
| `obgyn` | OB-GYNs (MD + DO, non-federal), 2023 |
| `obgyn_per_10k_women` | OB-GYNs per 10,000 women 15–44 |
| `ob_hospitals` | hospitals providing obstetric care, 2023 |
| `dist_class` | 1 = change ≤ 0; 2 = more than 0 and under 100 miles; 3 = ≥ 100 miles; 0 = no data (map colour) |
| `supply_class` | 1 = no OB-GYN; 2 = >0 to 2.5 per 10k; 3 = > 2.5 per 10k; 0 = no data (map colour) |
| `inc100_no_obgyn` | 1 if distance rose ≥ 100 miles **and** the county has no OB-GYN (the 316 counties in the text) |

*Processing:* 15 columns copied from `source/counties.csv`; `dist_class`, `supply_class` and
`inc100_no_obgyn` are derived in `build_data.py`. A missing distance or OB-GYN value gives class 0
(drawn hatched), never 0 miles or 0 doctors. `inc100_no_obgyn` deliberately replaces the source
column `hit_twice`, which uses current distance rather than the change.

### `derived/rurality_metro.csv`
Share of counties with no OB-GYN, by policy group and county type. **Used by:** the dot chart
("Is it just rural?"). **Row:** one group × county type (4). **Built from:** `source/counties.csv`.

| Field | Meaning |
|---|---|
| `policy_group` | `Ranks 1-2 (most restrictive)` or `Ranks 6-7 (most protective)` |
| `county_type` | `Metro` or `Nonmetro` |
| `n_counties` | counties with OB-GYN data (the denominator) |
| `n_no_obgyn` | of those, counties with zero OB-GYNs |
| `pct_no_obgyn` | `n_no_obgyn / n_counties` × 100 |

*Processing:* counts counties, not people (unweighted). Counties with unknown metro status
(Connecticut's 8) and with no OB-GYN data are left out; ranks 3–5 are not shown.

### `derived/state_flows.csv`
County nearest-clinic assignments added up by home state and clinic state. **Used by:** the arrows on
the catchment map ("The nearest clinic is often in another state"). **Row:** one home state →
clinic state pair (137, of which 100 cross a state line). **Built from:** `source/counties.csv` by
`scripts/build_flows.py`.

| Field | Meaning |
|---|---|
| `origin_abbr`, `origin_state` | state where the women live |
| `dest_abbr`, `dest_state` | state holding their nearest clinic |
| `counties` | counties in this pair |
| `women_15_44` | women 15–44 in those counties (sets arrow width) |
| `out_of_state` | 1 if the clinic state differs from the home state |

*Processing:* counties grouped by (`state_abbr`, `nearest_provider_state`), summing counties and
women 15–44. Counties missing a clinic state or population (`02063`, `02066`, `02261`) are dropped.
These are modelled nearest-clinic assignments, not observed trips. The map's overview draws the six
largest cross-state rows; selecting a state draws all of its rows.

### `derived/receiving.csv`
Each state's role in the catchments. **Used by:** catchment-map tooltips and the state panel.
**Row:** one state (50 + DC). **Built from:** `source/counties.csv` and `source/states.csv`.

| Field | Meaning |
|---|---|
| `abbr`, `name` | state code and name |
| `in_source_tables` | 1 if the state is in `states.csv` (0 only for DC, which has no clinic count or population) |
| `clinics_may2022`, `clinics_jul2026` | open abortion clinics in the state |
| `resident_women` | women 15–44 living in the state |
| `retained_women` | residents whose nearest clinic is in their own state |
| `incoming_women` | women from other states whose nearest clinic is here |
| `assigned_women` | `retained_women + incoming_women` |
| `outgoing_women` | residents whose nearest clinic is in another state |
| `incoming_origin_states`, `incoming_counties` | how many states / counties the incoming women come from |
| `retained_per_clinic`, `incoming_per_clinic`, `assigned_per_clinic` | the above divided by `clinics_jul2026`; blank where there is no clinic |

*Processing:* the `*_women` columns are sums over `state_flows.csv`. Per-clinic values are blank,
never 0 or infinite, when a state has no open clinic or its clinic count is unknown (DC).

### `derived/headline.json`
Every number quoted in the text, generated with the tables above. **Used by:** the page, which
fills each `data-h="key"` element from `display`, and by the burden, county and catchment charts.
`scripts/validate.py` checks the HTML against it. Top-level keys: `trend`, `burden`, `overlap`,
`shortage`, `catchment`, `kansas`, `dc`, `clinics` (values and coverage notes), `sources` (input
files), and `display` (55 formatted strings, e.g. `"r1_jul2026": "212.5"`).

---

## data/geo/ (loaded by the website)

| File | Meaning | Used by |
|---|---|---|
| `geo/states-10m.json` | US state boundaries, lon/lat TopoJSON (us-atlas 3.0.1). Features keyed by state name; the map keeps the 50 states + DC | catchment map, projected with `d3.geoAlbersUsa` |
| `geo/counties-albers-10m.json` | US county boundaries, pre-projected Albers USA (975 × 610) TopoJSON (us-atlas 3.0.1). Feature `id` = `fips` | county map |
| `geo/us-atlas-LICENSE.txt` | us-atlas licence (ISC) | — |

Join notes (3,142 shapes vs 3,143 county rows, Alaska boundary changes, DC, Connecticut) are in
`geo/README.md`.

---

## data/source/ (inputs to the build)

### `source/counties.csv`
The main county table. **Row:** one county (3,143; Connecticut uses its 8 legacy counties).
**Used to build:** `counties_view.csv`, `burden_*.csv`, `rurality_metro.csv`, `state_flows.csv`,
`receiving.csv`, `headline.json`.

| Field | Meaning | Source |
|---|---|---|
| `fips` | county code (join key) | Census |
| `county`, `state`, `state_abbr` | names | AHRF |
| `lon`, `lat` | county centroid (WGS84); not used on the site | PLACES / Census |
| `rural_urban_code`, `metro` | USDA continuum code 1–9; metro = 1 if code ≤ 3 | USDA via AHRF |
| `women_15_44` | women aged 15–44 (population weight) | AHRF |
| `births_annual` | live births, 12 months to June 2024 | AHRF |
| `policy_tier`, `policy_rank` | Guttmacher policy group, name and 1–7 | Guttmacher |
| `drive_miles_may2022`, `drive_miles_jul2026`, `drive_miles_change` | road miles to nearest clinic and the change | Myers |
| `access_band` | current distance band: `<=25 mi`, `26-99 mi`, `100-249 mi`, `>=250 mi` | derived |
| `nearest_provider_state`, `crossed_state_line` | state of the nearest clinic (Jul 2026); 1 if not the county's own | Myers |
| `obgyn`, `obgyn_per_10k_women`, `obgyn_band`, `no_obgyn` | OB-GYN count (2023), rate per 10k women 15–44, its band, 1 if none | AHRF |
| `ob_hospitals`, `no_ob_hospital` | hospitals providing obstetric care (2023); 1 if none | AHRF |
| `hit_twice` | 1 if **current** distance ≥ 100 miles and no OB-GYN (not used on the site; see `inc100_no_obgyn`) | derived |
| `uninsured_pct`, `no_transport_pct`, `checkup_pct`, `cervical_screening_pct`, `mammography_pct` | modelled % of adults (not used on the site) | CDC PLACES |
| `teen_birth_rate_2020` | births per 1,000 females 15–19 (not used on the site; the drafts page embeds its own copy in `drafts/data.js`) | NCHS |

Known gaps: `02261` Valdez-Cordova, AK has no population or OB-GYN data; `02063` Chugach and
`02066` Copper River, AK have no distance data. Full notes: `source/DATA_DICTIONARY.md`.

### `source/states.csv`
State roll-ups. **Row:** one state (50; no DC). **Used to build:** `receiving.csv` (clinic
counts, resident women) and the state names everywhere.

| Field | Meaning |
|---|---|
| `state`, `state_abbr`, `policy_tier`, `policy_rank` | identifiers and policy group |
| `counties`, `women_15_44`, `births_annual`, `obgyn`, `obgyn_per_10k_women` | state totals / rate |
| `facilities_may2022`, `facilities_jul2026`, `facilities_change` | open abortion clinics (Myers) |
| `median_drive_may2022`, `median_drive_jul2026`, `median_drive_change` | unweighted median of county road miles; `median_drive_change` = Jul 2026 median − May 2022 median, not the median county change (not used on the site) |
| `pct_counties_no_obgyn`, `pct_counties_no_ob_hospital`, `pct_counties_crossing_state_line` | % of the state's counties |
| `infant_mortality_2024`, `preterm_pct_2024` | CDC WONDER outcomes (not used on the site) |

### `source/access_trend_by_tier.csv`
Pre-aggregated monthly distance by policy group. **Row:** one group × month (637).
**Used to build:** `trend_by_tier.csv` (which keeps the weighted mean and `n_counties`).

| Field | Meaning |
|---|---|
| `policy_rank`, `policy_tier`, `ym` | group and month |
| `post_dobbs` | 1 from July 2022 |
| `median_drive_miles` | median county road miles (not used) |
| `mean_drive_miles_weighted` | mean road miles weighted by women 15–44 |
| `pct_counties_over_100mi` | % of the group's counties ≥ 100 miles (not used) |
| `n_counties` | counties in the group with distance data (rank 5 lacks `02063`, `02066`) |

### `source/county_distance_monthly.csv`
The full monthly panel (5.8 MB, long format). **Row:** one county × month (285,922; 3,142
counties incl. DC × 91 months). **Used to build:** `county_monthly.csv`; also used by
`validate.py` to check May 2022 / Jul 2026 against `counties.csv`.

| Field | Meaning |
|---|---|
| `fips` | county code |
| `ym` | month, `YYYY-MM`, Jan 2019 – Jul 2026 |
| `drive_miles` | road miles to the nearest open clinic |
| `post_dobbs` | 1 from July 2022 |

### Supporting notes

`source/DATA_DICTIONARY.md` has the original, more detailed field notes for the four tables above
(including every known missing value). `source/PROVENANCE.md` records where the tables came from
and corrections to their original documentation.
