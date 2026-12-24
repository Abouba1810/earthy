"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Satellite } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker as LeafletMarker, LayerGroup } from "leaflet";
import { useApp } from "@/context/AppContext";

export type MapItem = {
  id: string;
  lat: number;
  lon: number;
  kind: "discovery" | "quest";
  label: string;
  color: string;
};

type Props = {
  center: [number, number];
  markers: MapItem[];
  onSelect: (id: string, kind: "discovery" | "quest") => void;
  focus?: [number, number] | null;
};

type LayerKind = "street" | "satellite";

const DEFAULT_CENTER: [number, number] = [48.8566, 2.3522];

// Free tile sources, no API key needed.
const STREET_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const STREET_ATTR = "&copy; OpenStreetMap contributors";
const SATELLITE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SATELLITE_LABELS_URL = "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const SATELLITE_ATTR = "Tiles &copy; Esri, Maxar, Earthstar Geographics";

export default function ExploreMap({ center, markers, onSelect, focus }: Props) {
  const { t } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const tileLayersRef = useRef<Record<LayerKind, LayerGroup> | null>(null);
  const markerMap = useRef<Map<string, LeafletMarker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const [kind, setKind] = useState<LayerKind>("street");
  const kindRef = useRef<LayerKind>(kind);
  kindRef.current = kind;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true }).setView(
        center ?? DEFAULT_CENTER,
        14
      );

      const street = L.layerGroup([
        L.tileLayer(STREET_URL, { maxZoom: 19, attribution: STREET_ATTR, className: "earthy-tile-street" }),
      ]);
      const satellite = L.layerGroup([
        L.tileLayer(SATELLITE_URL, { maxZoom: 19, maxNativeZoom: 19, attribution: SATELLITE_ATTR }),
        L.tileLayer(SATELLITE_LABELS_URL, { maxZoom: 19, maxNativeZoom: 19 }),
      ]);
      tileLayersRef.current = { street, satellite };
      (kindRef.current === "satellite" ? satellite : street).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      if (focusRef.current) map.setView(focusRef.current, 15);
      renderMarkers(L);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      tileLayersRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between street map and satellite imagery.
  useEffect(() => {
    const layers = tileLayersRef.current;
    const map = mapRef.current;
    if (!layers || !map) return;
    const next = kind === "satellite" ? layers.satellite : layers.street;
    const prev = kind === "satellite" ? layers.street : layers.satellite;
    if (map.hasLayer(prev)) map.removeLayer(prev);
    if (!map.hasLayer(next)) next.addTo(map);
  }, [kind]);

  async function renderMarkers(L?: typeof import("leaflet")) {
    const lib = L ?? (await import("leaflet"));
    if (!mapRef.current || !layerRef.current) return;
    layerRef.current.clearLayers();
    markerMap.current.clear();
    for (const m of markers) {
      const isQuest = m.kind === "quest";
      const icon = lib.divIcon({
        className: "",
        html: isQuest
          ? `<div class="earthy-pin earthy-pin--quest" aria-hidden="true"><span>★</span></div>`
          : `<div class="earthy-pin" style="background:${m.color}" aria-hidden="true"><span>●</span></div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      const marker = lib.marker([m.lat, m.lon], { icon, title: m.label, keyboard: true });
      marker.on("click", () => onSelectRef.current(m.id, m.kind));
      marker.addTo(layerRef.current);
      markerMap.current.set(`${m.kind}:${m.id}`, marker);
    }
  }

  useEffect(() => {
    renderMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.flyTo(focus, Math.max(mapRef.current.getZoom(), 15));
  }, [focus]);

  const options: { value: LayerKind; label: string; Icon: typeof MapIcon }[] = [
    { value: "street", label: t("mapStreet"), Icon: MapIcon },
    { value: "satellite", label: t("mapSatellite"), Icon: Satellite },
  ];

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" role="application" aria-label="Carte Earthy" />
      <div
        role="group"
        aria-label={t("mapLayer")}
        className="absolute start-4 top-1/2 z-[500] flex -translate-y-1/2 flex-col gap-1 rounded-2xl border-[3px] border-ink bg-surface p-1 shadow-toy-sm"
      >
        {options.map(({ value, label, Icon }) => {
          const active = kind === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setKind(value)}
              className={`flex min-h-[40px] w-[74px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-extrabold leading-none transition-colors ${
                active ? "bg-accent text-white" : "text-ink hover:bg-canvas"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
