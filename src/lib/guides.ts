/** The eight areas that have a page: a few true sentences each, whose figures are counted in the data. */
import type { Langue } from "./langue";
import { danse, dansZone, musiqueVivante, type Zone } from "./lieux";
import type { Lieu } from "./types";

export interface Chiffres {
  total: number;
  pubs: number;
  /** Places marked as LGBT+ on OpenStreetMap: here, and in the whole of Paris. */
  lgbt: number;
  lgbtParis: number;
  /** Streets by number of places, the busiest first. */
  rues: [nom: string, n: number][];
  /** Number of places in one street. */
  dans: (rue: string) => number;
}

/** "17 Rue De Lappe, 75011 Paris" → "rue de lappe" */
const rueDe = (l: Lieu): string | null => l.adresse?.match(/^(?:\d+(?:-\d+)?\s*(?:bis|ter|quater|[a-d])?\s+)?([^\d,][^,]*),/i)?.[1].toLowerCase().replace(/[’]/g, "'") ?? null;

export function chiffres(lieux: readonly Lieu[], zone: Zone): Chiffres {
  const la = lieux.filter((l) => dansZone(l, zone));
  const rues = new Map<string, number>();
  for (const l of la) {
    const r = rueDe(l);
    if (r) rues.set(r, (rues.get(r) ?? 0) + 1);
  }
  const lgbt = (x: readonly Lieu[]) => x.filter((l) => l.genres?.includes("lgbt")).length;
  return {
    total: la.length, pubs: la.filter((l) => l.type === "pub").length, lgbt: lgbt(la), lgbtParis: lgbt(lieux),
    rues: [...rues].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr")), dans: (r) => rues.get(r) ?? 0,
  };
}

export const pourDanser = (lieux: readonly Lieu[], zone: Zone): Lieu[] => lieux.filter((l) => dansZone(l, zone) && (danse(l) || musiqueVivante(l)));

type Texte = Record<Langue, (c: Chiffres) => string>;
/** The places named here are checked by a test: when one leaves the data, its sentence has to go. */
export const GUIDES: Record<string, Texte> = {
  bastille: {
    fr: (c) => `La rue de Lappe relie la rue de la Roquette à la rue de Charonne. À elle seule, elle compte ${c.dans("rue de lappe")} des ${c.total} adresses du quartier, dont Le Balajo, où l'on danse. Les bars continuent rue de Charonne, vers l'est.`,
    en: (c) => `Rue de Lappe links rue de la Roquette to rue de Charonne. That one street holds ${c.dans("rue de lappe")} of the ${c.total} places in the area, including Le Balajo, where people dance. More bars follow on rue de Charonne, to the east.`,
  },
  oberkampf: {
    fr: (c) => `Trois rues se partagent les bars : ${c.dans("rue oberkampf")} rue Oberkampf, ${c.dans("rue saint-maur")} rue Saint-Maur, ${c.dans("rue jean-pierre timbaud")} rue Jean-Pierre Timbaud. La rue Saint-Maur coupe les deux autres : on passe de l'une à l'autre à pied. Pour un concert, il y a Le Bataclan et le Nouveau Casino.`,
    en: (c) => `Three streets share the bars: ${c.dans("rue oberkampf")} on rue Oberkampf, ${c.dans("rue saint-maur")} on rue Saint-Maur, ${c.dans("rue jean-pierre timbaud")} on rue Jean-Pierre Timbaud. Rue Saint-Maur crosses the other two, so you can walk from one to the next. For a concert, there are Le Bataclan and Nouveau Casino.`,
  },
  canal: {
    fr: (c) => `Les ${c.total} adresses sont dispersées entre le canal, la place de la République et la porte Saint-Martin : aucune rue n'en compte plus de ${c.rues[0]?.[1] ?? 0}. Regardez la carte avant de partir. Pour danser, Le Gibus est près de la place de la République.`,
    en: (c) => `The ${c.total} places are spread out between the canal, place de la République and porte Saint-Martin: no street has more than ${c.rues[0]?.[1] ?? 0}. Look at the map before you set off. To dance, Le Gibus is close to place de la République.`,
  },
  latin: {
    fr: (c) => `Le quartier latin a le plus de pubs du guide : ${c.pubs} sur ${c.total} adresses. La rue Descartes, dans le haut du quartier, en aligne ${c.dans("rue descartes")} et rejoint la rue Mouffetard. Près de la Seine, le Caveau de la Huchette est un club de jazz où l'on danse.`,
    en: (c) => `The Latin Quarter has more pubs than any other area in this guide: ${c.pubs} out of ${c.total} places. Rue Descartes, at the top of the area, has ${c.dans("rue descartes")} places in a row and leads into rue Mouffetard. Near the Seine, Caveau de la Huchette is a jazz club where people dance.`,
  },
  marais: {
    fr: (c) => `Le Marais réunit ${c.lgbt} des ${c.lgbtParis} bars et clubs de Paris signalés comme LGBT+ sur OpenStreetMap, la plupart autour de la rue des Archives. Plus à l'ouest, vers les Halles, on en trouve d'autres. Le 38Riv, rue de Rivoli, est un club de jazz.`,
    en: (c) => `The Marais has ${c.lgbt} of the ${c.lgbtParis} Paris bars and clubs marked as LGBT+ on OpenStreetMap, most of them around rue des Archives. There are more to the west, towards Les Halles. 38Riv, on rue de Rivoli, is a jazz club.`,
  },
  halles: {
    fr: (c) => `Trois clubs de jazz se suivent rue des Lombards : Duc des Lombards, Le Baiser Salé et Sunset Sunside. La rue Saint-Denis est la plus fournie, avec ${c.dans("rue saint-denis")} adresses sur ${c.total}. Beaucoup de bus de nuit partent de Châtelet.`,
    en: (c) => `Three jazz clubs stand close together on rue des Lombards: Duc des Lombards, Le Baiser Salé and Sunset Sunside. Rue Saint-Denis is the busiest, with ${c.dans("rue saint-denis")} places out of ${c.total}. Many night buses leave from Châtelet.`,
  },
  belleville: {
    fr: (c) => `Quatre arrondissements se touchent au métro Belleville : le 10e, le 11e, le 19e et le 20e. Le guide n'y connaît que ${c.total} adresses, surtout le long des boulevards de Belleville et de la Villette. La Java est la piste de danse du quartier.`,
    en: (c) => `Four districts meet at Belleville metro station: the 10th, 11th, 19th and 20th. The guide only knows ${c.total} places here, most of them along boulevard de Belleville and boulevard de la Villette. La Java is the place to dance.`,
  },
  pigalle: {
    fr: (c) => `Le boulevard de Clichy sépare le 9e du 18e arrondissement. Les bars sont surtout au sud, côté 9e : ${c.dans("rue pierre fontaine")} rue Pierre Fontaine, d'autres rue Frochot et rue de Douai. Les salles de concert et les cabarets sont sur le boulevard, comme La Cigale et La Machine du Moulin Rouge.`,
    en: (c) => `Boulevard de Clichy separates the 9th district from the 18th. Most bars are on the south side, in the 9th: ${c.dans("rue pierre fontaine")} on rue Pierre Fontaine, others on rue Frochot and rue de Douai. Concert halls and cabarets are on the boulevard, such as La Cigale and La Machine du Moulin Rouge.`,
  },
};
/** Places named in the texts, as the data writes them. */
export const NOMMES: Record<string, readonly string[]> = {
  bastille: ["Le Balajo"], oberkampf: ["Le Bataclan", "Nouveau Casino"], canal: ["Le Gibus"], latin: ["Caveau de la Huchette"], marais: ["38Riv Jazz Club"],
  halles: ["Duc des Lombards", "Le Baiser Salé", "Sunset sunside"], belleville: ["La Java"], pigalle: ["La Cigale", "La Machine du Moulin Rouge"],
};
