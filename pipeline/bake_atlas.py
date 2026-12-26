#!/usr/bin/env python3
"""Aggregate real NCBI GenBank PRRSV-2 ORF5 sequences from DuckDB into compact
static JSON files under web/public/data/ for PRRSV Atlas (2000–present).

Precision policy:
- Monthly views (`months.json`) strictly use `date_precision IN ('day', 'month')`.
- Yearly / All-Time views (`years.json`) store `day_month` and `year_only`
  (`date_precision = 'year'`) buckets separately so the UI can include
  year-precision records in Year and All-Time modes while transparently noting
  the exact breakdown.
"""
from __future__ import annotations

import json
import os
from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

import duckdb

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = REPO_ROOT / "data" / "prrsv.duckdb"
WEB_DATA_DIR = REPO_ROOT / "web" / "public" / "data"

US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
    "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
    "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
    "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
    "WV", "WI", "WY",
}

UNASSIGNED_LABEL = "Unassigned"
START_DATE = "2000-01-01"


def empty_bucket() -> dict[str, Any]:
    return {
        "total": 0,
        "us_total": 0,
        "state_resolved": 0,
        "us_no_state": 0,
        "country_unknown": 0,
        "non_us": 0,
        "states": defaultdict(int),
        "nextclade": defaultdict(lambda: defaultdict(int)),
        "prrs_loom": defaultdict(lambda: defaultdict(int)),
    }


def add_row(
    bucket: dict[str, Any],
    country: str | None,
    state: str | None,
    nc_lineage: str,
    loom_variant: str,
) -> None:
    bucket["total"] += 1
    valid_state = state if state in US_STATES else None

    if valid_state:
        bucket["state_resolved"] += 1
        bucket["us_total"] += 1
        bucket["states"][valid_state] += 1
    elif country == "USA":
        bucket["us_total"] += 1
        bucket["us_no_state"] += 1
    elif country is None or country.strip() == "":
        bucket["country_unknown"] += 1
    else:
        bucket["non_us"] += 1

    bucket["nextclade"]["_ALL"][nc_lineage] += 1
    bucket["prrs_loom"]["_ALL"][loom_variant] += 1
    if valid_state:
        bucket["nextclade"][valid_state][nc_lineage] += 1
        bucket["prrs_loom"][valid_state][loom_variant] += 1


def sort_count_dict(d: dict[str, int]) -> dict[str, int]:
    return dict(sorted(d.items(), key=lambda kv: (-kv[1], kv[0])))


def finalize_bucket(bucket: dict[str, Any]) -> dict[str, Any]:
    return {
        "total": bucket["total"],
        "us_total": bucket["us_total"],
        "state_resolved": bucket["state_resolved"],
        "us_no_state": bucket["us_no_state"],
        "country_unknown": bucket["country_unknown"],
        "non_us": bucket["non_us"],
        "states": sort_count_dict(bucket["states"]),
        "nextclade": {
            k: sort_count_dict(v)
            for k, v in sorted(bucket["nextclade"].items(), key=lambda kv: (kv[0] != "_ALL", kv[0]))
        },
        "prrs_loom": {
            k: sort_count_dict(v)
            for k, v in sorted(bucket["prrs_loom"].items(), key=lambda kv: (kv[0] != "_ALL", kv[0]))
        },
    }


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False))
    print(f"  {path.relative_to(REPO_ROOT)}  {path.stat().st_size / 1024:.1f} KiB")


def main() -> int:
    db_path = Path(os.environ.get("PRRSV_DB", str(DEFAULT_DB)))
    if not db_path.exists():
        raise FileNotFoundError(f"DuckDB database not found: {db_path}")

    con = duckdb.connect(str(db_path), read_only=True)

    total_db_sequences = con.execute("SELECT count(*) FROM sequences").fetchone()[0]
    null_date_count = con.execute(
        "SELECT count(*) FROM sequence_calls WHERE collection_date IS NULL"
    ).fetchone()[0]
    pre_start_count = con.execute(
        "SELECT count(*) FROM sequence_calls WHERE collection_date < CAST(? AS DATE)",
        [START_DATE],
    ).fetchone()[0]
    dataset_row = con.execute(
        "SELECT nextclade_dataset, prrs_loom_version FROM classifications "
        "WHERE nextclade_dataset IS NOT NULL LIMIT 1"
    ).fetchone()
    nextclade_dataset = dataset_row[0] if dataset_row else None
    prrs_loom_version = dataset_row[1] if dataset_row else None

    rows = con.execute(
        """
        SELECT
            collection_date,
            date_precision,
            country,
            state,
            nextclade_lineage,
            prrs_loom_variant
        FROM sequence_calls
        WHERE collection_date >= CAST(? AS DATE)
        ORDER BY collection_date ASC
        """,
        [START_DATE],
    ).fetchall()

    country_counts = con.execute(
        """
        SELECT coalesce(nullif(trim(country), ''), 'Unspecified') AS c, count(*) AS n
        FROM sequence_calls
        WHERE collection_date >= CAST(? AS DATE)
        GROUP BY 1
        ORDER BY 2 DESC, 1 ASC
        """,
        [START_DATE],
    ).fetchall()

    con.close()

    months: dict[str, dict[str, Any]] = defaultdict(empty_bucket)
    years_dm: dict[str, dict[str, Any]] = defaultdict(empty_bucket)
    years_yr: dict[str, dict[str, Any]] = defaultdict(empty_bucket)

    min_date: date | None = None
    max_date: date | None = None
    min_dm_date: date | None = None
    max_dm_date: date | None = None
    day_month_count = 0
    year_only_count = 0
    state_resolved_dm = 0
    state_resolved_yr = 0
    active_states_all: set[str] = set()
    nc_all_set: set[str] = set()
    loom_all_set: set[str] = set()
    precision_counts: dict[str, int] = defaultdict(int)

    for col_date, precision, country, state, nc, loom in rows:
        if min_date is None or col_date < min_date:
            min_date = col_date
        if max_date is None or col_date > max_date:
            max_date = col_date

        prec = (precision or "unknown").strip().lower()
        precision_counts[prec] += 1

        nc_label = (nc or "").strip() or UNASSIGNED_LABEL
        loom_label = (loom or "").strip() or UNASSIGNED_LABEL
        nc_all_set.add(nc_label)
        loom_all_set.add(loom_label)

        yr = f"{col_date.year:04d}"
        if state in US_STATES:
            active_states_all.add(state)

        if prec in ("day", "month"):
            if min_dm_date is None or col_date < min_dm_date:
                min_dm_date = col_date
            if max_dm_date is None or col_date > max_dm_date:
                max_dm_date = col_date
            ym = f"{col_date.year:04d}-{col_date.month:02d}"
            add_row(months[ym], country, state, nc_label, loom_label)
            add_row(years_dm[yr], country, state, nc_label, loom_label)
            day_month_count += 1
            if state in US_STATES:
                state_resolved_dm += 1
        elif prec == "year":
            add_row(years_yr[yr], country, state, nc_label, loom_label)
            year_only_count += 1
            if state in US_STATES:
                state_resolved_yr += 1

    months_out = {ym: finalize_bucket(b) for ym, b in sorted(months.items())}
    all_year_keys = sorted(set(years_dm.keys()) | set(years_yr.keys()))
    years_out = {
        yr: {
            "day_month": finalize_bucket(years_dm[yr]) if yr in years_dm else None,
            "year_only": finalize_bucket(years_yr[yr]) if yr in years_yr else None,
        }
        for yr in all_year_keys
    }

    latest_month = max(months_out.keys()) if months_out else None
    earliest_month = min(months_out.keys()) if months_out else None

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "NCBI GenBank PRRSV-2 ORF5 (public accession-level records)",
        "start_date": START_DATE,
        "min_collection_date": (min_dm_date or min_date).isoformat() if (min_dm_date or min_date) else None,
        "max_collection_date": (max_dm_date or max_date).isoformat() if (max_dm_date or max_date) else None,
        "earliest_month": earliest_month,
        "latest_month": latest_month,
        "counts": {
            "db_total": total_db_sequences,
            "pre_start": pre_start_count,
            "missing_date": null_date_count,
            "dated_total": len(rows),
            "dated_day_month": day_month_count,
            "dated_year_only": year_only_count,
            "state_resolved_total": state_resolved_dm + state_resolved_yr,
            "state_resolved_day_month": state_resolved_dm,
            "state_resolved_year_only": state_resolved_yr,
            "active_states": len(active_states_all),
            "active_months": len(months_out),
            "nextclade_lineages": len(nc_all_set),
            "prrs_loom_variants": len(loom_all_set),
        },
        "precision_counts": dict(sorted(precision_counts.items())),
        "country_breakdown": [
            {"country": c, "count": n} for c, n in country_counts
        ],
        "active_states": sorted(active_states_all),
        "available_years": [int(y) for y in all_year_keys],
        "classifiers": {
            "nextclade_dataset": nextclade_dataset,
            "prrs_loom_version": prrs_loom_version,
        },
    }

    print(f"Baking PRRSV Atlas assets from {db_path}:")
    write_json(WEB_DATA_DIR / "meta.json", meta)
    write_json(WEB_DATA_DIR / "months.json", months_out)
    write_json(WEB_DATA_DIR / "years.json", years_out)
    print(
        f"\nDone: {len(rows):,} sequences >= {START_DATE} "
        f"({day_month_count:,} day/month, {year_only_count:,} year-only; "
        f"{state_resolved_dm + state_resolved_yr:,} mapped to {len(active_states_all)} US states; "
        f"latest {max_dm_date or max_date})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
