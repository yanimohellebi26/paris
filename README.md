# Paris by Night

[![CI](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml)

> **In English.** A guide to Paris at night, in French and English: 2,129 bars, pubs, clubs and music venues on a street map, hour by hour. A place is only said to be open when its hours were checked within a year, which is the case for about 300 of them; the others are shown as "to be confirmed", with their source and date. You can plan a night in two stops, send an invitation that fits in a link, and see the last metros near each place. It is a static site, with no account, no server and no API key. The data was compared with the venues' own websites: before correction, 59 % of the opening hours that could be compared were wrong on at least one day (16 out of 27). The method is [below](#ce-que-valent-les-données). [Open the guide](https://paris-by-night-umber.vercel.app/en).

**Démo : [paris-by-night-umber.vercel.app](https://paris-by-night-umber.vercel.app)**, sans compte ni installation.

![Accueil : l'heure de Paris, le nombre de lieux ouverts et une sélection](docs/screenshots/accueil.jpg)

| Carte et page d'un lieu | Composer sa soirée |
|---|---|
| ![Carte des rues avec les lieux ouverts, et la page d'un bar](docs/screenshots/carte.jpg) | ![Un bar, un club, le temps à pied et les derniers métros](docs/screenshots/soiree.jpg) |

## Ce que fait le site

- **Ce soir.** L'heure de Paris, ce qui est ouvert, ce qui le sera encore à 2 h ou à 4 h. On change d'heure en faisant glisser la courbe.
- **Carte et recherche.** 2 129 lieux sur une carte des rues, par nom, rue, quartier ou arrondissement ; filtres danser, concerts, happy hour, pubs, terrasse.
- **Page d'un lieu.** Une adresse à partager, l'itinéraire, les horaires avec leur source et leur date, les derniers métros de la station la plus proche et les bus de nuit.
- **Composer sa soirée.** Un bar puis un club ou un concert à moins de 25 minutes à pied, avec le retour. On change chaque étape, et le lien garde le tout.
- **Proposer une sortie.** Jusqu'à quatre adresses, une heure et un rendez-vous dans un lien. Les amis répondent par message : rien n'est stocké, donc il n'y a pas de votes partagés.
- **Huit quartiers**, une page « Première soirée à Paris » et les prix de 15 bars notés début 2026.
- Français et anglais, clavier, écrans de 320 à 1440 px. Les lieux gardés restent dans le navigateur.

## Ce que valent les données

Le 25 décembre 2026, les fiches ont été comparées au site officiel des lieux, avant toute correction.

**60 lieux tirés au hasard** : 16 seulement ont un site, 10 sont lisibles. C'est trop peu pour donner un taux, et les 44 autres n'ont pas pu être vérifiés.

**60 lieux tirés parmi ceux qui ont un site**, dont 47 lisibles :

| | Erreurs | Taux |
|---|---|---|
| Nom | 3 sur 47 | 6 % |
| Adresse | 2 sur environ 40 | 5 % |
| Horaires, au moins un écart dans la semaine | 16 sur 27 | 59 % |
| Horaires, écart après 18 h | 11 sur 27 | 41 % |
| Lien mort ou détourné | 9 sur 60 | 15 % |

Les erreurs trouvées ont été corrigées, et tous les sites relus : 62 liens morts et 9 domaines détournés ont été retirés.

Ce résultat a changé le site. « Ouvert » ne s'appuie que sur des horaires lus sur le site du lieu ou contrôlés depuis moins d'un an : 298 lieux sur les 948 dont les horaires sont connus. Les autres affichent « à confirmer », et 1 181 lieux « horaires inconnus ». Les jours fériés, seuls les lieux qui publient leurs horaires de fête peuvent être dits ouverts. Le choix du seuil est expliqué dans [docs/DONNEES.md](docs/DONNEES.md).

Ce contrôle n'efface pas tout : parmi les horaires contrôlés depuis moins d'un an, 7 sur 20 s'écartaient encore du site du lieu un soir au moins.

## Sources et licences

| Source | Ce qu'on en tire | Licence |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | lieux, adresses, horaires, contours des quartiers | ODbL 1.0 |
| Site du lieu, quand il en a un | horaires publiés pour les machines, liens morts | faits relevés, page citée |
| [Répertoire Sirene](https://recherche-entreprises.api.gouv.fr), [Base Adresse Nationale](https://adresse.data.gouv.fr) | lieux fermés, adresses manquantes | Licence Ouverte 2.0 |
| [Île-de-France Mobilités](https://transport.data.gouv.fr/datasets/reseau-urbain-et-interurbain-dile-de-france-mobilites) | derniers métros, Noctilien | Licence Mobilités |
| [Wikimedia Commons](https://commons.wikimedia.org) | photos | licence et auteur sous chaque photo |
| [OpenFreeMap](https://openfreemap.org), [OpenMapTiles](https://openmaptiles.org) | fond de carte | mention affichée sur la carte |
| [service-public.gouv.fr](https://www.service-public.gouv.fr) | numéros d'urgence, règles d'affichage des prix | page citée |

`lieux.json` reste sous ODbL, `transports.json` sous Licence Mobilités. La licence [MIT](LICENSE) ne couvre que le code. Police : Archivo (OFL).

Le site n'affiche aucune note ni aucun avis. Il n'a pas d'agenda des concerts : le fichier de la Ville de Paris passe par une adresse que son robots.txt ferme aux robots. L'affichage existe et s'allume quand une personne dépose un export (`npm run donnees:agenda`).

## Lancer le projet

Node.js 22.18 ou plus récent.

```bash
git clone https://github.com/yanimohellebi26/paris.git
cd paris
npm ci
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm test` | tests de la logique, des écrans et des données publiées |
| `npm run lint` | ESLint |
| `npm run build` | types, build, et une page HTML par adresse dans `dist/` |
| `npm run donnees` | refait les lieux (`-- --hors-ligne` pour refaire le tri sans télécharger) |
| `npm run donnees:transports` | refait les derniers métros et les bus de nuit (205 Mo à télécharger) |

Un workflow GitHub refait les données chaque jeudi, et ne publie rien si une source a perdu plus de 30 % de ses lignes ou si un test échoue.

## Organisation du code

| Fichier | Contenu |
|---|---|
| `src/lib/nuit.ts` | heure de Paris, nuits qui passent minuit, jours fériés, confiance dans les horaires |
| `src/lib/lieux.ts` | recherche, distances, quartiers, choix des lieux mis en avant |
| `src/lib/soiree.ts`, `invitation.ts`, `rentrer.ts` | soirée en deux étapes, sortie dans un lien, derniers métros |
| `src/ecrans/` | un fichier par écran, chargé quand on l'ouvre |
| `scripts/pages.ts` | titre, description et langue de chaque adresse, écrits au build |
| `scripts/donnees/` | collecte, tri et contrôle des données |

React 18, TypeScript, Vite, MapLibre GL, CSS sans framework.

## Limites

- Un lieu ouvert sur le site peut être fermé ce soir. Le guide invite à vérifier, il ne remplace pas un appel.
- Le temps à pied est estimé d'après la distance à vol d'oiseau, pas d'après un itinéraire.
- Les derniers métros sont ceux d'une nuit ordinaire, avec une date de fin de validité affichée.
- Les prix de 15 bars datent de début 2026 et n'ont jamais été revérifiés.
- 309 lieux n'ont pas de photo, 1 731 montrent une photo du quartier, annoncée comme telle.

La première version présentait 17 bars sur une colonne Morris. Son interface venait de Figma Make.
