import { describe, expect, it } from "vitest";
import { arrondissements, barsData } from "../app/components/data";
import { addReview, bestFlags, filterBars, haversine, locate } from "./bars";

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

  it("combines filters", () => {
    const result = filterBars(barsData, { type: "club", priceLevel: 2 });
    expect(names(result)).toEqual(["Le Zazou", "La Bellevilloise"]);
  });

  it("keeps only bars within the radius, nearest first", () => {
    const center = locate("Châtelet")!;
    const distances = filterBars(barsData, { center, radiusKm: 1 }).map((b) => haversine(center, b));
    expect(distances.length).toBeGreaterThan(0);
    expect(Math.max(...distances)).toBeLessThanOrEqual(1);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it("puts unknown prices last in both price orders", () => {
    const unknown = barsData.filter((b) => b.prixMinHH === 0).length;
    for (const sortBy of ["price-asc", "price-desc"] as const) {
      const prices = filterBars(barsData, { sortBy }).map((b) => b.prixMinHH);
      expect(prices.slice(-unknown).every((p) => p === 0)).toBe(true);
      expect(prices.slice(0, -unknown).every((p) => p > 0)).toBe(true);
    }
  });

  it("does not reorder the source data", () => {
    const before = names(barsData);
    filterBars(barsData, { sortBy: "rating-desc" });
    expect(names(barsData)).toEqual(before);
  });

  it("shows nothing when the favorites list is empty", () => {
    expect(filterBars(barsData, { onlyIds: [] })).toEqual([]);
  });
});

describe("addReview", () => {
  it("updates the average and the count without mutating the bar", () => {
    const bar = { ...barsData[0], rating: 4, totalRatings: 3, reviews: [] };
    const updated = addReview(bar, { id: 1, author: "Test", rating: 2, comment: "ok", date: "2026-01-01" });
    expect(updated.rating).toBe(3.5);
    expect(updated.totalRatings).toBe(4);
    expect(updated.reviews).toHaveLength(1);
    expect(bar.reviews).toHaveLength(0);
  });
});

describe("bestFlags", () => {
  it("never declares an unknown value the best", () => {
    expect(bestFlags([0, 4, 5], true)).toEqual([false, true, false]);
    expect(bestFlags([0, 0], true)).toEqual([false, false]);
  });
});

describe("data", () => {
  it("has unique ids and only arrondissements offered by the filter", () => {
    expect(new Set(barsData.map((b) => b.id)).size).toBe(barsData.length);
    expect(barsData.every((b) => arrondissements.includes(b.arrondissement))).toBe(true);
  });
});
