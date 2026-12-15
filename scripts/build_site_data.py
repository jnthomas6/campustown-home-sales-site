#!/usr/bin/env python3
"""Make data/site_rows.json from data/college_town_home_sales.csv.

The site answers its questions in the browser, so it needs one row per sale with
only the fields those questions use. Each row is an array:

    [city_index, campus_index, sale_price, beds, days_on_market,
     sale_year, sale_month, miles_to_campus, tax_annual_amount,
     latitude, longitude, living_area_sqft, year_built,
     has_garage, has_basement, has_fireplace]

Blank values are null. Days on market is contract_date minus list_date, and is
null unless both dates are present. Year and month come from sale_date.
Living area of 0 is treated as missing, because 0 square feet is not a real
value. The three has_* fields are 1 (yes), 0 (no), or null (not reported).
Coordinates are rounded to 5 decimal places, about 1 metre.
No rows are removed here: the price rules are applied on the page, so every
question can use the rule it asks for.

Run from the repository root:
    python3 scripts/build_site_data.py
"""

import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUTPUT = ROOT / "data" / "site_rows.json"


def parse_date(text):
    text = text.strip()
    return date.fromisoformat(text) if text else None


def number_or_none(text, kind=float):
    text = text.strip()
    return kind(text) if text else None


def yes_no_or_none(text):
    text = text.strip()
    if text == "":
        return None
    return 1 if int(float(text)) == 1 else 0


def main() -> None:
    cities, campuses = [], []
    city_index, campus_index = {}, {}
    rows = []

    with SOURCE.open(newline="", encoding="utf-8") as handle:
        for raw in csv.DictReader(handle):
            city_key = (raw["city"], raw["state"])
            if city_key not in city_index:
                city_index[city_key] = len(cities)
                cities.append({"city": raw["city"], "state": raw["state"]})
            if raw["university"] not in campus_index:
                campus_index[raw["university"]] = len(campuses)
                campuses.append(raw["university"])

            listed = parse_date(raw["list_date"])
            contracted = parse_date(raw["contract_date"])
            sold = parse_date(raw["sale_date"])
            days = (contracted - listed).days if listed and contracted else None

            area = number_or_none(raw["living_area_sqft"], int)
            if area == 0:
                area = None

            rows.append([
                city_index[city_key],
                campus_index[raw["university"]],
                number_or_none(raw["sale_price"], int),
                number_or_none(raw["beds"], int),
                days,
                sold.year if sold else None,
                sold.month if sold else None,
                number_or_none(raw["miles_to_campus"]),
                number_or_none(raw["tax_annual_amount"]),
                round(float(raw["latitude"]), 5),
                round(float(raw["longitude"]), 5),
                area,
                number_or_none(raw["year_built"], int),
                yes_no_or_none(raw["has_garage"]),
                yes_no_or_none(raw["has_basement"]),
                yes_no_or_none(raw["has_fireplace"]),
            ])

    output = {
        "source": "data/college_town_home_sales.csv",
        "columns": [
            "city_index", "campus_index", "sale_price", "beds", "days_on_market",
            "sale_year", "sale_month", "miles_to_campus", "tax_annual_amount",
            "latitude", "longitude", "living_area_sqft", "year_built",
            "has_garage", "has_basement", "has_fireplace",
        ],
        "cities": cities,
        "campuses": campuses,
        "rows": rows,
    }

    with OUTPUT.open("w", encoding="utf-8") as handle:
        json.dump(output, handle, separators=(",", ":"))
        handle.write("\n")

    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(rows):,} rows, "
          f"{len(cities)} cities, {len(campuses)} campus areas.")


if __name__ == "__main__":
    main()
