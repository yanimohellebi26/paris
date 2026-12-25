import { useEffect, useMemo, useRef } from "react";
import { ArrowLeft, ArrowUpRight, Bookmark, Navigation } from "lucide-react";
import { basculer, useGardes } from "../lib/gardes";
import { cadran, dateCourte, dateLongue, heure, nomJour, plage } from "../lib/langue";
import { coin, danse, musiqueVivante } from "../lib/lieux";
import { fiable, JOUR, jourSemaine, momentDe, plusJours, semaine, statut } from "../lib/nuit";
import { dire } from "../lib/releve";
import type { Lieu } from "../lib/types";
import { lien, lienLieu, suivre } from "./adresse";
import { usePage } from "./contexte";
import { Partager } from "./Partager";
import { Retour } from "./Retour";

function Etat({ lieu }: { lieu: Lieu }) {
  const { t, langue, moment } = usePage();
  const s = statut(lieu, moment);
  switch (s.etat) {
    case "inconnu":
      return <p className="etat">{t.etatInconnu}. <span>{lieu.site ? t.demander : t.demanderSans}</span></p>;
    case "aconfirmer":
      return <p className="etat">{t.etatAConfirmer}<span>{t.selonCarte(s.soir && plage(s.soir, langue))} {lieu.site ? t.demander : t.demanderSans}</span></p>;
    case "ferie":
      return <p className="etat">{t.etatFerie}<span>{t.ordinaire(nomJour(moment.jour, langue), s.soir && plage(s.soir, langue))} {lieu.site ? t.demander : t.demanderSans}</span></p>;
    case "ouvert":
      return <p className="etat ouvert">{s.ferme === null ? t.etatToujours : t.etatOuvert(heure(s.ferme, langue))}</p>;
    case "ferme": {
      if (s.ouvre === null) return <p className="etat">{lieu.plages?.length ? t.etatFerme : t.fermeSaison}</p>;
      const jours = Math.floor(s.ouvre / JOUR);
      const h = heure(s.ouvre, langue);
      return <p className="etat">{jours === 0 || s.ouvre < moment.minute + JOUR / 2 ? t.etatOuvre(h) : t.etatOuvreJour(nomJour(plusJours(moment.jour, jours), langue), h)}</p>;
    }
  }
}

function Horaires({ lieu }: { lieu: Lieu }) {
  const { t, langue, moment } = usePage();
  const jours = useMemo(() => semaine(lieu), [lieu]);
  if (!lieu.plages?.length) return null;
  const aujourdhui = jourSemaine(moment.jour);
  const sur = fiable(lieu, moment.jour);
  const du = lieu.horairesDu && dateCourte(lieu.horairesDu, langue);
  return (
    <section>
      <h2>{t.horaires}{!sur && ` ${t.aConfirmer}`}</h2>
      <table>
        <tbody>
          {jours.map((_, n) => (aujourdhui + n) % 7).map((j) => (
            <tr key={j} className={j === aujourdhui ? "jour" : undefined}>
              <th scope="row">{t.jours[j]}</th>
              <td>{jours[j].length ? jours[j].map((p) => plage(p, langue)).join(", ") : t.ferme}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{lieu.ferie ? `${t.ferieSource} ${lieu.ferie.length ? lieu.ferie.map((p) => plage(p, langue)).join(", ") : t.ferme.toLowerCase()}` : t.ferieInconnu}</p>
      <p className="note">
        {lieu.horairesSource && du ? <a href={lieu.horairesSource} target="_blank" rel="noreferrer">{t.surSite(du)}</a> : du ? (lieu.horairesDate === "controle" ? t.controle(du) : t.modifie(du)) : t.sansDate}
        {lieu.horairesDate === "controle" && !sur && ` ${t.vieux}`}
      </p>
    </section>
  );
}

function Releve({ lieu }: { lieu: Lieu }) {
  const { t, langue } = usePage();
  const r = lieu.releve;
  if (!r) return null;
  const lignes = [[t.happyHours, r.happyHour], [t.pinteHH, r.pinteHH], [t.pinte, r.pinte], [t.cocktail, r.cocktail], [t.entree, r.entree], [t.horaires, r.horaires], [t.soirees, r.soirees]].flatMap(([k, v]) => (v ? [[k as string, [v].flat().map((x) => dire(x, langue)).join(", ")]] : []));
  if (!lignes.length) return null;
  return (
    <section className="releve">
      <h2>{t.releve}</h2>
      <dl>{lignes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

export function Fiche({ lieu, onFermer }: { lieu: Lieu; onFermer: () => void }) {
  const { t, langue, donnees, maintenant, moment, h } = usePage();
  const garde = useGardes().includes(lieu.id);
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => titre.current?.focus({ preventScroll: true }), [lieu.id]);
  const sorties = useMemo(
    () => donnees.sorties.filter((s) => s.lieuId === lieu.id && Date.parse(s.fin ?? s.debut) > Date.parse(`${maintenant.jour}T12:00:00Z`)).slice(0, 4),
    [donnees, lieu.id, maintenant.jour]
  );
  const genres = [t.type[lieu.type], ...(lieu.genres ?? []).map((g) => t.genre[g] ?? g).filter((g) => !t.type[lieu.type].toLowerCase().includes(g))];
  const details = [
    lieu.happyHour && `${t.happyHours}${t.dp} ${lieu.happyPlages ? [...new Set(lieu.happyPlages.map(([a, b]) => plage([a % JOUR, (a % JOUR) + b - a], langue)))].join(", ") : lieu.happyHour} (${t.happyAConfirmer})`,
    lieu.terrasse && t.aTerrasse,
    lieu.fauteuil && t.fauteuil[lieu.fauteuil],
    lieu.musique?.map((m) => dire(m, langue)).join(", "),
  ].filter((x): x is string => !!x);
  const p = lieu.photo;
  return (
    <article className="fiche">
      <button type="button" className="fermer" onClick={onFermer}><ArrowLeft aria-hidden="true" /> {t.fermerFiche}</button>
      {p && (
        <figure>
          <img src={`/${p.fichier}`} alt={p.alt} lang="fr" width={p.largeur} height={p.hauteur} />
          <figcaption>{p.sujet === "quartier" ? t.photoQuartier : t.photo}{t.dp} <a href={p.source} target="_blank" rel="noreferrer">{p.auteur}</a>, {p.licence}</figcaption>
        </figure>
      )}
      <h1 ref={titre} tabIndex={-1}>{lieu.nom}</h1>
      <p className="sorte">{genres.join(", ")}. {coin(lieu)}, {lieu.arrondissement}{langue === "fr" ? (lieu.arrondissement === 1 ? "er" : "e") : ""}{langue === "en" && " arr."}</p>
      <Etat lieu={lieu} />
      <p className="adresse">{lieu.adresse ? `${lieu.adresseApprochee ? `${t.pres2} ` : ""}${lieu.adresse}` : t.sansAdresse}</p>
      <div className="actions">
        <a className="plein" href={`https://www.google.com/maps/dir/?api=1&destination=${lieu.lat},${lieu.lng}&travelmode=transit`} target="_blank" rel="noreferrer"><Navigation aria-hidden="true" /> {t.itineraire}</a>
        {lieu.site && <a className="creux" href={lieu.site} target="_blank" rel="noreferrer">{t.site} <ArrowUpRight aria-hidden="true" /></a>}
        <Partager titre={`${lieu.nom}, Paris by Night`} adresse={lienLieu(lieu, langue)} />
        <button type="button" className="creux" aria-pressed={garde} onClick={() => basculer(lieu.id)}><Bookmark aria-hidden="true" fill={garde ? "currentColor" : "none"} /> {garde ? t.garde : t.garder}</button>
      </div>
      <p className="aller">
        <a href={lien("soiree", langue, danse(lieu) || musiqueVivante(lieu) ? { puis: lieu.id, g: danse(lieu) ? null : "concerts" } : { bar: lieu.id })} onClick={suivre}>{t.composerIci}</a>
        <a href={lien("sortie", langue, { l: lieu.id, h: h && h !== "tout" ? h : null })} onClick={suivre}>{t.proposerIci}</a>
      </p>
      {details.length > 0 && <ul className="details">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
      {sorties.length > 0 && (
        <section>
          <h2>{t.auProgramme}</h2>
          <ul className="dates">
            {sorties.map((s) => {
              const m = momentDe(new Date(s.debut));
              return <li key={s.id}><a href={s.lien} target="_blank" rel="noreferrer"><span>{dateLongue(m.jour, langue)}, {cadran(m.minute)}</span><strong lang="fr">{s.titre}</strong></a></li>;
            })}
          </ul>
        </section>
      )}
      <Horaires lieu={lieu} />
      <section>
        <h2>{t.rentrer}</h2>
        <Retour de={lieu} jour={moment.jour} />
      </section>
      <Releve lieu={lieu} />
      <p className="note">
        {!lieu.plages && lieu.verifieLe && `${t.verifie(dateCourte(lieu.verifieLe, langue))} `}
        <a href={lieu.source} target="_blank" rel="noreferrer">{t.erreur}</a>
      </p>
    </article>
  );
}
