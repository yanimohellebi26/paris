import { describe, expect, it } from "vitest";
import { lireInvitation, parametres, rendezVous } from "./invitation";
import { ZONES } from "./lieux";
import { aPied, certitude, premiers, suivants } from "./soiree";
import type { Lieu, Plage } from "./types";

const H = 60, J = 1440;
const soirs = (de: number, a: number): Plage[] => Array.from({ length: 7 }, (_, j) => [j * J + de * H, j * J + a * H]);
const su = { horairesDate: "controle" as const, horairesDu: "2026-12-01" };
const bastille = ZONES.find((z) => z.id === "bastille")!;
let n = 0;
const lieu = (x: Partial<Lieu> = {}): Lieu => ({ id: `n${++n}`, nom: "Test", type: "bar", lat: bastille.lat, lng: bastille.lng, arrondissement: 11, quartier: "Roquette", source: "", ...x });
const soir = { jour: "2026-12-18", minute: 21 * H };

describe("an evening in two stops", () => {
  it("offers what is known to be open, then the likely, then the unknown, and never what is closed", () => {
    const [ouvert, probable, inconnu] = [lieu({ plages: soirs(18, 26), ...su }), lieu({ plages: soirs(18, 26), horairesDate: "modification" }), lieu()];
    const fermes = [lieu({ plages: soirs(9, 20), ...su }), lieu({ plages: soirs(9, 20), horairesDate: "modification" }), lieu({ plages: soirs(18, 21.25), ...su })];
    expect(premiers([inconnu, ...fermes, probable, ouvert], bastille, soir)).toEqual([ouvert, probable, inconnu]);
    expect(certitude(ouvert, { ...soir, jour: "2026-12-25" })).toBe(1);
  });
  it("looks for the next stop within a walk, of the kind that was asked for", () => {
    const bar = lieu();
    const [club, salle, loin] = [lieu({ type: "club" }), lieu({ type: "concert" }), lieu({ type: "club", lat: 48.8815, lng: 2.3372 })];
    expect(suivants([bar, club, salle, loin], bar, "danser", soir)).toEqual([club]);
    expect(suivants([bar, club, salle, loin], bar, "concerts", soir)).toEqual([salle]);
  });
  it("counts the walk longer than the crow flies", () => {
    expect(aPied({ lat: 48.86, lng: 2.35 }, { lat: 48.869, lng: 2.35 })).toBe(17); // 1 000 m
    expect(aPied(bastille, bastille)).toBe(1);
  });
});

describe("an outing in a link", () => {
  const bon = { l: "n1,w22,releve-4", j: "2027-01-08", h: "2030", de: "Inès", rdv: "Métro Bastille, sortie Lappe", mot: "À vendredi" };
  it("comes back as it was sent", () => {
    expect(parametres(lireInvitation(new URLSearchParams(bon)))).toEqual(bon);
  });
  it("drops what is not a place, a day, an hour, and cuts what is too long", () => {
    const i = lireInvitation(new URLSearchParams({ l: "n1,n1,javascript:x,n2,n3,n4,n5", j: "2027-02-31", h: "2599", de: "a".repeat(500), mot: "un\n\u202Edeux" }));
    expect(i).toMatchObject({ lieux: ["n1", "n2", "n3", "n4"], jour: "", heure: "", mot: "un deux" });
    expect(i.de).toHaveLength(40);
  });
  it("goes into a calendar at the hour of Paris, after midnight included", () => {
    const ics = rendezVous({ ...lireInvitation(new URLSearchParams(bon)), heure: "0030" }, "Sortie", [], "https://exemple.fr/?a=1,2");
    expect(ics).toContain("DTSTART;TZID=Europe/Paris:20270109T003000");
    expect(ics).toContain("LOCATION:Métro Bastille\\, sortie Lappe");
  });
});
