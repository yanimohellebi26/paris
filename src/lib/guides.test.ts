import { describe, expect, it } from "vitest";
import brut from "../../public/donnees/lieux.json";
import { PHOTOS_ZONES } from "../ecrans/photos";
import { chiffres, GUIDES, NOMMES } from "./guides";
import { dansZone, ZONES } from "./lieux";
import type { Lieu } from "./types";

const lieux = brut as unknown as Lieu[];
const zones = ZONES.filter((z) => GUIDES[z.id]);

describe("the pages of the areas, on the published data", () => {
  it("are eight, each with a photo", () => {
    expect(zones).toHaveLength(8);
    expect(zones.map((z) => z.id).sort()).toEqual(Object.keys(PHOTOS_ZONES).sort());
  });
  it.each(zones.map((z) => [z.id, z] as const))("only name places that are in the data: %s", (id, zone) => {
    const la = lieux.filter((l) => dansZone(l, zone)).map((l) => l.nom);
    expect(NOMMES[id].filter((n) => !la.includes(n))).toEqual([]);
  });
  it.each(zones.map((z) => [z.id, z] as const))("never print a zero for want of a street: %s", (id, zone) => {
    const c = chiffres(lieux, zone);
    for (const langue of ["fr", "en"] as const) expect(GUIDES[id][langue](c)).not.toMatch(/\b0\b/);
  });
  it("say true things of their streets", () => {
    const c = (id: string) => chiffres(lieux, ZONES.find((z) => z.id === id)!);
    expect(c("halles").rues[0][0]).toBe("rue saint-denis");
    expect(c("oberkampf").rues.slice(0, 3).map(([r]) => r).sort()).toEqual(["rue jean-pierre timbaud", "rue oberkampf", "rue saint-maur"]);
    expect(c("latin").pubs).toBe(Math.max(...zones.map((z) => chiffres(lieux, z).pubs)));
    expect(c("marais").lgbt).toBe(Math.max(...zones.map((z) => chiffres(lieux, z).lgbt)));
    const pigalle = lieux.filter((l) => dansZone(l, ZONES.find((z) => z.id === "pigalle")!));
    expect(pigalle.filter((l) => l.arrondissement === 9).length).toBeGreaterThan(pigalle.length / 2);
  });
});
