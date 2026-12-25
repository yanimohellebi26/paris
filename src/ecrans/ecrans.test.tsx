import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Lieu, Plage, Sortie } from "../lib/types";
import Guide from "./Guide";

// The street map needs WebGL: here it only says where it looks.
vi.mock("./CarteRues", () => ({ default: () => <div data-testid="rues" /> }));

const H = 60, J = 1440;
const soirs = (de: number, a: number): Plage[] => Array.from({ length: 7 }, (_, j) => [j * J + de * H, j * J + a * H]);
const base = { type: "bar" as const, lat: 48.8658, lng: 2.3772, arrondissement: 11, quartier: "Saint-Ambroise", source: "https://www.openstreetmap.org/node/1" };
const su = { horairesDu: "2026-06-16", horairesDate: "controle" as const };
const lieux: Lieu[] = [
  { ...base, id: "n1", nom: "Le Tard", plages: soirs(18, 26), ...su, adresse: "1 rue Oberkampf, 75011 Paris" },
  { ...base, id: "n2", nom: "Le Tôt", plages: soirs(12, 22), ...su, lat: 48.8815, lng: 2.3372 },
  { ...base, id: "n3", nom: "Le Muet" },
  { ...base, id: "n4", nom: "La Piste", type: "club", genres: ["danse"], plages: soirs(23.5, 30), ...su },
  { ...base, id: "n5", nom: "Le Vieux", plages: soirs(18, 26), horairesDu: "2021-03-02", horairesDate: "modification" },
  { ...base, id: "n6", nom: "Le Promis", plages: soirs(18, 26), ...su, ferie: [[20 * H, 25 * H]], lat: 48.8531, lng: 2.3728 },
  { ...base, id: "n7", nom: "Le Balajo", type: "club", adresse: "9 Rue de Lappe, 75011 Paris", lat: 48.8531, lng: 2.3728, releve: { id: 4, date: "début 2026", pinteHH: "4 à 5,50 €", happyHour: "17h à 21h" } },
];
const sorties: Sortie[] = [
  { id: "s1", titre: "Jam du samedi", genre: "concert", debut: "2026-12-12T23:30:00+01:00", lieu: "38Riv", gratuit: true, lien: "https://www.paris.fr/1" },
  { id: "s2", titre: "Concert de demain", genre: "concert", debut: "2026-12-13T21:00:00+01:00", gratuit: false, lien: "https://www.paris.fr/2" },
];

let agenda = true;
let demandes: string[] = [];
const transports = {
  releve: "2026-12-12", valable: { du: "2026-12-12", au: "2027-01-10" }, verifier: "https://www.ratp.fr/horaires",
  stations: [{ nom: "Parmentier", lat: 48.8653, lng: 2.3745, metro: [{ ligne: "3", vers: "Gallieni", semaine: "00:50", vendredi: "01:50", samedi: "01:52" }] }],
  noctilien: [{ nom: "Oberkampf", lat: 48.8658, lng: 2.3772, lignes: ["N01"] }],
};
const ouvrir = async (adresse: string, a = "2026-12-12T22:47:00+01:00") => {
  vi.setSystemTime(new Date(a));
  window.history.replaceState(null, "", adresse);
  render(<Guide />);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  window.scrollTo = () => {};
  localStorage.clear();
  agenda = true;
  demandes = [];
  vi.stubGlobal("fetch", async (u: string) => {
    demandes.push(u);
    return { ok: true, json: async () => (u.includes("lieux") ? lieux : u.includes("agenda") ? sorties : u.includes("transports") ? transports : { collecte: "2026-12-12T08:00:00Z", ...(agenda && { agenda: { le: "2026-12-11" } }) }) };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("tonight", () => {
  it("gives the time of Paris and what is open, and counts apart what is not known", async () => {
    await ouvrir("/");
    expect(await screen.findByText("Ouverts maintenant")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("22:47");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("2 lieux ouverts");
    expect(screen.getByText("parmi les 4 dont les horaires ont été contrôlés depuis moins d'un an")).toBeTruthy();
    expect(screen.getAllByText("Le Tard").length).toBeGreaterThan(0);
    expect(screen.queryByText("Le Tôt")).toBeNull();
    expect(screen.queryByText("Le Muet")).toBeNull();
    expect(screen.queryByText("Le Vieux")).toBeNull();
  });
  it("only announces the events of this night", async () => {
    await ouvrir("/");
    expect(await screen.findByText("Jam du samedi")).toBeTruthy();
    expect(screen.queryByText("Concert de demain")).toBeNull();
  });
  it("changes hour, writes it in the address, and comes back to now", async () => {
    await ouvrir("/");
    await screen.findByText("Ouverts maintenant");
    fireEvent.change(screen.getByRole("slider"), { target: { value: String(27 * H) } });
    expect(window.location.search).toBe("?h=0300");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("03:00");
    expect(screen.getByRole("heading", { level: 2, name: /^Ouverts à 3\sh$/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Revenir à maintenant/ }));
    expect(screen.getByText("Ouverts maintenant")).toBeTruthy();
  });
  it("shows this evening during the day, and says so", async () => {
    await ouvrir("/", "2026-12-12T11:00:00+01:00");
    expect(await screen.findByText("Ouverts à 20 h")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Revenir à maintenant, 11:00/ })).toBeTruthy();
  });
  it("does not speak of events, nor ask for them, when there is no agenda", async () => {
    agenda = false;
    await ouvrir("/");
    await screen.findByText("Ouverts maintenant");
    expect(screen.queryByText("Ce soir à Paris")).toBeNull();
    expect(screen.queryByText(/Que faire à Paris/)).toBeNull();
    expect(demandes.filter((u) => u.includes("agenda"))).toEqual([]);
  });
  it("only counts, on a public holiday, the places that say what they do", async () => {
    await ouvrir("/", "2026-12-25T21:00:00+01:00");
    expect(await screen.findByText(/^Jour férié/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("1 lieu ouvert");
    expect(screen.getByText("le seul qui donne ses horaires de jour férié")).toBeTruthy();
    const usuels = screen.getByRole("heading", { name: "Ouverts d'habitude, à vérifier" }).parentElement!;
    expect(within(within(usuels).getByText("Le Tard").closest("a")!).getByText("à confirmer")).toBeTruthy();
    expect(within(usuels).queryByText(/jusqu'à/)).toBeNull();
  });
  it("speaks English on /en", async () => {
    await ouvrir("/en");
    expect(await screen.findByText("Open now")).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getAllByText("2 am").length).toBeGreaterThan(0);
  });
});

describe("the search", () => {
  it("lists what is open, and offers the places without hours apart", async () => {
    await ouvrir("/carte");
    expect(await screen.findByText("Le Tard")).toBeTruthy();
    expect(screen.queryByText("Le Muet")).toBeNull();
    expect(screen.queryByText("Le Vieux")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Les afficher" }));
    expect(screen.getByText("Le Vieux").closest("a")!.textContent).toMatch(/à confirmer 18\sh à 2\sh OpenStreetMap, mars 2021/);
    expect(within(screen.getByText("Le Muet").closest("a")!).getByText("Horaires inconnus")).toBeTruthy();
  });
  it("finds a place by its name, without accents, even closed", async () => {
    await ouvrir("/carte");
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "tot" } });
    expect(within(screen.getByText("Le Tôt").closest("a")!).getByText("Fermé")).toBeTruthy();
  });
  it("counts a club that opens later among the places to dance", async () => {
    await ouvrir("/carte?f=danser");
    expect(within((await screen.findByText("La Piste")).closest("a")!).getByText("23 h 30")).toBeTruthy();
    expect(screen.queryByText("Le Tard")).toBeNull();
  });
  it("opens a place with its hours and the date they were checked, and goes back to the list", async () => {
    await ouvrir("/carte");
    fireEvent.click(await screen.findByText("Le Tard"));
    expect(window.location.pathname).toBe("/lieu/n1/le-tard");
    expect(screen.getByRole("heading", { name: "Le Tard" })).toBeTruthy();
    expect(screen.getByText("Ouvert jusqu'à 2 h")).toBeTruthy();
    expect(screen.getByText(/Fiche contrôlée le 16 juin 2026/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retour à la liste" }));
    expect(window.location.pathname + window.location.search).toBe("/carte");
  });
  it("says it when the hours of a place are not known", async () => {
    await ouvrir("/lieu/n3");
    expect(await screen.findByText(/On ne connaît pas ses horaires/)).toBeTruthy();
    expect(screen.queryByText("Lundi")).toBeNull();
    expect(document.title).toBe("Le Muet, Paris by Night");
  });
  it("does not say open on old hours, and says where they come from", async () => {
    await ouvrir("/lieu/n5/le-vieux");
    expect((await screen.findByText(/^Horaires à confirmer$/, { selector: ".etat" })).textContent).toMatch(/Ce soir, 18\sh à 2\sh d'après OpenStreetMap/);
    expect(screen.getByText(/fiche modifiée le 2 mars 2021/)).toBeTruthy();
    expect(screen.queryByText(/^Ouvert/)).toBeNull();
  });
  it("gives the way home, with the day of the timetable and its end", async () => {
    await ouvrir("/lieu/n1");
    expect(await screen.findByText("01:52")).toBeTruthy();
    expect(screen.getByText(/relevés le 12 décembre 2026, valables jusqu'au 10 janvier 2027/)).toBeTruthy();
    expect(screen.getByText("N01")).toBeTruthy();
  });
  it("says that an address leads to no place, and keeps the list", async () => {
    await ouvrir("/lieu/n999/disparu");
    expect(await screen.findByText(/n'est pas, ou plus, dans le guide/)).toBeTruthy();
    expect(screen.getByText("Le Tard")).toBeTruthy();
  });
  it("keeps a place, takes over the favourites of the first version, and lists them", async () => {
    localStorage.setItem("pbn-favorites", "[4]");
    await ouvrir("/lieu/n1");
    fireEvent.click(await screen.findByRole("button", { name: "Garder" }));
    fireEvent.click(screen.getByRole("button", { name: "Retour à la liste" }));
    fireEvent.click(screen.getByRole("button", { name: "Gardés (2)" }));
    expect(screen.getByText("Le Tard")).toBeTruthy();
    expect(screen.getByText("Le Balajo")).toBeTruthy();
    expect(screen.queryByText("Le Promis")).toBeNull();
    expect(localStorage.getItem("pbn-favorites")).toBeNull();
  });
});

describe("the other pages", () => {
  it("plan a night: a bar, a walk, a club, and a link that holds it all", async () => {
    await ouvrir("/soiree?zone=oberkampf");
    expect(await screen.findByRole("heading", { level: 2, name: "Le Tard" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "La Piste" })).toBeTruthy();
    expect(screen.getByText("1 min à pied")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Proposer à des amis" }));
    expect(window.location.search).toBe("?l=n1%2Cn4&j=2026-12-12&h=2300");
  });
  it("prepare an invitation, and read it back as text only", async () => {
    await ouvrir("/sortie?l=n1&j=2026-12-18&h=2030&de=In%C3%A8s&mot=%3Cb%3Eviens%3C%2Fb%3E");
    expect((await screen.findByText(/^On sort vendredi 18 décembre à 20\sh\s30 \?/)).textContent).toContain("Je propose Le Tard.");
    fireEvent.click(screen.getByRole("link", { name: "Voir ce que vos amis verront" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Inès propose de sortir" })).toBeTruthy();
    expect(screen.getByText("<b>viens</b>")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Je viens" }));
    expect(screen.getByText(/^Je viens, vendredi 18 décembre, à 20\sh\s30\.$/)).toBeTruthy();
  });
  it("give the prices with their date, in English too", async () => {
    await ouvrir("/en/prices");
    expect(await screen.findByText(/noted in early 2026/)).toBeTruthy();
    expect(screen.getByText("€4 to €5.50")).toBeTruthy();
  });
  it("describe an area, and send elsewhere when it has no page", async () => {
    await ouvrir("/quartier/bastille");
    expect(await screen.findByRole("heading", { level: 1, name: "Bastille" })).toBeTruthy();
    expect(document.title).toBe("Bastille la nuit, Paris by Night");
    cleanup();
    await ouvrir("/en/area/nowhere");
    expect(await screen.findByRole("heading", { level: 1, name: "This page does not exist." })).toBeTruthy();
  });
  it("give the emergency numbers, as links", async () => {
    await ouvrir("/en/first-night");
    expect((await screen.findByRole("link", { name: /112/ })).getAttribute("href")).toBe("tel:112");
    expect(screen.getByRole("link", { name: /114/ }).getAttribute("href")).toBe("sms:114");
  });
});
