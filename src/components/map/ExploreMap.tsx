"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";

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

const DEFAULT_CENTER: [number, number] = [48.8566, 2.3522];

export default function ExploreMap({ center, markers, onSelect, focus }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const markerMap = useRef<Map<string, LeafletMarker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const focusRef = useRef(focus);
  focusRef.current = focus;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true }).setView(
        center ?? DEFAULT_CENTER,
        14
      );
      // Free OpenStreetMap tiles: no API key needed. A soft filter in globals.css
      // keeps the casual, pastel look.
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  return <div ref={containerRef} className="h-full w-full" role="application" aria-label="Carte Earthy" />;
}
