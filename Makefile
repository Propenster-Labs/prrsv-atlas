.PHONY: help doctor ingest classify bake rebuild web dev typecheck clean

ENV_NAME ?= prrs-vum
DB ?= data/prrsv.duckdb

PY := $(shell \
	if [ -x "/opt/miniconda3/envs/$(ENV_NAME)/bin/python" ]; then echo "/opt/miniconda3/envs/$(ENV_NAME)/bin/python"; \
	elif [ -x "$$HOME/miniforge3/envs/$(ENV_NAME)/bin/python" ]; then echo "$$HOME/miniforge3/envs/$(ENV_NAME)/bin/python"; \
	elif [ -x "$$HOME/miniconda3/envs/$(ENV_NAME)/bin/python" ]; then echo "$$HOME/miniconda3/envs/$(ENV_NAME)/bin/python"; \
	else echo python3; fi)

help:
	@awk -F':.*##' '/^[a-z][a-z-]*:.*##/ { printf "  %-12s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

doctor:  ## report resolved Python environment and database status
	@echo "python   : $(PY)"
	@$(PY) -c "import duckdb, pandas, numpy; print('deps     : duckdb', duckdb.__version__, 'pandas', pandas.__version__, 'numpy', numpy.__version__)"
	@echo "database : $(DB) $$(test -f $(DB) && echo exists || echo absent)"
	@echo "env file : .env $$(test -f .env && echo exists || echo absent)"

ingest:  ## pull all live U.S. PRRSV-2 ORF5 & genome-extracted ORF5 from NCBI GenBank
	$(PY) pipeline/01_ingest_genbank.py --fresh

classify:  ## run Nextclade (yimim2023) + PRRS-Loom RF on data/prrsv.duckdb
	$(PY) pipeline/02_classify_variants.py --all

bake:  ## aggregate data/prrsv.duckdb (2000-present) -> web/public/data/*.json
	$(PY) pipeline/bake_atlas.py

rebuild: ingest classify bake  ## full fresh NCBI ingest + classification + static JSON bake

typecheck:  ## run TypeScript type checking in web/
	cd web && npx tsc --noEmit

web:  ## build static Next.js 16 export into web/out
	cd web && npm run build

dev:  ## run local Next.js dev server
	cd web && npm run dev

clean:  ## remove generated static JSON and build artifacts
	rm -f web/public/data/meta.json web/public/data/months.json web/public/data/years.json
	rm -rf web/.next web/out
