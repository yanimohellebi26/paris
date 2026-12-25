import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lireChemin } from "../src/ecrans/adresse";
import { ecrire, pages } from "./pages";

const toutes = pages();
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));

describe("one HTML file per address", () => {
  it("each address leads to its screen, in its language", () => {
    for (const p of toutes) {
      if (p.fichier === "404") continue;
      const lu = lireChemin(p.fichier === "index" ? "/" : `/${p.fichier}`);
      expect(lu.langue).toBe(p.langue);
      if (!p.fichier.includes("not-found")) expect(lu.ecran, p.fichier).not.toBe("introuvable");
    }
    expect(new Set(toutes.map((p) => p.fichier)).size).toBe(toutes.length);
    expect(new Set(toutes.map((p) => p.langue + p.titre)).size).toBe(toutes.length);
  });
  it("carries its own title, and nothing that breaks out of an attribute", () => {
    const html = ecrire('<html lang="fr"><title>x</title>', { fichier: "a", langue: "en", titre: 'A "b" <c>', description: "$&", adresses: { fr: "/a", en: "/en/a" } });
    expect(html).toContain('<html lang="en"><title>A &quot;b&quot; &lt;c></title>');
    expect(html).toContain('content="$&amp;"');
    expect(html).toContain('hreflang="fr" href="https://paris-by-night-umber.vercel.app/a"');
  });
  it("the host sends the pages of the places to a file that exists", () => {
    const fichiers = toutes.map((p) => `/${p.fichier}`);
    for (const r of vercel.rewrites) expect(fichiers).toContain(r.destination);
  });
});
