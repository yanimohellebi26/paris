/** An outing that fits in a link: nothing is stored, so everything is read back from the address, and distrusted. */
import { lireHeure } from "./nuit";
import type { Lieu } from "./types";

export const MAX_LIEUX = 4;
const LONGUEURS = { de: 40, rdv: 120, mot: 240 } as const;

export interface Invitation {
  lieux: string[];
  /** YYYY-MM-DD, or "" when it is not chosen. */
  jour: string;
  /** "2030" */
  heure: string;
  de: string;
  rdv: string;
  mot: string;
}

/** No line break, no invisible character that would turn the text around, no endless text. */
const propre = (s: string | null, max: number) => (s ?? "").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trimStart().slice(0, max);

export function lireInvitation(p: URLSearchParams): Invitation {
  const jour = p.get("j") ?? "";
  const bon = /^20\d\d-\d\d-\d\d$/.test(jour) && !Number.isNaN(Date.parse(jour)) && new Date(jour).toISOString().startsWith(jour);
  return {
    lieux: [...new Set((p.get("l") ?? "").split(",").filter((x) => /^([nwr]|releve-)\d+$/.test(x)))].slice(0, MAX_LIEUX),
    jour: bon ? jour : "",
    heure: lireHeure(p.get("h")) === null ? "" : p.get("h")!,
    de: propre(p.get("de"), LONGUEURS.de),
    rdv: propre(p.get("rdv"), LONGUEURS.rdv),
    mot: propre(p.get("mot"), LONGUEURS.mot),
  };
}

export const parametres = (i: Invitation): Record<string, string> => ({ l: i.lieux.join(","), j: i.jour, h: i.heure, de: i.de.trim(), rdv: i.rdv.trim(), mot: i.mot.trim() });

/** Appointment for a calendar. Three hours: long enough to find it, and one can move it. */
export function rendezVous(i: Invitation, titre: string, lieux: readonly Lieu[], adresse: string): string {
  const minute = lireHeure(i.heure) ?? 20 * 60;
  const quand = (m: number) => {
    const d = new Date(Date.parse(`${i.jour}T00:00:00Z`) + m * 60_000).toISOString();
    return d.slice(0, 16).replace(/[-:]/g, "") + "00";
  };
  const texte = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Paris by Night//FR", "BEGIN:VEVENT",
    `UID:${i.jour}-${i.heure}-${i.lieux.join("-")}@paris-by-night`, `DTSTAMP:${quand(minute)}Z`,
    // The clock of Paris, wherever the calendar is.
    `DTSTART;TZID=Europe/Paris:${quand(minute)}`, `DTEND;TZID=Europe/Paris:${quand(minute + 180)}`,
    `SUMMARY:${texte(titre)}`, `LOCATION:${texte(i.rdv || lieux.map((l) => [l.nom, l.adresse].filter(Boolean).join(", ")).join(" / "))}`, `DESCRIPTION:${texte(adresse)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
