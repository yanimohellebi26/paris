// @vitest-environment node
/** What is about to be published. The weekly collection stops here when something is wrong. */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RACINE, lire } from "./commun.ts";
import { GENRES } from "./lieux.ts";
import type { Lieu, Photo, Sortie } from "./types.ts";

const lieux = lire<Lieu[]>("public/donnees/lieux.json");
/** Put on line by hand, or not at all. */
const agenda = lire<Sortie[]>("public/donnees/agenda.json", []);
const etat = lire<{ collecte: string; agenda?: { sorties: number }; comptes: Record<string, number>; origine: { rattaches: number; retires: unknown[] } }>("public/donnees/etat.json");
interface Transports {
  valable: { du: string; au: string };
  quartiers: Record<string, { stations: string[]; noctilien: string[] }>;
  stations: { nom: string; metro: { ligne: string; vers: string; semaine?: string; vendredi?: string; samedi?: string }[] }[];
}
const transports = lire<Transports>("public/donnees/transports.json");

const dansParis = (p: { lat: number; lng: number }) => p.lat > 48.81 && p.lat < 48.91 && p.lng > 2.22 && p.lng < 2.47;
/** The names that break a rule: a failing test says which. */
const fautifs = <T extends { id: string }>(l: readonly T[], juste: (x: T) => boolean) => l.filter((x) => !juste(x)).map((x) => x.id);
const INTERDITS = /tripadvisor|yelp|google\.|eventbrite|shotgun|dice\.fm|meetup|ra\.co|residentadvisor/i;

describe("places on line", () => {
  it("are numerous, and each there once", () => {
    expect(lieux.length).toBeGreaterThan(1500);
    expect(new Set(lieux.map((l) => l.id)).size).toBe(lieux.length);
    expect(etat.comptes.lieux).toBe(lieux.length);
  });
  it("stand in Paris, with an address in their arrondissement", () => {
    expect(fautifs(lieux, dansParis)).toEqual([]);
    expect(fautifs(lieux, (l) => !l.adresse || l.adresse.endsWith(`, ${75000 + l.arrondissement} Paris`))).toEqual([]);
    expect(fautifs(lieux, (l) => l.quartier in transports.quartiers)).toEqual([]);
  });
  it("have a type and kinds the site knows", () => {
    expect(fautifs(lieux, (l) => ["bar", "pub", "club", "concert"].includes(l.type) && (l.genres ?? []).every((g) => (GENRES as readonly string[]).includes(g)))).toEqual([]);
  });
  it("date their hours, never in the future, and never show a week that is not one", () => {
    const demain = new Date(Date.parse(etat.collecte) + 86_400_000).toISOString().slice(0, 10);
    expect(fautifs(lieux, (l) => !l.horaires === !l.plages && !l.horaires === !l.horairesDu && !l.horaires === !l.horairesDate && (l.horairesDu ?? "") < demain)).toEqual([]);
    expect(fautifs(lieux, (l) => (l.plages ?? []).every(([a, b], i, t) => a >= 0 && a < 10080 && b > a && b <= 11520 && (i === 0 || a >= t[i - 1][1])))).toEqual([]);
  });
  it("carry no link to a site we do not take from", () => {
    expect(fautifs(lieux, (l) => !INTERDITS.test(l.site ?? ""))).toEqual([]);
    expect(fautifs(lieux, (l) => /^https?:\/\//.test(l.source))).toEqual([]);
  });
  it("account for the 17 bars of the first version", () => {
    const poses = lieux.flatMap((l) => (l.releve ? [l.releve] : []));
    expect(poses.every((r) => r.date === "début 2026")).toBe(true);
    expect(new Set(poses.map((r) => r.id)).size + etat.origine.retires.length).toBe(17);
  });
  it("have a small square of their own photo for the lists", () => {
    expect(lieux.filter((l) => l.photo?.sujet === "lieu" && !existsSync(`${RACINE}public/photos/vignettes/${l.photo.fichier.split("/").pop()}`)).map((l) => l.nom)).toEqual([]);
  });
  it("show free photos only, with their credit, light enough for a phone", () => {
    const photos = lieux.flatMap((l) => (l.photo ? [l.photo] : [])) as Photo[];
    const faux = photos.filter((p) =>
      !/^(CC0|CC BY(-SA)? \d\.\d( [a-z]{2})?|Domaine public|Licence Ouverte)/.test(p.licence) || !p.auteur || !p.alt || !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source) ||
      !existsSync(`${RACINE}public/${p.fichier}`) || statSync(`${RACINE}public/${p.fichier}`).size > 120_000);
    expect(faux.map((p) => p.fichier)).toEqual([]);
  });
});

it("announces an agenda only when there is one", () => {
  expect(etat.agenda?.sorties ?? 0).toBe(agenda.length);
});

describe.runIf(agenda.length)("events on line", () => {
  it("are to come, in order, and each there once", () => {
    expect(new Set(agenda.map((s) => s.id)).size).toBe(agenda.length);
    expect(agenda.every((s, i) => i === 0 || Date.parse(agenda[i - 1].debut) <= Date.parse(s.debut))).toBe(true);
  });
  it("take place in Paris, in the evening or at night, at the hour of Paris", () => {
    expect(fautifs(agenda, (s) => s.lat === undefined || dansParis({ lat: s.lat, lng: s.lng! }))).toEqual([]);
    expect(fautifs(agenda, (s) => /T\d\d:\d\d:00\+0[12]:00$/.test(s.debut))).toEqual([]);
    expect(fautifs(agenda, (s) => !s.fin || Date.parse(s.fin) > Date.parse(s.debut))).toEqual([]);
    expect(fautifs(agenda, (s) => Number(s.debut.slice(11, 13)) >= 16 || Number(s.debut.slice(11, 13)) < 6)).toEqual([]);
  });
  it("point to paris.fr", () => {
    expect(fautifs(agenda, (s) => new URL(s.lien).hostname.endsWith("paris.fr") && !INTERDITS.test(s.billets ?? ""))).toEqual([]);
  });
});

describe("the way home on line", () => {
  it("covers the 80 neighbourhoods and every line", () => {
    const noms = new Set(transports.stations.map((s) => s.nom));
    expect(Object.keys(transports.quartiers)).toHaveLength(80);
    expect(Object.entries(transports.quartiers).filter(([, q]) => !q.stations.length || !q.noctilien.length || q.stations.some((s) => !noms.has(s))).map(([n]) => n)).toEqual([]);
    expect(new Set(transports.stations.flatMap((s) => s.metro.map((m) => m.ligne))).size).toBe(16);
  });
  it("gives last departures between 22:00 and 02:59, and says until when", () => {
    const heures = transports.stations.flatMap((s) => s.metro.flatMap((m) => [m.semaine, m.vendredi, m.samedi].filter(Boolean) as string[]));
    expect(heures.filter((h) => !/^(2[23]|0[0-2]):[0-5]\d$/.test(h))).toEqual([]);
    expect(transports.valable.au > transports.valable.du).toBe(true);
  });
});

it("never sends a robot to the API of the City of Paris, which its robots.txt closes", () => {
  const code = readdirSync(`${RACINE}scripts/donnees`).filter((f) => !f.endsWith(".test.ts")).map((f) => readFileSync(`${RACINE}scripts/donnees/${f}`, "utf8")).join("\n");
  expect(code).not.toMatch(/opendata\.paris\.fr\/api/);
});
