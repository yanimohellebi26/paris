/**
 * Rebuilds public/donnees from the open data.
 *   node scripts/donnees/collecter.ts               reads the sources
 *   node scripts/donnees/collecter.ts --hors-ligne  works again on the last download (.travail/donnees)
 *   … --accepter                                    writes even if a source lost more than 30 %
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { RACINE, ecrire, lire, parLigne, pause } from "./commun.ts";
import { adresseProche, openStreetMap } from "./sources.ts";
import type { Quartier } from "./zones.ts";
import { adresseComplete, idOsm, lireLieu } from "./lieux.ts";
import type { Correction, Salles } from "./lieux.ts";
import { dedoublonner } from "./doublons.ts";
import { rattacher } from "./releve.ts";
import type { BarReleve } from "./releve.ts";
import { aDemander, etablissements, etatDe, fermeAuRegistre } from "./sirene.ts";
import type { Etat } from "./sirene.ts";
import { appliquerSite, lireSite } from "./sites.ts";
import type { EtatSite } from "./sites.ts";
import { pertes } from "./garde.ts";
import type { Comptes } from "./garde.ts";
import type { Lieu, Photo } from "./types.ts";

const HORS_LIGNE = process.argv.includes("--hors-ligne");
const BRUT = ".travail/donnees/";
mkdirSync(RACINE + BRUT, { recursive: true });

async function source<T>(nom: string, telecharger: () => Promise<T>): Promise<T> {
  if (HORS_LIGNE && existsSync(`${RACINE}${BRUT}${nom}`)) return lire<T>(BRUT + nom);
  const d = await telecharger();
  writeFileSync(`${RACINE}${BRUT}${nom}`, JSON.stringify(d));
  return d;
}

const maintenant = new Date();
const aujourdhui = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(maintenant);
const salles = lire<Salles>("data/salles.json");
const corrections = lire<Record<string, Correction>>("data/corrections.json");

const quartiers = lire<Quartier[]>("data/quartiers.json");
const osm = await source("osm.json", () => openStreetMap(Object.keys(salles)));

// Places
/** Told one by one in data/ecartes.json, for a person to read. */
const ecartesUnParUn: { id: string; nom: string; raison: string }[] = [];
const ecartes: Record<string, number> = {};
const lus: Lieu[] = [];
for (const e of osm.sort((a, b) => a.id - b.id)) {
  const r = lireLieu(e, { quartiers, salles, corrections, aujourdhui });
  if (!r) continue;
  if ("lieu" in r) lus.push(r.lieu);
  else {
    ecartes[r.ecarte] = (ecartes[r.ecarte] ?? 0) + 1;
    ecartesUnParUn.push({ id: idOsm(e), nom: e.tags.name ?? "", raison: r.ecarte === "relecture" ? corrections[idOsm(e)].pourquoi : r.ecarte });
  }
}
const { lieux: uniques, fusions } = dedoublonner(lus);
const { lieux: rattaches, absents, retires } = rattacher(uniques, lire<BarReleve[]>("data/releve-2026.json"), quartiers);
if (absents.length) console.warn(`Bars d'origine à rattacher de nouveau : ${absents.join(", ")}`);

// Address of the places the map gives without one: the nearest house number, said to be so.
const proches = lire<Record<string, string | null>>("data/adresses.json", {});
const sansAdresse = rattaches.filter((l) => !l.adresse);
const cle = (l: Lieu) => `${l.lat},${l.lng}`;
const aSituer = sansAdresse.filter((l) => !(cle(l) in proches));
for (let i = 0; i < aSituer.length && !HORS_LIGNE; i += 5) {
  await Promise.all(aSituer.slice(i, i + 5).map(async (l) => { proches[cle(l)] = await adresseProche(l.lat, l.lng); }));
  await pause(250);
}
const utiles = new Set(sansAdresse.map(cle));
ecrire("data/adresses.json", Object.fromEntries(Object.entries(proches).filter(([k]) => utiles.has(k)).sort(([a], [b]) => a.localeCompare(b))));
for (const l of sansAdresse) {
  const rue = proches[cle(l)];
  if (rue) Object.assign(l, { adresse: adresseComplete(rue, l.arrondissement), adresseApprochee: true });
}

// The national register: a quarter of the places each week. When it does not answer, what it said before still holds.
const registre = lire<Record<string, Etat>>("data/sirene.json", {});
const sirets = new Map(osm.map((e) => [idOsm(e), e.tags["ref:FR:SIRET"]?.match(/^\d{14}/)?.[0]]));
let muet = 0;
for (const l of HORS_LIGNE ? [] : aDemander(rattaches, registre)) {
  if (muet >= 10) break;
  try {
    registre[l.id] = etatDe(l.nom, sirets.get(l.id), await etablissements(l.adresse!), aujourdhui);
  } catch {
    muet++;
  }
  await pause(150);
}
const connus = new Map(rattaches.map((l) => [l.id, l]));
const noter = (fichier: string, vus: Record<string, unknown>) =>
  writeFileSync(`${RACINE}${fichier}`, `{\n${Object.entries(vus).filter(([id]) => connus.has(id)).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })).map(([id, e]) => `${JSON.stringify(id)}: ${JSON.stringify(e)}`).join(",\n")}\n}\n`);
noter("data/sirene.json", registre);

// The sites of the places: a quarter each week too, eight at a time.
const sites = Object.fromEntries(Object.entries(lire<Record<string, EtatSite>>("data/sites.json", {})).filter(([id, e]) => connus.get(id)?.site === e.url));
const file = HORS_LIGNE ? [] : aDemander(rattaches, sites, (l) => !!l.site);
const reponses: [string, EtatSite][] = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let l = file.shift(); l; l = file.shift()) {
    reponses.push([l.id, await lireSite(l, aujourdhui)]);
    await pause(300);
  }
}));
// When a third of them seem dead, it is our own connection.
if (reponses.filter(([, e]) => e.etat === "mort" || e.etat === "muet").length < Math.max(10, reponses.length / 3)) Object.assign(sites, Object.fromEntries(reponses));
else console.warn(`Sites des lieux : ${reponses.length} réponses écartées, trop d'échecs`);
noter("data/sites.json", sites);
for (const l of rattaches) appliquerSite(l, sites[l.id], aujourdhui);

const modifies = new Map(osm.map((e) => [idOsm(e), e.timestamp?.slice(0, 10)]));
const lieux = rattaches.filter((l) => {
  const e = registre[l.id];
  if (!fermeAuRegistre(l, e, modifies.get(l.id))) return true;
  ecartesUnParUn.push({ id: l.id, nom: l.nom, raison: `fermé au registre des entreprises le ${e.fermeture} (SIRET ${e.siret}), jamais revu depuis` });
  ecartes["fermé au registre"] = (ecartes["fermé au registre"] ?? 0) + 1;
  return false;
});
// Photos, chosen and looked at one by one: the place itself, or failing that its neighbourhood, and said to be so.
const photos = lire<{ lieux: Record<string, Photo>; quartiers: Record<string, Photo> }>("data/photos.json", { lieux: {}, quartiers: {} });
for (const l of lieux) {
  const photo = photos.lieux[l.id] ?? photos.quartiers[l.quartier];
  if (photo) l.photo = photo;
}
lieux.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

// Refuse to publish what a broken source would leave.
const comptes: Comptes = { osm: osm.length, lieux: lieux.length };
const { comptes: avant, agenda } = lire<{ comptes: Partial<Comptes>; agenda?: object }>("public/donnees/etat.json", { comptes: {} });
const perdu = pertes(avant, comptes);
if (perdu.length && !process.argv.includes("--accepter")) {
  console.error(`Rien n'est écrit :\n${perdu.join("\n")}`);
  process.exit(1);
}

const compter = <T,>(l: readonly T[], f: (x: T) => string) => l.reduce<Record<string, number>>((n, x) => ({ ...n, [f(x)]: (n[f(x)] ?? 0) + 1 }), {});
const etat = {
  collecte: maintenant.toISOString().slice(0, 19) + "Z",
  sources: {
    openstreetmap: { le: aujourdhui, licence: "ODbL 1.0", url: "https://www.openstreetmap.org/copyright", credit: "© les contributeurs d'OpenStreetMap" },
    sirene: { licence: "Licence Ouverte 2.0", url: "https://recherche-entreprises.api.gouv.fr", credit: "Insee, répertoire Sirene" },
    adresses: { licence: "Licence Ouverte 2.0", url: "https://adresse.data.gouv.fr", credit: "Base Adresse Nationale" },
  },
  // Written by importer-agenda.ts; absent when there is no agenda, and the site then says nothing of events.
  ...(agenda && { agenda }),
  // Bars of the first version that are no longer shown, and why.
  origine: { rattaches: lieux.filter((l) => l.releve).length, retires },
  comptes: {
    ...comptes,
    parType: compter(lieux, (l) => l.type),
    avecHoraires: lieux.filter((l) => l.horaires).length,
    avecHorairesDuSite: lieux.filter((l) => l.horairesSource).length,
    avecHorairesControles: lieux.filter((l) => l.horairesDate === "controle").length,
    avecPhoto: lieux.filter((l) => l.photo?.sujet === "lieu").length,
    avecPhotoDuQuartier: lieux.filter((l) => l.photo?.sujet === "quartier").length,
    ecartes,
    doublons: fusions.length,
  },
};
writeFileSync(`${RACINE}public/donnees/lieux.json`, parLigne(lieux));
ecrire("public/donnees/etat.json", etat);
writeFileSync(`${RACINE}data/ecartes.json`, parLigne(ecartesUnParUn));
writeFileSync(`${RACINE}${BRUT}fusions.txt`, fusions.join("\n"));
console.log(JSON.stringify(etat.comptes, null, 1));
console.log(`${Math.round(readFileSync(`${RACINE}public/donnees/lieux.json`).length / 1024)} Ko de lieux, ${idOsm(osm[0])}…`);
