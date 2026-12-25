/** One HTML file per address, with its own language, title and description: what a search engine or a message shows before any code runs. */
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { CHEMINS, lien, type Ecran } from "../src/ecrans/adresse";
import { titre } from "../src/ecrans/titres";
import { chiffres, GUIDES } from "../src/lib/guides";
import { TEXTES, type Langue } from "../src/lib/langue";
import { ZONES } from "../src/lib/lieux";

const SITE = "https://paris-by-night-umber.vercel.app";
const LANGUES: readonly Langue[] = ["fr", "en"];

const DESCRIPTIONS: Partial<Record<Ecran, readonly [string, string]>> = {
  accueil: [
    "Quels bars, pubs et clubs sont ouverts à Paris maintenant ou après minuit, d'après des horaires contrôlés depuis moins d'un an. Les autres sont signalés à confirmer.",
    "Which bars, pubs and clubs are open in Paris now or after midnight, from hours checked within a year. The others are marked as to be confirmed.",
  ],
  carte: ["Les bars, pubs, clubs et salles de concert de Paris sur une carte des rues, heure par heure.", "Bars, pubs, clubs and music venues of Paris on a street map, hour by hour."],
  soiree: [TEXTES.fr.soireeDit, TEXTES.en.soireeDit],
  sortie: [TEXTES.fr.sortieDit, TEXTES.en.sortieDit],
  invitation: ["Le lieu, l'heure et le point de rendez-vous. Répondez par message, sans compte.", "The place, the time and the meeting point. Answer by message, no account needed."],
  premiere: [TEXTES.fr.premiereDit, TEXTES.en.premiereDit],
  prix: [TEXTES.fr.prixDit, TEXTES.en.prixDit],
  introuvable: [TEXTES.fr.introuvablePage, TEXTES.en.introuvablePage],
};

const texte = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

interface Page {
  /** Path without its extension: the host serves it at that address. */
  fichier: string;
  langue: Langue;
  titre: string;
  description: string;
  /** The same page in each language; none for a page that search engines should leave out. */
  adresses?: Record<Langue, string>;
}

export function pages(): Page[] {
  const lieux = JSON.parse(readFileSync("public/donnees/lieux.json", "utf8"));
  const simples = (Object.keys(DESCRIPTIONS) as Ecran[]).flatMap((ecran) =>
    LANGUES.map((langue, i): Page => ({
      fichier: ecran === "introuvable" && langue === "fr" ? "404" : CHEMINS[ecran][i].slice(1) || "index",
      langue, titre: titre(TEXTES[langue], ecran), description: DESCRIPTIONS[ecran]![i],
      ...(ecran !== "introuvable" && ecran !== "invitation" && { adresses: { fr: lien(ecran, "fr"), en: lien(ecran, "en") } }),
    }))
  );
  const quartiers = ZONES.filter((z) => GUIDES[z.id]).flatMap((z) =>
    LANGUES.map((langue): Page => ({
      fichier: lien("quartier", langue, {}, z.id).slice(1), langue, titre: titre(TEXTES[langue], "quartier", z.nom),
      description: GUIDES[z.id][langue](chiffres(lieux, z)), adresses: { fr: lien("quartier", "fr", {}, z.id), en: lien("quartier", "en", {}, z.id) },
    }))
  );
  return [...simples, ...quartiers];
}

export function ecrire(modele: string, p: Page): string {
  const adresse = p.adresses?.[p.langue];
  const balises = [
    `<title>${texte(p.titre)}</title>`,
    `<meta name="description" content="${texte(p.description)}" />`,
    ...(adresse ? [
      `<link rel="canonical" href="${SITE}${adresse}" />`,
      ...LANGUES.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${p.adresses![l]}" />`),
      `<meta property="og:url" content="${SITE}${adresse}" />`,
    ] : ['<meta name="robots" content="noindex" />']),
    `<meta property="og:title" content="${texte(p.titre)}" />`,
    `<meta property="og:description" content="${texte(p.description)}" />`,
    `<meta property="og:locale" content="${p.langue === "fr" ? "fr_FR" : "en_GB"}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:image" content="${SITE}/partage.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ];
  return modele.replace('<html lang="fr">', `<html lang="${p.langue}">`).replace(/<title>.*?<\/title>/, () => balises.join("\n    "));
}

export const pagesStatiques = (): Plugin => ({
  name: "pages",
  apply: "build",
  enforce: "post",
  generateBundle(_, sortie) {
    const index = sortie["index.html"];
    if (index?.type !== "asset") throw new Error("index.html is missing");
    const modele = String(index.source);
    const toutes = pages();
    for (const p of toutes) {
      const source = ecrire(modele, p);
      if (p.fichier === "index") index.source = source;
      else this.emitFile({ type: "asset", fileName: `${p.fichier}.html`, source });
    }
    const adresses = toutes.flatMap((p) => (p.adresses ? [SITE + p.adresses[p.langue]] : []));
    this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresses.map((a) => `<url><loc>${a}</loc></url>`).join("\n")}\n</urlset>\n` });
    this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` });
  },
});
