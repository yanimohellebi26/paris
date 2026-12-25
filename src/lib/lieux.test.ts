import { describe, expect, it } from "vitest";
import { chercher, coin, dansZone, endroits, limace, ouvertsDHabitude, quiVaut, selection, ZONES } from "./lieux";
import type { Lieu, Photo, Plage } from "./types";

const H = 60, J = 1440;
const soirs = (de: number, a: number): Plage[] => Array.from({ length: 7 }, (_, j) => [j * J + de * H, j * J + a * H]);
const photo = { sujet: "lieu" } as Photo;
let n = 0;
/** Each new place stands in another official neighbourhood, far from the areas that have a name. */
const lieu = (x: Partial<Lieu> = {}): Lieu => ({
  id: `n${++n}`, nom: "Test", type: "bar", lat: 48.83, lng: 2.28, arrondissement: 15, quartier: `Q${n}`, source: "", plages: soirs(18, 26), horairesDate: "controle", horairesDu: "2026-12-01", ...x,
});
const soir = { jour: "2026-12-18", minute: 21 * H };

describe("the places put forward", () => {
  it("start with those that have their own photo, then those whose site gives the hours", () => {
    const [rien, site, avec] = [lieu(), lieu({ horairesSource: "https://exemple.fr" }), lieu({ photo })];
    expect(selection([rien, site, avec], soir.jour, 3)).toEqual([avec, site, rien]);
    expect(selection([lieu({ photo: { sujet: "quartier" } as Photo }), avec], soir.jour, 1)).toEqual([avec]);
  });
  it("never come twice from one area, nor more than twice from one kind", () => {
    const pubs = Array.from({ length: 4 }, () => lieu({ type: "pub", photo }));
    const bar = lieu();
    expect(selection([...pubs, bar], soir.jour, 6)).toHaveLength(3);
    expect(selection([lieu({ quartier: "Bercy" }), lieu({ quartier: "Bercy" })], soir.jour, 6)).toHaveLength(1);
  });
  it("take turns: the same all evening, others on other days", () => {
    const tous = Array.from({ length: 30 }, () => lieu());
    const noms = (jour: string) => selection(tous, jour, 3).map((l) => l.id).join();
    expect(noms("2026-12-18")).toBe(noms("2026-12-18"));
    expect(new Set(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"].map(noms)).size).toBeGreaterThan(1);
  });
  it("stay open for an hour at least, and on hours that were checked", () => {
    const bon = lieu();
    expect(quiVaut([bon, lieu({ plages: soirs(18, 21.5) }), lieu({ plages: [[0, 7 * J]] }), lieu({ horairesDate: "modification" }), lieu({ plages: undefined })], soir)).toEqual([bon]);
  });
  it("are those of an ordinary week on a public holiday, and only then", () => {
    const l = lieu();
    expect(ouvertsDHabitude([l], soir)).toEqual([]);
    expect(quiVaut([l], { ...soir, jour: "2026-12-25" })).toEqual([]);
    expect(ouvertsDHabitude([l, lieu({ horairesDate: "modification" })], { ...soir, jour: "2026-12-25" })).toEqual([l]);
  });
});

describe("areas and names", () => {
  it("gives each place to one area at most", () => {
    const l = lieu({ lat: 48.8815, lng: 2.3372 });
    expect(coin(l)).toBe("Pigalle");
    expect(ZONES.filter((z) => dansZone(l, z))).toHaveLength(1);
    expect(coin(lieu({ quartier: "Bel-Air" }))).toBe("Bel\u2011Air");
  });
  it("finds a name without its accents, and an area from what people type", () => {
    const l = lieu({ nom: "Café Chéri(e)" });
    expect(chercher([l, lieu()], "cheri")).toEqual([l]);
    expect(endroits("11e")).toEqual([{ arrondissement: 11 }]);
    expect(endroits("menilm")).toMatchObject([{ zone: { id: "oberkampf" } }]);
    expect(limace("Café Chéri(e)")).toBe("cafe-cheri-e");
    expect(limace("夜")).toBe("lieu");
  });
});
