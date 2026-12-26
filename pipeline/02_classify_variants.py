#!/usr/bin/env python3
"""Dual PRRSV-2 ORF5 classification: Nextclade (yimim2023) + PRRS-Loom RF.

- Caches the Nextclade dataset under data/nextclade_dataset/ so repeat runs
  work completely offline.
- Runs Nextclade with `--retry-reverse-complement` and `--output-fasta` so
  PRRS-Loom receives cleanly oriented 603-nt ORF5 sequences.
- Uses PRRS-Loom `.skops` models from `PRRS_LOOM_DIR` (defaults to
  `./vendor/prrsv2_classification` or a sibling `../prrs-vum-dashboard/vendor/prrsv2_classification`).
"""
from __future__ import annotations

import argparse
import csv
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
from Bio import Align, SeqIO

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DB = REPO_ROOT / "data" / "prrsv.duckdb"
DATASET_CACHE = REPO_ROOT / "data" / "nextclade_dataset"

NEXTCLADE_DATASET = os.environ.get(
    "NEXTCLADE_DATASET", "community/isuvdl/mazeller/prrsv2/orf5/yimim2023"
)

_LOOM_REFERENCE = (
    "atgttggggaaatgcttgaccgcgggctgttgctcgcaattgctttttttgtggtgtatcgtgccgttctgttttgttgcgctcgtcaacgccaacaacaacagcagctcccatttacagttgatttataacctgacgatatgtgagctgaatggcacagattggctaaataaaaaatttgattgggcagtggagacttttgtcatctttcctgtgttgactcacattgtctcctatggcgccctcaccaccagccatttccttgacacagtcggcctgatcactgtgtctaccgccggatattatcacgggcggtatgtcttgagtagcatttacgctgtctgtgccctggctgcgttgacttgcttcgtcattaggttagcaaaaaattgcatgtcctggcgctactcatgtaccagatataccaactttcttctggacaccaagggcaaactctatcgttggcggtcgcccgtcatcatagagaaagggggtaaagttgaggtcgaaggtcacctgatcgacctcaaaagagttgtgcttgatggttccgcggcaacccctgtaaccaaagtttcagcggaacaatggggtcgtccttag"
)


def find_nextclade_bin() -> str | None:
    for cand in (
        shutil.which("nextclade"),
        "/opt/miniconda3/bin/nextclade",
        "/opt/miniconda3/envs/prrs-vum/bin/nextclade",
    ):
        if cand and Path(cand).exists():
            return cand
    return None


def find_loom_dir() -> Path | None:
    candidates = [
        Path(os.environ["PRRS_LOOM_DIR"]) if os.environ.get("PRRS_LOOM_DIR") else None,
        REPO_ROOT / "vendor" / "prrsv2_classification",
        REPO_ROOT.parent / "prrs-vum-dashboard" / "vendor" / "prrsv2_classification",
    ]
    for p in candidates:
        if p and (p / "randomCV10RF.skops").exists() and (p / "sublinRF.skops").exists():
            return p
    return None


def ensure_nextclade_dataset(nc_bin: str, refresh: bool = False) -> Path:
    if refresh and DATASET_CACHE.exists():
        shutil.rmtree(DATASET_CACHE)
    if not (DATASET_CACHE / "reference.fasta").exists():
        DATASET_CACHE.mkdir(parents=True, exist_ok=True)
        print(f"Downloading Nextclade dataset '{NEXTCLADE_DATASET}'...", flush=True)
        subprocess.run(
            [
                nc_bin, "dataset", "get",
                "--name", NEXTCLADE_DATASET,
                "--output-dir", str(DATASET_CACHE),
            ],
            check=True,
        )
    return DATASET_CACHE


def run_nextclade(nc_bin: str, dataset_dir: Path, fasta: Path, outdir: Path) -> tuple[Path, Path]:
    tsv = outdir / "nextclade.tsv"
    aligned_fa = outdir / "aligned.fasta"
    print(f"Running Nextclade ({nc_bin})...", flush=True)
    subprocess.run(
        [
            nc_bin, "run",
            "--input-dataset", str(dataset_dir),
            "--retry-reverse-complement",
            "--output-tsv", str(tsv),
            "--output-fasta", str(aligned_fa),
            str(fasta),
        ],
        check=True,
    )
    return tsv, aligned_fa


def load_nextclade(con: duckdb.DuckDBPyConnection, tsv: Path) -> int:
    rows = []
    with tsv.open() as fh:
        for r in csv.DictReader(fh, delimiter="\t"):
            acc = r.get("seqName", "").split()[0].split(".")[0]
            if not acc:
                continue
            qc_score = float(r["qc.overallScore"]) if r.get("qc.overallScore") else None
            cov = float(r["coverage"]) if r.get("coverage") else None
            rows.append((
                acc,
                NEXTCLADE_DATASET,
                r.get("lineage") or r.get("clade") or None,
                r.get("clade") or None,
                r.get("qc.overallStatus") or None,
                qc_score,
                cov,
            ))
    con.executemany(
        """
        INSERT INTO classifications
            (accession, nextclade_dataset, nextclade_lineage, nextclade_clade,
             nextclade_qc_status, nextclade_qc_score, nextclade_coverage)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (accession) DO UPDATE SET
            nextclade_dataset   = excluded.nextclade_dataset,
            nextclade_lineage   = excluded.nextclade_lineage,
            nextclade_clade     = excluded.nextclade_clade,
            nextclade_qc_status = excluded.nextclade_qc_status,
            nextclade_qc_score  = excluded.nextclade_qc_score,
            nextclade_coverage  = excluded.nextclade_coverage,
            classified_at       = now()
        """,
        rows,
    )
    return len(rows)


def _load_skops_local(path: Path):
    import skops.io as sio
    try:
        model = sio.load(path, trusted=True)
    except TypeError:
        trusted = sio.get_untrusted_types(file=path)
        model = sio.load(path, trusted=trusted)
    forest = getattr(model, "best_estimator_", model)
    for est in getattr(forest, "estimators_", []):
        if not hasattr(est, "monotonic_cst"):
            est.monotonic_cst = None
    return model


def _align_to_loom_ref(seq: str, aligner: Align.PairwiseAligner) -> str:
    best = aligner.align(_LOOM_REFERENCE, seq)[0]
    aligned_ref, aligned_query = best.aligned[0], best.aligned[1]
    ref_idx, query_idx = 0, 0
    out: list[str] = []
    for (rs, re_), (qs, qe) in zip(aligned_ref, aligned_query):
        while ref_idx < rs:
            out.append("-")
            ref_idx += 1
        while ref_idx < re_ and query_idx < qe:
            out.append(seq[query_idx])
            ref_idx += 1
            query_idx += 1
    while len(out) < len(_LOOM_REFERENCE):
        out.append("-")
    return "".join(out)[: len(_LOOM_REFERENCE)]


def run_prrs_loom(loom_dir: Path, fasta: Path, aligned_fasta: Path | None) -> list[tuple]:
    print(f"Loading PRRS-Loom RF models from {loom_dir}...", flush=True)
    model1 = _load_skops_local(loom_dir / "randomCV10RF.skops")
    model2 = _load_skops_local(loom_dir / "sublinRF.skops")

    # Prefer Nextclade's 603-nt aligned ORF5 sequences (already oriented & framed to VR-2332)
    aligned_by_acc: dict[str, str] = {}
    if aligned_fasta and aligned_fasta.exists():
        for rec in SeqIO.parse(str(aligned_fasta), "fasta"):
            acc = rec.id.split()[0].split(".")[0]
            s = str(rec.seq).lower()
            if len(s) == 603:
                aligned_by_acc[acc] = s

    aligner = Align.PairwiseAligner()
    aligner.mode = "global"
    aligner.open_gap_score = -10
    aligner.extend_gap_score = -0.5
    aligner.match_score = 2
    aligner.mismatch_score = -2
    aligner.target_open_gap_score = -1e8
    aligner.target_extend_gap_score = -1e8

    names: list[str] = []
    aligned_seqs: list[str] = []
    fallback_aligned = 0
    for rec in SeqIO.parse(str(fasta), "fasta"):
        acc = rec.id.split()[0].split(".")[0]
        if acc in aligned_by_acc:
            aligned = aligned_by_acc[acc]
        else:
            seq = str(rec.seq).lower().replace("\n", "").replace("\r", "")
            ungapped = seq.replace("-", "")
            if len(ungapped) == 603:
                aligned = ungapped
            else:
                aligned = _align_to_loom_ref(ungapped, aligner)
                fallback_aligned += 1
        names.append(acc)
        aligned_seqs.append(aligned)

    if not names:
        return []
    print(
        f"Running PRRS-Loom on {len(names):,} sequences "
        f"({len(names) - fallback_aligned:,} direct 603-nt, {fallback_aligned:,} pairwise aligned)...",
        flush=True,
    )

    arr = np.array([list(s) for s in aligned_seqs], dtype="<U1")
    valid = np.isin(arr, ["a", "t", "c", "g"])
    arr = np.where(valid, arr, "-")
    d = pd.DataFrame(arr, index=names, columns=[f"p.{i}" for i in range(1, 604)])
    d = d.replace("-", np.nan)
    modes = d.mode().iloc[0].fillna("a")
    d = d.fillna(modes)

    # Batch prediction to keep memory tidy on 20k+ sequences
    chunk_size = 4000
    f1_cols = list(model1.feature_names_in_)
    f2_cols = list(model2.feature_names_in_)
    c1 = np.asarray(model1.classes_)
    c2 = np.asarray(model2.classes_)

    final_assign = np.empty(len(names), dtype=object)
    final_conf = np.empty(len(names), dtype=float)

    for start in range(0, len(names), chunk_size):
        end = min(len(names), start + chunk_size)
        dum = pd.get_dummies(d.iloc[start:end], columns=list(d.columns))

        X1 = dum.reindex(columns=f1_cols, fill_value=0)
        p1 = model1.predict_proba(X1)
        ord1 = np.argsort(-p1, axis=1)
        top1_p = p1[np.arange(len(p1)), ord1[:, 0]]
        top2_p = p1[np.arange(len(p1)), ord1[:, 1]]
        top1_lbl = c1[ord1[:, 0]]

        is_undet = (top1_p < 0.25) | (top1_p < 2.0 * top2_p)
        assign_chunk = np.where(is_undet, "undetermined", top1_lbl).astype(object)
        conf_chunk = top1_p.copy()

        if np.any(is_undet):
            u_idx = np.where(is_undet)[0]
            X2 = dum.iloc[u_idx].reindex(columns=f2_cols, fill_value=0)
            p2 = model2.predict_proba(X2)
            ord2 = np.argsort(-p2, axis=1)
            l1_p = p2[np.arange(len(p2)), ord2[:, 0]]
            l2_p = p2[np.arange(len(p2)), ord2[:, 1]]
            l1_lbl = c2[ord2[:, 0]]
            l_undet = (l1_p < 0.25) | (l1_p < 2.0 * l2_p)
            for pos, lt, lp, lu in zip(u_idx, l1_lbl, l1_p, l_undet):
                if not lu:
                    assign_chunk[pos] = f"{lt}-unclassified"
                    conf_chunk[pos] = lp

        final_assign[start:end] = assign_chunk
        final_conf[start:end] = conf_chunk
        print(f"  PRRS-Loom classified {end:,}/{len(names):,}", flush=True)

    return [
        (acc, str(var), round(float(conf), 4), "prrs-loom-rf")
        for acc, var, conf in zip(names, final_assign, final_conf)
    ]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="reclassify all sequences")
    ap.add_argument("--refresh-dataset", action="store_true",
                    help="re-download Nextclade dataset from Nextstrain")
    args = ap.parse_args()

    db_path = Path(os.environ.get("PRRSV_DB", str(DEFAULT_DB)))
    con = duckdb.connect(str(db_path))

    where = "WHERE nt_sequence IS NOT NULL AND length(nt_sequence) > 0"
    if not args.all:
        where += (
            " AND accession NOT IN ("
            "SELECT accession FROM classifications "
            "WHERE nextclade_lineage IS NOT NULL AND prrs_loom_variant IS NOT NULL)"
        )
    rows = con.execute(f"SELECT accession, nt_sequence FROM sequences {where}").fetchall()
    print(f"Sequences to classify: {len(rows):,}", flush=True)
    if not rows:
        con.close()
        return 0

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        fasta = tmp / "orf5.fasta"
        with fasta.open("w") as fh:
            for acc, seq in rows:
                fh.write(f">{acc}\n{seq}\n")

        aligned_fa: Path | None = None
        nc_bin = find_nextclade_bin()
        if nc_bin:
            ds_dir = ensure_nextclade_dataset(nc_bin, refresh=args.refresh_dataset)
            tsv, aligned_fa = run_nextclade(nc_bin, ds_dir, fasta, tmp)
            n_nc = load_nextclade(con, tsv)
            print(f"Loaded {n_nc:,} Nextclade calls.", flush=True)
        else:
            print("WARNING: nextclade binary not found!", file=sys.stderr)

        loom_dir = find_loom_dir()
        if loom_dir:
            loom_rows = run_prrs_loom(loom_dir, fasta, aligned_fa)
            con.executemany(
                """
                INSERT INTO classifications
                    (accession, prrs_loom_variant, prrs_loom_confidence, prrs_loom_version)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (accession) DO UPDATE SET
                    prrs_loom_variant    = excluded.prrs_loom_variant,
                    prrs_loom_confidence = excluded.prrs_loom_confidence,
                    prrs_loom_version    = excluded.prrs_loom_version,
                    classified_at        = now()
                """,
                loom_rows,
            )
            print(f"Loaded {len(loom_rows):,} PRRS-Loom calls.", flush=True)
        else:
            print("WARNING: PRRS-Loom .skops models not found!", file=sys.stderr)

    # Report classification summary
    summary = con.execute("""
        SELECT count(*) AS total,
               count(*) FILTER (WHERE nextclade_lineage IS NOT NULL) AS nc_called,
               count(*) FILTER (WHERE prrs_loom_variant IS NOT NULL) AS loom_called,
               count(*) FILTER (WHERE nextclade_lineage IS NULL) AS nc_null
        FROM sequence_calls
    """).fetchone()
    print(
        f"\nClassification summary: total={summary[0]:,}, "
        f"Nextclade called={summary[1]:,} (null={summary[3]:,}), "
        f"PRRS-Loom called={summary[2]:,}",
        flush=True,
    )
    con.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
