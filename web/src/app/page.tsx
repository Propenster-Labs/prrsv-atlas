"use client";

import { useEffect, useMemo, useState } from "react";
import AtlasFooter from "@/components/AtlasFooter";
import AtlasGoogleMap from "@/components/AtlasGoogleMap";
import DatePickerPanel from "@/components/DatePickerPanel";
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
    return Math.max(MIN_YEAR, nowYear, Number.isNaN(latestDataYear) ? MIN_YEAR : latestDataYear);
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
      <nav className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--surface-card)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
            <h1 className="text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl">
              PRRSV Atlas
            </h1>
            <span
              aria-hidden="true"
              className="hidden h-4 w-px self-center bg-[var(--border-strong)] sm:inline-block"
            />
            <p className="text-sm font-medium text-[var(--ink-secondary)]">
              Where PRRS lives in the U.S. — 2000 till date
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {meta && (
              <span
                title={`${meta.counts.db_total.toLocaleString()} total in DB (${meta.counts.missing_date.toLocaleString()} without collection date)`}
                className="hidden rounded-full border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] md:inline-flex"
              >
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {meta.counts.dated_total.toLocaleString()}
                </span>
                <span className="ml-1">dated GenBank seqs (2000+)</span>
              </span>
            )}
            <a
              href="https://propenster.me/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] shadow-xs transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
            >
              <span>Propenster Labs</span>
              <span aria-hidden="true">↗</span>
            </a>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {error ? (
          <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            Could not load baked atlas data ({error}). Run{" "}
            <code className="font-mono">make bake</code> to generate{" "}
            <code className="font-mono">web/public/data/*.json</code>.
          </div>
        ) : !meta || !months || !years || !resolved ? (
          <div className="space-y-5">
            <div className="surface-card h-24 animate-pulse rounded-xl border" />
            <div className="surface-card h-[540px] animate-pulse rounded-xl border" />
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

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-stretch">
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
