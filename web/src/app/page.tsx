"use client";

import { useEffect, useMemo, useState } from "react";
import AtlasFooter from "@/components/AtlasFooter";
import AtlasGoogleMap from "@/components/AtlasGoogleMap";
import DatePickerPanel from "@/components/DatePickerPanel";
import { ExternalLinkIcon } from "@/components/Icons";
import LineageBarChart from "@/components/LineageBarChart";
import StateResolutionPie from "@/components/StateResolutionPie";
import ThemeToggle from "@/components/ThemeToggle";
import {
  getAtlasMeta,
  getAtlasMonths,
  getAtlasYears,
  resolveWindow,
} from "@/lib/data";
import type {
  AtlasMeta,
  DateMode,
  MonthsFile,
  VariantSystem,
  YearsFile,
} from "@/lib/types";

const MIN_YEAR = 2000;

export default function Page() {
  const [meta, setMeta] = useState<AtlasMeta | null>(null);
  const [months, setMonths] = useState<MonthsFile | null>(null);
  const [years, setYears] = useState<YearsFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<DateMode>("all");
  const [year, setYear] = useState<number>(2025);
  const [month, setMonth] = useState<number>(1);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [system, setSystem] = useState<VariantSystem>("nextclade");

  // Compute upper year bound dynamically so current year (e.g. 2026) is always selectable
  const maxYear = useMemo(() => {
    const nowYear = new Date().getFullYear();
    const latestDataYear = meta?.latest_month
      ? Number(meta.latest_month.slice(0, 4))
      : MIN_YEAR;
    return Math.max(
      MIN_YEAR,
      nowYear,
      Number.isNaN(latestDataYear) ? MIN_YEAR : latestDataYear
    );
  }, [meta?.latest_month]);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      getAtlasMeta(ctrl.signal),
      getAtlasMonths(ctrl.signal),
      getAtlasYears(ctrl.signal),
    ])
      .then(([m, mo, yr]) => {
        if (ctrl.signal.aborted) return;
        setMeta(m);
        setMonths(mo);
        setYears(yr);
        if (m.latest_month) {
          const [yStr, mStr] = m.latest_month.split("-");
          const ly = Number(yStr);
          const lm = Number(mStr);
          if (!Number.isNaN(ly) && !Number.isNaN(lm)) {
            setYear(ly);
            setMonth(lm);
          }
        }
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setError(String(e));
      });
    return () => ctrl.abort();
  }, []);

  const resolved = useMemo(() => {
    if (!months || !years) return null;
    return resolveWindow({
      mode,
      year,
      month,
      months,
      years,
      maxDateLabel: meta?.max_collection_date ?? null,
    });
  }, [mode, year, month, months, years, meta?.max_collection_date]);

  const handleJumpToMonth = (nextY: number, nextM: number) => {
    setMode("month");
    setYear(nextY);
    setMonth(nextM);
  };

  const handleJumpToLatest = () => {
    if (!meta?.latest_month) return;
    const [yStr, mStr] = meta.latest_month.split("-");
    const ly = Number(yStr);
    const lm = Number(mStr);
    if (!Number.isNaN(ly) && !Number.isNaN(lm)) {
      handleJumpToMonth(ly, lm);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--surface-card)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
            <h1 className="text-base font-semibold tracking-tight text-[var(--ink-primary)] sm:text-lg">
              PRRSV Atlas
            </h1>
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px self-center bg-[var(--border-strong)] sm:inline-block"
            />
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Where PRRS lives in the U.S. — 2000 till date
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://prrsv-metadata-curator.propenster.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
            >
              <span>Metadata Curator</span>
              <ExternalLinkIcon size={13} className="text-[var(--ink-muted)]" />
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {error ? (
          <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-6 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            Could not load baked atlas data ({error}). Run{" "}
            <code className="font-mono">make bake</code> to generate{" "}
            <code className="font-mono">web/public/data/*.json</code>.
          </div>
        ) : !meta || !months || !years || !resolved ? (
          <div className="space-y-6">
            <div className="surface-card h-24 animate-pulse rounded-xl border" />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="surface-card h-[540px] animate-pulse rounded-xl border" />
              <div className="surface-card h-[540px] animate-pulse rounded-xl border" />
            </div>
            <div className="surface-card h-72 animate-pulse rounded-xl border" />
          </div>
        ) : (
          <>
            <DatePickerPanel
              mode={mode}
              year={year}
              month={month}
              minYear={MIN_YEAR}
              maxYear={maxYear}
              meta={meta}
              months={months}
              years={years}
              resolved={resolved}
              onModeChange={setMode}
              onYearChange={setYear}
              onMonthChange={setMonth}
              onJumpToMonth={handleJumpToMonth}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-stretch">
              <AtlasGoogleMap
                windowData={resolved}
                system={system}
                selectedState={selectedState}
                onSelectState={setSelectedState}
              />

              <StateResolutionPie
                windowData={resolved}
                selectedState={selectedState}
                onSelectState={setSelectedState}
              />
            </div>

            <LineageBarChart
              windowData={resolved}
              meta={meta}
              system={system}
              selectedState={selectedState}
              onSystemChange={setSystem}
              onClearState={() => setSelectedState(null)}
              onJumpToLatest={handleJumpToLatest}
            />

            <AtlasFooter />
          </>
        )}
      </main>
    </div>
  );
}
