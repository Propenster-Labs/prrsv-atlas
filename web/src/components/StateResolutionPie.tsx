"use client";

import { useMemo, useState } from "react";
import { CheckIcon } from "@/components/Icons";
import { useTheme } from "@/components/ThemeProvider";
import { STATE_COORDS } from "@/lib/stateCoords";
import type { ResolvedWindow } from "@/lib/types";

type SliceId = "resolved" | "unresolved";

interface StateResolutionPieProps {
  windowData: ResolvedWindow;
  selectedState: string | null;
  onSelectState: (code: string | null) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function pieSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    "Z",
  ].join(" ");
}

export default function StateResolutionPie({
  windowData,
  selectedState,
  onSelectState,
}: StateResolutionPieProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [hovered, setHovered] = useState<SliceId | null>(null);

  const total = windowData.total;
  const resolved = windowData.stateResolved;
  const unresolved = Math.max(0, total - resolved);

  const resolvedPct = total > 0 ? (resolved / total) * 100 : 0;
  const unresolvedPct = total > 0 ? (unresolved / total) * 100 : 0;
  const activeStatesCount = useMemo(
    () => Object.values(windowData.states).filter((n) => n > 0).length,
    [windowData.states]
  );

  const topStates = useMemo(() => {
    return Object.entries(windowData.states)
      .filter(([, n]) => n > 0)
      .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
      .slice(0, 5);
  }, [windowData.states]);

  const cx = 100;
  const cy = 100;
  const r = 82;
  const resolvedAngle = (resolvedPct / 100) * 360;

  const resolvedFill = isDark ? "#2dd4bf" : "#0f766e";
  const resolvedHoverFill = isDark ? "#5eead4" : "#115e59";
  const unresolvedFill = isDark ? "#475569" : "#94a3b8";
  const unresolvedHoverFill = isDark ? "#64748b" : "#64748b";
  const dividerStroke = isDark ? "#111827" : "#ffffff";

  const resolvedLabelPos = useMemo(() => {
    if (resolvedPct < 14) return null;
    if (resolvedPct >= 99.9) return { x: cx, y: cy };
    return polarToCartesian(cx, cy, r * 0.56, resolvedAngle / 2);
  }, [resolvedPct, resolvedAngle]);

  const unresolvedLabelPos = useMemo(() => {
    if (unresolvedPct < 14) return null;
    if (unresolvedPct >= 99.9) return { x: cx, y: cy };
    return polarToCartesian(
      cx,
      cy,
      r * 0.56,
      resolvedAngle + (360 - resolvedAngle) / 2
    );
  }, [unresolvedPct, resolvedAngle]);

  return (
    <aside
      aria-label="State resolution breakdown"
      className="surface-card flex min-w-0 flex-col justify-between rounded-xl border p-4 sm:p-6 space-y-4"
    >
      {/* Header + focal metric */}
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
            State Resolution
          </h2>
          <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
            n={total.toLocaleString()}
          </span>
        </div>
        <p className="text-xs text-[var(--ink-muted)]">
          <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
            {resolvedPct.toFixed(1)}%
          </span>{" "}
          of records specify a U.S. state
        </p>
      </div>

      {/* Pie chart */}
      <div className="flex flex-col items-center py-1">
        <svg
          viewBox="0 0 200 200"
          role="img"
          aria-label={
            total > 0
              ? `Pie chart: ${resolvedPct.toFixed(1)}% state-resolved (${resolved.toLocaleString()}) and ${unresolvedPct.toFixed(1)}% state-unresolved (${unresolved.toLocaleString()})`
              : "Pie chart: 0 sequences in selected period"
          }
          className="h-[176px] w-[176px] overflow-visible"
        >
          {total === 0 ? (
            <>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={isDark ? "#334155" : "#cbd5e1"}
                strokeWidth={2}
                strokeDasharray="4 4"
              />
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                fontSize="13"
                fontWeight="600"
                fill={isDark ? "#94a3b8" : "#5b697b"}
                className="font-mono"
              >
                0
              </text>
              <text
                x={cx}
                y={cy + 14}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
              >
                sequences
              </text>
            </>
          ) : resolved === total ? (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill={hovered === "resolved" ? resolvedHoverFill : resolvedFill}
              stroke={dividerStroke}
              strokeWidth={1.5}
              className="cursor-pointer transition-colors"
              onMouseEnter={() => setHovered("resolved")}
              onMouseLeave={() => setHovered(null)}
            />
          ) : unresolved === total ? (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill={
                hovered === "unresolved" ? unresolvedHoverFill : unresolvedFill
              }
              stroke={dividerStroke}
              strokeWidth={1.5}
              className="cursor-pointer transition-colors"
              onMouseEnter={() => setHovered("unresolved")}
              onMouseLeave={() => setHovered(null)}
            />
          ) : (
            <>
              <path
                d={pieSlicePath(cx, cy, r, 0, resolvedAngle)}
                fill={
                  hovered === "resolved" ? resolvedHoverFill : resolvedFill
                }
                stroke={dividerStroke}
                strokeWidth={1.75}
                strokeLinejoin="round"
                className="cursor-pointer transition-all duration-150"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  transform:
                    hovered === "resolved" ? "scale(1.03)" : "scale(1)",
                }}
                onMouseEnter={() => setHovered("resolved")}
                onMouseLeave={() => setHovered(null)}
              />
              <path
                d={pieSlicePath(cx, cy, r, resolvedAngle, 360)}
                fill={
                  hovered === "unresolved"
                    ? unresolvedHoverFill
                    : unresolvedFill
                }
                stroke={dividerStroke}
                strokeWidth={1.75}
                strokeLinejoin="round"
                className="cursor-pointer transition-all duration-150"
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  transform:
                    hovered === "unresolved" ? "scale(1.03)" : "scale(1)",
                }}
                onMouseEnter={() => setHovered("unresolved")}
                onMouseLeave={() => setHovered(null)}
              />
            </>
          )}

          {total > 0 && resolvedLabelPos && (
            <text
              x={resolvedLabelPos.x}
              y={resolvedLabelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontWeight="700"
              fill={isDark ? "#042f2e" : "#ffffff"}
              className="pointer-events-none font-mono"
            >
              {resolvedPct.toFixed(1)}%
            </text>
          )}
          {total > 0 && unresolvedLabelPos && (
            <text
              x={unresolvedLabelPos.x}
              y={unresolvedLabelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontWeight="700"
              fill={isDark ? "#f1f5f9" : "#ffffff"}
              className="pointer-events-none font-mono"
            >
              {unresolvedPct.toFixed(1)}%
            </text>
          )}
        </svg>

        <p className="mt-2 min-h-[16px] text-center text-[11px] text-[var(--ink-muted)] tabular-nums">
          {total === 0 ? (
            <span>No GenBank records in {windowData.label}</span>
          ) : hovered === "resolved" ? (
            <span className="font-medium text-[var(--ink-primary)]">
              State-resolved: {resolved.toLocaleString()} ({resolvedPct.toFixed(1)}%)
            </span>
          ) : hovered === "unresolved" ? (
            <span className="font-medium text-[var(--ink-primary)]">
              State-unresolved: {unresolved.toLocaleString()} ({unresolvedPct.toFixed(1)}%)
            </span>
          ) : (
            <span>{windowData.label}</span>
          )}
        </p>
      </div>

      {/* Legend breakdown */}
      <div className="space-y-2 border-t border-[var(--border-default)] pt-4 text-xs">
        <div
          onMouseEnter={() => setHovered("resolved")}
          onMouseLeave={() => setHovered(null)}
          className={`flex items-start justify-between gap-2 rounded-[4px] px-2 py-1.5 transition ${
            hovered === "resolved" ? "bg-[var(--surface-hover)]" : ""
          }`}
        >
          <div className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: resolvedFill }}
            />
            <div>
              <p className="font-medium text-[var(--ink-primary)]">
                State-resolved
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Mapped across {activeStatesCount} state
                {activeStatesCount === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <p className="font-semibold text-[var(--ink-primary)]">
              {resolved.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {resolvedPct.toFixed(1)}%
            </p>
          </div>
        </div>

        <div
          onMouseEnter={() => setHovered("unresolved")}
          onMouseLeave={() => setHovered(null)}
          className={`flex items-start justify-between gap-2 rounded-[4px] px-2 py-1.5 transition ${
            hovered === "unresolved" ? "bg-[var(--surface-hover)]" : ""
          }`}
        >
          <div className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: unresolvedFill }}
            />
            <div>
              <p className="font-medium text-[var(--ink-primary)]">
                State-unresolved
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Tagged &ldquo;USA&rdquo; only in GenBank
              </p>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <p className="font-semibold text-[var(--ink-primary)]">
              {unresolved.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {unresolvedPct.toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* Top states quick-filter list */}
      <div className="space-y-2 border-t border-[var(--border-default)] pt-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
          <span>Top States</span>
          {selectedState && (
            <button
              type="button"
              onClick={() => onSelectState(null)}
              className="font-medium normal-case text-teal-800 hover:underline dark:text-teal-300 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {topStates.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">
            No state-resolved sequences in this window.
          </p>
        ) : (
          <ul className="space-y-1">
            {topStates.map(([code, count]) => {
              const isSel = selectedState === code;
              const share = resolved > 0 ? (count / resolved) * 100 : 0;
              return (
                <li key={code}>
                  <button
                    type="button"
                    onClick={() => onSelectState(isSel ? null : code)}
                    aria-pressed={isSel}
                    className={`flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-xs transition cursor-pointer ${
                      isSel
                        ? "bg-teal-700/12 font-medium text-teal-950 dark:bg-teal-400/15 dark:text-teal-100"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {isSel && (
                        <CheckIcon
                          size={12}
                          className="shrink-0 text-teal-700 dark:text-teal-300"
                        />
                      )}
                      <span className="truncate">
                        {STATE_COORDS[code]?.name ?? code}{" "}
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          ({code})
                        </span>
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono tabular-nums">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {count.toLocaleString()}
                      </span>{" "}
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        {share.toFixed(0)}%
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="border-t border-[var(--border-default)] pt-3 text-[11px] leading-relaxed text-[var(--ink-muted)]">
        State-unresolved records omit a state in GenBank&apos;s{" "}
        <code className="font-mono">geo_loc_name</code> field but remain
        included in the national lineage chart below.
      </p>
    </aside>
  );
}
