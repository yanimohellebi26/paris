/** Turns OpenStreetMap opening hours into an ordinary week, so that the site needs no parser in the browser. */
process.env.TZ = "Europe/Paris";
import OpeningHours from "opening_hours";

type Plage = [number, number];
const LIEU = { lat: 48.86, lon: 2.35, address: { country_code: "fr", state: "Île-de-France" } } as never;
const JOUR = 86_400_000;
const SEMAINE = 10_080;

const plus = (d: Date, jours: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + jours);

/** Easter Sunday (Meeus). */
function paques(annee: number): Date {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(annee, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const cleJour = (d: Date) => `${d.getMonth() + 1}-${d.getDate()}`;
export const estFerie = (d: Date): boolean =>
  ["1-1", "5-1", "5-8", "7-14", "8-15", "11-1", "11-11", "12-25", ...[1, 39, 50].map((n) => cleJour(plus(paques(d.getFullYear()), n)))].includes(cleJour(d));

/** Monday of the week of that day, or of the first one after it that holds no public holiday. */
export function semaineOrdinaire(date: string): Date {
  const [a, m, j] = date.split("-").map(Number);
  let lundi = new Date(a, m - 1, j);
  lundi = plus(lundi, -((lundi.getDay() + 6) % 7));
  while ([0, 1, 2, 3, 4, 5, 6].some((n) => estFerie(plus(lundi, n)))) lundi = plus(lundi, 7);
  return lundi;
}

const JOURS_FR: Record<string, string> = { Lu: "Mo", Ma: "Tu", Me: "We", Je: "Th", Ve: "Fr", Di: "Su" };

/** Spellings that say something clear but that the parser refuses. */
export function normaliser(texte: string | null | undefined): string | null {
  const t = texte?.trim();
  if (!t) return null;
  const francais = /\b(Lu|Me|Je|Ve|Di)\b/.test(t);
  return (francais ? t.replace(/\b(Lu|Ma|Me|Je|Ve|Di)\b/g, (j) => JOURS_FR[j]) : t)
    .replace(/^24\/7 open$|^24\/24 7\/7$|^7\/7 24\/24$/, "24/7")
    .replace(/-24:(?!00)(\d\d)/g, "-00:$1")
    .replace(/(\d)h(\d\d)?\b/gi, (_, h: string, m: string) => `${h}:${m ?? "00"}`)
    // "23:00-04:00+": until four, sometimes later. The hours it promises are the ones to give.
    .replace(/(-\d\d?:\d\d)\+/g, "$1")
    .replace(/\bOff\b/g, "off");
}

const JOURS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const REGLE = /^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?: ?[-,] ?(?:Mo|Tu|We|Th|Fr|Sa|Su))*) (\d[\d:,\- ]*|off|closed)$/;
const joursDe = (selection: string) =>
  selection.split(",").flatMap((partie) => {
    const [de, a = de] = partie.split("-").map((j) => JOURS.indexOf(j.trim()));
    return Array.from({ length: ((a - de + 7) % 7) + 1 }, (_, i) => (de + i) % 7);
  });

/**
 * "We 18:00-01:00; Th 18:00-03:00": to the parser, the rule of Thursday erases the whole Thursday, even the hour that ends
 * the night of Wednesday. When the rules speak of different days, a comma adds them up and erases nothing.
 */
export function sansCoupure(texte: string): string {
  const regles = texte.split(";").map((r) => r.trim()).filter(Boolean);
  const vus = new Set<number>();
  let n = 0;
  for (; n < regles.length; n++) {
    const jours = joursDe(regles[n].match(REGLE)?.[1] ?? "");
    if (jours.includes(-1) || jours.some((j) => vus.has(j))) break;
    for (const j of jours) vus.add(j);
  }
  const semaine = regles.slice(0, n).filter((r) => !/ (off|closed)$/.test(r));
  return n < 2 || !semaine.length ? texte : [semaine.join(", "), ...regles.slice(n)].join("; ");
}

/** "Sa[2]" is one Saturday a month: it has no place in an ordinary week. */
const sansMensuel = (osm: string) => osm.split(";").filter((r) => !/\b(?:Mo|Tu|We|Th|Fr|Sa|Su)\[/.test(r)).join(";");

/** An opening with an end the source does not know ("22:00+") gives no range: the site must not promise one. */
const finInconnue = (osm: string) => /\d\+/.test(osm);

const minutes = (origine: Date) => (d: Date) =>
  Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(origine.getFullYear(), origine.getMonth(), origine.getDate())) / JOUR) * 1440 +
  d.getHours() * 60 + d.getMinutes();

function ouvertures(osm: string, de: Date, jours: number): Plage[] | null {
  try {
    const m = minutes(de);
    return new OpeningHours(sansCoupure(sansMensuel(osm)), LIEU, { locale: "fr" } as never)
      .getOpenIntervals(plus(de, -1), plus(de, jours + 1))
      .filter(([, , incertain]) => !incertain)
      .map(([a, b]): Plage => [m(a), m(b)])
      // "18:00-23:59; Fr 00:00-02:00": one night, written in two.
      .reduce<Plage[]>((l, p) => {
        const nuit = l.at(-1);
        if (nuit && p[0] - nuit[1] <= 1) nuit[1] = p[1];
        else l.push(p);
        return l;
      }, []);
  } catch {
    return null;
  }
}

/** [[start, end], …] in minutes since Monday 00:00; null when absent, unreadable, or never open. */
export function plages(osm: string | null | undefined, aujourdhui: string): Plage[] | null {
  if (!osm || finInconnue(osm)) return null;
  const l = ouvertures(osm, semaineOrdinaire(aujourdhui), 7);
  if (!l) return null;
  if (l.some(([a, b]) => a <= 0 && b >= SEMAINE)) return [[0, SEMAINE]];
  const dans = l.filter(([a]) => a >= 0 && a < SEMAINE);
  return dans.length ? dans : null;
}

/** Hours of a public holiday, when the text speaks of them. A Wednesday 11 November stands for all of them. */
export function ferie(osm: string | null | undefined): Plage[] | null {
  if (!osm || !/\bPH\b/.test(osm) || finInconnue(osm)) return null;
  const l = ouvertures(osm, new Date(2026, 10, 11), 1);
  return l && l.filter(([a]) => a >= 0 && a < 1440);
}

/** Beyond this, a bar "open round the clock" is a box left by default in another directory, not its hours. */
const TROP = 160 * 60;

/** Readable, believable, and open at some point of the year. "Tu-Su" gives days and no hours: not readable. */
export function lisible(osm: string, aujourdhui: string): boolean {
  const annee = Number(aujourdhui.slice(0, 4));
  if (finInconnue(osm) || !/\d:\d\d/.test(osm) || (plages(osm, aujourdhui) ?? []).reduce((s, [a, b]) => s + b - a, 0) > TROP) return false;
  return [aujourdhui, ...["02-01", "04-05", "06-14", "08-02", "10-04"].map((d) => `${annee + 1}-${d}`)].some((d) => plages(osm, d) !== null);
}
