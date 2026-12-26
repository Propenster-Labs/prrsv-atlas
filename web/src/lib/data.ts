import type {
  AggregateBucket,
  AtlasMeta,
  CountMap,
  DateMode,
  LineageByScope,
  LineageDatum,
  MonthsFile,
  ResolvedWindow,
  VariantSystem,
  YearsFile,
} from "./types";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${path} (${res.status})`);
  }
  return (await res.json()) as T;
}

export const getAtlasMeta = (signal?: AbortSignal) =>
  fetchJson<AtlasMeta>("/data/meta.json", signal);

export const getAtlasMonths = (signal?: AbortSignal) =>
  fetchJson<MonthsFile>("/data/months.json", signal);

export const getAtlasYears = (signal?: AbortSignal) =>
  fetchJson<YearsFile>("/data/years.json", signal);

export function formatMonthKey(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function formatMonthLabel(year: number, month: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

export function formatMonthShort(ym: string): string {
  const [yStr, mStr] = ym.split("-");
  const m = Number(mStr);
  if (!yStr || Number.isNaN(m) || m < 1 || m > 12) return ym;
  return `${MONTH_SHORT[m - 1]} ${yStr}`;
}

function mergeCountMap(target: CountMap, source: CountMap): void {
  for (const [key, val] of Object.entries(source)) {
    target[key] = (target[key] ?? 0) + val;
  }
}

function mergeLineageByScope(target: LineageByScope, source: LineageByScope): void {
  for (const [scope, counts] of Object.entries(source)) {
    if (!target[scope]) target[scope] = {};
    mergeCountMap(target[scope], counts);
  }
}

function accumulateBucket(
  acc: ResolvedWindow,
  bucket: AggregateBucket | null | undefined,
  kind: "day_month" | "year_only"
): void {
  if (!bucket) return;
  acc.total += bucket.total;
  if (kind === "day_month") {
    acc.dayMonthTotal += bucket.total;
  } else {
    acc.yearOnlyTotal += bucket.total;
    acc.stateResolvedYearOnly += bucket.state_resolved;
  }
  acc.usTotal += bucket.us_total;
  acc.stateResolved += bucket.state_resolved;
  acc.usNoState += bucket.us_no_state;
  acc.countryUnknown += bucket.country_unknown;
  acc.nonUs += bucket.non_us;
  mergeCountMap(acc.states, bucket.states);
  mergeLineageByScope(acc.nextclade, bucket.nextclade);
  mergeLineageByScope(acc.prrs_loom, bucket.prrs_loom);
}

function emptyWindow(label: string, subtitle: string): ResolvedWindow {
  return {
    label,
    subtitle,
    total: 0,
    dayMonthTotal: 0,
    yearOnlyTotal: 0,
    usTotal: 0,
    stateResolved: 0,
    stateResolvedYearOnly: 0,
    usNoState: 0,
    countryUnknown: 0,
    nonUs: 0,
    states: {},
    nextclade: {},
    prrs_loom: {},
  };
}

export function resolveWindow(args: {
  mode: DateMode;
  year: number;
  month: number;
  months: MonthsFile;
  years: YearsFile;
  maxDateLabel: string | null;
}): ResolvedWindow {
  const { mode, year, month, months, years, maxDateLabel } = args;

  if (mode === "all") {
    const acc = emptyWindow(
      "All-Time (2000–present)",
      maxDateLabel
        ? `Collection dates 2000-01-01 through ${maxDateLabel}`
        : "Collection dates from 2000-01-01 onward"
    );
    for (const entry of Object.values(years)) {
      accumulateBucket(acc, entry.day_month, "day_month");
      accumulateBucket(acc, entry.year_only, "year_only");
    }
    return acc;
  }

  if (mode === "year") {
    const entry = years[String(year)];
    const acc = emptyWindow(
      `Full Year ${year}`,
      `January–December ${year}`
    );
    if (entry) {
      accumulateBucket(acc, entry.day_month, "day_month");
      accumulateBucket(acc, entry.year_only, "year_only");
    }
    return acc;
  }

  const key = formatMonthKey(year, month);
  const bucket = months[key];
  const acc = emptyWindow(
    formatMonthLabel(year, month),
    `Day/month-precision collection dates in ${formatMonthLabel(year, month)}`
  );
  accumulateBucket(acc, bucket, "day_month");
  return acc;
}

export function getLineageSeries(
  win: ResolvedWindow,
  system: VariantSystem,
  stateCode: string | null
): { items: LineageDatum[]; total: number } {
  const scope = stateCode ?? "_ALL";
  const byScope = system === "nextclade" ? win.nextclade : win.prrs_loom;
  const counts = byScope[scope];
  if (!counts) return { items: [], total: 0 };

  const entries = Object.entries(counts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const items: LineageDatum[] = entries.map(([lineage, count]) => ({
    lineage,
    count,
    share: total > 0 ? (count / total) * 100 : 0,
  }));
  return { items, total };
}

export function getTopLineageForState(
  win: ResolvedWindow,
  system: VariantSystem,
  stateCode: string
): { lineage: string | null; count: number; share: number } {
  const { items } = getLineageSeries(win, system, stateCode);
  if (items.length === 0) return { lineage: null, count: 0, share: 0 };
  return {
    lineage: items[0].lineage,
    count: items[0].count,
    share: items[0].share,
  };
}
