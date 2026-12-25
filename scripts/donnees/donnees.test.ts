// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cle, memeAdresse, ressemblance, trouver, voie } from "./commun.ts";
import { estFerie, ferie, lisible, normaliser, plages, sansCoupure } from "./horaires.ts";
import { estFerme, genresDe, lireLieu, rueDe, siteDe, typeDe } from "./lieux.ts";
import { dedoublonner } from "./doublons.ts";
import { estLeSoir, genreDe, heureDeParis, lireSeances, lireSorties, memeSortie, nuitAmbigue, prixDe } from "./agenda.ts";
import type { Fiche } from "./agenda.ts";
import { aDemander, etatDe, fermeAuRegistre } from "./sirene.ts";
import type { Etablissement } from "./sirene.ts";
import { rattacher } from "./releve.ts";
import { pertes } from "./garde.ts";
import { derniers, enHeure, lambert93, mediane, nuitDe } from "./transports.ts";
import { anneaux, codePostal, nomCourt, quartierDe } from "./zones.ts";
import type { ElementOsm, Lieu, Sortie } from "./types.ts";

const JOUR = "2027-01-13";
const h = (jour: number, heure: number, minute = 0) => jour * 1440 + heure * 60 + minute;
const carre = { nom: "Halles", arrondissement: 1, anneaux: [[[2.3, 48.8], [2.4, 48.8], [2.4, 48.9], [2.3, 48.9]] as [number, number][]] };
const contexte = { quartiers: [carre], salles: {}, corrections: {}, aujourdhui: JOUR };
const osm = (tags: ElementOsm["tags"], id = 1): ElementOsm => ({ type: "node", id, lat: 48.86, lon: 2.35, timestamp: "2024-05-01T10:00:00Z", tags: { name: "Le Zinc", amenity: "bar", ...tags } });
const lieu = (x: Partial<Lieu> = {}): Lieu => ({ id: "n1", nom: "Le Zinc", type: "bar", lat: 48.86, lng: 2.35, arrondissement: 1, quartier: "Halles", source: "", ...x });

describe("names and addresses", () => {
  it("keeps what sets a place apart", () => {
    expect(cle("Le Bar du Piano-Vache, Paris")).toBe("piano vache");
    expect(cle("Le Bar")).toBe("le bar");
    expect(ressemblance("Café Chérie", "Café Chéri(e)")).toBe(1);
    expect(ressemblance("Le Tango", "La Java")).toBeLessThan(0.5);
  });
  it("compares street lines written differently", () => {
    expect(voie("16 Bd. St-Michel, 75005 Paris")).toBe("16 boulevard saint michel");
    expect(memeAdresse("80 Bd de Rochechouart", "80 BOULEVARD DE ROCHECHOUART 75018 PARIS")).toBe(true);
    expect(memeAdresse("80 Bd de Rochechouart", "82 Boulevard de Rochechouart")).toBe(false);
    expect(memeAdresse("Rue Oberkampf", "Rue Oberkampf")).toBe(false);
    expect(memeAdresse("7bis Rue Chaptal", "7 bis rue Chaptal")).toBe(true);
  });
  it("finds the same place, not a namesake across town", () => {
    const l = [lieu({ nom: "La Cigale", lat: 48.8823, lng: 2.3402 })];
    expect(trouver("La Cigale", { lat: 48.8824, lng: 2.3403 }, l)).toBe(l[0]);
    expect(trouver("La Cigale", { lat: 48.84, lng: 2.3 }, l)).toBeNull();
  });
});

describe("opening hours", () => {
  it("turns a week into minutes since Monday, nights included", () => {
    expect(plages("Mo-Tu 18:00-02:00", JOUR)).toEqual([[h(0, 18), h(1, 2)], [h(1, 18), h(2, 2)]]);
  });
  it("lets Sunday night run past the end of the week, once", () => {
    expect(plages("Su 20:00-04:00", JOUR)).toEqual([[h(6, 20), h(7, 4)]]);
  });
  it("does not let Thursday erase the end of Wednesday night", () => {
    expect(sansCoupure("We 18:00-01:00; Th 18:00-03:00")).toBe("We 18:00-01:00, Th 18:00-03:00");
    expect(plages("We 18:00-01:00; Th 18:00-03:00", JOUR)).toEqual([[h(2, 18), h(3, 1)], [h(3, 18), h(4, 3)]]);
  });
  it("joins a night written in two", () => {
    expect(plages("Fr 18:00-23:59; Sa 00:00-02:00", JOUR)).toEqual([[h(4, 18), h(5, 2)]]);
  });
  it("reads French days and hours, and a closing time that may be later", () => {
    expect(normaliser("Lu-Di 18h-2h30")).toBe("Mo-Su 18:00-2:30");
    expect(plages(normaliser("Tu 23:00-04:00+"), JOUR)).toEqual([[h(1, 23), h(2, 4)]]);
  });
  it.each(["Mo-Fr 18:30+", "sur réservation", "Tu-Su", "24/7", "Mo-Su 00:00-23:59", "Mo-Su 07:00-06:45", "Su closed"])("does not trust %s", (t) => {
    expect(lisible(t, JOUR)).toBe(false);
  });
  it("tells closed for the season from unknown", () => {
    expect(lisible("Apr-Sep 18:00-24:00", JOUR)).toBe(true);
    expect(plages("Apr-Sep 18:00-24:00", JOUR)).toBeNull();
  });
  it("speaks of public holidays only when the text does", () => {
    expect(ferie("Mo-Su 18:00-02:00")).toBeNull();
    expect(ferie("Mo-Su 18:00-02:00; PH off")).toEqual([]);
    expect(ferie("Mo-Su 18:00-02:00; PH 20:00-23:00")).toEqual([[1200, 1380]]);
    expect(estFerie(new Date(2027, 2, 29))).toBe(true); // Easter Monday
  });
});

describe("places", () => {
  it("sorts bars, pubs, clubs and halls, and leaves the rest", () => {
    expect(typeDe(osm({ amenity: "nightclub" }), {})).toBe("club");
    expect(typeDe(osm({ amenity: "nightclub", name: "BAM Karaoke Box" }), {})).toBe("bar");
    expect(typeDe(osm({ amenity: "theatre" }), {})).toBeNull();
    expect(typeDe(osm({ amenity: "theatre" }), { n1: { nom: "x", genre: "cabaret" } })).toBe("concert");
  });
  it("leaves out what is closed, not what has a past", () => {
    expect(estFerme({ "disused:amenity": "bar" })).toBe(true);
    expect(estFerme({ amenity: "bar", "disused:amenity": "cafe" })).toBe(false);
    expect(estFerme({ amenity: "bar", opening_hours: "closed" })).toBe(true);
    expect(estFerme({ amenity: "bar", shop: "vacant" })).toBe(true);
  });
  it("dates the hours, and says what the date is worth", () => {
    const lu = (t: ElementOsm["tags"]) => { const r = lireLieu(osm({ opening_hours: "Mo-Su 18:00-02:00", ...t }), contexte); return r && "lieu" in r ? r.lieu : null; };
    expect(lu({})).toMatchObject({ horairesDu: "2024-05-01", horairesDate: "modification" });
    expect(lu({ check_date: "2026-03-02" })).toMatchObject({ horairesDu: "2026-03-02", horairesDate: "controle", verifieLe: "2026-03-02" });
    expect(lu({ opening_hours: "sur réservation" })).not.toHaveProperty("horaires");
    expect(lu({ opening_hours: "sur réservation" })).not.toHaveProperty("horairesDu");
  });
  it("takes the postcode from the position", () => {
    const r = lireLieu(osm({ "addr:housenumber": "12", "addr:street": "Rue Berger", "addr:postcode": "75011" }), contexte);
    expect(r).toMatchObject({ lieu: { adresse: "12 Rue Berger, 75001 Paris", arrondissement: 1, quartier: "Halles" } });
    expect(codePostal(9)).toBe("75009");
    expect(quartierDe([carre], { lat: 48.95, lng: 2.35 })).toBeNull();
    expect(["Quartier de la Folie-Méricourt", "Quartier d'Auteuil", "Quartier Les Îles", "Gaillon"].map(nomCourt)).toEqual(["Folie-Méricourt", "Auteuil", "Les Îles", "Gaillon"]);
  });
  it("closes a boundary whose ways come in any order and direction, and refuses a broken one", () => {
    expect(anneaux([[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]])).toEqual([[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]);
    expect(() => anneaux([[[0, 0], [1, 0]], [[1, 0], [1, 1]]])).toThrow();
    expect(rueDe({ "contact:street": "Rue Berger" })).toBe("Rue Berger");
  });
  it("does not pass a listing off as the site of the place", () => {
    expect(siteDe({ website: "https://www.tripadvisor.fr/x" })).toBeUndefined();
    expect(siteDe({ website: "https://shotgun.live/fr/venues/x" })).toBeUndefined();
    expect(siteDe({ website: "www.rexclub.com" })).toBe("https://www.rexclub.com");
  });
  it("reads the kind of a bar from its tags and its name", () => {
    expect(genresDe({ name: "Jazz Corner", live_music: "yes", bar: "wine_bar" })).toEqual(["vins", "jazz", "concert"]);
  });
  it("merges a place mapped twice, and keeps a chain apart", () => {
    const a = lieu({ id: "n1", adresse: "1 Rue A, 75001 Paris" });
    const b = lieu({ id: "w2", lat: 48.8602, horaires: "Mo 18:00-20:00", horairesDu: "2026-01-01", horairesDate: "controle", plages: [[1080, 1200]] });
    const { lieux } = dedoublonner([a, b]);
    expect(lieux).toHaveLength(1);
    expect(lieux[0]).toMatchObject({ adresse: "1 Rue A, 75001 Paris", horaires: "Mo 18:00-20:00", horairesDu: "2026-01-01" });
    expect(dedoublonner([a, lieu({ id: "n3", lat: 48.8605, adresse: "50 Rue A, 75001 Paris" })]).lieux).toHaveLength(2);
  });
  it("marks the bars of the first version, and never the closed one", () => {
    const bars = [
      { id: 1, nom: "Le Zinc", osm: "n1", musique: ["Rock"], releve: { pinteHH: "4 €" } },
      { id: 2, nom: "Seul", type: "bar" as const, lat: 48.86, lng: 2.36, musique: [], releve: {} },
      { id: 3, nom: "Fermé", type: "bar" as const, lat: 48.86, lng: 2.36, ferme: { raison: "x", source: "y" }, musique: [], releve: {} },
      { id: 4, nom: "Disparu", osm: "n99", musique: [], releve: {} },
    ];
    const { lieux, absents, retires } = rattacher([lieu()], bars, [carre]);
    expect(lieux.map((l) => l.id)).toEqual(["n1", "releve-2"]);
    expect(lieux[0].releve).toEqual({ id: 1, date: "début 2026", pinteHH: "4 €" });
    expect(absents).toEqual(["Disparu (n99)"]);
    expect(retires).toEqual([{ id: 3, nom: "Fermé", raison: "x", source: "y" }]);
  });
});

describe("national register", () => {
  const e = (x: Partial<Etablissement>): Etablissement => ({ siret: "1", adresse: "1 RUE A 75001 PARIS", etat_administratif: "F", date_creation: null, date_fermeture: "2025-06-01", nom_commercial: null, liste_enseignes: ["LE ZINC"], nom_complet: "SARL X", ...x });
  it("tells closed from taken over", () => {
    expect(etatDe("Le Zinc", undefined, [e({})], JOUR)).toMatchObject({ etat: "ferme", fermeture: "2025-06-01" });
    expect(etatDe("Le Zinc", undefined, [e({}), e({ siret: "2", etat_administratif: "A", liste_enseignes: null })], JOUR).etat).toBe("repris");
    expect(etatDe("Le Zinc", undefined, [e({}), e({ siret: "2", etat_administratif: "A" })], JOUR).etat).toBe("ouvert");
    expect(etatDe("Autre", undefined, [e({})], JOUR).etat).toBe("introuvable");
    expect(etatDe("Autre", "1", [e({})], JOUR).etat).toBe("ferme");
  });
  it("believes a visit made after the closure, and forgets an old one", () => {
    const etat = { le: JOUR, etat: "ferme" as const, siret: "1", fermeture: "2025-06-01" };
    expect(fermeAuRegistre(lieu(), etat)).toBe(true);
    expect(fermeAuRegistre(lieu({ verifieLe: "2026-01-01" }), etat)).toBe(false);
    expect(fermeAuRegistre(lieu(), { ...etat, fermeture: "2010-06-01" })).toBe(false);
    const repris = { ...etat, etat: "repris" as const };
    expect(fermeAuRegistre(lieu(), repris, "2025-09-01")).toBe(false);
    expect(fermeAuRegistre(lieu(), repris, "2024-09-01")).toBe(true);
  });
  it("asks for the new ones first, then a quarter", () => {
    const l = Array.from({ length: 8 }, (_, i) => lieu({ id: `n${i}`, adresse: `${i + 1} Rue A, 75001 Paris` }));
    const vus = Object.fromEntries(l.map((x, i) => [x.id, { le: `2026-01-0${i + 1}`, etat: "ouvert" as const }]));
    expect(aDemander(l, vus).map((x) => x.id)).toEqual(["n0", "n1"]);
    expect(aDemander(l, {})).toHaveLength(8);
  });
});

const fiche = (x: Partial<Fiche> = {}): Fiche => ({
  id: "7", url: "https://www.paris.fr/evenements/x-7", title: "Horse Raddish", lead_text: null, occurrences: "2027-01-20T20:30:00+02:00_2027-01-20T23:00:00+02:00", date_description: null,
  address_name: "Le Zinc", address_street: "1 rue A", address_zipcode: "75001", lat_lon: { lat: 48.86, lon: 2.35 }, contact_url: null, price_type: "payant", price_detail: "Tarif plein : 10 EUR", access_link: null, audience: "Tout public.", qfap_tags: "Concert", ...x,
});

describe("events", () => {
  it("reads the hours of the clock, whatever the offset the source writes", () => {
    expect(heureDeParis("2027-02-11T20:30")).toBe("2027-02-11T20:30:00+01:00");
    expect(heureDeParis("2027-07-11T20:30")).toBe("2027-07-11T20:30:00+02:00");
    // The night the clocks go forward.
    expect(heureDeParis("2027-03-28T01:30")).toBe("2027-03-28T01:30:00+01:00");
    expect(heureDeParis("2027-03-28T23:00")).toBe("2027-03-28T23:00:00+02:00");
  });
  it("gives every date, and ends a night on the next day", () => {
    expect(lireSeances("2027-01-30T23:00:00+02:00_2027-01-30T01:30:00+02:00;2027-02-06T23:00:00+02:00_2027-02-07T02:00:00+02:00")).toEqual([
      { debut: "2027-01-30T23:00", fin: "2027-01-31T01:30" },
      { debut: "2027-02-06T23:00", fin: "2027-02-07T02:00" },
    ]);
  });
  it("drops a day without a time, and keeps a night that starts at midnight", () => {
    expect(lireSeances("2027-01-30T00:00:00+02:00_2027-01-30T00:00:00+02:00")).toEqual([]);
    expect(lireSeances("2027-01-30T00:00:00+02:00_2027-01-30T23:59:59+02:00")).toEqual([]);
    expect(lireSeances("2027-01-30T00:00:00+02:00_2027-01-30T05:00:00+02:00")).toEqual([{ debut: "2027-01-30T00:00", fin: "2027-01-30T05:00" }]);
  });
  it("does not choose between two nights", () => {
    const s = { debut: "2026-12-26T00:00", fin: "2026-12-26T06:00" };
    expect(nuitAmbigue("La Dancing # Samedi 26 Décembre", s)).toBe(true);
    expect(nuitAmbigue("Baile de Natal", s)).toBe(false);
  });
  it.each([
    ["Horse Raddish", "Concert;Festival", "Le Zinc", "concert"],
    ["Common People", "Nuit", "Supersonic", "soiree"],
    ["Cours de danse + soirée dansante", "Danse;Atelier", "Le Zinc", "danse"],
    ["Cours de capoeira", "Danse", "Le Zinc", null],
    ["Nuit de la lecture", "Nuit;Littérature", "Musée", null],
    ["Visites nocturnes à la bougie", "Expo;Nuit", "Musée", null],
    ["Jazz & goûter", "Concert;Enfants", "Le Zinc", null],
    ["Concert des professeurs", "Concert", "Conservatoire municipal", null],
    ["Phèdre", "Théâtre", "Théâtre X", "spectacle"],
    ["Peindre la nuit", "Expo", "Musée", null],
  ])("%s [%s] at %s: %s", (title, qfap_tags, address_name, attendu) => {
    expect(genreDe({ title, qfap_tags, address_name, audience: null })).toBe(attendu);
  });
  it("keeps the evening, and only late shows", () => {
    const s = (a: string, b: string | null) => ({ debut: `2027-01-20T${a}`, fin: b && `2027-01-${b}` });
    expect(estLeSoir("concert", s("19:00", "20T20:00"))).toBe(true);
    expect(estLeSoir("concert", s("17:00", "20T19:00"))).toBe(false);
    expect(estLeSoir("soiree", s("18:00", "20T23:00"))).toBe(true);
    expect(estLeSoir("spectacle", s("20:00", "20T21:30"))).toBe(false);
    expect(estLeSoir("spectacle", s("21:00", "20T22:15"))).toBe(true);
    expect(estLeSoir("spectacle", s("19:00", "21T00:00"))).toBe(true);
    expect(estLeSoir("soiree", s("20:00", "23T20:00"))).toBe(false);
  });
  it("builds one line per date, tied to the place", () => {
    const [s] = lireSorties([fiche()], { quartiers: [carre], lieux: [lieu()], aujourdhui: JOUR });
    expect(s).toMatchObject({ id: "7-2701202030", debut: "2027-01-20T20:30:00+01:00", fin: "2027-01-20T23:00:00+01:00", lieuId: "n1", arrondissement: 1, prix: "Tarif plein : 10 €", gratuit: false });
    expect(lireSorties([fiche({ address_zipcode: "92000" })], { quartiers: [carre], lieux: [], aujourdhui: JOUR })).toEqual([]);
    expect(lireSorties([fiche({ access_link: "https://www.eventbrite.fr/e/1" })], { quartiers: [carre], lieux: [], aujourdhui: JOUR })[0]).not.toHaveProperty("billets");
  });
  it("keeps last night while it may still be on", () => {
    const o = (x: string) => lireSorties([fiche({ occurrences: x, qfap_tags: "Nuit" })], { quartiers: [carre], lieux: [], aujourdhui: JOUR }).length;
    expect(o("2027-01-12T23:00:00+02:00_2027-01-13T06:00:00+02:00")).toBe(1);
    expect(o("2027-01-12T19:00:00+02:00_2027-01-12T22:00:00+02:00")).toBe(0);
    expect(o("2027-06-12T19:00:00+02:00_2027-06-12T22:00:00+02:00")).toBe(0);
  });
  it("sees the same night announced twice", () => {
    const s = (titre: string): Sortie => ({ id: titre, titre, genre: "concert", debut: "d", lat: 48.86, lng: 2.35, gratuit: false, lien: "", source: "" });
    expect(memeSortie(s("Gospel Hélios, profitez d'un concert"), s("Concert Gospel Hélios à l'église"))).toBe(true);
    expect(memeSortie(s("Concert de jazz"), s("Concert de rock"))).toBe(false);
  });
  it("gives a price only when there is one", () => {
    expect(prixDe({ price_type: "payant", price_detail: "Réservation conseillée" })).toEqual({ gratuit: false });
    expect(prixDe({ price_type: "gratuit", price_detail: null })).toEqual({ gratuit: true, prix: "Gratuit" });
  });
});

describe("the way home", () => {
  it("places a Lambert 93 point", () => {
    const p = lambert93(652000, 6862000);
    expect(p.lat).toBeCloseTo(48.8564, 2);
    expect(p.lng).toBeCloseTo(2.3457, 2);
  });
  it("sorts the nights, without the days that have their own timetable", () => {
    expect(nuitDe("2027-01-15")).toBe("vendredi");
    expect(nuitDe("2027-01-16")).toBe("samedi");
    expect(nuitDe("2027-01-17")).toBe("semaine");
    expect(nuitDe("2026-12-31")).toBeNull();
    expect(nuitDe("2027-05-05")).toBeNull(); // eve of Ascension Day
  });
  it("gives the last usual departure, not the one of a night of works", () => {
    const passage = (minute: number, dates: string[]) => ({ quai: "1", vers: "2", nomVers: "Nation", minute, dates });
    const soir = [1330, 1340, 1350].map((m) => passage(m, ["2027-01-12", "2027-01-13", "2027-01-14"]));
    expect(derniers("6", [...soir, passage(1500, ["2027-01-12", "2027-01-13"]), passage(1360, ["2027-01-14"])])).toEqual([{ ligne: "6", vers: "Nation", semaine: "01:00" }]);
    expect(derniers("6", soir)).toEqual([]);
    expect(enHeure(1500)).toBe("01:00");
    expect(mediane([3, 1, 2])).toBe(2);
  });
});

describe("what may be published", () => {
  const c = { osm: 1000, lieux: 1000 };
  it("refuses a source that lost more than 30 %", () => {
    expect(pertes(c, { ...c, osm: 700 })).toEqual([]);
    expect(pertes(c, { ...c, osm: 699 })).toEqual(["osm : 1000 → 699 (−30 %)"]);
    expect(pertes({}, { ...c, lieux: 0 })).toEqual(["lieux : vide"]);
  });
});
