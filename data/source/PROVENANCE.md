# Supplied processed inputs

These files are the team's **processed** tables (built 14 Oct 2026).
They are not raw downloads. They were moved here unchanged from the `data/data/` folder of the
project ZIP; `DATA_DICTIONARY.md` is their original field documentation. `data/source/` is the start of
the reproducible pipeline (see `docs/pipeline.md`); the full data documentation is `../README.md`.

| File | Used by the site? |
|---|---|
| `counties.csv` | yes: burden, county view, rurality, catchments |
| `states.csv` | yes: clinic counts (May 2022, Jul 2026), resident women, state names |
| `access_trend_by_tier.csv` | yes: distance trend and road |
| `county_distance_monthly.csv` | yes: reshaped into `derived/county_monthly.csv` for the "your county" line; also used by validation (May 2022 / Jul 2026 agree with `counties.csv`). The browser loads only the reshaped file |

Three exploratory tables that came with the ZIP (`chain_by_group.csv`, `state_outcomes_by_year.csv`,
`prenatal_visits_maternal_complications_bystate.xlsx`) were never used by the site and were removed
on 30 Nov 2026; they remain in the git history.
