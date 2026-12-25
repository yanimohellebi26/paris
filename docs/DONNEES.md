# Données de Paris by Night

Des fichiers statiques dans `public/donnees/` : `npm run donnees` (`scripts/donnees/collecter.ts`) reconstruit `lieux.json` et `etat.json`, `npm run donnees:transports` reconstruit `transports.json`. `agenda.json` est facultatif et ne vient que d'un export déposé à la main. Le workflow `collecte.yml` lance les deux premières commandes chaque jeudi et ne publie rien si une source perd plus de 30 % ou si un test échoue. Les types TypeScript sont dans `scripts/donnees/types.ts`.

**Un champ absent veut dire « inconnu ».** Le site doit le dire, jamais le deviner.

## `lieux.json` : `Lieu[]`

| Champ | Sens |
|---|---|
| `id` | Stable. `n123`, `w123`, `r123` (élément OpenStreetMap) ou `releve-N` (bar d'origine absent de la carte) |
| `nom`, `type` | `type` : `bar`, `pub`, `club` ou `concert` (salles de concert et cabarets) |
| `genres` | Parmi `cocktails`, `bieres`, `vins`, `jazz`, `concert`, `cabaret`, `karaoke`, `danse`, `lgbt`, `jeux`, `peniche`, `sport` |
| `lat`, `lng`, `adresse` | `adresseApprochee: true` : numéro le plus proche de la position, à annoncer « près du » |
| `arrondissement`, `quartier` | 1 à 20, et l'un des 80 quartiers officiels, calculés d'après la position et les contours d'OpenStreetMap (`data/quartiers.json`) |
| `horaires` | Syntaxe OpenStreetMap |
| `horairesDu`, `horairesDate` | Jour, et sa nature : `controle` (« vérifié le ») ou `modification` (« fiche modifiée le », rien de plus) |
| `horairesSource` | Page du site du lieu où les horaires ont été lus. Absent : ils viennent d'OpenStreetMap |
| `plages` | Semaine ordinaire : `[début, fin]` en minutes depuis lundi 0 h, heure de Paris. La fin peut dépasser 10 080 (nuit de dimanche à lundi). `[]` : fermé en cette saison |
| `ferie` | Plages d'un jour férié, en minutes du jour ; `[]` = fermé ; absent = la source n'en dit rien |
| `happyHour`, `happyPlages` | Texte OpenStreetMap, et la même semaine que `plages` |
| `site`, `musique`, `fauteuil`, `terrasse` | `fauteuil` : `oui`, `partiel`, `non` |
| `verifieLe` | Dernier contrôle de l'existence du lieu par un contributeur |
| `photo` | `{ fichier, auteur, licence, licenceUrl, source, sujet, alt, largeur, hauteur }`. `sujet: "quartier"` s'affiche « photo du quartier » |
| `releve` | Les 17 bars d'origine : prix notés début 2026, jamais revérifiés. `releve.id` est l'ancien numéro du bar |
| `source` | Page où lire la source |

### Quand le site dit « ouvert »

Seulement si `horairesDate` vaut `controle` et si `horairesDu` a moins d'un an (`fiable`, dans `src/lib/nuit.ts`). Les autres horaires s'affichent « à confirmer », avec leur source et leur mois, et ne comptent nulle part comme ouverts.

Le seuil d'un an a été mesuré le 25 décembre 2026 sur les 48 lieux dont les horaires existent à la fois sur OpenStreetMap et sur leur propre site. « Faux » veut dire : plus de 30 minutes d'écart au moins un soir de la semaine.

| Horaires d'OpenStreetMap | Lieux | Faux |
|---|---|---|
| contrôlés depuis 6 mois au plus | 11 | 4 |
| contrôlés entre 6 et 12 mois | 9 | 3 |
| contrôlés depuis plus d'un an | 13 | 7 |
| jamais marqués comme contrôlés | 15 | 11 |

L'échantillon est petit : il permet de choisir un seuil, pas de promettre un taux. Même contrôlé depuis moins d'un an, un horaire sur trois environ s'écarte un soir au moins. Et `controle` vient souvent de `check_date`, qui dit que quelqu'un a revu la fiche, pas forcément les horaires : le site écrit donc « fiche contrôlée ».

Un jour férié, `plages` ne vaut rien : le site lit `ferie`, ou dit qu'il ne sait pas et donne l'horaire d'une semaine ordinaire, à confirmer.

## `agenda.json` : `Sortie[]`, facultatif

Absent aujourd'hui. Le robots.txt d'opendata.paris.fr interdit `/api/` aux robots : aucun script ne l'interroge. Une personne peut déposer un export JSON de « Que faire à Paris » dans `depot/agenda/` (hors de git), puis lancer `npm run donnees:agenda`. `npm run donnees:agenda -- --retirer` l'enlève. Sans ce fichier, le site ne parle d'aucune sortie.

Une ligne par date (une pièce jouée dix soirs donne dix lignes), triées par début, sur 60 jours.
`id`, `titre`, `genre` (`concert`, `soiree`, `danse`, `spectacle`), `debut` et `fin` (ISO 8601, décalage de Paris), `lieu`, `lieuId` (vers `lieux.json`), `adresse`, `arrondissement`, `lat`, `lng`, `gratuit`, `prix`, `lien` (page de paris.fr), `billets`, `source`.
Les critères de tri sont écrits en tête de `scripts/donnees/agenda.ts`.

## `etat.json`

Date de la collecte, sources avec leur licence et leur mention, comptes, et `origine.retires` : les bars de la première version qui ne sont plus montrés, avec la raison.

## `transports.json`

Rentrer la nuit. Horaires prévus d'Île-de-France Mobilités, sous Licence Mobilités : le fichier reste à part, sous cette licence, avec sa mention.

- `releve`, `valable.du`, `valable.au` : à afficher avec les heures. Passé `valable.au`, ne montrer que le lien `verifier`.
- `quartiers[nom]` : `stations` (noms à chercher dans `stations`) et `noctilien` (lignes). Un quartier sans station donne les deux plus proches.
- `stations[]` : `metro[]` donne par ligne et par direction (`vers`) le dernier départ : `semaine` (nuits de dimanche à jeudi), `vendredi`, `samedi`. Une nuit absente : cette direction n'est pas desservie en fin de soirée. Le vendredi et le samedi, les branches s'arrêtent parfois plus tôt : après 00:48, la ligne 7 ne va plus que vers Mairie d'Ivry.
- `noctilien[]` : arrêts des bus de nuit et leurs `lignes`.

Les veilles de fête et les jours fériés ont d'autres horaires : `note` le dit.

## Ce qui se règle à la main

| Fichier | Rôle |
|---|---|
| `data/salles.json` | Salles de concert et cabarets retenus, par numéro OpenStreetMap |
| `data/corrections.json` | Lieux écartés, noms, adresses et horaires corrigés, chacun avec sa raison |
| `data/releve-2026.json` | Les 17 bars d'origine et leurs prix de début 2026 |
| `data/photos.json` | Photos libres de Wikimedia Commons, regardées une par une : `lieux` (par identifiant) et `quartiers` (par nom). Un lieu sans photo à lui reçoit celle de son quartier, avec `sujet: "quartier"` |
| `data/quartiers.json` | Contours des 80 quartiers, tirés d'OpenStreetMap (ODbL). Se refait à la main : `node scripts/donnees/quartiers.ts` |
| `public/photos/vignettes/` | Carré de 160 px pour chaque photo de lieu : `convert photo.webp -resize 160x160^ -gravity center -extent 160x160 -quality 74 vignettes/photo.webp` |
| `src/lib/lieux.ts`, `GRANDES` | Lieux dont la photo tient en grand sur l'accueil |
| `src/lib/guides.ts` | Textes des huit quartiers. Un test arrête la collecte si un lieu qu'ils nomment disparaît : corriger la phrase |
| `data/ecartes.json` | Écrit par la collecte : ce qu'elle écarte, à relire |
