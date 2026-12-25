/** Shape of public/donnees, written by scripts/donnees. An absent field is not known, and is said to be so. */
export type TypeLieu = "bar" | "pub" | "club" | "concert";
export type Plage = [number, number];

export interface Photo {
  fichier: string;
  auteur: string;
  licence: string;
  licenceUrl?: string;
  source: string;
  /** "quartier": the picture shows the neighbourhood, not the place. */
  sujet: "lieu" | "quartier";
  alt: string;
  largeur: number;
  hauteur: number;
}

export interface Releve {
  /** Number of the bar in the first version of the site. */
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
  id: string;
  nom: string;
  type: TypeLieu;
  genres?: string[];
  lat: number;
  lng: number;
  adresse?: string;
  adresseApprochee?: true;
  arrondissement: number;
  quartier: string;
  horairesDu?: string;
  horairesDate?: "controle" | "modification";
  /** Page of the place's own site where the hours were read. */
  horairesSource?: string;
  /** Ordinary week, [start, end] in minutes since Monday 00:00. */
  plages?: Plage[];
  /** Public holidays, in minutes of the day; [] = closed; absent = not said. */
  ferie?: Plage[];
  happyHour?: string;
  happyPlages?: Plage[];
  site?: string;
  musique?: string[];
  fauteuil?: "oui" | "partiel" | "non";
  terrasse?: boolean;
  verifieLe?: string;
  photo?: Photo;
  releve?: Releve;
  source: string;
}

export interface Sortie {
  id: string;
  titre: string;
  genre: "concert" | "soiree" | "danse" | "spectacle";
  /** ISO 8601 with the offset of Paris that day. */
  debut: string;
  fin?: string;
  lieu?: string;
  lieuId?: string;
  adresse?: string;
  arrondissement?: number;
  lat?: number;
  lng?: number;
  prix?: string;
  gratuit: boolean;
  lien: string;
  billets?: string;
}
