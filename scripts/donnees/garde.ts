/** A source that answers but lost a third of its records is broken, not thinner. */
export const PERTE_MAX = 0.3;

export type Comptes = Record<"osm" | "lieux", number>;

/** One line per count that fell by more than 30 % since the last publication, or that is empty. */
export const pertes = (avant: Partial<Comptes>, apres: Comptes): string[] =>
  Object.entries(apres).flatMap(([nom, n]) => {
    const a = avant[nom as keyof Comptes];
    if (n === 0) return [`${nom} : vide`];
    return a && n < a * (1 - PERTE_MAX) ? [`${nom} : ${a} → ${n} (−${Math.round((1 - n / a) * 100)} %)`] : [];
  });
