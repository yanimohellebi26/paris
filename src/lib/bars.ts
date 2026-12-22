import type { Bar, Review } from "../app/components/data";

export interface Coords {
  lat: number;
  lng: number;
}

export type SortOption =
  | "default"
  | "price-asc"
  | "price-desc"
  | "rating-desc"
  | "rating-asc"
  | "reviews-desc";

export interface BarFilters {
  query?: string;
  arrondissement?: string;
  priceLevel?: number | null;
  type?: string | null;
  minRating?: number;
  /** When set, only the bars with these ids are kept (favorites view). */
  onlyIds?: number[] | null;
  center?: Coords | null;
  radiusKm?: number;
  sortBy?: SortOption;
}

const knownLocations: Record<string, Coords> = {
  chatelet: { lat: 48.8584, lng: 2.3471 },
  "les halles": { lat: 48.8622, lng: 2.3462 },
  montmartre: { lat: 48.8867, lng: 2.3431 },
  bastille: { lat: 48.8533, lng: 2.3692 },
  republique: { lat: 48.8675, lng: 2.3637 },
  oberkampf: { lat: 48.865, lng: 2.378 },
  belleville: { lat: 48.8718, lng: 2.385 },
  pigalle: { lat: 48.8822, lng: 2.3375 },
  odeon: { lat: 48.852, lng: 2.339 },
  "saint germain": { lat: 48.8539, lng: 2.3345 },
  "quartier latin": { lat: 48.849, lng: 2.347 },
  mouffetard: { lat: 48.843, lng: 2.35 },
  "canal saint martin": { lat: 48.871, lng: 2.366 },
  opera: { lat: 48.8712, lng: 2.3318 },
  nation: { lat: 48.8483, lng: 2.3953 },
  "gare du nord": { lat: 48.8809, lng: 2.3553 },
  "gare de lyon": { lat: 48.8443, lng: 2.3739 },
  rivoli: { lat: 48.8568, lng: 2.347 },
  "saint honore": { lat: 48.8653, lng: 2.3275 },
  villette: { lat: 48.889, lng: 2.394 },
  menilmontant: { lat: 48.866, lng: 2.384 },
  // Last on purpose: "Pigalle, Paris" must resolve to Pigalle.
  paris: { lat: 48.8566, lng: 2.3522 },
};

/** Lowercase, without accents, hyphens and apostrophes turned into spaces. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Coordinates of a known Paris neighbourhood, or null when none matches. */
export function locate(address: string): Coords | null {
  const normalized = normalize(address);
  const match = Object.entries(knownLocations).find(([key]) => normalized.includes(key));
  return match ? match[1] : null;
}

/** Great-circle distance in kilometres. */
export function haversine(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function filterBars(bars: Bar[], filters: BarFilters): Bar[] {
  const {
    query = "",
    arrondissement = "Tous",
    priceLevel = null,
    type = null,
    minRating = 0,
    onlyIds = null,
    center = null,
    radiusKm = 3,
    sortBy = "default",
  } = filters;
  const q = normalize(query);

  const result = bars.filter(
    (b) =>
      (!onlyIds || onlyIds.includes(b.id)) &&
      (!q || [b.name, b.quartier, b.description, b.address, ...b.musique].some((t) => normalize(t).includes(q))) &&
      (arrondissement === "Tous" || b.arrondissement === arrondissement) &&
      (!priceLevel || b.priceLevel === priceLevel) &&
      (!type || b.type === type) &&
      b.rating >= minRating &&
      (!center || haversine(center, b) <= radiusKm)
  );

  switch (sortBy) {
    // Bars without a known price (prixMinHH = 0) always go last.
    case "price-asc":
      return result.sort((a, b) => (a.prixMinHH || Infinity) - (b.prixMinHH || Infinity) || 0);
    case "price-desc":
      return result.sort((a, b) => b.prixMinHH - a.prixMinHH);
    case "rating-desc":
      return result.sort((a, b) => b.rating - a.rating);
    case "rating-asc":
      return result.sort((a, b) => a.rating - b.rating);
    case "reviews-desc":
      return result.sort((a, b) => b.totalRatings - a.totalRatings);
    default:
      return center ? result.sort((a, b) => haversine(center, a) - haversine(center, b)) : result;
  }
}

/** Returns the bar with the review on top and its average updated. */
export function addReview(bar: Bar, review: Review): Bar {
  const totalRatings = bar.totalRatings + 1;
  return {
    ...bar,
    reviews: [review, ...bar.reviews],
    totalRatings,
    rating: (bar.rating * bar.totalRatings + review.rating) / totalRatings,
  };
}

/** For each value, whether it is the best one. Zero means "unknown" and never wins. */
export function bestFlags(values: number[], lowerIsBetter = false): boolean[] {
  const known = values.filter((v) => v > 0);
  if (known.length === 0) return values.map(() => false);
  const best = lowerIsBetter ? Math.min(...known) : Math.max(...known);
  return values.map((v) => v === best);
}

export function formatRating(rating: number): string {
  return `${rating.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}/5`;
}
