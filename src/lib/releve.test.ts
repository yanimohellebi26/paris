import { describe, expect, it } from "vitest";
import lieux from "../../public/donnees/lieux.json";
import { dire, parPrix, prixMin } from "./releve";
import type { Lieu, Releve } from "./types";

const r = (x: Partial<Releve>): Releve => ({ id: 1, date: "début 2026", ...x });
describe("the prices of early 2026", () => {
  it("read the lowest figure, and do not take a half for a pint", () => {
    expect(prixMin(r({ pinteHH: "4,50 à 6 €" }), "pinteHH")).toBe(4.5);
    expect(prixMin(r({ pinteHH: "4 € le demi" }), "pinteHH")).toBeNull();
    expect(prixMin(r({}), "pinteHH")).toBeNull();
  });
  it("put the bars without a price last", () => {
    const l = (nom: string, pinteHH?: string) => ({ nom, releve: r({ pinteHH }) }) as Lieu;
    expect(parPrix([l("A"), l("B", "5 €"), l("C", "4 €"), { nom: "D" } as Lieu], "pinteHH").map((x) => x.nom)).toEqual(["C", "B", "A"]);
  });
  it("are all said in English", () => {
    const textes = (lieux as unknown as Lieu[]).flatMap((l) => (l.releve ? [...(l.musique ?? []), ...Object.entries(l.releve).filter(([k]) => k !== "id" && k !== "date").flatMap(([, v]) => v as string | string[])] : []));
    expect(textes.length).toBeGreaterThan(30);
    expect(textes.map((t) => dire(t, "en")).filter((t) => /[àéèô]|\d €|\bh\b|jusqu|soir/i.test(t))).toEqual([]);
    expect(dire("4 à 5,50 €", "en")).toBe("€4 to €5.50");
  });
});
