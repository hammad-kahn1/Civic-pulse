"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, LocateFixed, MapPin, RotateCcw, Search, X } from "lucide-react";

export type MapReport = {
  id: string | number;
  title: string | null;
  description: string | null;
  area: string | null;
  category: string | null;
  priority: string | null;
  status: string | null;
  created_at: string | null;
  latitude: number | null;
  longitude: number | null;
};

const categories = ["Roads", "Water", "Electricity", "Sanitation", "Streetlights", "Other"];
const priorities = ["Low", "Medium", "High"];
const controlClass = "min-h-10 w-full rounded-lg border border-[#dce4e5] bg-white px-3 text-sm text-[#17394b] outline-none transition focus:border-[#00668c] focus:ring-2 focus:ring-[#43b7c5]/20";
const categoryColors: Record<string, string> = {
  Roads: "#d76d42", Water: "#2c88ad", Electricity: "#d79d28", Sanitation: "#697a57", Streetlights: "#8d70b1", Other: "#00668c",
};
type Filters = { category: string; priority: string; status: string; area: string; search: string };
const defaultFilters: Filters = { category: "", priority: "", status: "", area: "", search: "" };

function isMappable(report: MapReport) {
  return typeof report.latitude === "number" && Number.isFinite(report.latitude) &&
    typeof report.longitude === "number" && Number.isFinite(report.longitude);
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function InteractiveReportMap({ reports }: { reports: MapReport[] }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<{ map: import("leaflet").Map; cluster: import("leaflet").MarkerClusterGroup } | null>(null);
  const [filters, setFilters] = useState(defaultFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapError, setMapError] = useState("");
  const [mapReady, setMapReady] = useState(false);

  const areas = useMemo(() => [...new Set(reports.map((report) => report.area?.trim()).filter((area): area is string => Boolean(area)))].sort((a, b) => a.localeCompare(b)), [reports]);
  const statuses = useMemo(() => [...new Set(reports.map((report) => report.status?.trim()).filter((status): status is string => Boolean(status)))].sort((a, b) => a.localeCompare(b)), [reports]);
  const filtered = useMemo(() => reports.filter((report) => {
    const query = filters.search.trim().toLocaleLowerCase();
    const text = [report.title, report.description, report.area, report.category, report.priority, report.status].filter(Boolean).join(" ").toLocaleLowerCase();
    return (!filters.category || report.category === filters.category) &&
      (!filters.priority || report.priority === filters.priority) &&
      (!filters.status || report.status === filters.status) &&
      (!filters.area || report.area === filters.area) &&
      (!query || text.includes(query));
  }), [reports, filters]);
  const located = useMemo(() => filtered.filter(isMappable), [filtered]);
  const unlocated = useMemo(() => filtered.filter((report) => !isMappable(report)), [filtered]);
  const selected = filtered.find((report) => String(report.id) === selectedId) ?? null;

  useEffect(() => {
    let disposed = false;
    let leafletMap: import("leaflet").Map | null = null;
    let cluster: import("leaflet").MarkerClusterGroup | null = null;

    async function initialize() {
      if (!mapElement.current) return;
      try {
        const L = await import("leaflet");
        await import("leaflet.markercluster");
        if (disposed || !mapElement.current) return;
        leafletMap = L.map(mapElement.current, { zoomControl: true, scrollWheelZoom: true, keyboard: true, preferCanvas: true });
        leafletMap.setView([0, 0], 2);
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(leafletMap);
        tiles.on("tileerror", () => {
          if (!disposed) setMapError("Map tiles could not be loaded. Check your connection and try again.");
        });
        cluster = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false, spiderfyOnMaxZoom: true, maxClusterRadius: 54 });
        leafletMap.addLayer(cluster);
        mapInstance.current = { map: leafletMap, cluster };
        setMapReady(true);
      } catch {
        if (!disposed) setMapError("The interactive map could not be initialized in this browser.");
      }
    }

    void initialize();
    return () => {
      disposed = true;
      mapInstance.current = null;
      leafletMap?.remove();
    };
  }, []);

  useEffect(() => {
    const current = mapInstance.current;
    if (!current) return;
    void import("leaflet").then((L) => {
      current.cluster.clearLayers();
      const markers = located.map((report) => {
        const category = report.category ?? "Other";
        const priority = report.priority ?? "Unknown";
        const color = categoryColors[category] ?? categoryColors.Other;
        const priorityClass = priority === "High" ? "priority-high" : priority === "Low" ? "priority-low" : "priority-medium";
        const marker = L.marker([report.latitude!, report.longitude!], {
          title: `${report.title || "Untitled report"} — ${category}, ${priority}`,
          alt: `${category} issue, ${priority} priority: ${report.title || "Untitled report"}`,
          icon: L.divIcon({
            className: `urbix-map-marker-wrap ${priorityClass}`,
            html: `<span class="urbix-map-marker" style="--marker-color:${color}" aria-hidden="true"><span></span></span>`,
            iconSize: [30, 38],
            iconAnchor: [15, 34],
          }),
          keyboard: true,
        });
        marker.on("click", () => setSelectedId(String(report.id)));
        marker.bindTooltip(`${report.title || "Untitled report"} · ${category} · ${priority}`, { direction: "top", offset: [0, -25] });
        return marker;
      });
      current.cluster.addLayers(markers);
      if (markers.length) {
        const bounds = current.cluster.getBounds();
        if (bounds.isValid()) current.map.fitBounds(bounds.pad(0.14), { maxZoom: 13, animate: true, duration: 0.6 });
      } else {
        current.map.setView([0, 0], 2, { animate: true, duration: 0.5 });
      }
    });
  }, [located]);

  function setFilter(name: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  return (
    <div className="space-y-4">
      <section aria-label="Report map filters" className="grid gap-3 rounded-xl border border-[#dce4e5] bg-white p-4 shadow-[0_8px_28px_rgba(23,57,75,.04)] sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_repeat(4,minmax(130px,1fr))_auto]">
        <label className="relative sm:col-span-2 xl:col-span-1">
          <span className="sr-only">Search reports</span><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718993]" />
          <input className={`${controlClass} pl-9`} type="search" value={filters.search} onChange={(event) => setFilter("search", event.target.value)} placeholder="Search reports or areas" />
        </label>
        <label><span className="sr-only">Filter category</span><select className={controlClass} value={filters.category} onChange={(event) => setFilter("category", event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span className="sr-only">Filter priority</span><select className={controlClass} value={filters.priority} onChange={(event) => setFilter("priority", event.target.value)}><option value="">All priorities</option>{priorities.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span className="sr-only">Filter status</span><select className={controlClass} value={filters.status} onChange={(event) => setFilter("status", event.target.value)}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span className="sr-only">Filter area</span><select className={controlClass} value={filters.area} onChange={(event) => setFilter("area", event.target.value)}><option value="">All areas</option>{areas.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <button type="button" onClick={() => { setFilters(defaultFilters); setSelectedId(null); }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#dce4e5] px-3 text-sm font-medium text-[#48606e] transition hover:border-[#00668c]/40 hover:text-[#00668c]"><RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset</button>
      </section>

      {mapError ? <p role="status" className="rounded-lg border border-[#dce4e5] bg-white px-4 py-3 text-sm text-[#617986]">{mapError} Report records remain available below.</p> : null}
      {reports.length === 0 ? <div className="rounded-xl border border-[#dce4e5] bg-white px-6 py-16 text-center"><MapPin className="mx-auto h-6 w-6 text-[#00668c]" aria-hidden="true" /><h2 className="mt-3 text-lg font-semibold">No reports to map yet</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#617986]">When community reports are submitted, they will appear here. Reports need an optional location to appear on the map.</p></div> : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Interactive civic report map" className="relative min-w-0 overflow-hidden rounded-xl border border-[#dce4e5] bg-[#e8eceb] shadow-[0_10px_32px_rgba(23,57,75,.06)]">
            <div ref={mapElement} className="urbix-map h-[58vh] min-h-[390px] w-full sm:h-[64vh] sm:min-h-[500px] xl:h-[calc(100vh-310px)] xl:min-h-[520px]" role="application" aria-label="Interactive map of civic issue reports. Use arrow keys to pan and plus or minus to zoom." />
            {!mapReady && !mapError ? <div role="status" className="absolute inset-0 grid place-items-center bg-[#e8eceb]/85 text-sm text-[#48606e]">Loading interactive map…</div> : null}
            <div className="pointer-events-none absolute bottom-4 left-4 z-[500] max-w-[calc(100%-2rem)] rounded-lg border border-white/80 bg-white/95 px-3 py-2 shadow-sm backdrop-blur-sm">
              <p className="text-xs font-semibold text-[#17394b]">{located.length} mapped <span className="mx-1 text-[#91a0a6]">·</span> {unlocated.length} without location</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#617986]">{Object.entries(categoryColors).map(([name, color]) => <span key={name} className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />{name}</span>)}</div>
              <div className="mt-1 flex gap-3 text-[10px] text-[#617986]"><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#00668c] ring-1 ring-[#a7b7bd]" />Low</span><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#00668c] ring-2 ring-[#fff]" />Medium</span><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#00668c] ring-2 ring-[#b2d93d]" />High</span></div>
            </div>
          </section>

          <aside className="min-w-0 space-y-4">
            {selected ? (
              <section aria-label="Selected report details" className="rounded-xl border border-[#dce4e5] bg-white p-5 shadow-[0_8px_28px_rgba(23,57,75,.04)]">
                <div className="flex items-start justify-between gap-3"><div><p className="eyebrow"><span className="eyebrow-dot" />Report details</p><h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17394b]">{selected.title || "Untitled report"}</h2></div><button type="button" onClick={() => setSelectedId(null)} className="rounded-md p-1.5 text-[#718993] hover:bg-[#f1f4f4] hover:text-[#17394b]" aria-label="Close report details"><X className="h-4 w-4" /></button></div>
                <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-[#eaf2f3] px-2.5 py-1 text-xs font-medium text-[#186783]">{selected.category || "Other"}</span><span className="rounded-full bg-[#f1f4f4] px-2.5 py-1 text-xs text-[#48606e]">{selected.priority || "Priority pending"} priority</span><span className="rounded-full bg-[#f1f4f4] px-2.5 py-1 text-xs text-[#48606e]">{selected.status || "Status pending"}</span></div>
                <p className="mt-4 flex items-start gap-2 text-sm text-[#48606e]"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00668c]" aria-hidden="true" />{selected.area || "Area not provided"}{isMappable(selected) ? <span className="text-xs text-[#91a0a6]">({selected.latitude!.toFixed(4)}, {selected.longitude!.toFixed(4)})</span> : <span className="text-xs text-[#91a0a6]">Location unavailable</span>}</p>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#48606e]">{selected.description || "No description provided."}</p>
                <p className="mt-4 flex items-center gap-2 text-xs text-[#718993]"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />Submitted {formatDate(selected.created_at)}</p>
                <Link href={`/reports#report-${encodeURIComponent(String(selected.id))}`} className="button button-primary mt-5 w-full justify-center">View full report</Link>
              </section>
            ) : <section className="rounded-xl border border-[#dce4e5] bg-white p-5"><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#718993]">Selected report</p><p className="mt-2 text-sm leading-6 text-[#617986]">Select a marker or a report without a location to review its details.</p></section>}
            <section aria-label="Reports without coordinates" className="overflow-hidden rounded-xl border border-[#dce4e5] bg-white">
              <div className="flex items-start justify-between gap-3 border-b border-[#e7ecec] px-4 py-4"><div><h2 className="text-sm font-semibold text-[#17394b]">Location unavailable</h2><p className="mt-1 text-xs text-[#718993]">These reports are still accessible.</p></div><span className="rounded-full bg-[#f1f4f4] px-2 py-1 text-xs text-[#617986]">{unlocated.length}</span></div>
              <ul className="max-h-[270px] divide-y divide-[#edf0f0] overflow-auto">
                {unlocated.length ? unlocated.map((report) => <li key={String(report.id)}><button type="button" onClick={() => setSelectedId(String(report.id))} className={`w-full px-4 py-3 text-left transition hover:bg-[#f7f9f8] ${selectedId === String(report.id) ? "bg-[#edf5f5]" : ""}`}><span className="block truncate text-sm font-medium text-[#17394b]">{report.title || "Untitled report"}</span><span className="mt-1 block truncate text-xs text-[#718993]">{report.area || "Area unavailable"} · {report.category || "Other"}</span></button></li>) : <li className="px-4 py-6 text-center text-xs text-[#718993]">No reports without coordinates.</li>}
              </ul>
            </section>
            {filtered.length === 0 && reports.length > 0 ? <p role="status" className="rounded-lg border border-[#dce4e5] bg-white p-4 text-sm text-[#617986]">No reports match these filters. Reset filters to see all reports.</p> : null}
            {!located.length && filtered.length > 0 ? <p className="flex gap-2 rounded-lg border border-[#dce4e5] bg-white p-4 text-xs leading-5 text-[#617986]"><LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-[#00668c]" aria-hidden="true" />No matching reports have coordinates yet. They remain available in the list above.</p> : null}
          </aside>
        </div>
      )}
    </div>
  );
}
