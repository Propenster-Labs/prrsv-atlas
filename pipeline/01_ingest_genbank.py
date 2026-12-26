#!/usr/bin/env python3
"""Ingest all U.S. PRRSV-2 sequences (ORF5 amplicons + ORF5 extracted from
complete/partial genomes) from live NCBI GenBank into data/prrsv.duckdb.

Usage:
    python pipeline/01_ingest_genbank.py [--fresh] [--limit 50000]
"""
from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import os
import re
import socket
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import duckdb
import pandas as pd
from Bio import Align, Entrez, SeqIO
from dotenv import load_dotenv
from epiweeks import Week

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = REPO_ROOT / "data" / "prrsv.duckdb"
SCHEMA_SQL = Path(__file__).parent / "schema.sql"

# Comprehensive PRRSV-2 / PRRSV U.S. query covering both pre- and post-2021
# ICTV taxonomy names and both ORF5 amplicons and complete genomes (500..20,000 nt).
SEARCH_TERM = (
    '("Betaarterivirus americense"[Organism] '
    'OR "Porcine reproductive and respiratory syndrome virus 2"[Organism] '
    'OR "Porcine reproductive and respiratory syndrome virus"[Organism] '
    'OR txid2499685[Organism:exp] '
    'OR txid3042254[Organism:exp] '
    'OR txid28344[Organism:exp]) '
    'AND ("USA"[Country] OR "United States"[Country]) '
    'AND 500:20000[Sequence Length]'
)
BATCH = 500

# Canonical 603-nt PRRSV-2 ORF5 reference (VR-2332) used to locate ORF5 inside
# complete/near-complete genomes and filter out non-ORF5 fragments (e.g. ORF6/7/Nsp2).
ORF5_REF = (
    "ATGTTGGGGAAATGCTTGACCGCGGGCTGTTGCTCGCAATTGCTTTTTTTGTGGTGTATCGTGCCGTTCTGTTTTG"
    "TTGCGCTCGTCAACGCCAACAACAACAGCAGCTCCCATTTACAGTTGATTTATAACCTGACGATATGTGAGCTGAA"
    "TGGCACAGATTGGCTAAATAAAAAATTTGATTGGGCAGTGGAGACTTTTGTCATCTTTCCTGTGTTGACTCACATT"
    "GTCTCCTATGGCGCCCTCACCACCAGCCATTTCCTTGACACAGTCGGCCTGATCACTGTGTCTACCGCCGGATATT"
    "ATCACGGGCGGTATGTCTTGAGTAGCATTTACGCTGTCTGTGCCCTGGCTGCGTTGACTTGCTTCGTCATTAGGTT"
    "AGCAAAAAATTGCATGTCCTGGCGCTACTCATGTACCAGATATACCAACTTTCTTCTGGACACCAAGGGCAAACTC"
    "TATCGTTGGCGGTCGCCCGTCATCATAGAGAAAGGGGGTAAAGTTGAGGTCGAAGGTCACCTGATCGACCTCAAAA"
    "GAGTTGTGCTTGATGGTTCCGCGGCAACCCCTGTAACCAAAGTTTCAGCGGAACAATGGGGTCGTCCTTAG"
)

_COMP = str.maketrans("ACGTRYMKWSBDHVN", "TGCAYRKMWSVHDBN")

_MONTHS = {
    m: i
    for i, m in enumerate(
        "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), start=1
    )
}

STATE_TO_USPS = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR",
    "california": "CA", "colorado": "CO", "connecticut": "CT",
    "delaware": "DE", "district of columbia": "DC", "florida": "FL",
    "georgia": "GA", "hawaii": "HI", "idaho": "ID", "illinois": "IL",
    "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY",
    "louisiana": "LA", "maine": "ME", "maryland": "MD",
    "massachusetts": "MA", "michigan": "MI", "minnesota": "MN",
    "mississippi": "MS", "missouri": "MO", "montana": "MT",
    "nebraska": "NE", "nevada": "NV", "new hampshire": "NH",
    "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
    "north carolina": "NC", "north dakota": "ND", "ohio": "OH",
    "oklahoma": "OK", "oregon": "OR", "pennsylvania": "PA",
    "rhode island": "RI", "south carolina": "SC", "south dakota": "SD",
    "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT",
    "virginia": "VA", "washington": "WA", "west virginia": "WV",
    "wisconsin": "WI", "wyoming": "WY",
}
USPS = set(STATE_TO_USPS.values())
# Sort longest state name first so "West Virginia" matches before "Virginia"
_STATE_NAMES_SORTED = sorted(STATE_TO_USPS.keys(), key=len, reverse=True)


def revcomp(seq: str) -> str:
    return seq.translate(_COMP)[::-1]


def to_epiweek(d: dt.date | None) -> str | None:
    if d is None:
        return None
    w = Week.fromdate(d)
    return f"{w.year}-W{w.week:02d}"


def parse_collection_date(raw: str | None) -> tuple[dt.date | None, str]:
    if not raw:
        return None, "unknown"
    s = raw.strip()
    if m := re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", s):
        y, mo, d = map(int, m.groups())
        try:
            return dt.date(y, mo, d), "day"
        except ValueError:
            return None, "unknown"
    if m := re.fullmatch(r"(\d{1,2})-([A-Za-z]{3})-(\d{4})", s):
        d, mon, y = m.group(1), m.group(2).title(), m.group(3)
        if mon in _MONTHS:
            try:
                return dt.date(int(y), _MONTHS[mon], int(d)), "day"
            except ValueError:
                return None, "unknown"
    if m := re.fullmatch(r"([A-Za-z]{3})-(\d{4})", s):
        mon, y = m.group(1).title(), int(m.group(2))
        if mon in _MONTHS:
            return dt.date(y, _MONTHS[mon], 15), "month"
    if m := re.fullmatch(r"(\d{4})-(\d{2})", s):
        try:
            return dt.date(int(m.group(1)), int(m.group(2)), 15), "month"
        except ValueError:
            return None, "unknown"
    if m := re.fullmatch(r"(\d{4})", s):
        try:
            return dt.date(int(m.group(1)), 7, 1), "year"
        except ValueError:
            return None, "unknown"
    return None, "unknown"


def parse_createdate(raw: str | None) -> dt.date | None:
    if not raw:
        return None
    s = raw.strip()
    if m := re.fullmatch(r"(\d{4})[/-](\d{2})[/-](\d{2})", s):
        try:
            return dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return None
    return None


def parse_us_geo(raw: str | None) -> tuple[str | None, str | None, str | None]:
    """Parse GenBank /country or /geo_loc_name into (country, usps_state, county)."""
    if not raw:
        return None, None, None
    country_part, _, rest = raw.partition(":")
    c_clean = country_part.strip()
    if c_clean not in ("USA", "United States", "US"):
        return c_clean or None, None, None
    rest = rest.strip()
    if not rest:
        return "USA", None, None

    # Primary token before comma or semicolon
    parts = [p.strip() for p in re.split(r"[,;]", rest) if p.strip()]
    first = parts[0] if parts else ""
    county = parts[1] if len(parts) > 1 else None

    if first.upper() in USPS:
        return "USA", first.upper(), county
    if first.lower() in STATE_TO_USPS:
        return "USA", STATE_TO_USPS[first.lower()], county

    # Handle formats like "Northwest Iowa", "North Carolina (NC)", "IA - Boone"
    lower_rest = rest.lower()
    for name in _STATE_NAMES_SORTED:
        if re.search(rf"\b{re.escape(name)}\b", lower_rest):
            return "USA", STATE_TO_USPS[name], county
    if m := re.match(r"^([A-Z]{2})\b", first):
        if m.group(1) in USPS:
            return "USA", m.group(1), county

    return "USA", None, county


def make_orf5_aligner() -> Align.PairwiseAligner:
    aligner = Align.PairwiseAligner()
    aligner.mode = "local"
    aligner.match_score = 2.0
    aligner.mismatch_score = -1.5
    aligner.open_gap_score = -6.0
    aligner.extend_gap_score = -1.5
    return aligner


def extract_orf5(seq: str, aligner: Align.PairwiseAligner) -> tuple[str, str] | None:
    """Return (orf5_nt, segment_tag) if the record contains a genuine PRRSV-2 ORF5.

    - For amplicons (<= 850 nt): verifies local alignment score against the
      603-nt PRRSV-2 ORF5 reference so non-ORF5 genes (ORF6/ORF7/Nsp2) and
      PRRSV-1 amplicons are cleanly filtered out.
    - For full/partial genomes (> 850 nt): extracts the aligned ORF5 slice (both
      strands checked) with up to 9 nt flanking buffer so Nextclade and PRRS-Loom
      receive a clean ORF5 sequence.
    """
    clean = re.sub(r"[^A-Za-z]", "", seq).upper()
    if len(clean) < 420 or set(clean) <= {"N"}:
        return None

    # Check forward strand first; check reverse complement if forward doesn't hit strongly
    fwd_score = aligner.score(ORF5_REF, clean)
    best_seq = clean
    best_score = fwd_score
    if fwd_score < 500:
        rc = revcomp(clean)
        rc_score = aligner.score(ORF5_REF, rc)
        if rc_score > best_score:
            best_score = rc_score
            best_seq = rc

    # Genuine PRRSV-2 ORF5 (~603 nt, >=75% nt identity) scores ~650..1206;
    # PRRSV-1 ORF5 (~60% identity) or ORF6/ORF7/Nsp2 scores < 300.
    if best_score < 420:
        return None

    if len(best_seq) <= 850:
        return best_seq, "ORF5"

    # Extract ORF5 region from complete/partial genome
    aln = aligner.align(ORF5_REF, best_seq)[0]
    ref_blocks, qry_blocks = aln.aligned
    ref_span = int(ref_blocks[-1][1] - ref_blocks[0][0])
    if ref_span < 420:
        return None
    q_start = max(0, int(qry_blocks[0][0]) - int(ref_blocks[0][0]))
    q_end = min(len(best_seq), int(qry_blocks[-1][1]) + (len(ORF5_REF) - int(ref_blocks[-1][1])))
    extracted = best_seq[q_start:q_end]
    if len(extracted) < 420 or len(extracted) > 750:
        return None
    return extracted, "GENOME_ORF5"


def _parse_esummary_meta(entry: dict) -> dict[str, str]:
    types = (entry.get("subtype") or "").split("|")
    names = (entry.get("subname") or "").split("|")
    return {t.strip().lower(): n.strip() for t, n in zip(types, names) if t.strip()}


def _fetch_chunk(webenv: str, query_key: str, start: int, count: int) -> tuple[list[dict], int]:
    """Fetch 500 records via esummary + efetch FASTA and extract PRRSV-2 ORF5."""
    aligner = make_orf5_aligner()
    for attempt in range(5):
        try:
            h_sum = Entrez.esummary(
                db="nuccore",
                webenv=webenv,
                query_key=query_key,
                retstart=start,
                retmax=count,
                retmode="json",
            )
            summary = json.loads(h_sum.read(), strict=False)
            h_sum.close()

            h_fa = Entrez.efetch(
                db="nuccore",
                webenv=webenv,
                query_key=query_key,
                retstart=start,
                retmax=count,
                rettype="fasta",
                retmode="text",
            )
            fasta_text = h_fa.read()
            h_fa.close()

            seqs_by_acc: dict[str, str] = {}
            for rec in SeqIO.parse(io.StringIO(fasta_text), "fasta"):
                acc = rec.id.split(".")[0]
                seqs_by_acc[acc] = str(rec.seq).upper()

            result = summary.get("result", {})
            uids = result.get("uids", [])
            rows: list[dict] = []
            skipped_non_orf5 = 0
            for uid in uids:
                entry = result.get(uid) or {}
                acc = (entry.get("caption") or "").split(".")[0]
                raw_seq = seqs_by_acc.get(acc, "")
                if not acc or not raw_seq:
                    continue

                extracted = extract_orf5(raw_seq, aligner)
                if extracted is None:
                    skipped_non_orf5 += 1
                    continue
                orf5_nt, seg_tag = extracted

                meta = _parse_esummary_meta(entry)
                coll, precision = parse_collection_date(meta.get("collection_date"))
                raw_geo = meta.get("country") or meta.get("geo_loc_name")
                country, state, county = parse_us_geo(raw_geo)
                if country != "USA":
                    continue

                rows.append({
                    "accession": acc,
                    "organism": entry.get("organism"),
                    "segment": seg_tag,
                    "collection_date": coll,
                    "date_precision": precision,
                    "epiweek": to_epiweek(coll),
                    "country": country,
                    "state": state,
                    "county": county,
                    "raw_geo": raw_geo,
                    "host": meta.get("host"),
                    "sequence_length": len(orf5_nt),
                    "raw_length": len(raw_seq),
                    "nt_sequence": orf5_nt,
                    "source": "genbank",
                    "submitted_date": parse_createdate(entry.get("createdate")),
                })
            return rows, skipped_non_orf5
        except Exception as exc:  # noqa: BLE001
            wait = min(30, 2 ** attempt)
            print(f"    chunk {start}: {exc!r}; retrying in {wait}s", flush=True)
            time.sleep(wait)
    print(f"    chunk {start}: FAILED after 5 attempts", flush=True)
    return [], 0


def main() -> int:
    load_dotenv(REPO_ROOT / ".env")
    ap = argparse.ArgumentParser()
    ap.add_argument("--fresh", action="store_true",
                    help="recreate data/prrsv.duckdb from scratch (backing up existing DB)")
    ap.add_argument("--limit", type=int, default=50000)
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()

    email = os.environ.get("NCBI_EMAIL") or "prrsv-atlas@example.edu"
    Entrez.email = email
    if key := os.environ.get("NCBI_API_KEY"):
        Entrez.api_key = key
    socket.setdefaulttimeout(45)

    print("Searching live NCBI GenBank for all U.S. PRRSV-2 records...", flush=True)
    h = Entrez.esearch(db="nuccore", term=SEARCH_TERM, retmax=0, usehistory="y")
    rec = Entrez.read(h)
    h.close()
    ncbi_total = int(rec["Count"])
    total = min(ncbi_total, args.limit)
    webenv, query_key = rec["WebEnv"], rec["QueryKey"]
    print(f"  NCBI reports {ncbi_total:,} U.S. records; fetching {total:,} in chunks of {BATCH}...", flush=True)

    db_path = Path(os.environ.get("PRRSV_DB", str(DEFAULT_DB)))
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if args.fresh and db_path.exists():
        bak = db_path.with_suffix(".duckdb.bak")
        db_path.replace(bak)
        wal = Path(f"{db_path}.wal")
        if wal.exists():
            wal.unlink()
        print(f"Backed up previous database to {bak}", flush=True)

    con = duckdb.connect(str(db_path))
    con.execute(SCHEMA_SQL.read_text())

    starts = list(range(0, total, BATCH))
    fetched = 0
    kept_total = 0
    skipped_total = 0
    workers = args.workers if Entrez.api_key else 1

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {
            pool.submit(_fetch_chunk, webenv, query_key, st, min(BATCH, total - st)): st
            for st in starts
        }
        for fut in as_completed(futs):
            st = futs[fut]
            rows, skipped = fut.result()
            fetched += min(BATCH, total - st)
            skipped_total += skipped
            if rows:
                df = pd.DataFrame(rows)  # noqa: F841
                con.execute("INSERT OR REPLACE INTO sequences BY NAME SELECT * FROM df")
                kept_total += len(rows)
            if fetched % 2500 == 0 or fetched == total:
                print(
                    f"  progress: {fetched:,}/{total:,} fetched | "
                    f"{kept_total:,} PRRSV-2 ORF5 kept | "
                    f"{skipped_total:,} non-ORF5/PRRSV-1 skipped",
                    flush=True,
                )

    stats = con.execute("""
        SELECT count(*) AS total,
               count(*) FILTER (WHERE segment = 'GENOME_ORF5') AS from_genomes,
               count(*) FILTER (WHERE collection_date >= DATE '2000-01-01') AS dated_2000,
               count(*) FILTER (WHERE state IS NOT NULL) AS with_state,
               min(collection_date) AS min_dt,
               max(collection_date) AS max_dt
        FROM sequences
    """).fetchone()

    con.execute(
        """
        INSERT OR REPLACE INTO provenance VALUES
        ('sequences', 'public', 'Live NCBI GenBank U.S. PRRSV-2 ORF5 (amplicons + genome-extracted ORF5)', ?, current_timestamp)
        """,
        [
            f"n={stats[0]} ({stats[1]} from complete/partial genomes; "
            f"{skipped_total} non-ORF5/PRRSV-1 filtered out), {stats[4]}..{stats[5]}"
        ],
    )

    print(
        f"\nIngest complete:\n"
        f"  total U.S. PRRSV-2 ORF5 : {stats[0]:,} ({stats[1]:,} extracted from genomes)\n"
        f"  dated >= 2000-01-01     : {stats[2]:,}\n"
        f"  with U.S. state         : {stats[3]:,}\n"
        f"  collection_date span    : {stats[4]} .. {stats[5]}\n"
        f"  filtered non-ORF5/Type1 : {skipped_total:,}",
        flush=True,
    )
    con.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
