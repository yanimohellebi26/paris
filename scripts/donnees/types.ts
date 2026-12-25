/** Shape of the files in public/donnees. Absent field = not known: the site says so, it never guesses. */

export type TypeLieu = "bar" | "pub" | "club" | "concert";

export interface Photo {
  /** Path under public/, for instance "donnees/photos/n123.webp". */
  fichier: string;
  auteur: string;
  licence: string;
  licenceUrl?: string;
  /** Page of the file, where the licence can be checked. */
  source: string;
  /** "lieu": the photo shows the named place. "quartier": it shows the neighbourhood, and must be announced as such. */
  sujet: "lieu" | "quartier";
  alt: string;
  largeur: number;
  hauteur: number;
}

/** One of the 17 bars of the first version: noted in early 2026, never checked again. */
export interface Releve {
  /** Id in the first version of the site. */
  id: number;
  date: string;
  happyHour?: string;
  pinteHH?: string;
  pinte?: string;
  cocktail?: string;
  entree?: string;
  horaires?: string;
  soirees?: string[];
}

export interface Lieu {
  /** Stable: letter and number of the OpenStreetMap element, or "releve-N" for a bar the map does not know. */
  id: string;
  nom: string;
  type: TypeLieu;
  /** Controlled words, see GENRES in lieux.ts. */
  genres?: string[];
  lat: number;
  lng: number;
  adresse?: string;
  /** The address is the nearest one to the position, not one a source gives. */
  adresseApprochee?: true;
  /** 1 to 20, from the position. */
  arrondissement: number;
  /** One of the 80 official neighbourhoods, from the position. */
  quartier: string;
  /** Opening hours, OpenStreetMap syntax. */
  horaires?: string;
  /** Day the hours, or failing that the place, were last looked at (AAAA-MM-JJ). */
  horairesDu?: string;
  /** "controle": someone checked them that day. "modification": last edit of the place on the map, nothing more. */
  horairesDate?: "controle" | "modification";
  /** Page the hours were read on, when it is the site of the place and not the map. */
  horairesSource?: string;
  /** Ordinary week, [start, end] in minutes since Monday 00:00, Paris time. The end may go past 10 080. */
  plages?: [number, number][];
  /** What the hours say of public holidays, in minutes of the day; [] = closed. Absent = they do not say. */
  ferie?: [number, number][];
  happyHour?: string;
  happyPlages?: [number, number][];
  site?: string;
  musique?: string[];
  /** Wheelchair access. */
  fauteuil?: "oui" | "partiel" | "non";
  terrasse?: boolean;
  /** Day a contributor last checked that the place exists. */
  verifieLe?: string;
  photo?: Photo;
  releve?: Releve;
  /** Page where the source can be read. */
  source: string;
}

export type GenreSortie = "concert" | "soiree" | "danse" | "spectacle";

export interface Sortie {
  id: string;
  titre: string;
  genre: GenreSortie;
  /** ISO 8601 with the Paris offset of that day. */
  debut: string;
  fin?: string;
  lieu?: string;
  /** Id in lieux.json, when the venue is one of ours. */
  lieuId?: string;
  adresse?: string;
  arrondissement?: number;
  lat?: number;
  lng?: number;
  /** "Gratuit", or the price as the organiser wrote it, shortened. */
  prix?: string;
  gratuit: boolean;
  /** The page on paris.fr. */
  lien: string;
  /** Booking or venue page, when the organiser gave one. */
  billets?: string;
  source: string;
}

export interface Position {
  lat: number;
  lng: number;
}

export type Tags = Record<string, string | undefined>;

export interface ElementOsm {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  timestamp?: string;
  tags: Tags;
}
