"use client";

import { useEffect, useMemo, useState } from "react";
import { CloseIcon, StatusDotIcon } from "@/components/Icons";
import { getLineageSeries } from "@/lib/data";
import { STATE_COORDS } from "@/lib/stateCoords";
import type {
  AtlasMeta,
  LineageDatum,
  ResolvedWindow,
  VariantSystem,
} from "@/lib/types";

const TOP_PRRS_LOOM_DEFAULT = 20;

function isUnassigned(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower === "unassigned" ||
    lower === "undetermined" ||
    lower.includes("type 1")
  );
}

interface LineageBarChartProps {
  windowData: ResolvedWindow;
  meta: AtlasMeta;
  system: VariantSystem;
  selectedState: string | null;
  onSystemChange: (system: VariantSystem) => void;
  onClearState: () => void;
  onJumpToLatest: () => void;
}

export default function LineageBarChart({
  windowData,
  meta,
  system,
  selectedState,
  onSystemChange,
  onClearState,
  onJumpToLatest,
}: LineageBarChartProps) {
  const [showAllVariants, setShowAllVariants] = useState(false);
  const [hovered, setHovered] = useState<LineageDatum | null>(null);

  useEffect(() => {
    setHovered(null);
  }, [windowData, system, selectedState]);

  const { items, total } = useMemo(
    () => getLineageSeries(windowData, system, selectedState),
    [windowData, system, selectedState]
  );

  const visibleLimit =
    system === "prrs_loom" && !showAllVariants
      ? TOP_PRRS_LOOM_DEFAULT
      : items.length;
  const visibleItems = items.slice(0, visibleLimit);
  const hiddenCount = Math.max(0, items.length - visibleItems.length);
  const hiddenSeqSum = useMemo(
    () => items.slice(visibleLimit).reduce((s, d) => s + d.count, 0),
    [items, visibleLimit]
  );

  const maxCount = useMemo(
    () => Math.max(1, ...visibleItems.map((d) => d.count)),
    [visibleItems]
  );

  const stateName = selectedState
    ? STATE_COORDS[selectedState]?.name ?? selectedState
    : null;

  const systemLabel =
    system === "nextclade" ? "Nextclade lineages" : "PRRS-Loom variants";

  const topItem = items[0] ?? null;

  return (
    <section
      aria-label="PRRSV lineage distribution chart"
      className="surface-card rounded-xl border p-4 sm:p-6 space-y-4"
    >
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              {system === "nextclade"
                ? "PRRSV-2 Lineages"
                : "PRRS-Loom Variants"}
            </h2>
            {stateName ? (
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-teal-700/10 px-2 py-0.5 text-xs font-medium text-teal-900 dark:bg-teal-400/15 dark:text-teal-200">
                <StatusDotIcon variant="solid" size={8} />
                <span>
                  {stateName} ({selectedState})
                </span>
                <button
                  type="button"
                  onClick={onClearState}
                  aria-label="Clear state filter"
                  className="ml-0.5 inline-flex items-center text-teal-800/80 hover:text-teal-950 dark:text-teal-200/80 dark:hover:text-white cursor-pointer"
                >
                  <CloseIcon size={12} />
                </button>
              </span>
            ) : (
              <span className="inline-flex items-center rounded-[4px] bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                All U.S. records
              </span>
            )}
          </div>

          <p className="text-xs text-[var(--ink-muted)]">
            <span className="font-medium text-[var(--ink-secondary)]">
              {windowData.label}
            </span>{" "}
            ·{" "}
            <span className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
              {total.toLocaleString()}
            </span>{" "}
            sequence{total === 1 ? "" : "s"} across{" "}
            <span className="font-mono tabular-nums">{items.length}</span>{" "}
            {system === "nextclade"
              ? items.length === 1
                ? "lineage"
                : "lineages"
              : items.length === 1
                ? "variant"
                : "variants"}
            {!selectedState && total > 0 && (
              <>
                {" "}
                (
                <span className="font-mono tabular-nums">
                  {windowData.stateResolved.toLocaleString()}
                </span>{" "}
                state-resolved
                {windowData.usNoState > 0 && (
                  <>
                    ,{" "}
                    <span className="font-mono tabular-nums">
                      {windowData.usNoState.toLocaleString()}
                    </span>{" "}
                    state unspecified
                  </>
                )}
                )
              </>
            )}
          </p>
        </div>

        {/* Concentric segmented classifier toggle: 8px outer, 4px pad, 4px inner */}
        <div
          role="group"
          aria-label="Classification system"
          className="inline-flex h-8 w-fit self-start items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] p-1 text-xs shrink-0"
        >
          <button
            type="button"
            onClick={() => onSystemChange("nextclade")}
            className={`h-6 rounded-[4px] px-2.5 font-medium transition cursor-pointer ${
              system === "nextclade"
                ? "bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Nextclade
          </button>
          <button
            type="button"
            onClick={() => onSystemChange("prrs_loom")}
            className={`h-6 rounded-[4px] px-2.5 font-medium transition cursor-pointer ${
              system === "prrs_loom"
                ? "bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            }`}
          >
            PRRS-Loom
          </button>
        </div>
      </div>

      {/* Empty state */}
      {total === 0 ? (
        <div className="border-t border-[var(--border-default)] py-10 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            0 sequences in {windowData.label}
            {stateName ? ` for ${stateName}` : ""}
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
            {stateName
              ? `No GenBank sequences from ${stateName} were recorded during ${windowData.label}. Clear the state filter to inspect all records for this period.`
              : `No NCBI GenBank sequences are available for ${windowData.label} yet. Public GenBank submissions typically lag sample collection by several months; the latest U.S. collection date currently on GenBank is ${meta.max_collection_date ?? "unknown"}.`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {stateName && (
              <button
                type="button"
                onClick={onClearState}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Show all records
              </button>
            )}
            {!stateName && meta.latest_month && (
              <button
                type="button"
                onClick={onJumpToLatest}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Jump to latest month ({meta.latest_month})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Hairline-divided readout strip (no nested bordered box) */}
          <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 border-y border-[var(--border-default)] py-2 text-xs">
            {hovered ? (
              <>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">
                    {hovered.lineage}
                  </span>
                  <span className="text-[var(--ink-secondary)]">
                    <strong className="font-mono text-[var(--ink-primary)] tabular-nums">
                      {hovered.count.toLocaleString()}
                    </strong>{" "}
                    sequence{hovered.count === 1 ? "" : "s"}
                  </span>
                  <span aria-hidden="true" className="text-[var(--border-strong)]">
                    ·
                  </span>
                  <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                    {hovered.share.toFixed(1)}%
                  </span>
                  <span className="text-[var(--ink-muted)] tabular-nums">
                    of {total.toLocaleString()}
                  </span>
                </div>
                {isUnassigned(hovered.lineage) && (
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {hovered.lineage.toLowerCase().includes("type 1")
                      ? "Classified as PRRSV-1 by PRRS-Loom"
                      : "No lineage call (includes PRRSV-1 or unclassifiable ORF5)"}
                  </span>
                )}
              </>
            ) : (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[var(--ink-muted)]">
                <span>
                  {topItem ? (
                    <>
                      Leading {system === "nextclade" ? "lineage" : "variant"}:{" "}
                      <span className="font-mono font-semibold text-[var(--ink-primary)]">
                        {topItem.lineage}
                      </span>{" "}
                      (
                      <span className="font-mono text-teal-800 dark:text-teal-300 tabular-nums">
                        {topItem.share.toFixed(1)}%
                      </span>
                      )
                    </>
                  ) : (
                    `Inspecting ${systemLabel}`
                  )}
                </span>
                <span className="hidden sm:inline">
                  Hover any bar for exact count and share
                </span>
              </div>
            )}
          </div>

          {/* Ranked horizontal bar chart */}
          <div
            role="list"
            aria-label={`${systemLabel} bar chart`}
            className="space-y-1"
          >
            {visibleItems.map((d) => {
              const pctOfMax = Math.max(
                d.count > 0 ? 1.2 : 0,
                (d.count / maxCount) * 100
              );
              const muted = isUnassigned(d.lineage);
              const isActive = hovered?.lineage === d.lineage;

              return (
                <div
                  key={d.lineage}
                  role="listitem"
                  onMouseEnter={() => setHovered(d)}
                  onMouseLeave={() =>
                    setHovered((cur) =>
                      cur?.lineage === d.lineage ? null : cur
                    )
                  }
                  onFocus={() => setHovered(d)}
                  onBlur={() => setHovered(null)}
                  tabIndex={0}
                  className={`group grid grid-cols-[74px_minmax(0,1fr)_86px] sm:grid-cols-[minmax(120px,180px)_minmax(0,1fr)_104px] items-center gap-2.5 sm:gap-3 rounded-[4px] px-1.5 sm:px-2 py-1.5 transition outline-none focus-visible:ring-2 focus-visible:ring-teal-700/50 ${
                    isActive
                      ? "bg-[var(--surface-hover)]"
                      : "hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <span
                    title={d.lineage}
                    className={`truncate font-mono text-xs ${
                      muted
                        ? "italic text-[var(--ink-muted)]"
                        : "font-medium text-[var(--ink-primary)]"
                    }`}
                  >
                    {d.lineage}
                  </span>

                  <div className="h-4 w-full overflow-hidden rounded-[3px] bg-[var(--surface-subtle)]">
                    <div
                      className={`h-full rounded-[3px] transition-all duration-300 ${
                        muted
                          ? "bg-slate-400/80 dark:bg-slate-500/80"
                          : isActive
                            ? "bg-teal-600 dark:bg-teal-300"
                            : "bg-teal-700/85 dark:bg-teal-400/80"
                      }`}
                      style={{ width: `${pctOfMax}%` }}
                    />
                  </div>

                  <div className="flex items-baseline justify-end gap-1.5 font-mono text-xs tabular-nums">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {d.count.toLocaleString()}
                    </span>
                    <span className="w-[40px] sm:w-[44px] text-right text-[11px] text-[var(--ink-muted)]">
                      {d.share.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Expand / collapse for long PRRS-Loom tails */}
          {system === "prrs_loom" && items.length > TOP_PRRS_LOOM_DEFAULT && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3 text-xs">
              <span className="text-[var(--ink-muted)] tabular-nums">
                {hiddenCount > 0 ? (
                  <>
                    Showing top {visibleItems.length} of {items.length} variants
                    ({hiddenCount} remaining · {hiddenSeqSum.toLocaleString()}{" "}
                    sequences)
                  </>
                ) : (
                  <>Showing all {items.length} variants</>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowAllVariants((v) => !v)}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-3 font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                {showAllVariants
                  ? `Show top ${TOP_PRRS_LOOM_DEFAULT}`
                  : `Show all ${items.length} variants`}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
