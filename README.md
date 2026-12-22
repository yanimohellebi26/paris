# Paris by Night

[![CI](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml/badge.svg)](https://github.com/yanimohellebi26/paris/actions/workflows/ci.yml)

**Démo : [paris-by-night-umber.vercel.app](https://paris-by-night-umber.vercel.app)**, sans compte ni installation.

Guide de 17 bars dansants, clubs et lounges parisiens : recherche, filtres, carte et comparateur. Tout tourne dans le navigateur, sans serveur ni clé d'API.

![Page d'accueil : recherche par quartier, tris et fiches des bars](docs/screenshots/accueil.webp)

| Carte | Comparateur |
|---|---|
| ![Carte des bars à moins de 3 km de Châtelet](docs/screenshots/carte.webp) | ![Trois bars comparés sur la note, le prix et les horaires](docs/screenshots/comparateur.webp) |

## Fonctionnalités

- **Recherche** par nom, quartier ou style de musique, sans tenir compte des accents.
- **Filtres** par arrondissement, budget, type et note, et six tris.
- **Autour d'un quartier** : 22 lieux reconnus (Châtelet, Pigalle, Bastille…), rayon de 0,5 à 10 km, distance affichée sur chaque fiche.
- **Carte** Leaflet, chargée seulement à l'ouverture.
- **Comparateur** de deux ou trois bars, qui signale la meilleure note et la pinte la moins chère.
- **Favoris** gardés dans le navigateur (`localStorage`).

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
| `src/lib/bars.ts` | logique pure : filtres, tris, distances, calcul des notes |
| `src/app/App.tsx` | page et état de l'interface |
| `src/app/components/` | fiche, carte, comparateur, fenêtre d'avis |
| `src/app/components/data.ts` | données des établissements |

Technologies : React 18, TypeScript, Vite, Tailwind CSS 4, Leaflet, Motion.

## Limites

- **Les notes et les avis sont fictifs.** Un avis ajouté dans la démo n'est envoyé nulle part et disparaît au rechargement.
- Les prix et les horaires datent de début 2026 et n'ont pas été vérifiés auprès des établissements.
- Les photos sont des illustrations, pas des vues des lieux.
- La recherche par quartier s'appuie sur une liste fixe, pas sur un service de géocodage.

## Origine et crédits

La première version de l'interface a été générée avec Figma Make. Le code a ensuite été repris : logique isolée et testée, bugs corrigés, composants et dépendances inutilisés retirés.

Photos : [Unsplash](https://unsplash.com/license). Fond de carte : © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright).

Code sous licence [MIT](LICENSE).
