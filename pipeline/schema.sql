-- Canonical local DuckDB store for PRRSV Atlas (U.S. PRRSV-2 ORF5, 2000-present).
-- Safe to re-run: every object is CREATE ... IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS sequences (
    accession          VARCHAR PRIMARY KEY,
    organism           VARCHAR,
    segment            VARCHAR DEFAULT 'ORF5', -- ORF5 | GENOME_ORF5
    collection_date    DATE,
    date_precision     VARCHAR,                -- day | month | year | unknown
    epiweek            VARCHAR,                -- YYYY-Www (MMWR)
    country            VARCHAR,                -- USA
    state              VARCHAR,                -- USPS 2-letter, NULL if unspecified
    county             VARCHAR,
    raw_geo            VARCHAR,                -- original GenBank country / geo_loc_name
    host               VARCHAR,
    sequence_length    INTEGER,                -- extracted ORF5 length (nt)
    raw_length         INTEGER,                -- original GenBank record length (nt)
    nt_sequence        VARCHAR,                -- ORF5 nucleotide sequence
    source             VARCHAR,                -- genbank
    submitted_date     DATE,                   -- GenBank createdate
    ingested_at        TIMESTAMP DEFAULT current_timestamp
);

CREATE TABLE IF NOT EXISTS classifications (
    accession              VARCHAR PRIMARY KEY,
    nextclade_dataset      VARCHAR,
    nextclade_lineage      VARCHAR,
    nextclade_clade        VARCHAR,
    nextclade_qc_status    VARCHAR,
    nextclade_qc_score     DOUBLE,
    nextclade_coverage     DOUBLE,
    prrs_loom_variant      VARCHAR,
    prrs_loom_confidence   DOUBLE,
    prrs_loom_version      VARCHAR,
    classified_at          TIMESTAMP DEFAULT current_timestamp
);

CREATE TABLE IF NOT EXISTS provenance (
    layer        VARCHAR PRIMARY KEY,
    access_level VARCHAR,
    detail       VARCHAR,
    coverage     VARCHAR,
    updated_at   TIMESTAMP DEFAULT current_timestamp
);

CREATE OR REPLACE VIEW sequence_calls AS
SELECT s.accession,
       s.epiweek,
       s.collection_date,
       s.date_precision,
       s.state,
       s.country,
       s.county,
       s.segment,
       s.submitted_date,
       c.nextclade_lineage,
       c.nextclade_clade,
       c.nextclade_qc_status,
       c.nextclade_coverage,
       c.prrs_loom_variant,
       c.prrs_loom_confidence
FROM sequences s
LEFT JOIN classifications c USING (accession);
