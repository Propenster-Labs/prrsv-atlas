"use client";

import { useMemo } from "react";
import { MONTH_NAMES, formatMonthKey, formatMonthShort } from "@/lib/data";
import type {
  AtlasMeta,
  DateMode,
  MonthsFile,
  ResolvedWindow,
  YearsFile,
} from "@/lib/types";

interface DatePickerPanelProps {
  mode: DateMode;
  year: number;
  month: number;
  minYear: number;
  maxYear: number;
  meta: AtlasMeta;
  months: MonthsFile;
  years: YearsFile;
  resolved: ResolvedWindow;
  onModeChange: (mode: DateMode) => void;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
  onJumpToMonth: (year: number, month: number) => void;
}

export default function DatePickerPanel({
  mode,
  year,
  month,
  minYear,
  maxYear,
  meta,
  months,
  years,
  resolved,
  onModeChange,
  onYearChange,
  onMonthChange,
  onJumpToMonth,
}: DatePickerPanelProps) {
  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = minYear; y <= maxYear; y++) arr.push(y);
    return arr;
  }, [minYear, maxYear]);

  const yearTotal = (y: number) => {
    const entry = years[String(y)];
    if (!entry) return 0;
    return (entry.day_month?.total ?? 0) + (entry.year_only?.total ?? 0);
  };

  const monthTotal = (y: number, m: number) =>
    months[formatMonthKey(y, m)]?.total ?? 0;

  const canPrevMonth = year > minYear || month > 1;
  const canNextMonth = year < maxYear || month < 12;
  const canPrevYear = year > minYear;
  const canNextYear = year < maxYear;

  const stepMonth = (delta: number) => {
    const totalIdx = year * 12 + (month - 1) + delta;
    const nextY = Math.floor(totalIdx / 12);
    const nextM = (totalIdx % 12) + 1;
    if (nextY < minYear || nextY > maxYear) return;
    onJumpToMonth(nextY, nextM);
  };

  const latestParsed = useMemo(() => {
    if (!meta.latest_month) return null;
    const [yStr, mStr] = meta.latest_month.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    if (Number.isNaN(y) || Number.isNaN(m)) return null;
    return { y, m, label: formatMonthShort(meta.latest_month) };
  }, [meta.latest_month]);

  const isViewingLatest =
    mode === "month" &&
    latestParsed !== null &&
    year === latestParsed.y &&
    month === latestParsed.m;

  const activeStateCount = Object.keys(resolved.states).length;

  return (
    <section
      aria-label="Date selection panel"
      className="surface-card rounded-xl border p-4 shadow-xs space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Mode segmented switcher */}
        <div
          role="group"
          aria-label="Date aggregation mode"
          className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] p-0.5 text-xs"
        >
          {(
            [
              { id: "all", label: `All-Time (${minYear}–present)` },
              { id: "year", label: "Full Year" },
              { id: "month", label: "Month" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onModeChange(opt.id)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition cursor-pointer ${
                mode === opt.id
                  ? "bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Date controls */}
        {mode !== "all" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                mode === "month" ? stepMonth(-1) : onYearChange(year - 1)
              }
              disabled={mode === "month" ? !canPrevMonth : !canPrevYear}
              aria-label={mode === "month" ? "Previous month" : "Previous year"}
              title={mode === "month" ? "Previous month" : "Previous year"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-sm font-medium text-[var(--ink-secondary)] shadow-xs transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              ‹
            </button>

            {mode === "month" && (
              <select
                aria-label="Select month"
                value={month}
                onChange={(e) => onMonthChange(Number(e.target.value))}
                className="h-8 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 text-sm text-[var(--ink-primary)] shadow-xs focus:border-teal-600 focus:outline-none dark:focus:border-teal-400"
              >
                {MONTH_NAMES.map((name, idx) => {
                  const m = idx + 1;
                  const n = monthTotal(year, m);
                  return (
                    <option key={name} value={m}>
                      {name} ({n.toLocaleString()})
                    </option>
                  );
                })}
              </select>
            )}

            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => onYearChange(Number(e.target.value))}
              className="h-8 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 font-mono text-sm text-[var(--ink-primary)] shadow-xs focus:border-teal-600 focus:outline-none dark:focus:border-teal-400"
            >
              {yearOptions.map((y) => {
                const n =
                  mode === "year"
                    ? yearTotal(y)
                    : (years[String(y)]?.day_month?.total ?? 0);
                return (
                  <option key={y} value={y}>
                    {y} ({n.toLocaleString()})
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={() =>
                mode === "month" ? stepMonth(1) : onYearChange(year + 1)
              }
              disabled={mode === "month" ? !canNextMonth : !canNextYear}
              aria-label={mode === "month" ? "Next month" : "Next year"}
              title={mode === "month" ? "Next month" : "Next year"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-sm font-medium text-[var(--ink-secondary)] shadow-xs transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              ›
            </button>
          </div>
        )}

        {/* Right-side summary + quick jump */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {resolved.total > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-700/20 bg-teal-700/10 px-2.5 py-1 font-medium text-teal-900 dark:border-teal-400/25 dark:bg-teal-400/15 dark:text-teal-200">
              <span className="font-mono font-semibold">
                {resolved.total.toLocaleString()}
              </span>
              <span>sequence{resolved.total === 1 ? "" : "s"}</span>
              <span className="text-teal-800/60 dark:text-teal-200/60">·</span>
              <span>
                <span className="font-mono font-semibold">
                  {resolved.stateResolved.toLocaleString()}
                </span>{" "}
                in {activeStateCount} state{activeStateCount === 1 ? "" : "s"}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-1 font-medium text-[var(--ink-secondary)]">
              <span className="font-mono font-semibold">0</span>
              <span>sequences in {resolved.label}</span>
            </span>
          )}

          {latestParsed && !isViewingLatest && (
            <button
              type="button"
              onClick={() => onJumpToMonth(latestParsed.y, latestParsed.m)}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] px-2.5 py-1 font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Latest: {latestParsed.label}
            </button>
          )}
        </div>
      </div>

      {/* Transparent precision & coverage line */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--border-default)] pt-2.5 text-xs text-[var(--ink-muted)]">
        <p>
          <span className="font-medium text-[var(--ink-secondary)]">
            {resolved.label}:
          </span>{" "}
          {mode === "month" ? (
            <>
              Month views use <strong className="font-medium text-[var(--ink-secondary)]">day/month-precision</strong>{" "}
              GenBank collection dates only.
            </>
          ) : resolved.yearOnlyTotal > 0 ? (
            <>
              Includes{" "}
              <span className="font-mono font-medium text-[var(--ink-secondary)]">
                {resolved.dayMonthTotal.toLocaleString()}
              </span>{" "}
              day/month-precision +{" "}
              <span className="font-mono font-medium text-[var(--ink-secondary)]">
                {resolved.yearOnlyTotal.toLocaleString()}
              </span>{" "}
              year-only records (month unspecified;{" "}
              <span className="font-mono">
                {resolved.stateResolvedYearOnly.toLocaleString()}
              </span>{" "}
              state-resolved)
              {mode === "all" && meta.counts.missing_date > 0 && (
                <>
                  ;{" "}
                  <span className="font-mono">
                    {meta.counts.missing_date.toLocaleString()}
                  </span>{" "}
                  undated DB records excluded
                </>
              )}
              .
            </>
          ) : resolved.total > 0 ? (
            <>
              All{" "}
              <span className="font-mono font-medium text-[var(--ink-secondary)]">
                {resolved.total.toLocaleString()}
              </span>{" "}
              records have day/month-precision collection dates.
            </>
          ) : (
            <>No NCBI GenBank sequences match this period yet.</>
          )}
        </p>

        {meta.max_collection_date && (
          <p className="shrink-0">
            Latest DB collection date:{" "}
            <span className="font-mono text-[var(--ink-secondary)]">
              {meta.max_collection_date}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
