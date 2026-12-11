"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MapPin } from "lucide-react";
import type { AnalyticsPoint } from "@/components/analytics-dashboard";

export function GeoHeatmap({ points, locatedCount, missingCount }: { points: AnalyticsPoint[]; locatedCount: number; missingCount: number }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | null = null;
    if (!mapElement.current || !points.length) return;

    async function initialize() {
      try {
        const L = await import("leaflet");
        if (disposed || !mapElement.current) return;
        map = L.map(mapElement.current, { zoomControl: true, scrollWheelZoom: true, keyboard: true, preferCanvas: true });
        const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        layer.on("tileerror", () => { if (!disposed) setTileError(true); });
        const bounds: [number, number][] = [];
        for (const point of points) {
          bounds.push([point.latitude, point.longitude]);
          const radius = Math.min(46, 12 + Math.sqrt(point.count) * 8);
          L.circleMarker([point.latitude, point.longitude], {
            radius,
            color: "#00668c",
            weight: 1,
            opacity: 0.55,
            fillColor: "#43b7c5",
            fillOpacity: 0.4,
          }).bindTooltip(`${point.count.toLocaleString()} reports in this approximate coordinate cell`, { direction: "top", opacity: 0.95 }).addTo(map);
        }
        if (bounds.length === 1) map.setView(bounds[0], 11);
        else map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
        if (!disposed) { setMapError(""); setMapReady(true); }
      } catch {
        if (!disposed) setMapError("The map could not be initialized in this browser. Coordinate totals are still available.");
      }
    }
    void initialize();
    return () => { disposed = true; map?.remove(); };
  }, [points]);

  return <section className="app-surface min-w-0 overflow-hidden">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e7ecec] px-5 py-4 sm:px-6"><div><p className="eyebrow eyebrow-muted"><MapPin className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Geographic concentration</p><h2 className="mt-1 text-base font-semibold text-[#17394b]">Coordinate heatmap</h2></div><div className="text-right"><p className="text-lg font-semibold tabular-nums text-[#17394b]">{locatedCount.toLocaleString()} <span className="text-xs font-normal text-[#718993]">mapped</span></p><p className="text-xs text-[#91a0a6]">{points.length.toLocaleString()} approximate cells</p></div></header>
    {points.length ? <div className="relative"><div ref={mapElement} className="h-[370px] w-full bg-[#e8eceb] sm:h-[430px]" role="application" aria-label="Interactive heatmap of aggregated report coordinates. Use arrow keys to pan and plus or minus to zoom." />{!mapReady && !mapError ? <div role="status" className="absolute inset-0 grid place-items-center gap-2 bg-[#e8eceb]/85 text-sm text-[#48606e]"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Loading map…</span></div> : null}{mapError ? <p role="status" className="absolute inset-x-3 top-3 rounded-lg border border-[#dce4e5] bg-white/95 p-3 text-xs text-[#617986]">{mapError}</p> : null}{tileError ? <p role="status" className="absolute inset-x-3 bottom-3 rounded-lg border border-[#dce4e5] bg-white/95 p-3 text-xs text-[#617986]">Basemap tiles are unavailable. Aggregated report concentrations remain shown.</p> : null}</div> : <div className="grid h-[240px] place-content-center px-6 text-center"><MapPin className="mx-auto h-6 w-6 text-[#00668c]" aria-hidden="true"/><p className="mt-3 text-sm font-medium text-[#17394b]">No report coordinates in this selection</p><p className="mt-1 max-w-md text-xs leading-5 text-[#718993]">No map points are drawn without coordinates from report records.</p></div>}
    <footer className="flex flex-wrap justify-between gap-2 border-t border-[#e7ecec] px-5 py-3 text-xs text-[#718993] sm:px-6"><span>Cells aggregate reports into approximate 0.05° grid spots.</span><span>{missingCount.toLocaleString()} reports have no coordinates</span></footer>
  </section>;
}
