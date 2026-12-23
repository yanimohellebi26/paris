import { describe, expect, it } from "vitest";
import { arrondissements, barsData, quartiers } from "../app/components/data";
import { filterBars, groupBars, haversine, locate, lowestFlags } from "./bars";

const names = (bars: { name: string }[]) => bars.map((b) => b.name);

describe("locate", () => {
  it("ignores accents, case and hyphens", () => {
    expect(locate("Châtelet")).toEqual(locate("chatelet"));
    expect(locate("Châtelet")).not.toBeNull();
    expect(locate("Saint-Germain-des-Prés")).toEqual(locate("saint germain"));
  });

  it("prefers the neighbourhood over the city", () => {
    expect(locate("Pigalle, Paris")).toEqual(locate("Pigalle"));
    expect(locate("Pigalle, Paris")).not.toEqual(locate("Paris"));
  });

  it("returns null for an unknown place", () => {
    expect(locate("Marseille")).toBeNull();
  });
});

describe("haversine", () => {
  it("measures one degree of latitude as about 111 km", () => {
    expect(haversine({ lat: 48, lng: 2 }, { lat: 49, lng: 2 })).toBeCloseTo(111.19, 1);
  });
});

describe("filterBars", () => {
  it("searches without accents, including in music styles", () => {
    expect(names(filterBars(barsData, { query: "cafe cherie" }))).toEqual(["Café Chérie"]);
    expect(names(filterBars(barsData, { query: "salsa" }))).toEqual(["Le Comptoir Général"]);
  });

  it("combines type, music and arrondissement", () => {
    expect(names(filterBars(barsData, { type: "club", musique: "Rock" }))).toEqual([
      "La Bellevilloise",
      "Le Bus Palladium",
    ]);
    expect(names(filterBars(barsData, { type: "club", musique: "Rock", arrondissement: "20e" }))).toEqual([
      "La Bellevilloise",
    ]);
  });

  it("leaves out unknown prices when a highest price is set", () => {
    const result = filterBars(barsData, { maxPinte: 4 });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((b) => b.prixMinHH !== null && b.prixMinHH <= 4)).toBe(true);
  });

  it("keeps only bars within the radius, nearest first", () => {
    const center = locate("Châtelet")!;
    const distances = filterBars(barsData, { center, radiusKm: 1 }).map((b) => haversine(center, b));
    expect(distances.length).toBeGreaterThan(0);
    expect(Math.max(...distances)).toBeLessThanOrEqual(1);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it("puts unknown prices last in both price orders", () => {
    const unknown = barsData.filter((b) => b.prixMinHH === null).length;
    expect(unknown).toBeGreaterThan(0);
    for (const sortBy of ["price-asc", "price-desc"] as const) {
      const prices = filterBars(barsData, { sortBy }).map((b) => b.prixMinHH);
      const known = prices.slice(0, -unknown).map(Number);
      expect(prices.slice(-unknown).every((p) => p === null)).toBe(true);
      expect(known).toEqual([...known].sort((a, b) => (sortBy === "price-asc" ? a - b : b - a)));
    }
  });

  it("does not reorder the source data", () => {
    const before = names(barsData);
    filterBars(barsData, { sortBy: "price-desc" });
    expect(names(barsData)).toEqual(before);
  });

  it("shows nothing when the favorites list is empty", () => {
    expect(filterBars(barsData, { onlyIds: [] })).toEqual([]);
  });
});

describe("groupBars", () => {
  it("places every bar on exactly one face, by neighbourhood", () => {
    const groupes = groupBars(barsData, false);
    expect(groupes.map((g) => g.nom)).toEqual(quartiers.map((q) => q.nom));
    const ids = groupes.flatMap((g) => g.bars.map((b) => b.id)).sort((a, b) => a - b);
    expect(ids).toEqual(barsData.map((b) => b.id).sort((a, b) => a - b));
  });

  it("drops the neighbourhoods left empty by the filters", () => {
    const groupes = groupBars(filterBars(barsData, { arrondissement: "10e" }), false);
    expect(groupes.map((g) => g.nom)).toEqual(["Canal Saint-Martin"]);
  });

  it("keeps the order of a sorted list", () => {
    const tri = filterBars(barsData, { sortBy: "price-asc" });
    const groupes = groupBars(tri, true);
    expect(groupes.flatMap((g) => names(g.bars))).toEqual(names(tri));
    expect(groupes.every((g) => g.bars.length <= 3)).toBe(true);
  });
});

describe("lowestFlags", () => {
  it("never declares an unknown value the lowest", () => {
    expect(lowestFlags([null, 4, 5])).toEqual([false, true, false]);
    expect(lowestFlags([null, null])).toEqual([false, false]);
  });
});

describe("data", () => {
  it("has unique ids and only arrondissements offered by the filter", () => {
    expect(new Set(barsData.map((b) => b.id)).size).toBe(barsData.length);
    expect(barsData.every((b) => arrondissements.includes(b.arrondissement))).toBe(true);
  });

  it("holds no rating, review count or testimonial", () => {
    for (const bar of barsData) {
      expect(Object.keys(bar).filter((k) => /rating|review|note|avis/i.test(k))).toEqual([]);
    }
  });

  it("prints on each poster a price that matches the record", () => {
    for (const bar of barsData.filter((b) => b.prixMinHH !== null)) {
      expect(Number.parseFloat(bar.affiche.gros.replace(",", "."))).toBe(bar.prixMinHH);
    }
  });
});
