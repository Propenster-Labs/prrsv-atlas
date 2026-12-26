export type VariantSystem = "nextclade" | "prrs_loom";

export type DateMode = "all" | "year" | "month";

export interface AtlasCountsSummary {
  db_total: number;
  pre_start: number;
  missing_date: number;
  dated_total: number;
  dated_day_month: number;
  dated_year_only: number;
  state_resolved_total: number;
  state_resolved_day_month: number;
  state_resolved_year_only: number;
  active_states: number;
  active_months: number;
  nextclade_lineages: number;
  prrs_loom_variants: number;
}

export interface AtlasMeta {
  generated_at: string;
  source: string;
  start_date: string;
  min_collection_date: string | null;
  max_collection_date: string | null;
  earliest_month: string | null;
  latest_month: string | null;
  counts: AtlasCountsSummary;
  precision_counts: Record<string, number>;
  country_breakdown: Array<{ country: string; count: number }>;
  active_states: string[];
  available_years: number[];
  classifiers: {
    nextclade_dataset: string | null;
    prrs_loom_version: string | null;
  };
}

export type CountMap = Record<string, number>;
export type LineageByScope = Record<string, CountMap>;

export interface AggregateBucket {
  total: number;
  us_total: number;
  state_resolved: number;
  us_no_state: number;
  country_unknown: number;
  non_us: number;
  states: CountMap;
  nextclade: LineageByScope;
  prrs_loom: LineageByScope;
}

export type MonthsFile = Record<string, AggregateBucket>;

export interface YearEntry {
  day_month: AggregateBucket | null;
  year_only: AggregateBucket | null;
}

export type YearsFile = Record<string, YearEntry>;

export interface ResolvedWindow {
  label: string;
  subtitle: string;
  total: number;
  dayMonthTotal: number;
  yearOnlyTotal: number;
  usTotal: number;
  stateResolved: number;
  stateResolvedYearOnly: number;
  usNoState: number;
  countryUnknown: number;
  nonUs: number;
  states: CountMap;
  nextclade: LineageByScope;
  prrs_loom: LineageByScope;
}

export interface LineageDatum {
  lineage: string;
  count: number;
  share: number; // 0..100
}

export interface AtlasStateInfo {
  code: string;
  name: string;
  count: number;
  topLineage: string | null;
  topLineageCount: number;
  topLineageShare: number; // 0..100
}
