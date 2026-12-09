"use client";

import "leaflet/dist/leaflet.css";
import { Fragment, useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { dayColor } from "@/config/day-colors";
import type { DayRoute } from "@/lib/maps/use-routes";
import { googleMapsUrl } from "@/components/places/place-card";

type Base = { lat: number; lng: number; name: string };

const pinCache = new Map<string, L.DivIcon>();
function pinIcon(label: string, hex: string): L.DivIcon {
  const key = `${label}|${hex}`;
  let icon = pinCache.get(key);
  if (!icon) {
    icon = L.divIcon({
      className: "yatra-pin-wrap",
      html: `<span class="yatra-pin" style="--pin:${hex}">${label}</span>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -14],
    });
    pinCache.set(key, icon);
  }
  return icon;
}

const baseIcon = () =>
  L.divIcon({
    className: "yatra-pin-wrap",
    html: `<span class="yatra-pin yatra-pin-base" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg></span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -16],
  });

/** Refits only when the set of places changes, not when a road route arrives. */
function FitBounds({ bounds, fitKey }: { bounds: L.LatLngBoundsExpression; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}

export default function TripMap({ routes, base }: { routes: DayRoute[]; base: Base }) {
  const home = useMemo(() => baseIcon(), []);
  const pts: [number, number][] = [[base.lat, base.lng], ...routes.flatMap((r) => r.places.map((p) => [p.lat, p.lng] as [number, number]))];
  const fitKey = routes.map((r) => r.key).join("|") || "base";
  const bounds = L.latLngBounds(pts);
  const single = pts.length === 1;

  return (
    <MapContainer
      center={[base.lat, base.lng]}
      zoom={12}
      scrollWheelZoom={false}
      className="yatra-map size-full"
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Routes: <a href="https://project-osrm.org/">OSRM</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {!single && <FitBounds bounds={bounds} fitKey={fitKey} />}

      {routes.map((r) => {
        const c = dayColor(r.day);
        const estimate = r.route.source === "estimate";
        return r.route.geometry.length > 1 ? (
          <Fragment key={`line-${r.day}-${r.route.source}`}>
            <Polyline positions={r.route.geometry} pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.85 }} />
            <Polyline
              positions={r.route.geometry}
              pathOptions={{ color: c.hex, weight: 4.5, opacity: 0.95, dashArray: estimate ? "2 9" : undefined, lineCap: "round" }}
            />
          </Fragment>
        ) : null;
      })}

      <Marker position={[base.lat, base.lng]} icon={home} zIndexOffset={1000}>
        <Popup>
          <strong>Your stay in {base.name}</strong>
          <br />
          Each day starts and ends here.
        </Popup>
      </Marker>

      {routes.flatMap((r) =>
        r.places.map((p, i) => (
          <Marker key={`${r.day}-${p.id}`} position={[p.lat, p.lng]} icon={pinIcon(String(i + 1), dayColor(r.day).hex)}>
            <Popup>
              <strong>{p.name}</strong>
              <br />
              Day {r.day} · stop {i + 1} · {p.town}
              <br />
              <a href={googleMapsUrl(p)} target="_blank" rel="noopener noreferrer">
                Open in Google Maps ↗
              </a>
            </Popup>
          </Marker>
        )),
      )}
    </MapContainer>
  );
}
