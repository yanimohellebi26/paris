# Paris by Night

[![CI](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml)

> **In English.** Seventeen bars, clubs and lounges where you can dance in Paris, printed as posters on a turning Morris column. You can search by name, district or music, filter by the price of a pint, open a map and compare two or three places. Everything runs in the browser, with no server and no API key. Prices and opening hours were noted in early 2026 and have not been checked with the venues. [Turn the column](https://paris-by-night-umber.vercel.app).

**Démo : [paris-by-night-umber.vercel.app](https://paris-by-night-umber.vercel.app)**, sans compte ni installation.

Guide de 17 bars, clubs et lounges où danser à Paris, présenté sur une colonne Morris : chaque bar a son affiche, avec le prix de la pinte en happy hour imprimé en gros. La colonne tourne d'un quartier à l'autre quand on fait défiler la liste. Tout se passe dans le navigateur, sans serveur ni clé d'API.

![La colonne Morris et la liste des bars par quartier](docs/screenshots/accueil.jpg)

| Carte | Comparateur |
|---|---|
| ![Carte des bars, une étiquette par adresse](docs/screenshots/carte.jpg) | ![Trois bars comparés sur les prix, les horaires et la musique](docs/screenshots/comparateur.jpg) |

## Fonctionnalités

- Recherche par nom, quartier ou musique, sans tenir compte des accents.
- Filtres par arrondissement, prix de la pinte, type et musique. Tri par quartier ou par prix.
- Recherche autour d'un quartier : 22 lieux reconnus (Châtelet, Pigalle, Bastille), rayon de 0,5 à 10 km, distance affichée pour chaque bar.
- Carte Leaflet, téléchargée seulement à l'ouverture. Les étiquettes s'écartent pour ne pas se recouvrir.
- Comparateur de deux ou trois bars, qui signale la pinte la moins chère.
- Favoris et notes personnelles, gardés dans le navigateur (`localStorage`).

## Lancer le projet

Node.js 22.13 ou plus récent.

```bash
git clone https://github.com/yanimohellebi26/paris.git
cd paris
npm ci
npm run dev
```

Puis ouvrir http://localhost:5173.

| Commande | Rôle |
|---|---|
| `npm test` | tests unitaires et tests d'interface (Vitest, Testing Library) |
| `npm run lint` | ESLint |
| `npm run build` | vérification des types puis build dans `dist/` |

## Organisation du code

| Fichier | Contenu |
|---|---|
| `src/lib/bars.ts` | logique pure : filtres, tris, distances, répartition par quartier |
| `src/lib/affiche.ts` | composition et impression des affiches sur un canvas |
| `src/lib/store.ts` | favoris et notes dans `localStorage` |
| `src/app/App.tsx` | page et état de l'interface |
| `src/app/components/colonne.tsx` | la colonne : projection des affiches sur un cylindre, défilement, geste du doigt |
| `src/app/components/` | fiche, carte, comparateur |
| `src/app/components/data.ts` | faits relevés pour chaque bar |

La colonne est un canvas 2D : les affiches sont imprimées à plat, puis recopiées tranche par tranche selon l'angle du cylindre. La liste à côté donne les mêmes informations en texte.

Technologies : React 18, TypeScript, Vite, Leaflet, CSS sans framework.

## Limites

- Les prix et les horaires viennent d'un relevé de début 2026 et n'ont pas été vérifiés auprès des établissements. Ce qui n'a pas été relevé est indiqué comme tel.
- Le site n'affiche aucune note ni aucun avis de clients. Les seules notes sont celles que vous écrivez, et elles restent dans votre navigateur.
- Deux bars n'ont pas d'adresse exacte (Le 9b et Le Bus Palladium) : leur position sur la carte est approximative.
- La recherche par quartier s'appuie sur une liste fixe, pas sur un service de géocodage.

## Origine et crédits

La première version de l'interface a été générée avec Figma Make. Le code et l'habillage ont ensuite été refaits.

Polices : League Gothic, Bevan et Libre Franklin (licence OFL). Fond de carte : © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright).

Code sous licence [MIT](LICENSE).
