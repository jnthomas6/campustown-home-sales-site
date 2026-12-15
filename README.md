# College-Town Home Sales

A data site that answers ten questions about 35,442 home sales near 11 university campuses, in 18 cities and towns across 11 states. It also has a filterable explorer, short notes on data quality, and the rules behind every number.

**Live site:** https://jnthomas6.github.io/campustown-home-sales-site/

## What the site answers

Each question has its own section. Every number on the site is computed from the dataset.

1. **Which city has the highest median sale price?**
2. **Which city's mean sale price is furthest above its median, using all rows?**
3. **How do the city rankings by mean sale price change when the price scope is applied?**
4. **How did the median sale price change by campus area from 2024 to 2025?**
5. **What is the median days on market by campus area?**
6. **What share of the sale price goes to annual property tax, by campus area?**
7. **For a chosen number of bedrooms, which city has the lowest median sale price?** (choose bedrooms)
8. **For a chosen price range, which city has the shortest median days on market?** (choose a price range)
9. **For a chosen city and year, how many sales were recorded in each month?** (choose a city and year)
10. **For a chosen campus area, budget and bedroom count, what is the median distance to campus?** (choose campus area, budget and bedrooms)

Questions 1 to 6 always use the same rules. Questions 7 to 10 have their own inputs.

Beyond the ten questions, the site has:

- **Explore:** filters for campus, city, year, bedrooms, price, living area, distance, year built, and garage, basement and fireplace. It shows key numbers, a map, a histogram, a sortable table, a side-by-side comparison, and a link that keeps your filters. It also has a light and dark mode.
- **Insights:** a note on impossible sale prices, with the effect of removing them, and an account of working with a coding agent.
- **Rules, definitions and sources:** the price rule, how days on market is counted, and how missing values are handled.

## Data

The data is `data/college_town_home_sales.csv`, version 1.0, collected March 2026. The full description, including five problems in the data, is in [`docs/data_description_sheet.md`](docs/data_description_sheet.md).

The rules the site uses:

- **Price scope:** sales from $10,000 to $5,000,000, inclusive, unless a question says otherwise. Questions 2 and 3 use all rows.
- **Days on market:** contract date minus list date. Only sales with both dates are used. A blank date is never treated as zero.
- **Missing values:** a blank is left out of any calculation that needs it. It is never counted as zero. A living area of 0 is treated as missing.
- **Medians** are used unless the question asks for a mean. Ties are reported in full.
- **Map markers** sit at the median latitude and longitude of each city's sales, because the dataset has no campus coordinates.

## How it was built

The site was built with Claude Code, Anthropic's AI coding agent, working in this repository. It is plain HTML, CSS and JavaScript with no build step, so GitHub Pages publishes the files as they are. Charts are drawn in SVG by hand, and the map uses Leaflet with OpenStreetMap tiles.

Data preparation is in `scripts/`:

- `scripts/build_site_data.py` writes `data/site_rows.json`, a compact copy of the data the site reads.
- `scripts/city_median_sale_price.py` writes `data/city_median_sale_price.json`.

The project instructions the agent followed are in [`AGENTS.md`](AGENTS.md). The site was built in several rounds of work, one pull request at a time, so the commit history shows each step. The rounds were: the first city chart, the ten-question layout, the Insights section, the Explore section and methods, and the answer-city highlighting.

## Repository

| Path | What it is |
|---|---|
| `index.html` | The site |
| `assets/` | Stylesheet and scripts for the site |
| `data/college_town_home_sales.csv` | The dataset |
| `data/college_town_home_sales.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in other formats, with identical values |
| `data/site_rows.json`, `data/city_median_sale_price.json` | Files made by the scripts in `scripts/` |
| `docs/data_description_sheet.md` | What every column means, and the data problems |
| `scripts/` | Scripts that make the smaller data files for the site |
| `AGENTS.md` | Project instructions for the coding agent |
| `.github/workflows/pages.yml` | Publishes the site to GitHub Pages on each push to `main` |

The five dataset files in `data/` are not edited. Derived files are saved under new names.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
