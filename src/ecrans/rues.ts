/** The streets of Paris at night: OpenFreeMap's dark style, in the blue of the site, with the river and the metro easy to find. */
import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

const STYLE = "https://tiles.openfreemap.org/styles/dark";

const C = { sol: "#122E63", bati: "#163570", rue: "#2C4F90", grande: "#4469AE", eau: "#071630", vert: "#15405F", texte: "#C3D2EC", halo: "#0B2150" };

const PEINTURE: Record<string, Record<string, unknown>> = {
  background: { "background-color": C.sol },
  landuse_residential: { "fill-color": C.sol },
  landcover_wood: { "fill-color": C.vert, "fill-opacity": 1 },
  landuse_park: { "fill-color": C.vert, "fill-opacity": 1 },
  building: { "fill-color": C.bati, "fill-outline-color": "#1C3D7C" },
  water: { "fill-color": C.eau },
  waterway: { "line-color": C.eau },
  water_name: { "text-color": "#8FA9D6", "text-halo-color": C.eau },
  road_area_pier: { "fill-color": C.sol },
  road_pier: { "line-color": C.sol },
  highway_path: { "line-color": C.rue, "line-opacity": 0.6 },
  highway_minor: { "line-color": C.rue },
  highway_major_casing: { "line-color": C.halo },
  highway_major_inner: { "line-color": C.grande },
  highway_major_subtle: { "line-color": C.grande },
  highway_motorway_casing: { "line-color": C.halo },
  highway_motorway_inner: { "line-color": C.grande },
  highway_motorway_subtle: { "line-color": C.grande },
  railway: { "line-color": "#24427C" },
  railway_dashline: { "line-color": C.sol },
  railway_transit: { "line-color": "#24427C" },
  railway_transit_dashline: { "line-color": C.sol },
  railway_minor: { "line-color": "#24427C" },
  railway_minor_dashline: { "line-color": C.sol },
};
const BRUIT = /oneway|^boundary|^aeroway|shield|^place_(state|country)|ice_shelf|glacier/;

const METRO: LayerSpecification = {
  id: "metro",
  type: "symbol",
  source: "openmaptiles",
  "source-layer": "poi",
  minzoom: 13.2,
  filter: ["all", ["==", ["get", "class"], "railway"], ["in", ["get", "subclass"], ["literal", ["subway", "station"]]]],
  layout: {
    "text-field": ["concat", "M ", ["coalesce", ["get", "name:fr"], ["get", "name"]]],
    "text-font": ["Noto Sans Bold"],
    "text-size": 12,
    "text-max-width": 9,
    "text-padding": 8,
  },
  paint: { "text-color": "#FFFFFF", "text-halo-color": C.halo, "text-halo-width": 1.6, "text-opacity": 0.85 },
};

export async function styleDeNuit(): Promise<StyleSpecification> {
  const r = await fetch(STYLE);
  if (!r.ok) throw new Error(`style ${r.status}`);
  const style = (await r.json()) as StyleSpecification;
  const layers = style.layers
    .filter((l) => !BRUIT.test(l.id))
    .map((l) => {
      const texte = l.type === "symbol" && !PEINTURE[l.id] ? { "text-color": C.texte, "text-halo-color": C.halo, "text-halo-width": 1.2 } : undefined;
      const paint: Record<string, unknown> = { ...l.paint, ...PEINTURE[l.id], ...texte };
      // A pattern hides the colour, and its picture is missing from the sprite.
      delete paint["fill-pattern"];
      const layout: Record<string, unknown> = { ...l.layout };
      // Names as they are written on the street signs, in both languages.
      if (layout["text-field"] && l.id !== "water_name") layout["text-field"] = ["coalesce", ["get", "name:fr"], ["get", "name"]];
      return { ...l, paint, layout } as LayerSpecification;
    });
  return { ...style, layers: [...layers, METRO] };
}
