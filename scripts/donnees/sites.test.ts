// @vitest-environment node
import { describe, expect, it } from "vitest";
import { appliquerSite, autorise, detourne, horairesPublies } from "./sites.ts";
import type { Lieu } from "./types.ts";

const JOUR = "2027-01-13", ADRESSE = "26 Rue de Douai, 75009 Paris";
const page = (...d: unknown[]) => d.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join("");
const adresse = { "@type": "PostalAddress", streetAddress: "26 rue de Douai", postalCode: "75009" };
const h = (dayOfWeek: unknown, opens: string, closes: string, plus = {}) => ({ "@type": "OpeningHoursSpecification", dayOfWeek, opens, closes, ...plus });

describe("robots.txt", () => {
  it("obeys the rules written for everybody", () => {
    expect(autorise("User-agent: *\nDisallow: /", "/")).toBe(false);
    expect(autorise("User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin", "/")).toBe(true);
    expect(autorise("User-agent: *\nUser-agent: Bingbot\nDisallow: /", "/bar")).toBe(false);
    expect(autorise("User-agent: *\nDisallow: /\nAllow: /$", "/")).toBe(true);
    expect(autorise("User-agent: *\nDisallow: /*?print", "/bar?print=1")).toBe(false);
    expect(autorise("", "/")).toBe(true);
  });
});

describe("hours a site publishes", () => {
  it("reads the week, at the address of the place", () => {
    const d = { address: adresse, openingHoursSpecification: [h(["Tuesday", "https://schema.org/Wednesday"], "18:00", "02:00"), h("Sunday", "18:00:00", "00:00:00"), h("Monday", "00:00", "00:00")] };
    expect(horairesPublies(page(d), ADRESSE, JOUR)).toBe("Tu 18:00-02:00; We 18:00-02:00; Su 18:00-24:00");
    expect(horairesPublies(page({ "@graph": [{ address: adresse, openingHours: ["Tu-Sa 18:00-02:00", "Su 18:00-00:00"] }] }), ADRESSE, JOUR)).toBe("Tu-Sa 18:00-02:00; Su 18:00-24:00");
  });
  it("does not take those of another address, nor choose between two", () => {
    const autre = { address: { ...adresse, streetAddress: "1 rue des Archives", postalCode: "75004" }, openingHours: "Mo-Su 19:00-02:00" };
    expect(horairesPublies(page(autre), ADRESSE, JOUR)).toBeNull();
    expect(horairesPublies(page({ address: adresse, openingHours: "Mo 18:00-20:00" }, { address: adresse, openingHours: "Mo 18:00-22:00" }), ADRESSE, JOUR)).toBeNull();
    expect(horairesPublies(`<script type="application/ld+json">{oops</script>`, ADRESSE, JOUR)).toBeNull();
  });
  it("leaves out a special day", () => {
    const d = { address: adresse, openingHoursSpecification: [h("Friday", "18:00", "02:00"), h("Thursday", "18:00", "05:00", { validFrom: "2026-12-31", validThrough: "2026-12-31" })] };
    expect(horairesPublies(page(d), ADRESSE, JOUR)).toBe("Fr 18:00-02:00");
  });
});

describe("a link that no longer leads to the place", () => {
  it("sees a domain sold to a casino, not the Casino de Paris", () => {
    expect(detourne("<title>Casino en ligne - meilleurs jeux</title>", "Hellfest Corner")).toBe(true);
    expect(detourne("<title>Casino de Paris</title>", "Casino de Paris")).toBe(false);
    expect(detourne("<title>Les Blancs Becs, bar à Pigalle</title>", "Les Blancs Becs")).toBe(false);
  });
  it("drops it, and keeps what a person settled or saw since", () => {
    const l = (x: Partial<Lieu> = {}): Lieu => ({ id: "n1", nom: "X", type: "bar", lat: 48.86, lng: 2.35, arrondissement: 9, quartier: "", source: "", site: "https://x.fr", horaires: "Mo 18:00-20:00", horairesDu: "2024-01-01", horairesDate: "modification", ferie: [], ...x });
    const apres = (x: Lieu, e: object) => { appliquerSite(x, { le: "2027-01-02", etat: "vivant", url: "https://x.fr", ...e }, JOUR); return x; };
    expect(apres(l(), { etat: "mort" })).not.toHaveProperty("site");
    expect(apres(l(), { horaires: "Tu 18:00-22:00" })).toMatchObject({ horaires: "Tu 18:00-22:00", horairesDu: "2027-01-02", horairesDate: "controle", horairesSource: "https://x.fr", plages: [[2520, 2760]] });
    expect(apres(l(), { horaires: "Tu 18:00-22:00" })).not.toHaveProperty("ferie");
    expect(apres(l({ horairesDate: "controle", horairesDu: "2027-01-05" }), { horaires: "Tu 18:00-22:00" }).horaires).toBe("Mo 18:00-20:00");
    // Mornings typed for evenings, and a week that has little to do with the one seen this year.
    expect(apres(l(), { horaires: "Tu 03:00-11:00" }).horaires).toBe("Mo 18:00-20:00");
    expect(apres(l({ horairesDu: "2026-12-01", plages: [[1080, 1200]] }), { horaires: "Mo 09:00-20:00" }).horaires).toBe("Mo 18:00-20:00");
    expect(apres(l({ horairesSource: "https://x.fr" }), { horaires: "Tu 18:00-22:00" }).horaires).toBe("Mo 18:00-20:00");
  });
});
