"use client";

import { useMemo } from "react";
import FilterSelect from "@/components/FilterSelect";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  StatusDotIcon,
} from "@/components/Icons";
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
    const arr: Array<{ value: string; label: string; meta: string }> = [];
    for (let y = maxYear; y >= minYear; y--) {
      const entry = years[String(y)];
      const n =
        mode === "year"
          ? (entry?.day_month?.total ?? 0) + (entry?.year_only?.total ?? 0)
          : (entry?.day_month?.total ?? 0);
      arr.push({
        value: String(y),
        label: String(y),
        meta: n.toLocaleString(),
      });
    }
    return arr;
  }, [minYear, maxYear, years, mode]);

  const monthOptions = useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const m = idx + 1;
      const n = months[formatMonthKey(year, m)]?.total ?? 0;
      return {
        value: String(m),
        label: name,
        meta: n.toLocaleString(),
      };
    });
  }, [year, months]);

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
      className="surface-card rounded-xl border p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left group: mode switcher + date navigation */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Concentric segmented mode switcher: 8px outer, 4px pad, 4px inner */}
          <div
            role="group"
            aria-label="Date aggregation mode"
            className="inline-flex h-9 items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] p-1 text-xs"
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
                className={`h-7 rounded-[4px] px-2.5 font-medium transition cursor-pointer ${
                  mode === opt.id
                    ? "bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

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
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeftIcon size={14} />
              </button>

              {mode === "month" && (
                <FilterSelect
                  ariaLabel="Select month"
                  value={String(month)}
                  options={monthOptions}
                  onChange={(val) => onMonthChange(Number(val))}
                  className="w-[152px]"
                  minMenuWidth="172px"
                />
              )}

              <FilterSelect
                ariaLabel="Select year"
                value={String(year)}
                options={yearOptions}
                onChange={(val) => onYearChange(Number(val))}
                mono
                className="w-[132px]"
                minMenuWidth="148px"
              />

              <button
                type="button"
                onClick={() =>
                  mode === "month" ? stepMonth(1) : onYearChange(year + 1)
                }
                disabled={mode === "month" ? !canNextMonth : !canNextYear}
                aria-label={mode === "month" ? "Next month" : "Next year"}
                title={mode === "month" ? "Next month" : "Next year"}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronRightIcon size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Right group: focal count readout + quick jump */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {resolved.total > 0 ? (
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--ink-primary)] tabular-nums">
                <span className="text-teal-700 dark:text-teal-400">
                  <StatusDotIcon variant="solid" size={10} />
                </span>
                {resolved.total.toLocaleString()}
              </span>
              <span>sequence{resolved.total === 1 ? "" : "s"}</span>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                ·
              </span>
              <span>
                <span className="font-mono font-medium text-teal-800 dark:text-teal-300 tabular-nums">
                  {resolved.stateResolved.toLocaleString()}
                </span>{" "}
                in {activeStateCount} state{activeStateCount === 1 ? "" : "s"}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--surface-subtle)] px-2.5 py-1 font-medium text-[var(--ink-muted)]">
              <StatusDotIcon variant="ring" size={10} />
              <span className="font-mono tabular-nums">0</span>
              <span>sequences in {resolved.label}</span>
            </div>
          )}

          {latestParsed && !isViewingLatest && (
            <button
              type="button"
              onClick={() => onJumpToMonth(latestParsed.y, latestParsed.m)}
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-3 font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Latest: {latestParsed.label}
            </button>
          )}
        </div>
      </div>

      {/* Transparent precision & coverage line */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--border-default)] pt-3 text-xs text-[var(--ink-muted)]">
        <p>
          <span className="font-medium text-[var(--ink-secondary)]">
            {resolved.label}:
          </span>{" "}
          {mode === "month" ? (
            <>
              Month views use{" "}
              <span className="font-medium text-[var(--ink-secondary)]">
                day/month-precision
              </span>{" "}
              GenBank collection dates only.
            </>
          ) : resolved.yearOnlyTotal > 0 ? (
            <>
              Includes{" "}
              <span className="font-mono font-medium text-[var(--ink-secondary)] tabular-nums">
                {resolved.dayMonthTotal.toLocaleString()}
              </span>{" "}
              day/month-precision and{" "}
              <span className="font-mono font-medium text-[var(--ink-secondary)] tabular-nums">
                {resolved.yearOnlyTotal.toLocaleString()}
              </span>{" "}
              year-only records (
              <span className="font-mono tabular-nums">
                {resolved.stateResolvedYearOnly.toLocaleString()}
              </span>{" "}
              state-resolved)
              {mode === "all" && meta.counts.missing_date > 0 && (
                <>
                  ;{" "}
                  <span className="font-mono tabular-nums">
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
              <span className="font-mono font-medium text-[var(--ink-secondary)] tabular-nums">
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
            <span className="font-mono font-medium text-[var(--ink-secondary)] tabular-nums">
              {meta.max_collection_date}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
