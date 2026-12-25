/** Photographs of Paris at night, all under a free licence. Cropped and reduced; the credits are at the foot of the home page. */
export const PHOTOS_ZONES: Record<string, string> = {
  bastille: "lappe", oberkampf: "oberkampf", canal: "canal", latin: "huchette", marais: "philosophes", halles: "marie-stuart", belleville: "folies", pigalle: "moulin",
};

/** The street empties as the night goes on. `cadrage`: what to keep in sight on a phone, then on a wide screen. */
export const photoDuMoment = (minute: number): { fichier: string; cadrage: [string, string] } =>
  minute < 21 * 60 + 30
    ? { fichier: "rivoli", cadrage: ["78% 100%", "50% 72%"] }
    : minute < 26 * 60
      ? { fichier: "cafe-noir", cadrage: ["58% 100%", "50% 86%"] }
      : { fichier: "rue-montmartre", cadrage: ["22% 60%", "50% 48%"] };

export const CREDITS = [
  {"fichier": "rivoli", "sujet": "Rue de Rivoli", "auteur": "Anyul Rivas", "licence": "CC BY 2.0", "licenceUrl": "https://creativecommons.org/licenses/by/2.0", "source": "https://commons.wikimedia.org/wiki/File:L%27Imp%C3%A9rial,_240_Rue_de_Rivoli,_75001_Paris_2013.jpg"},
  {"fichier": "cafe-noir", "sujet": "Le Café Noir, rue Montmartre", "auteur": "DimiTalen", "licence": "CC0", "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en", "source": "https://commons.wikimedia.org/wiki/File:Le_Caf%C3%A9_Noir_at_night,_Rue_d%27Argout_and_Rue_Montmartre,_Paris,_2016.jpg"},
  {"fichier": "rue-montmartre", "sujet": "Une rue de Montmartre", "auteur": "Shadowgate", "licence": "CC BY 2.0", "licenceUrl": "https://creativecommons.org/licenses/by/2.0", "source": "https://commons.wikimedia.org/wiki/File:A_street_in_Montmartre_03.jpg"},
  {"fichier": "moulin", "sujet": "Moulin Rouge, Pigalle", "auteur": "Roi Roiability", "licence": "CC BY-SA 2.0", "licenceUrl": "https://creativecommons.org/licenses/by-sa/2.0", "source": "https://commons.wikimedia.org/wiki/File:Paris_75018_Boulevard_de_Clichy_no_82_Moulin_Rouge_20161030.jpg"},
  {"fichier": "lappe", "sujet": "Rue de Lappe, Bastille", "auteur": "Chabe01", "licence": "CC BY-SA 4.0", "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Rue_Lappe_-_Paris_XI_(FR75)_-_2026-12-11_-_1.jpg"},
  {"fichier": "canal", "sujet": "Canal Saint-Martin", "auteur": "Pierre Antoine WMFr", "licence": "CC BY-SA 4.0", "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Canal_Saint_Martin_de_nuit_%C3%A0_Paris.jpg"},
  {"fichier": "oberkampf", "sujet": "Le BarOMetre, Oberkampf", "auteur": "Patrick Nouhailler's…", "licence": "CC BY-SA 3.0", "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0", "source": "https://commons.wikimedia.org/wiki/File:Le_BarOMetre_(879).jpg"},
  {"fichier": "philosophes", "sujet": "Les Philosophes, Marais", "auteur": "Guy Courtois", "licence": "CC BY-SA 4.0", "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Restaurant_les_Philosophes_-_rue_vieille_du_Temple_-_Paris.jpg"},
  {"fichier": "huchette", "sujet": "Rue de la Huchette, Quartier latin", "auteur": "Ninara", "licence": "CC BY 2.0", "licenceUrl": "https://creativecommons.org/licenses/by/2.0", "source": "https://commons.wikimedia.org/wiki/File:4Y1A6854_Paris_(24879759115).jpg"},
  {"fichier": "marie-stuart", "sujet": "Café Marie Stuart, rue Montorgueil", "auteur": "Maurice Svay", "licence": "CC BY 2.0", "licenceUrl": "https://creativecommons.org/licenses/by/2.0", "source": "https://commons.wikimedia.org/wiki/File:Marie_Stuart,_49_rue_Montorgueil,_75002_Paris,_France_2009.jpg"},
  {"fichier": "folies", "sujet": "Aux Folies, Belleville", "auteur": "Paul de Belleville", "licence": "CC0", "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en", "source": "https://commons.wikimedia.org/wiki/File:Belleville_Aux_Folies.jpg"},
];
