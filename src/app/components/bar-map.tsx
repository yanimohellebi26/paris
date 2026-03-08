import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Bar } from "./data";

interface BarMapProps {
  bars: Bar[];
  onSelectBar: (bar: Bar) => void;
  userCoords?: { lat: number; lng: number } | null;
  radius?: number;
}

export function BarMap({ bars, onSelectBar, userCoords, radius }: BarMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // Clean up previous map
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapRef.current, {
      center: [48.8606, 2.3522],
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 19,
    }).addTo(map);

    const typeColors: Record<string, string> = {
      "bar-dansant": "#d946ef",
      club: "#8b5cf6",
      lounge: "#f59e0b",
      bar: "#06b6d4",
    };

    const priceIcons: Record<number, string> = {
      1: "€",
      2: "€€",
      3: "€€€",
    };

    bars.forEach((bar) => {
      const color = typeColors[bar.type] || "#d946ef";
      const isClosed = bar.horaires.includes("Fermé");

      const icon = L.divIcon({
        className: "custom-marker",
        html: `<div style="
          background: ${isClosed ? '#666' : color};
          width: 32px;
          height: 32px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          border: 2px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        ">
          <span style="
            transform: rotate(45deg);
            color: white;
            font-size: 9px;
            font-weight: bold;
          ">${priceIcons[bar.priceLevel]}</span>
        </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
      });

      const marker = L.marker([bar.lat, bar.lng], { icon }).addTo(map);

      marker.bindPopup(`
        <div style="min-width: 200px; font-family: system-ui, sans-serif;">
          <img src="${bar.image}" style="width: 100%; height: 100px; object-fit: cover; border-radius: 8px 8px 0 0; margin: -1px -1px 8px -1px;" />
          <div style="padding: 0 4px 4px;">
            <strong style="font-size: 14px;">${bar.name}</strong>
            ${isClosed ? '<span style="color: #ef4444; font-size: 11px; margin-left: 4px;">Fermé</span>' : ''}
            <div style="color: #888; font-size: 11px; margin: 2px 0;">
              ${bar.arrondissement} arr. — ${bar.quartier}
            </div>
            <div style="display: flex; gap: 6px; margin: 4px 0; flex-wrap: wrap;">
              <span style="background: ${color}22; color: ${color}; padding: 2px 6px; border-radius: 8px; font-size: 10px;">${bar.type}</span>
              <span style="color: #22c55e; font-size: 11px;">★ ${bar.ratingOutOf}</span>
            </div>
            ${bar.pintePrixHH !== "N/D" ? `<div style="color: #22c55e; font-size: 11px;">🍺 HH: ${bar.pintePrixHH}</div>` : ''}
            <div style="color: #aaa; font-size: 10px; margin-top: 2px;">${bar.totalRatings} avis</div>
          </div>
        </div>
      `, { maxWidth: 250, className: "custom-popup" });

      marker.on("click", () => {
        // The popup shows on click by default
      });

      // Double click opens reviews
      marker.on("dblclick", () => {
        onSelectBar(bar);
      });
    });

    // User location circle
    if (userCoords && radius) {
      L.circle([userCoords.lat, userCoords.lng], {
        radius: radius * 1000,
        color: "#a855f7",
        fillColor: "#a855f7",
        fillOpacity: 0.08,
        weight: 1,
        dashArray: "5, 5",
      }).addTo(map);

      L.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 6,
        color: "#a855f7",
        fillColor: "#a855f7",
        fillOpacity: 1,
        weight: 2,
      }).addTo(map);
    }

    // Fit to bounds
    if (bars.length > 0) {
      const group = L.featureGroup(
        bars.map((b) => L.marker([b.lat, b.lng]))
      );
      map.fitBounds(group.getBounds().pad(0.1));
    }

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [bars, userCoords, radius, onSelectBar]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-white/10">
      <div ref={mapRef} className="w-full h-[450px]" />
      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-black/80 backdrop-blur-md rounded-xl p-3 z-[1000]">
        <p className="text-white/60 text-xs mb-1.5">Légende (double-clic = avis)</p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Bar Dansant", color: "#d946ef" },
            { label: "Club", color: "#8b5cf6" },
            { label: "Lounge", color: "#f59e0b" },
            { label: "Bar", color: "#06b6d4" },
          ].map((t) => (
            <div key={t.label} className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full" style={{ background: t.color }} />
              <span className="text-white/70 text-xs">{t.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
