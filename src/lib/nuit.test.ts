import { describe, expect, it } from "vitest";
import { aVerifier, cetteNuit, courbe, estFerie, fiable, horloge, jourSemaine, lireHeure, minuteDeNuit, momentDe, momentParDefaut, semaine, statut } from "./nuit";
import type { Lieu, Plage } from "./types";

const H = 60;
const J = 1440;
const lieu = (plages?: Plage[], reste: Partial<Lieu> = {}): Lieu => ({
  id: "n1", nom: "Test", type: "bar", lat: 48.86, lng: 2.35, arrondissement: 11, quartier: "Roquette", source: "", ...(plages && { plages, horairesDate: "controle", horairesDu: "2026-12-01" }), ...reste,
});
/** 18:00 to 02:00, every day. */
const tousLesSoirs = Array.from({ length: 7 }, (_, j): Plage => [j * J + 18 * H, j * J + 26 * H]);

describe("the clock of Paris", () => {
  it("does not depend on the clock of the phone, in winter or in summer", () => {
    expect(momentDe(new Date("2026-12-18T21:30:00Z"))).toEqual({ jour: "2026-12-18", minute: 22 * H + 30 });
    expect(momentDe(new Date("2026-07-17T21:30:00Z"))).toEqual({ jour: "2026-07-17", minute: 23 * H + 30 });
  });
  it("keeps 01:30 in the night of the day before, until six", () => {
    expect(momentDe(new Date("2026-12-19T00:30:00Z"))).toEqual({ jour: "2026-12-18", minute: 25 * H + 30 });
    expect(momentDe(new Date("2026-12-19T04:59:00Z"))).toEqual({ jour: "2026-12-18", minute: 29 * H + 59 });
    expect(momentDe(new Date("2026-12-19T05:00:00Z"))).toEqual({ jour: "2026-12-19", minute: 6 * H });
  });
  it("changes month and year with the night", () => {
    expect(momentDe(new Date("2027-01-01T01:00:00Z"))).toEqual({ jour: "2026-12-31", minute: 26 * H });
  });
  it("shows this evening during the day, and now at night", () => {
    expect(momentParDefaut({ jour: "2026-12-18", minute: 11 * H }).minute).toBe(20 * H);
    expect(momentParDefaut({ jour: "2026-12-18", minute: 25 * H }).minute).toBe(25 * H);
  });
  it("reads and writes an hour of the address", () => {
    expect(lireHeure("0130")).toBe(25 * H + 30);
    expect(lireHeure("2300")).toBe(23 * H);
    expect(lireHeure("2500")).toBeNull();
    expect(lireHeure(null)).toBeNull();
    expect(horloge(25 * H + 5)).toBe("01:05");
  });
  it("knows Monday and the holidays that move", () => {
    expect(jourSemaine("2026-12-21")).toBe(0);
    expect(jourSemaine("2026-12-27")).toBe(6);
    expect(estFerie("2027-03-29")).toBe(true); // Easter Monday
    expect(estFerie("2027-05-06")).toBe(true); // Ascension
    expect(estFerie("2026-12-26")).toBe(false);
  });
});

describe("open or not", () => {
  it("says so when the hours are not known, instead of closed", () => {
    expect(statut(lieu(), { jour: "2026-12-18", minute: 23 * H })).toEqual({ etat: "inconnu" });
    expect(cetteNuit(lieu(), { jour: "2026-12-18", minute: 23 * H })).toBe(false);
  });
  it("runs through midnight", () => {
    const l = lieu(tousLesSoirs);
    expect(statut(l, { jour: "2026-12-18", minute: 23 * H })).toEqual({ etat: "ouvert", ferme: 26 * H });
    expect(statut(l, { jour: "2026-12-18", minute: 25 * H + 59 })).toEqual({ etat: "ouvert", ferme: 26 * H });
    expect(statut(l, { jour: "2026-12-18", minute: 26 * H })).toEqual({ etat: "ferme", ouvre: J + 18 * H });
    expect(statut(l, { jour: "2026-12-18", minute: 17 * H })).toEqual({ etat: "ferme", ouvre: 18 * H });
  });
  it("runs from Sunday night into Monday", () => {
    const l = lieu([[6 * J + 18 * H, 6 * J + 26 * H]]);
    expect(statut(l, momentDe(new Date("2026-12-21T00:30:00Z")))).toEqual({ etat: "ouvert", ferme: 26 * H });
  });
  it("closes on Saturday night at the hour of Saturday, not of Friday", () => {
    const l = lieu([[4 * J + 22 * H, 4 * J + 29 * H], [5 * J + 22 * H, 5 * J + 26 * H]]);
    expect(statut(l, { jour: "2026-12-18", minute: 28 * H }).etat).toBe("ouvert");
    expect(statut(l, { jour: "2026-12-19", minute: 28 * H }).etat).toBe("ferme");
  });
  it("joins an evening that the source cuts at 23:59", () => {
    const coupe = Array.from({ length: 7 }, (_, j): Plage[] => [[j * J, j * J + 2 * H], [j * J + 18 * H, j * J + J - 1]]).flat();
    expect(statut(lieu(coupe), { jour: "2026-12-18", minute: 23 * H + 59 })).toEqual({ etat: "ouvert", ferme: 26 * H });
    expect(semaine(lieu(coupe))).toEqual(Array.from({ length: 7 }, () => [[18 * H, 26 * H]]));
  });
  it("never closes when it is open round the clock", () => {
    const l = lieu([[0, 7 * J]]);
    for (const jour of ["2026-12-07", "2026-12-10", "2026-12-13"]) expect(statut(l, { jour, minute: 27 * H })).toMatchObject({ etat: "ouvert", ferme: null });
    expect(semaine(l)[3]).toEqual([[0, J]]);
  });
  it("is closed, with no date, when it is shut for the season", () => {
    expect(statut(lieu([]), { jour: "2026-12-18", minute: 20 * H })).toEqual({ etat: "ferme", ouvre: null });
  });
  it("does not know the hours of a public holiday, unless the source gives them", () => {
    const noel = { jour: "2026-12-25", minute: 21 * H };
    expect(statut(lieu(tousLesSoirs), noel)).toEqual({ etat: "ferie", soir: [18 * H, 26 * H] });
    expect(statut(lieu(tousLesSoirs, { ferie: [] }), noel)).toEqual({ etat: "ferme", ouvre: J + 18 * H });
    expect(statut(lieu(tousLesSoirs, { ferie: [[18 * H, 23 * H]] }), noel)).toEqual({ etat: "ouvert", ferme: 23 * H });
    // Still in doubt at one in the morning, and no longer the day after.
    expect(statut(lieu(tousLesSoirs), { ...noel, minute: 25 * H }).etat).toBe("ferie");
    expect(statut(lieu(tousLesSoirs), { jour: "2026-12-26", minute: 21 * H }).etat).toBe("ouvert");
  });
  it("keeps the night of the 24th out of the holiday, and does not promise when a place opens again", () => {
    const veille = { jour: "2026-12-24", minute: 25 * H };
    expect(statut(lieu(tousLesSoirs), veille)).toEqual({ etat: "ouvert", ferme: 26 * H });
    expect(statut(lieu(tousLesSoirs), { ...veille, minute: 27 * H })).toEqual({ etat: "ferme", ouvre: null });
    expect(statut(lieu([[0, 7 * J]]), { ...veille, minute: 23 * H })).toEqual({ etat: "ouvert", ferme: J });
  });
  it("never says open on hours that nobody checked for a year", () => {
    const soir = { jour: "2026-12-18", minute: 21 * H };
    const a = (reste: Partial<Lieu>) => statut(lieu(tousLesSoirs, reste), soir);
    expect(a({ horairesDu: "2025-12-18" }).etat).toBe("ouvert");
    expect(a({ horairesDu: "2025-12-17" })).toEqual({ etat: "aconfirmer", soir: [18 * H, 26 * H] });
    expect(a({ horairesDate: "modification" })).toEqual({ etat: "aconfirmer", soir: [18 * H, 26 * H] });
    // The hours of the place's own site age too.
    expect(fiable(lieu(tousLesSoirs, { horairesSource: "https://exemple.fr" }), "2028-01-01")).toBe(false);
  });
  it("puts aside, to be checked, what may be open: not what says closed tonight", () => {
    const vendredi = { jour: "2026-12-18", minute: 21 * H };
    const samedis = lieu([[5 * J + 18 * H, 5 * J + 26 * H]], { horairesDate: "modification" });
    expect(aVerifier(samedis, vendredi)).toBe(false);
    expect(aVerifier(samedis, { ...vendredi, jour: "2026-12-19" })).toBe(true);
    expect(aVerifier(lieu(), vendredi)).toBe(true);
    expect(aVerifier(lieu(tousLesSoirs), vendredi)).toBe(false);
  });
  it("keeps for tonight a club that opens later, not one that opens tomorrow", () => {
    const club = lieu([[4 * J + 23 * H + 45, 4 * J + 30 * H]]);
    expect(cetteNuit(club, { jour: "2026-12-18", minute: 20 * H })).toBe(true);
    expect(cetteNuit(club, { jour: "2026-12-17", minute: 20 * H })).toBe(false);
  });
});

describe("the night as a whole", () => {
  it("counts the open places at each half hour, from 17:00 to 06:00", () => {
    const c = courbe([lieu(tousLesSoirs), { ...lieu([[0, 7 * J]]), id: "n2" }, lieu()], "2026-12-18");
    expect(c).toHaveLength(27);
    expect(c[0]).toEqual({ minute: 17 * H, ouverts: 1 });
    expect(c.find((p) => p.minute === 25 * H)?.ouverts).toBe(2);
    expect(c.at(-1)).toEqual({ minute: 30 * H, ouverts: 1 });
  });
  it("places an event in its night", () => {
    expect(minuteDeNuit("2026-12-19T01:30:00+01:00", "2026-12-18")).toBe(25 * H + 30);
    expect(minuteDeNuit("2026-12-19T20:30:00+01:00", "2026-12-18")).toBeNull();
  });
});
