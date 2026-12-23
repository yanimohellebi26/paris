import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Bar } from "./data";
import { papiers } from "../../lib/affiche";
import type { Coords } from "../../lib/bars";

interface BarMapProps {
  bars: Bar[];
  onSelectBar: (bar: Bar) => void;
  center: Coords | null;
  radiusKm: number;
}

/** Each bar is a small label in the colour of its poster. A click opens the bar. */
export function BarMap({ bars, onSelectBar, center, radiusKm }: BarMapProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { center: [48.8606, 2.3522], zoom: 13, zoomSnap: 0.25 });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      className: "carte-fond",
      maxZoom: 19,
    }).addTo(map);

    const marques: { point: L.LatLng; etiquette: HTMLElement; marker: L.Marker }[] = [];
    for (const bar of bars) {
      const { fond, encre } = papiers[bar.affiche.papier];
      const etiquette = document.createElement("span");
      etiquette.textContent = bar.name;
      etiquette.style.background = fond;
      etiquette.style.color = encre;
      const marker = L.marker([bar.lat, bar.lng], {
        icon: L.divIcon({ className: "carte-bar", html: etiquette, iconSize: [0, 0] }),
        title: bar.address ? `${bar.name}, ${bar.address}` : `${bar.name}, position approximative`,
        alt: bar.name,
        riseOnHover: true,
      })
        .on("click", () => onSelectBar(bar))
        .addTo(map);
      marques.push({ point: L.latLng(bar.lat, bar.lng), etiquette, marker });
    }

    // Each label slides up or down its pole, whichever is shorter, until it hides no other one.
    const espacer = () => {
      const posees: { x: number; y: number; demi: number }[] = [];
      for (const { point, etiquette, marker } of [...marques].sort((a, b) => a.point.lat - b.point.lat)) {
        const { x, y } = map.latLngToLayerPoint(point);
        const demi = etiquette.offsetWidth / 2 + 2;
        const haut = etiquette.offsetHeight + 4;
        const glisser = (depart: number, sens: 1 | -1) => {
          let hampe = depart;
          const gene = () =>
            posees.find((p) => Math.abs(p.x - x) < p.demi + demi && Math.abs(p.y - (y - hampe)) < haut - 0.5);
          for (let autre = gene(); autre; autre = gene()) hampe = y - autre.y + sens * haut;
          return hampe;
        };
        const dessus = glisser(8, 1);
        const dessous = glisser(-haut - 4, -1);
        const hampe = dessus <= -dessous ? dessus : dessous;
        posees.push({ x, y: y - hampe, demi });
        marker.getElement()?.style.setProperty("--hampe", `${hampe}px`);
      }
    };

    if (center) {
      const cercle = L.circle([center.lat, center.lng], {
        radius: radiusKm * 1000,
        color: "#1f3b2f",
        fillColor: "#1f3b2f",
        fillOpacity: 0.07,
        weight: 2,
      }).addTo(map);
      map.fitBounds(cercle.getBounds());
    } else if (bars.length > 0) {
      map.fitBounds(L.latLngBounds(bars.map((b) => [b.lat, b.lng])), { padding: [60, 50], maxZoom: 15 });
    }

    espacer();
    map.on("zoomend", espacer);
    let retiree = false;
    // Labels change width once their typeface is there.
    document.fonts?.ready.then(() => !retiree && espacer());

    return () => {
      retiree = true;
      map.remove();
    };
  }, [bars, center, radiusKm, onSelectBar]);

  return <div ref={ref} className="carte" role="region" aria-label="Carte des bars" />;
}
