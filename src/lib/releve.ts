/** The bars of the first version: prices noted in early 2026, in French, and never checked again. */
import type { Langue } from "./langue";
import type { Lieu, Releve } from "./types";

const EN: Record<string, string> = {
  "16h à minuit (21h selon certaines sources)": "4 pm to midnight (9 pm according to some sources)",
  "17h à 21h": "5 pm to 9 pm",
  "17h à 21h30": "5 pm to 9:30 pm",
  "19h à 21h": "7 pm to 9 pm",
  "19h à 23h": "7 pm to 11 pm",
  "Heures non relevées": "Times not noted",
  "Quantités doublées, heures non relevées": "Double measures, times not noted",
  "Jusqu'à 22h sur réservation": "Until 10 pm if you book",
  "Jusqu'à 2h en fin de semaine": "Until 2 am at the weekend",
  "Jusqu'à 6h vendredi et samedi": "Until 6 am on Friday and Saturday",
  "Tous les jours de 8h à 2h": "Every day, 8 am to 2 am",
  "Tous les jours ; jusqu'à 6h du mercredi au samedi, 4h le dimanche": "Every day; until 6 am Wednesday to Saturday, 4 am on Sunday",
  "Concerts de 20 à 31 €": "Concerts from €20 to €31",
  "4 € le demi": "€4 for a half (25 cl)",
  "6,50 € en happy hour, 8 € ensuite": "€6.50 in happy hour, €8 after",
  "Dès 3,50 €": "From €3.50",
  "Gratuite": "Free",
  "Dimanche de 18h30 à 20h : blind test": "Sunday, 6:30 to 8 pm: music quiz",
  "Jeudi : karaoké": "Thursday: karaoke",
  "Lundi : jam session": "Monday: jam session",
  "Lundi dès 17h : rétrogaming": "Monday from 5 pm: retro gaming",
  "Mercredi : blind test": "Wednesday: music quiz",
  "Mercredi soir : couscous": "Wednesday evening: couscous",
  "Vendredi et samedi : DJ sets": "Friday and Saturday: DJ sets",
  "Karaoké": "Karaoke",
  "Soirées jazz": "Jazz nights",
  "Caraïbes": "Caribbean",
  "Électro": "Electro",
  "Tubes": "Hits",
};

/** "4,50 à 6 €" → "€4.50 to €6". A sentence that is not in the list stays in French: better than a wrong translation. */
export function dire(texte: string, langue: Langue): string {
  if (langue === "fr") return texte;
  if (EN[texte]) return EN[texte];
  const m = texte.match(/^([\d,]+)(?: à ([\d,]+))? €$/);
  return m ? [m[1], m[2]].filter(Boolean).map((x) => `€${x.replace(",", ".")}`).join(" to ") : texte;
}

export type Colonne = "pinteHH" | "pinte" | "cocktail";
/** Lowest figure of a price as it was written, or null: a half is not a pint. */
export function prixMin(r: Releve | undefined, c: Colonne): number | null {
  const t = r?.[c];
  if (!t || /demi/.test(t)) return null;
  const m = t.match(/\d+(?:,\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : null;
}

/** Cheapest first; the bars whose price was not noted come last. */
export const parPrix = (lieux: readonly Lieu[], c: Colonne): Lieu[] =>
  lieux.filter((l) => l.releve).sort((a, b) => (prixMin(a.releve, c) ?? 999) - (prixMin(b.releve, c) ?? 999) || a.nom.localeCompare(b.nom, "fr"));
