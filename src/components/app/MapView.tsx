// Browser-only (Leaflet). Load through MapLazy, never import this file statically from a route.
import L from "leaflet";
import { HeatLayer } from "leaflet.heat";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { fuzz, zoneStats } from "@/lib/game";
import { EVENTS } from "@/lib/seed";
import type { Sighting, Trap } from "@/lib/types";

export type MapMode = "heat" | "pins" | "clean" | "events" | "ports";

export interface MapViewProps {
  mode: MapMode;
  traps: Trap[];
  sightings?: Sighting[];
  fuzzed?: boolean;
  route?: [number, number][] | null;
  interactive?: boolean;
  picking?: boolean;
  onPick?: (lat: number, lng: number) => void;
  onTrap?: (id: string) => void;
  ports?: { name: string; lat: number; lng: number }[];
  highlight?: string | null;
  className?: string;
}

const STATUS_COLOR: Record<Trap["status"], string> = {
  Detected: "var(--coral)",
  Hauled: "oklch(0.72 0.15 65)",
  Weighed: "var(--sea)",
  Recycled: "var(--palm)",
};
const SPECIES: Record<Sighting["species"], string> = { dugong: "🦭", turtle: "🐢", dolphin: "🐬", other: "🐟" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const pin = (html: string, color: string, size = 30) =>
  L.divIcon({ className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2], html: `<div class="gg-pin" style="width:${size}px;height:${size}px;background:${color}">${html}</div>` });

export default function MapView(p: MapViewProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const cb = useRef({ onPick: p.onPick, onTrap: p.onTrap, picking: p.picking });
  cb.current = { onPick: p.onPick, onTrap: p.onTrap, picking: p.picking };
  const interactive = p.interactive ?? true;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, {
      center: [24.36, 52.72],
      zoom: 8,
      minZoom: 6,
      maxZoom: 15,
      zoomControl: false,
      attributionControl: true,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: interactive,
      keyboard: interactive,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 }).addTo(m);
    m.attributionControl.setPrefix(false);
    m.on("click", (e) => {
      if (cb.current.picking) cb.current.onPick?.(+e.latlng.lat.toFixed(4), +e.latlng.lng.toFixed(4));
    });
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const pos = (t: { lat: number; lng: number }): [number, number] => (p.fuzzed ? fuzz(t.lat, t.lng) : [t.lat, t.lng]);

    if (p.mode === "heat") {
      const pts = p.traps.map((t): [number, number, number] => {
        const [la, ln] = pos(t);
        return [la, ln, t.status === "Detected" ? 1 : t.status === "Hauled" ? 0.75 : 0.3];
      });
      const heat = new HeatLayer(pts, {
        radius: interactive ? 42 : 30,
        blur: interactive ? 26 : 20,
        max: 1.6,
        minOpacity: 0.5,
        gradient: { 0.25: "#3fae6a", 0.5: "#f4d03f", 0.75: "#f28c28", 1: "#e03a2f" },
      });
      // leaflet.heat supports Leaflet 1 and 2 at runtime, but its published types use Leaflet 2's Layer generics.
      g.addLayer(heat as unknown as L.Layer);
      if (interactive) {
        const zoneTraps = p.fuzzed ? p.traps.map((t) => { const [lat, lng] = pos(t); return { ...t, lat, lng }; }) : p.traps;
        for (const z of zoneStats(zoneTraps)) {
          L.marker([z.lat, z.lng], {
            interactive: false,
            icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<span class="gg-zone">${escapeHtml(z.zone)} · <b>${z.count}</b> on seabed</span>` }),
          }).addTo(g);
        }
      }
    }

    if (p.mode === "pins") {
      for (const t of p.traps) {
        const mk = L.marker(pos(t), { icon: pin(t.mine ? "★" : "", STATUS_COLOR[t.status], t.mine ? 32 : 26), title: `Trap ${t.id}`, alt: `Trap ${t.id}` }).addTo(g);
        mk.on("click", () => cb.current.onTrap?.(t.id));
      }
      for (const s of p.sightings ?? []) {
        L.marker(pos(s), { icon: pin(SPECIES[s.species], "var(--card)", 34), title: `${s.species} sighting` })
          .bindPopup(`<b>${s.count} ${escapeHtml(s.species)}${s.count > 1 ? "s" : ""}</b><br/>Seen by ${escapeHtml(s.by)}`)
          .addTo(g);
      }
    }

    if (p.mode === "clean") {
      for (const t of p.traps.filter((x) => x.status === "Weighed" || x.status === "Recycled")) {
        L.circle(pos(t), { radius: 3200, color: "#2f9e62", weight: 1.5, fillColor: "#3fae6a", fillOpacity: 0.28 })
          .bindPopup(`<b>Cleared</b><br/>${t.weightKg ?? "?"} kg removed by ${escapeHtml(t.finder)}`)
          .addTo(g);
      }
    }

    if (p.mode === "events") {
      for (const e of EVENTS) {
        L.marker([e.lat, e.lng], { icon: pin("🧹", "var(--sand)", 36), title: e.title })
          .bindPopup(`<b>${escapeHtml(e.title)}</b><br/>${escapeHtml(e.place)} · ${escapeHtml(e.time)}<br/>${e.going} going`)
          .addTo(g);
      }
    }

    if (p.mode === "ports") {
      for (const port of p.ports ?? []) {
        const hot = p.highlight === port.name;
        L.marker([port.lat, port.lng], { icon: pin("⚓", hot ? "var(--coral)" : "var(--deep)", hot ? 40 : 32), title: port.name })
          .bindPopup(`<b>${escapeHtml(port.name)}</b><br/>Amnesty bin`)
          .addTo(g);
      }
      const b = L.latLngBounds((p.ports ?? []).map((x) => [x.lat, x.lng] as [number, number]));
      if (b.isValid()) m.fitBounds(b, { padding: [36, 36] });
    }

    if (p.route && p.route.length > 1) {
      L.polyline(p.route, { color: "#0A3D5C", weight: 8, opacity: 0.25 }).addTo(g);
      L.polyline(p.route, { color: "#0A3D5C", weight: 4, dashArray: "10 9" }).addTo(g);
      p.route.forEach((pt, i) => {
        L.marker(pt, { icon: pin(i === 0 ? "⚓" : String(i), "var(--deep)", 30), interactive: false }).addTo(g);
      });
      m.fitBounds(L.latLngBounds(p.route), { padding: [50, 50] });
    }
  }, [p.mode, p.traps, p.sightings, p.fuzzed, p.route, p.ports, p.highlight, interactive]);

  return <div ref={el} className={p.className ?? "size-full"} style={{ cursor: p.picking ? "crosshair" : undefined }} />;
}
