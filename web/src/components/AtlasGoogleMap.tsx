"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon, ResetIcon } from "@/components/Icons";
import { useTheme } from "@/components/ThemeProvider";
import { getTopLineageForState } from "@/lib/data";
import { STATE_COORDS } from "@/lib/stateCoords";
import type { AtlasStateInfo, ResolvedWindow, VariantSystem } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any;
    gm_authFailure?: () => void;
  }
}

/** Keep Google Maps' native default cartography in light mode (real blue water,
 *  natural terrain/parks, crisp borders and state labels). */
const LIGHT_MAP_STYLES: Array<Record<string, unknown>> = [];

const DARK_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#1d2c4d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8ec3b9" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1a3646" }] },
  {
    featureType: "administrative.country",
    elementType: "geometry.stroke",
    stylers: [{ color: "#4b6878" }],
  },
  {
    featureType: "administrative.province",
    elementType: "geometry.stroke",
    stylers: [{ color: "#4b6878" }],
  },
  {
    featureType: "landscape.natural",
    elementType: "geometry",
    stylers: [{ color: "#023e58" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry.fill",
    stylers: [{ color: "#023e58" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0e1626" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#4e6d70" }],
  },
];

const CONUS_BOUNDS = {
  north: 49.4,
  south: 24.4,
  east: -66.8,
  west: -124.8,
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Crisp, minimal bottom-right sequence count micro-tag (no alarm rings). */
function buildCountBadgeIcon(opts: {
  count: number;
  isSelected: boolean;
  isHovered: boolean;
  isDark: boolean;
}): { url: string; width: number; height: number } {
  const { count, isSelected, isHovered, isDark } = opts;
  const label = count.toLocaleString();
  const fontSize = 10;
  const charW = 6.0;
  const padX = 5;
  const width = Math.max(20, Math.ceil(label.length * charW + padX * 2));
  const height = 16;

  let fill = isDark ? "#0f172a" : "#ffffff";
  let fillOpacity = isDark ? "0.90" : "0.92";
  let stroke = isDark ? "#64748b" : "#94a3b8";
  let strokeWidth = 0.85;
  let textColor = isDark ? "#f1f5f9" : "#0f172a";

  if (isSelected) {
    fill = isDark ? "#f1f5f9" : "#0f172a";
    fillOpacity = "0.96";
    stroke = isDark ? "#0f172a" : "#ffffff";
    strokeWidth = 1.25;
    textColor = isDark ? "#0f172a" : "#ffffff";
  } else if (isHovered) {
    fill = isDark ? "#1e293b" : "#f0fdfa";
    fillOpacity = "0.96";
    stroke = isDark ? "#5eead4" : "#0f766e";
    strokeWidth = 1.2;
    textColor = isDark ? "#ccfbf1" : "#134e4a";
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="4" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`,
    `<text x="${width / 2}" y="${height / 2 + 0.5}" text-anchor="middle" dominant-baseline="central" fill="${textColor}" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${fontSize}" font-weight="700">${escapeXml(label)}</text>`,
    `</svg>`,
  ].join("");

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    width,
    height,
  };
}

let mapsScriptPromise: Promise<any> | null = null;

function loadGoogleMaps(apiKey: string): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser only"));
  }
  if (window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }
  if (mapsScriptPromise) return mapsScriptPromise;

  mapsScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        mapsScriptPromise = null;
        reject(new Error("Google Maps loaded without google.maps namespace"));
      }
    };
    script.onerror = () => {
      mapsScriptPromise = null;
      reject(new Error("Failed to load Google Maps JavaScript API"));
    };
    document.head.appendChild(script);
  });

  return mapsScriptPromise;
}

interface AtlasGoogleMapProps {
  windowData: ResolvedWindow;
  system: VariantSystem;
  selectedState: string | null;
  onSelectState: (code: string | null) => void;
}

export default function AtlasGoogleMap({
  windowData,
  system,
  selectedState,
  onSelectState,
}: AtlasGoogleMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const geoLoadedRef = useRef(false);
  const onSelectRef = useRef(onSelectState);
  const selectedRef = useRef(selectedState);
  onSelectRef.current = onSelectState;
  selectedRef.current = selectedState;

  const [status, setStatus] = useState<"idle" | "ready" | "error">(
    apiKey ? "idle" : "error"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(
    apiKey ? null : "missing_key"
  );
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  const maxStateCount = useMemo(
    () => Math.max(1, ...Object.values(windowData.states)),
    [windowData.states]
  );

  const activeStateInfo = useMemo((): AtlasStateInfo | null => {
    const code = hoveredCode ?? selectedState;
    if (!code) return null;
    const count = windowData.states[code] ?? 0;
    const top =
      count > 0
        ? getTopLineageForState(windowData, system, code)
        : { lineage: null, count: 0, share: 0 };
    return {
      code,
      name: STATE_COORDS[code]?.name ?? code,
      count,
      topLineage: top.lineage,
      topLineageCount: top.count,
      topLineageShare: top.share,
    };
  }, [hoveredCode, selectedState, windowData, system]);

  const activeStatesCount = useMemo(
    () => Object.values(windowData.states).filter((n) => n > 0).length,
    [windowData.states]
  );

  const styleStateRef = useRef({
    states: windowData.states,
    maxStateCount,
    selectedState,
    hoveredCode,
    isDark,
  });
  styleStateRef.current = {
    states: windowData.states,
    maxStateCount,
    selectedState,
    hoveredCode,
    isDark,
  };

  useEffect(() => {
    if (!apiKey || !containerRef.current) return;
    let cancelled = false;

    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (!cancelled) {
        setStatus("error");
        setErrorMsg(
          "Google Maps rejected the API key. Verify that Maps JavaScript API is enabled and referrer restrictions allow this origin."
        );
      }
    };

    loadGoogleMaps(apiKey)
      .then((maps) => {
        if (cancelled || !containerRef.current) return;
        if (!mapRef.current) {
          const map = new maps.Map(containerRef.current, {
            center: { lat: 39.2, lng: -95.8 },
            zoom: 4,
            minZoom: 3,
            maxZoom: 9,
            mapTypeId: "terrain",
            disableDefaultUI: false,
            mapTypeControl: true,
            mapTypeControlOptions: {
              mapTypeIds: ["terrain", "roadmap"],
            },
            streetViewControl: false,
            fullscreenControl: true,
            gestureHandling: "cooperative",
            styles: isDark ? DARK_MAP_STYLES : LIGHT_MAP_STYLES,
          });
          map.fitBounds(CONUS_BOUNDS, { top: 18, right: 18, bottom: 18, left: 18 });
          mapRef.current = map;

          map.data.addListener("click", (event: any) => {
            const code = event.feature?.getProperty("code");
            if (typeof code === "string") {
              onSelectRef.current(selectedRef.current === code ? null : code);
            }
          });
          map.data.addListener("mouseover", (event: any) => {
            const code = event.feature?.getProperty("code");
            if (typeof code === "string") {
              setHoveredCode(code);
            }
          });
          map.data.addListener("mouseout", () => {
            setHoveredCode(null);
          });
        }
        setStatus("ready");
        setErrorMsg(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(String(err instanceof Error ? err.message : err));
        }
      });

    return () => {
      cancelled = true;
      window.gm_authFailure = prevAuthFailure;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    if (status !== "ready" || !mapRef.current || geoLoadedRef.current) return;
    const ctrl = new AbortController();
    fetch("/data/us-states.geojson", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((geojson) => {
        if (!geojson || ctrl.signal.aborted || !mapRef.current || geoLoadedRef.current) {
          return;
        }
        mapRef.current.data.addGeoJson(geojson);
        geoLoadedRef.current = true;
        applyDataStyle();
      })
      .catch(() => {
        // Map still works cleanly with bottom-right state markers if GeoJSON fails
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        styles: isDark ? DARK_MAP_STYLES : LIGHT_MAP_STYLES,
      });
    }
  }, [isDark]);

  const applyDataStyle = () => {
    if (!mapRef.current?.data) return;
    const {
      states,
      maxStateCount: maxN,
      selectedState: sel,
      hoveredCode: hov,
      isDark: dark,
    } = styleStateRef.current;

    mapRef.current.data.setStyle((feature: any) => {
      const code = String(feature.getProperty("code") ?? "");
      const count = states[code] ?? 0;
      const isSelected = sel === code;
      const isHovered = hov === code;
      const intensity = count > 0 ? Math.sqrt(count / maxN) : 0;

      if (isSelected) {
        return {
          fillColor: dark ? "#2dd4bf" : "#0f766e",
          fillOpacity: count > 0 ? 0.24 : 0.14,
          strokeColor: dark ? "#f8fafc" : "#0f172a",
          strokeOpacity: 0.92,
          strokeWeight: 2.1,
          zIndex: 30,
          cursor: "pointer",
        };
      }

      if (isHovered) {
        return {
          fillColor: dark ? "#2dd4bf" : "#0f766e",
          fillOpacity: count > 0 ? 0.18 + intensity * 0.12 : 0.08,
          strokeColor: dark ? "#5eead4" : "#115e59",
          strokeOpacity: 0.78,
          strokeWeight: 1.5,
          zIndex: 20,
          cursor: "pointer",
        };
      }

      if (count > 0) {
        return {
          fillColor: dark ? "#2dd4bf" : "#0f766e",
          fillOpacity: 0.05 + intensity * 0.16,
          strokeColor: dark ? "#5eead4" : "#0f766e",
          strokeOpacity: 0.34,
          strokeWeight: 0.85,
          zIndex: 10,
          cursor: "pointer",
        };
      }

      return {
        fillColor: dark ? "#94a3b8" : "#64748b",
        fillOpacity: 0,
        strokeColor: dark ? "#475569" : "#475569",
        strokeOpacity: dark ? 0.22 : 0.14,
        strokeWeight: 0.65,
        zIndex: 1,
        cursor: "pointer",
      };
    });
  };

  useEffect(() => {
    if (status !== "ready" || !mapRef.current) return;
    applyDataStyle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowData.states, maxStateCount, selectedState, hoveredCode, isDark, status]);

  useEffect(() => {
    if (status !== "ready" || !mapRef.current || !window.google?.maps) return;
    const maps = window.google.maps;

    for (const m of markersRef.current) {
      m.setMap(null);
    }
    markersRef.current = [];

    for (const [code, count] of Object.entries(windowData.states)) {
      if (count <= 0) continue;
      const geo = STATE_COORDS[code];
      if (!geo) continue;

      const isSelected = selectedState === code;
      const isHovered = hoveredCode === code;

      const badge = buildCountBadgeIcon({
        count,
        isSelected,
        isHovered,
        isDark,
      });

      const marker = new maps.Marker({
        position: { lat: geo.labelLat, lng: geo.labelLng },
        map: mapRef.current,
        title: `${geo.name}: ${count.toLocaleString()} sequence${count === 1 ? "" : "s"}`,
        zIndex: isSelected ? 300 : isHovered ? 200 : 100,
        icon: {
          url: badge.url,
          scaledSize: new maps.Size(badge.width, badge.height),
          anchor: new maps.Point(badge.width / 2, badge.height / 2),
        },
      });

      marker.addListener("click", () => {
        onSelectRef.current(selectedRef.current === code ? null : code);
      });
      marker.addListener("mouseover", () => setHoveredCode(code));
      marker.addListener("mouseout", () =>
        setHoveredCode((cur) => (cur === code ? null : cur))
      );

      markersRef.current.push(marker);
    }

    return () => {
      for (const m of markersRef.current) {
        m.setMap(null);
      }
      markersRef.current = [];
    };
  }, [windowData.states, selectedState, hoveredCode, isDark, status]);

  const handleResetView = () => {
    if (mapRef.current) {
      mapRef.current.fitBounds(CONUS_BOUNDS, {
        top: 18,
        right: 18,
        bottom: 18,
        left: 18,
      });
    }
  };

  if (!apiKey || status === "error") {
    const isMissing = !apiKey || errorMsg === "missing_key";
    return (
      <section className="surface-card min-w-0 rounded-xl border p-4 sm:p-6 space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
            {isMissing
              ? "Google Maps API key not configured"
              : "Google Maps could not initialize"}
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isMissing
              ? "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to .env (or your hosting environment variables) and rebuild."
              : errorMsg}
          </p>
        </div>
        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)] p-3 font-mono text-xs text-[var(--ink-primary)]">
          {`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=YOUR_API_KEY`}
        </pre>
      </section>
    );
  }

  return (
    <section
      aria-label="U.S. PRRSV sequence map"
      className="surface-card flex min-w-0 flex-col rounded-xl border p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
            U.S. Sequence Distribution
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            <span className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
              {windowData.stateResolved.toLocaleString()}
            </span>{" "}
            state-resolved sequence{windowData.stateResolved === 1 ? "" : "s"}{" "}
            across{" "}
            <span className="font-mono font-medium text-[var(--ink-primary)] tabular-nums">
              {activeStatesCount}
            </span>{" "}
            state{activeStatesCount === 1 ? "" : "s"}
            {windowData.usNoState > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="font-mono tabular-nums">
                  {windowData.usNoState.toLocaleString()}
                </span>{" "}
                U.S. (state unspecified)
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          {selectedState && (
            <button
              type="button"
              onClick={() => onSelectState(null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-700/30 bg-teal-700/10 px-2.5 font-medium text-teal-900 transition hover:bg-teal-700/15 dark:border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-200 cursor-pointer"
            >
              <span>{STATE_COORDS[selectedState]?.name ?? selectedState}</span>
              <CloseIcon size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <ResetIcon size={13} className="text-[var(--ink-muted)]" />
            <span>Reset view</span>
          </button>
        </div>
      </div>

      {/* Map canvas (concentric 8px inner radius inside 12px outer card) */}
      <div className="relative flex-1 overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--surface-subtle)]">
        <div
          ref={containerRef}
          className="h-[380px] w-full sm:h-[520px] lg:h-full lg:min-h-[540px]"
        />

        {status === "idle" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[var(--surface-card)]/85 text-xs text-[var(--ink-muted)]">
            Loading Google Map…
          </div>
        )}

        {status === "ready" && windowData.stateResolved === 0 && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)]/95 px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] shadow-sm backdrop-blur-xs">
            No U.S. state-resolved GenBank sequences for {windowData.label}
          </div>
        )}

        {activeStateInfo && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:right-auto sm:min-w-[260px] rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)]/95 px-3.5 py-2.5 text-xs shadow-sm backdrop-blur-xs">
            <div className="flex items-center justify-between gap-4">
              <span className="font-semibold text-[var(--ink-primary)]">
                {activeStateInfo.name}{" "}
                <span className="font-mono font-normal text-[var(--ink-muted)]">
                  ({activeStateInfo.code})
                </span>
              </span>
              <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                {activeStateInfo.count.toLocaleString()} seq
              </span>
            </div>
            {activeStateInfo.count > 0 ? (
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[var(--ink-secondary)]">
                <span>
                  Share of mapped:{" "}
                  <strong className="font-mono text-[var(--ink-primary)] tabular-nums">
                    {windowData.stateResolved > 0
                      ? (
                          (activeStateInfo.count / windowData.stateResolved) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %
                  </strong>
                </span>
                {activeStateInfo.topLineage && (
                  <span>
                    Top {system === "nextclade" ? "lineage" : "variant"}:{" "}
                    <strong className="font-mono text-[var(--ink-primary)]">
                      {activeStateInfo.topLineage}
                    </strong>{" "}
                    <span className="font-mono text-[var(--ink-muted)] tabular-nums">
                      ({activeStateInfo.topLineageShare.toFixed(0)}%)
                    </span>
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-1 text-[var(--ink-muted)]">
                0 NCBI sequences recorded in {windowData.label}.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer note & density scale */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <p>
          Bottom-right state counts reflect GenBank records with a U.S. state.
          Click any state to filter the lineage chart below.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <span>Lower</span>
          <span
            aria-hidden="true"
            className="inline-block h-2 w-16 rounded-[3px] border border-[var(--border-default)]"
            style={{
              background: isDark
                ? "linear-gradient(90deg, rgba(45,212,191,0.10), rgba(45,212,191,0.45))"
                : "linear-gradient(90deg, rgba(15,118,110,0.08), rgba(15,118,110,0.36))",
            }}
          />
          <span>Higher</span>
        </div>
      </div>
    </section>
  );
}
