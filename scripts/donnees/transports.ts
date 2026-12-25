/**
 * The way home: last metro of each station, and the night buses (Noctilien) of each neighbourhood.
 *
 * Source: planned timetables of Île-de-France Mobilités (NeTEx), served without an account by the national access point,
 * transport.data.gouv.fr. Licence Mobilités: what is derived from it stays under the same licence, in its own file.
 *
 *   node scripts/donnees/transports.ts [--hors-ligne]
 */
import { execFileSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { RACINE, lire, metres } from "./commun.ts";
import { estFerie } from "./horaires.ts";
import { USER_AGENT } from "./sources.ts";
import { quartierDe } from "./zones.ts";
import type { Quartier } from "./zones.ts";
import type { Position } from "./types.ts";

const URL_NETEX = "https://proxy.transport.data.gouv.fr/resource/idfm-prim-iboo-netex";
const DOSSIER = `${RACINE}.travail/transports/`;
const ZIP = `${DOSSIER}netex.zip`;

export type Nuit = "semaine" | "vendredi" | "samedi";
export interface DernierMetro {
  ligne: string;
  vers: string;
  /** Last departure, "00:43". "semaine" stands for the nights of Sunday to Thursday. */
  semaine?: string;
  vendredi?: string;
  samedi?: string;
}

/** Lambert 93 to degrees (inverse conformal conic, GRS80). */
export function lambert93(x: number, y: number): Position {
  const [n, c, xs, ys, e] = [0.725607765, 11754255.426, 700000, 12655612.05, 0.08181919106];
  const r = Math.hypot(x - xs, y - ys), iso = -Math.log(r / c) / n;
  let phi = 2 * Math.atan(Math.exp(iso)) - Math.PI / 2;
  for (let i = 0; i < 8; i++) phi = 2 * Math.atan(((1 + e * Math.sin(phi)) / (1 - e * Math.sin(phi))) ** (e / 2) * Math.exp(iso)) - Math.PI / 2;
  return { lat: (phi * 180) / Math.PI, lng: 3 + ((Math.atan((x - xs) / (ys - y)) / n) * 180) / Math.PI };
}

/** Which night a date belongs to, or null for the days whose timetable is not the usual one. */
export function nuitDe(date: string): Nuit | null {
  const [a, m, j] = date.split("-").map(Number);
  const d = new Date(a, m - 1, j), veille = new Date(a, m - 1, j + 1);
  if (estFerie(d) || estFerie(veille) || (m === 12 && j >= 24) || (m === 1 && j <= 3)) return null;
  return d.getDay() === 5 ? "vendredi" : d.getDay() === 6 ? "samedi" : "semaine";
}

/** Middle value: one night of works does not move it. */
export const mediane = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)];
export const enHeure = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const zip = (...args: string[]) => execFileSync("unzip", args, { maxBuffer: 1 << 29, encoding: "utf8" });
const decoder = (s: string) => s.replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

interface Arret extends Position { nom: string }
interface Passage { quai: string; vers: string; minute: number; dates: readonly string[] }

function lireArrets(): Map<string, Arret> {
  const quais = new Map<string, Arret>();
  for (const m of zip("-p", ZIP, "arrets.xml").matchAll(/<Quay [^>]*id='FR::Quay:(\d+):FR1'>(?:<keyList>.*?<\/keyList>)?<Name>([^<]*)<\/Name>.*?<gml:pos[^>]*>([\d.]+) ([\d.]+)<\/gml:pos>/gs))
    quais.set(m[1], { nom: decoder(m[2]), ...lambert93(Number(m[3]), Number(m[4])) });
  return quais;
}

function lireCalendrier(dossier: string): Map<string, string[]> {
  const jours = new Map<string, string[]>();
  for (const m of zip("-p", ZIP, `${dossier}/calendriers.xml`).matchAll(/<DayTypeAssignment .*?<Date>([\d-]+)<\/Date>\s*<DayTypeRef ref="([^"]+)".*?<isAvailable>(\w+)</gs))
    if (m[3] === "true") jours.set(m[2], [...(jours.get(m[2]) ?? []), m[1]]);
  return jours;
}

/** Every departure of a line where one may board, minutes counted from the 00:00 of the day the service started. */
export function lirePassages(xml: string, jours: ReadonlyMap<string, readonly string[]>): Passage[] {
  const quaiDe = new Map([...xml.matchAll(/<PassengerStopAssignment .*?<ScheduledStopPointRef ref="([^"]+)".*?<QuayRef ref="FR::Quay:(\d+):/gs)].map((m) => [m[1], m[2]]));
  const point = new Map([...xml.matchAll(/<StopPointInJourneyPattern id="([^"]+)".*?<ScheduledStopPointRef ref="([^"]+)".*?<ForBoarding>(\w+)</gs)].map((m) => [m[1], { quai: quaiDe.get(m[2]), monte: m[3] === "true" }]));
  return [...xml.matchAll(/<ServiceJourney .*?<\/ServiceJourney>/gs)].flatMap(([course]) => {
    const dates = [...new Set([...course.matchAll(/<DayTypeRef ref="([^"]+)"/g)].flatMap((m) => jours.get(m[1]) ?? []))];
    const arrets = [...course.matchAll(/<TimetabledPassingTime .*?<StopPointInJourneyPatternRef ref="([^"]+)".*?<DepartureTime>(\d\d):(\d\d):\d\d<\/DepartureTime>(?:\s*<DepartureDayOffset>(\d)<)?/gs)];
    const vers = point.get(arrets.at(-1)?.[1] ?? "")?.quai;
    return !vers || !dates.length ? [] : arrets.slice(0, -1).flatMap((m) => {
      const p = point.get(m[1]);
      return p?.quai && p.monte ? [{ quai: p.quai, vers, minute: Number(m[4] ?? 0) * 1440 + Number(m[2]) * 60 + Number(m[3]), dates }] : [];
    });
  });
}

/** A terminus served less than that after 22:00 is a train going to bed, not a direction. */
const DEPARTS_MIN = 4;

export function derniers(ligne: string, passages: readonly (Passage & { nomVers: string })[]): DernierMetro[] {
  const parVers = new Map<string, Map<string, number[]>>();
  for (const p of passages) {
    if (p.minute < 22 * 60) continue;
    const dates = parVers.get(p.nomVers) ?? new Map<string, number[]>();
    parVers.set(p.nomVers, dates);
    for (const d of p.dates) dates.set(d, [...(dates.get(d) ?? []), p.minute]);
  }
  return [...parVers].flatMap(([vers, dates]) => {
    const nuits: Record<Nuit, number[]> = { semaine: [], vendredi: [], samedi: [] };
    for (const [d, minutes] of dates) {
      const n = nuitDe(d);
      if (n && minutes.length >= DEPARTS_MIN) nuits[n].push(Math.max(...minutes));
    }
    const l = (Object.entries(nuits) as [Nuit, number[]][]).filter(([, v]) => v.length).map(([n, v]) => [n, enHeure(mediane(v))]);
    return l.length ? [{ ligne, vers, ...Object.fromEntries(l) } as DernierMetro] : [];
  });
}

async function main() {
  mkdirSync(DOSSIER, { recursive: true });
  if (!process.argv.includes("--hors-ligne") || !existsSync(ZIP)) {
    const r = await fetch(URL_NETEX, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(900_000) });
    if (!r.ok || !r.body) throw new Error(`transport.data.gouv.fr : HTTP ${r.status}`);
    await pipeline(Readable.fromWeb(r.body as never), createWriteStream(ZIP));
  }
  const fichiers = zip("-Z1", ZIP).split("\n");
  const quais = lireArrets(), quartiers = lire<Quartier[]>("data/quartiers.json");
  const calendriers = new Map<string, Map<string, string[]>>();
  const calendrier = (f: string) => {
    const d = f.slice(0, f.indexOf("/"));
    if (!calendriers.has(d)) calendriers.set(d, lireCalendrier(d));
    return calendriers.get(d)!;
  };
  // The brackets of a name are wildcards for unzip.
  const xmlDe = (f: string) => zip("-p", ZIP, f.replace(/[[\]*?]/g, "?"));
  const [, du, au] = zip("-p", ZIP, fichiers.find((f) => f.endsWith("calendriers.xml"))!).match(/<FromDate>([\d-]+).*?<ToDate>([\d-]+)/s)!;

  const groupes: { nom: string; lat: number; lng: number; n: number; quais: Set<string> }[] = [];
  /** The platforms of a station, or the stops of a crossroads, are one point on the map. */
  const regrouper = (id: string, rayon: number, liste = groupes) => {
    const q = quais.get(id);
    if (!q || !quartierDe(quartiers, q)) return null;
    let g = liste.find((x) => x.nom === q.nom && metres(x, q) < rayon);
    if (!g) liste.push((g = { nom: q.nom, lat: 0, lng: 0, n: 0, quais: new Set() }));
    if (!g.quais.has(id)) {
      g.quais.add(id);
      Object.assign(g, { lat: (g.lat * g.n + q.lat) / (g.n + 1), lng: (g.lng * g.n + q.lng) / (g.n + 1), n: g.n + 1 });
    }
    return g;
  };

  const metros = new Map<object, DernierMetro[]>();
  for (const f of fichiers.filter((x) => /offre_C013(7[1-9]|8[0-7])_[\dB]+\.xml$/.test(x))) {
    const ligne = f.match(/_([\dB]+)\.xml$/)![1].replace("B", "bis");
    const parStation = new Map<object, (Passage & { nomVers: string })[]>();
    for (const p of lirePassages(xmlDe(f), calendrier(f))) {
      const g = p.minute >= 22 * 60 && regrouper(p.quai, 400);
      if (g) parStation.set(g, [...(parStation.get(g) ?? []), { ...p, nomVers: quais.get(p.vers)?.nom ?? "" }]);
    }
    for (const [g, l] of parStation) metros.set(g, [...(metros.get(g) ?? []), ...derniers(ligne, l).filter((d) => d.vers && d.vers !== (g as { nom: string }).nom)]);
    console.log(`Métro ${ligne} : ${parStation.size} stations`);
  }

  const arretsNuit: typeof groupes = [], lignesNuit = new Map<object, Set<string>>();
  for (const f of fichiers.filter((x) => /_N\d+\.xml$/.test(x))) {
    const ligne = f.match(/_(N\d+)\.xml$/)![1];
    for (const quai of new Set(lirePassages(xmlDe(f), calendrier(f)).map((p) => p.quai))) {
      const g = regrouper(quai, 250, arretsNuit);
      if (g) lignesNuit.set(g, (lignesNuit.get(g) ?? new Set()).add(ligne));
    }
  }

  const point = (g: (typeof groupes)[number]) => ({ nom: g.nom, lat: Math.round(g.lat * 1e5) / 1e5, lng: Math.round(g.lng * 1e5) / 1e5, quartier: quartierDe(quartiers, g)?.nom });
  const ordre = new Intl.Collator("fr", { numeric: true }).compare;
  const stations = groupes.filter((g) => metros.get(g)?.length).map((g) => ({ ...point(g), metro: metros.get(g)!.sort((a, b) => ordre(a.ligne, b.ligne) || ordre(a.vers, b.vers)) })).sort((a, b) => ordre(a.nom, b.nom));
  const noctilien = arretsNuit.map((g) => ({ ...point(g), lignes: [...lignesNuit.get(g)!].sort(ordre) })).sort((a, b) => ordre(a.nom, b.nom));
  if (stations.length < 220 || noctilien.length < 200) throw new Error(`Trop peu d'arrêts : ${stations.length} stations, ${noctilien.length} arrêts de nuit`);

  const milieu = (q: (typeof quartiers)[number]): Position => {
    const a = q.anneaux[0];
    return { lat: a.reduce((s, p) => s + p[1], 0) / a.length, lng: a.reduce((s, p) => s + p[0], 0) / a.length };
  };
  const parQuartier = Object.fromEntries(quartiers.map((q) => {
    const proches = <T extends Position & { quartier?: string }>(l: readonly T[], n: number) => {
      const dedans = l.filter((x) => x.quartier === q.nom);
      return dedans.length ? dedans : [...l].sort((a, b) => metres(a, milieu(q)) - metres(b, milieu(q))).slice(0, n);
    };
    return [q.nom, { stations: proches(stations, 2).map((s) => s.nom), noctilien: [...new Set(proches(noctilien, 2).flatMap((s) => s.lignes))].sort(ordre) }];
  }));

  const sortie = {
    releve: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()),
    valable: { du, au },
    source: "Île-de-France Mobilités, horaires prévus (NeTEx), par transport.data.gouv.fr",
    url: "https://transport.data.gouv.fr/datasets/reseau-urbain-et-interurbain-dile-de-france-mobilites",
    licence: "Licence Mobilités",
    licenceUrl: "https://cloud.fabmob.io/s/eYWWJBdM3fQiFNm",
    note: "Horaires prévus, hors travaux, grèves et jours de fête. À vérifier avant de partir.",
    verifier: "https://www.ratp.fr/horaires",
    quartiers: parQuartier,
  };
  const texte = JSON.stringify(sortie, null, 1).slice(0, -2);
  const lignes = (l: readonly unknown[]) => l.map((x) => JSON.stringify(x)).join(",\n");
  writeFileSync(`${RACINE}public/donnees/transports.json`, `${texte},\n "stations": [\n${lignes(stations)}\n],\n "noctilien": [\n${lignes(noctilien)}\n]\n}\n`);
  console.log(`${stations.length} stations, ${noctilien.length} arrêts de nuit, du ${du} au ${au}`);
}

if (import.meta.main ?? process.argv[1]?.endsWith("transports.ts")) await main();
