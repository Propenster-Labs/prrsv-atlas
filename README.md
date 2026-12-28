# PRRSV Atlas

**Where PRRS lives in the U.S. — 2000 till date.**

Static Next.js 16 + Google Maps interactive atlas of real NCBI GenBank PRRSV-2 ORF5 sequences classified by both **Nextclade** (`community/isuvdl/mazeller/prrsv2/orf5/yimim2023`) and **PRRS-Loom** (`prrs-loom-rf`), built by [Propenster Labs](https://propenster.me/).

- **Live App:** https://prrsv-atlas.propenster.me/
- **Companion Tools:** [PRRSV Metadata Curator](https://prrsv-metadata-curator.propenster.me/) · [Swine Flu Atlas](https://flu.propenster.me/) · [SPMS](https://spms.propenster.me/)

<img width="1347" height="751" alt="Screenshot 2026-12-26 at 3 47 48 PM" src="https://github.com/user-attachments/assets/eb89f7f6-af2e-4452-815e-07b218fb9b74" />


## Data Summary

Backed by `data/prrsv.duckdb` (**17,144** verified U.S. PRRSV-2 ORF5 sequences from live NCBI GenBank, including **1,699** extracted from U.S. complete/partial genomes; non-ORF5 and PRRSV-1 records filtered out):

- **16,501** dated U.S. sequences with `collection_date >= 2000-01-01` (currently spanning `2000` through `2025-05-01`; `421` pre-2000 and `222` undated records excluded from 2000–present views)
- **6,637** with day/month precision (used in Monthly views)
- **9,864** with year-only precision (included in Full Year and All-Time views with transparent notes)
- **8,235** mapped to **26 U.S. states** (displayed directly on the Google Map; `8,266` tagged `USA` without a state in GenBank)
- Latest U.S. sequence on live NCBI GenBank as of rebuild: `PZ866836` (`2025-05-01`, Martin County, MN, published `2026-10-14`; `L1C.5` / `1C.5.32`).

## Quick Start

```bash
# Full fresh rebuild from live NCBI GenBank -> DuckDB -> Nextclade + PRRS-Loom -> static JSON
make rebuild

# Or bake existing DuckDB into compact static JSON under web/public/data/
make bake

# Type-check and build static export into web/out/
make typecheck
make web

# Local dev server
make dev
```

## Architecture

- `pipeline/bake_atlas.py`: Reads `data/prrsv.duckdb` and emits `web/public/data/meta.json`, `months.json`, and `years.json`.
- `web/public/data/us-states.geojson`: Simplified 50 states + DC boundary polygons used for click-anywhere state selection and subtle border highlighting on the Google Map.
- `web/src/components/DatePickerPanel.tsx`: Month + Year selector (January 2000 through the current year), All-Time / Full Year / Month modes, Prev/Next month navigation, and graceful 0-sequence empty state.
- `web/src/components/AtlasGoogleMap.tsx`: Native Google Maps `terrain` default with `Map`/`Terrain` toggle, light/dark themes, no alarm outlines, polygon click-to-filter, and crisp sequence counts positioned at the bottom-right interior of each active state.
- `web/src/components/LineageBarChart.tsx`: Interactive bar chart of Nextclade lineages and PRRS-Loom variants with exact counts, percentage shares, and hover tooltips.

## Environment

Configure `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in the repository root `.env` (automatically read by `web/next.config.ts`). See `.env.example`.
