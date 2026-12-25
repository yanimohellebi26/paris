import { useEffect, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as Carte, type SymbolLayerSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Position } from "../lib/lieux";
import { statut, type Moment } from "../lib/nuit";
import type { Lieu } from "../lib/types";
import { usePage } from "./contexte";
import { styleDeNuit } from "./rues";

export type Cadre = [ouest: number, sud: number, est: number, nord: number];
/** Where to look. A new object moves the map, the same one does not. */
export type Visee = { centre: Position; zoom: number } | { cadre: Cadre };

const PARIS: Cadre = [2.262, 48.819, 2.41, 48.9];
/** Room for the names under the dots, and for the credits of the map. */
const BORDS = { top: 40, right: 60, bottom: 84, left: 60 };
const immobile = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const points = (lieux: readonly Lieu[], ouvert: (l: Lieu) => string): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: lieux.map((l) => ({ type: "Feature", properties: { id: l.id, nom: l.nom, etat: ouvert(l) }, geometry: { type: "Point", coordinates: [l.lng, l.lat] } })),
});

interface Props {
  lieux: readonly Lieu[];
  /** Drawn larger, with their name: one place on the map screen, the stops of an evening elsewhere. */
  choisis: readonly Lieu[];
  survole?: Lieu | null;
  visee: Visee | null;
  /** Another moment than that of the page. */
  moment?: Moment;
  onCadre?: (cadre: Cadre) => void;
  onChoisir?: (id: string) => void;
  onPanne: () => void;
}

export default function CarteRues({ lieux, choisis, survole = null, visee, moment: autre, onCadre, onChoisir, onPanne }: Props) {
  const { t, moment: page, position } = usePage();
  const moment = autre ?? page;
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<Carte | null>(null);
  const [prete, setPrete] = useState(false);
  const rappels = useRef({ onCadre, onChoisir, onPanne });
  useEffect(() => {
    rappels.current = { onCadre, onChoisir, onPanne };
  });
  const depart = useRef(visee);

  useEffect(() => {
    let finie = false;
    let map: Carte | undefined;
    let plier = 0;
    styleDeNuit().then((style) => {
      if (finie || !boite.current) return;
      const v = depart.current;
      map = new maplibregl.Map({
        container: boite.current,
        style,
        ...(v && "centre" in v ? { center: [v.centre.lng, v.centre.lat], zoom: v.zoom } : { bounds: v?.cadre ?? PARIS, fitBoundsOptions: { padding: v ? BORDS : 0, maxZoom: 15.5 } }),
        maxBounds: [2.05, 48.7, 2.65, 49.02],
        minZoom: 10,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
        fadeDuration: 0,
      });
      carte.current = map;
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      // On a phone two fingers do it, and the map needs the room.
      if (window.matchMedia("(min-width: 900px)").matches) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      // The credits fold into their button after a while, as OpenStreetMap allows.
      plier = window.setTimeout(() => boite.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"), 6000);
      const dire = () => {
        const b = map!.getBounds();
        rappels.current.onCadre?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      };
      map.on("moveend", dire);
      map.on("load", () => {
        const m = map!;
        m.addSource("lieux", {
          type: "geojson", data: points([], () => ""), cluster: true, clusterRadius: 46, clusterMaxZoom: 14,
          clusterProperties: { ouverts: ["+", ["case", ["==", ["get", "etat"], "ouvert"], 1, 0]] },
        });
        m.addSource("vus", { type: "geojson", data: points([], () => "") });
        m.addSource("ici", { type: "geojson", data: points([], () => "") });
        m.addLayer({
          id: "groupes", type: "circle", source: "lieux", filter: ["has", "point_count"],
          paint: {
            "circle-color": ["case", [">", ["get", "ouverts"], 0], "#7FE0A8", "#A9BCDF"],
            "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 14, 30, 20, 150, 28],
            "circle-stroke-color": "#0B2150", "circle-stroke-width": 2,
          },
        });
        m.addLayer({
          id: "nombres", type: "symbol", source: "lieux", filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true },
          paint: { "text-color": "#0A1F47" },
        });
        // Full: open or closed for certain. Empty: hours unknown or to be confirmed.
        const plein = ["match", ["get", "etat"], "ouvert", "#7FE0A8", "ferme", "#A9BCDF", "#122E63"] as unknown as string;
        m.addLayer({
          id: "points", type: "circle", source: "lieux", filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": plein, "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 6, 16, 9],
            "circle-stroke-color": ["match", ["get", "etat"], ["ouvert", "ferme"], "#0B2150", "#C3D2EC"], "circle-stroke-width": 2,
          },
        });
        const nom: SymbolLayerSpecification["layout"] = { "text-field": ["get", "nom"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-anchor": "top", "text-offset": [0, 0.8], "text-max-width": 9 };
        m.addLayer({
          id: "noms", type: "symbol", source: "lieux", minzoom: 15, filter: ["!", ["has", "point_count"]],
          layout: nom,
          paint: { "text-color": "#FFFFFF", "text-halo-color": "#0B2150", "text-halo-width": 1.8 },
        });
        m.addLayer({ id: "ici", type: "circle", source: "ici", paint: { "circle-color": "#FFC58A", "circle-radius": 8, "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 3 } });
        m.addLayer({ id: "vus", type: "circle", source: "vus", paint: { "circle-color": plein, "circle-radius": 12, "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 4 } });
        m.addLayer({
          id: "vus-noms", type: "symbol", source: "vus",
          layout: { ...nom, "text-size": 15, "text-offset": [0, 1.1], "text-allow-overlap": true },
          paint: { "text-color": "#FFFFFF", "text-halo-color": "#0B2150", "text-halo-width": 2.5 },
        });
        setPrete(true);
        dire();
      });
      map.on("click", (e) => {
        // A fingertip is wider than a dot.
        const r = 20;
        const touches = map!.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ["points", "groupes"] });
        const loin = (f: (typeof touches)[number]) => {
          const p = map!.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
          return (p.x - e.point.x) ** 2 + (p.y - e.point.y) ** 2;
        };
        const f = touches.sort((a, b) => loin(a) - loin(b))[0];
        if (!f) return;
        if (f.properties.id) return rappels.current.onChoisir?.(f.properties.id);
        const centre = (f.geometry as GeoJSON.Point).coordinates as [number, number];
        (map!.getSource("lieux") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id).then((zoom) =>
          map!.easeTo({ center: centre, zoom: zoom + 0.3, duration: immobile() ? 0 : 450 })
        );
      });
      for (const couche of ["points", "groupes"]) {
        map.on("mouseenter", couche, () => (map!.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", couche, () => (map!.getCanvas().style.cursor = ""));
      }
    }).catch((e: unknown) => {
      if (finie) return;
      console.warn("street map", e);
      rappels.current.onPanne();
    });
    return () => {
      finie = true;
      clearTimeout(plier);
      carte.current = null;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (!prete) return;
    (carte.current?.getSource("lieux") as GeoJSONSource | undefined)?.setData(points(lieux, (l) => statut(l, moment).etat));
  }, [prete, lieux, moment]);

  useEffect(() => {
    if (!prete) return;
    const vus = [...choisis, survole].filter((l, i, tous): l is Lieu => !!l && tous.indexOf(l) === i);
    // One name each: the larger one replaces the other.
    carte.current?.setFilter("noms", ["all", ["!", ["has", "point_count"]], ["!", ["in", ["get", "id"], ["literal", vus.map((l) => l.id)]]]]);
    (carte.current?.getSource("vus") as GeoJSONSource | undefined)?.setData(points(vus, (l) => statut(l, moment).etat));
  }, [prete, choisis, survole, moment]);

  useEffect(() => {
    if (!prete) return;
    const ici = position ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [position.lng, position.lat] } }] : [];
    (carte.current?.getSource("ici") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: ici });
  }, [prete, position]);

  useEffect(() => {
    const map = carte.current;
    if (!prete || !map || !visee || visee === depart.current) return;
    const duration = immobile() ? 0 : 650;
    if ("centre" in visee) map.easeTo({ center: [visee.centre.lng, visee.centre.lat], zoom: visee.zoom, duration });
    else map.fitBounds(visee.cadre, { padding: BORDS, maxZoom: 15.5, duration });
  }, [prete, visee]);

  // A place chosen: brought back in sight, without changing the zoom of someone who set it.
  const seul = choisis.length === 1 ? choisis[0] : null;
  useEffect(() => {
    const map = carte.current;
    if (!prete || !map || !seul) return;
    map.easeTo({ center: [seul.lng, seul.lat], zoom: Math.max(map.getZoom(), 15.2), duration: immobile() ? 0 : 450 });
  }, [prete, seul]);

  return <div ref={boite} className="rues" role="region" aria-label={t.carteNom} />;
}
