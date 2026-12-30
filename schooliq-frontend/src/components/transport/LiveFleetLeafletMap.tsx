"use client";

import React, { useEffect, useRef, useState } from "react";
import { Layers, Maximize2, Expand, Minimize2 } from "lucide-react";

export interface MapVehiclePoint {
  vehicleId: string;
  registrationNumber: string;
  imei: string | null;
  isOnline: boolean;
  location: {
    latitude: number;
    longitude: number;
    speedKmh: number;
    heading: number | null;
    recordedAt: string | null;
  } | null;
  activeTrip?: {
    routeName: string | null;
    driverName: string | null;
  } | null;
}

interface LiveFleetLeafletMapProps {
  vehicles: MapVehiclePoint[];
  selectedVehicleId: string | null;
  onSelectVehicle?: (vehicleId: string) => void;
  defaultCenter?: [number, number];
  heightClass?: string;
}

export const LiveFleetLeafletMap: React.FC<LiveFleetLeafletMapProps> = ({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  defaultCenter = [28.5921, 76.2653],
  heightClass = "h-[460px]",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const tileLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const markersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const trailsRef = useRef<Map<string, [number, number][]>>(new Map());
  const polylinesRef = useRef<Map<string, import("leaflet").Polyline>>(new Map());

  const [satellite, setSatellite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      await wrapperRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  // Initialize Leaflet map once on client
  useEffect(() => {
    let active = true;
    (async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;
      leafletRef.current = L;

      // Ensure Leaflet CSS is loaded cleanly
      if (!document.getElementById("leaflet-css-cdn")) {
        const link = document.createElement("link");
        link.id = "leaflet-css-cdn";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const map = L.map(containerRef.current, {
        center: defaultCenter,
        zoom: 12,
        zoomControl: true,
      });

      const layer = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        }
      ).addTo(map);

      tileLayerRef.current = layer;
      mapRef.current = map;
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current.clear();
      polylinesRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch Street / Satellite tile layer
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url = satellite
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const layer = L.tileLayer(url, {
      attribution: satellite ? "Tiles &copy; Esri" : "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = layer;
  }, [satellite]);

  // Update Bus Markers & Route Trails smoothly
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    const withLocation = vehicles.filter((v) => v.location != null);
    const activeIds = new Set(withLocation.map((v) => v.vehicleId));

    // Remove stale markers
    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    }

    for (const v of withLocation) {
      const loc = v.location!;
      const latLng: [number, number] = [loc.latitude, loc.longitude];
      const heading = loc.heading ?? 0;
      const isSelected = selectedVehicleId === v.vehicleId;
      const ringColor = v.isOnline ? "#10B981" : "#EF4444";

      const busHtml = `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;width:54px;height:54px;">
          ${
            v.isOnline
              ? `<span style="position:absolute;width:46px;height:46px;border-radius:9999px;background:rgba(250,204,21,0.32);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
              : ""
          }
          <div style="position:relative;width:42px;height:42px;display:flex;align-items:center;justify-content:center;transform:rotate(${heading}deg);transition:transform 0.5s ease;">
            <span style="position:absolute;top:-6px;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid #06345C;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));"></span>
            <div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#FACC15;border:3px solid ${
              isSelected ? "#06345C" : ringColor
            };box-shadow:0 4px 14px rgba(0,0,0,0.32);">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#06345C" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${-heading}deg);">
                <path d="M8 6v6"/>
                <path d="M15 6v6"/>
                <path d="M2 12h19.6"/>
                <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
                <circle cx="7" cy="18" r="2"/>
                <path d="M9 18h5"/>
                <circle cx="16" cy="18" r="2"/>
              </svg>
            </div>
          </div>
          <span style="position:absolute;top:46px;white-space:nowrap;background:rgba(6,52,92,0.92);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${v.registrationNumber}</span>
        </div>
      `;

      const icon = L.divIcon({
        html: busHtml,
        className: "schooliq-bus-marker",
        iconSize: [54, 54],
        iconAnchor: [27, 27],
      });

      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:190px;padding:2px 0;">
          <div style="font-weight:800;font-size:13px;color:#06345C;margin-bottom:4px;">${v.registrationNumber}</div>
          <div style="font-size:11px;color:#475569;line-height:1.5;">
            <div><b>Status:</b> <span style="color:${ringColor};font-weight:700;">${
              v.isOnline ? "LIVE" : "OFFLINE"
            } (${loc.speedKmh.toFixed(1)} km/h)</span></div>
            ${v.imei ? `<div><b>IMEI:</b> ${v.imei}</div>` : ""}
            ${v.activeTrip?.routeName ? `<div><b>Route:</b> ${v.activeTrip.routeName}</div>` : ""}
            ${v.activeTrip?.driverName ? `<div><b>Driver:</b> ${v.activeTrip.driverName}</div>` : ""}
            ${
              loc.recordedAt
                ? `<div><b>Last Sync:</b> ${new Date(loc.recordedAt).toLocaleTimeString()}</div>`
                : ""
            }
          </div>
          <span style="position:absolute;top:40px;white-space:nowrap;background:rgba(6,52,92,0.92);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${v.registrationNumber}</span>
        </div>
      `;

      const existing = markersRef.current.get(v.vehicleId);
      if (existing) {
        existing.setLatLng(latLng);
        existing.setIcon(icon);
        existing.setPopupContent(popupHtml);
      } else {
        const marker = L.marker(latLng, { icon })
          .addTo(map)
          .bindPopup(popupHtml);
        marker.on("click", () => onSelectVehicle?.(v.vehicleId));
        markersRef.current.set(v.vehicleId, marker);
      }

      // Update live route trail polyline
      const trail = trailsRef.current.get(v.vehicleId) || [];
      const last = trail[trail.length - 1];
      if (!last || last[0] !== latLng[0] || last[1] !== latLng[1]) {
        const updatedTrail = [...trail, latLng].slice(-120);
        trailsRef.current.set(v.vehicleId, updatedTrail);

        const existingLine = polylinesRef.current.get(v.vehicleId);
        if (existingLine) {
          existingLine.setLatLngs(updatedTrail);
        } else if (updatedTrail.length >= 2) {
          const poly = L.polyline(updatedTrail, {
            color: "#0878D1",
            weight: 4,
            opacity: 0.8,
          }).addTo(map);
          polylinesRef.current.set(v.vehicleId, poly);
        }
      }

      if (isSelected) {
        map.panTo(latLng, { animate: true, duration: 0.6 });
      }
    }
  }, [vehicles, selectedVehicleId, onSelectVehicle]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    const pts = vehicles
      .filter((v) => v.location != null)
      .map((v) => [v.location!.latitude, v.location!.longitude] as [number, number]);

    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 16 });
    } else {
      map.setView(defaultCenter, 12);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 shadow-xs dark:border-slate-700/70 ${
        isFullscreen ? "h-screen rounded-none border-0" : heightClass
      }`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Top-Right Controls: Fit Fleet + Satellite Toggle + Fullscreen */}
      <div className="absolute right-3 top-3 z-[400] flex items-center gap-2">
        <button
          type="button"
          onClick={handleFitBounds}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#06345C] shadow-md backdrop-blur-sm transition hover:bg-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Fit Fleet
        </button>
        <button
          type="button"
          onClick={() => setSatellite((s) => !s)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold shadow-md backdrop-blur-sm transition ${
            satellite
              ? "border-[#06345C] bg-[#06345C] text-white"
              : "border-slate-200 bg-white/95 text-[#06345C] hover:bg-white"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          {satellite ? "Street View" : "Satellite View"}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#06345C] shadow-md backdrop-blur-sm transition hover:bg-white"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
};
