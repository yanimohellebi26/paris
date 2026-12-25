import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { chiffres, GUIDES, pourDanser } from "../lib/guides";
import { nombre } from "../lib/langue";
import { dansZone, ouvertsDHabitude, parFermeture, quiVaut, saPhoto, ZONES } from "../lib/lieux";
import { estFerie, estOuvert, statut } from "../lib/nuit";
import { certitude } from "../lib/soiree";
import { lien, suivre, useAdresse } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";
import Introuvable from "./Introuvable";
import { CREDITS, PHOTOS_ZONES } from "./photos";
import { Rang } from "./Rang";
import { Retour } from "./Retour";

const TEXTES = {
  fr: {
    maintenant: (n: string) => `${n} ouverts à cette heure`,
    un: "1 ouvert à cette heure",
    habitude: "Ouverts d'habitude, à vérifier",
    peut: "À vérifier avant de partir",
    peutDit: "Leurs horaires n'ont pas de contrôle récent : ils ont pu changer.",
    danser: "Danser, écouter de la musique",
    carte: (n: string) => `Les ${n} adresses sur la carte`,
    composer: "Composer une soirée ici",
    rentrer: "Pour rentrer",
    autres: "Les autres quartiers",
  },
  en: {
    maintenant: (n: string) => `${n} open at this hour`,
    un: "1 open at this hour",
    habitude: "Usually open, to be checked",
    peut: "Check before you go",
    peutDit: "Their hours have no recent check: they may have changed.",
    danser: "Dancing and live music",
    carte: (n: string) => `All ${n} places on the map`,
    composer: "Plan a night here",
    rentrer: "Getting home",
    autres: "The other areas",
  },
};

export default function Quartier() {
  const { t, langue, donnees, moment, h } = usePage();
  const { suite } = useAdresse();
  const zone = ZONES.find((z) => z.id === suite && GUIDES[z.id]);
  const d = TEXTES[langue];
  const tout = useMemo(() => {
    if (!zone) return null;
    const la = donnees.lieux.filter((l) => dansZone(l, zone));
    const ouverts = parFermeture(la.filter((l) => estOuvert(l, moment)), moment);
    // One area only: the rule of the home page, "never two from the same area", would leave a single name.
    const ouvertsVus = parFermeture(quiVaut(la, moment), moment).slice(0, 8);
    const habitude = ouvertsVus.length >= 3 ? [] : ouvertsDHabitude(la, moment).slice(0, 8);
    const probables = ouvertsVus.length + habitude.length >= 3 ? [] : la.filter((l) => statut(l, moment).etat === "aconfirmer" && certitude(l, moment) === 1).slice(0, 5);
    const vus = new Set([...ouvertsVus, ...habitude, ...probables]);
    return { c: chiffres(donnees.lieux, zone), ouverts, ouvertsVus, habitude, probables, danser: pourDanser(donnees.lieux, zone).filter((l) => !vus.has(l)).sort((a, b) => Number(saPhoto(b)) - Number(saPhoto(a))).slice(0, 8) };
  }, [donnees, zone, moment]);
  if (!zone || !tout) return <Introuvable />;
  const photo = PHOTOS_ZONES[zone.id];
  const credit = CREDITS.find((c) => c.fichier === photo)!;
  const { c, ouverts, ouvertsVus, habitude, probables, danser } = tout;
  return (
    <Feuille
      titre={zone.nom}
      chapo={GUIDES[zone.id][langue](c)}
      photo={
        <figure className="large-photo">
          <img src={`/photos/${photo}-600.webp`} alt={credit.sujet} width="600" height="450" />
          <figcaption>{credit.sujet}. {t.photo}{t.dp} <a href={credit.source} target="_blank" rel="noreferrer">{credit.auteur}</a>, {credit.licence}</figcaption>
        </figure>
      }
    >
      {estFerie(moment.jour) && <p className="alerte">{t.ferie}</p>}
      <div className="colonnes">
        <div className="pile">
          {ouvertsVus.length > 0 && (
            <section>
              <h2>{ouverts.length === 1 ? d.un : d.maintenant(nombre(ouverts.length, langue))}</h2>
              <ul className="rangs">{ouvertsVus.map((l) => <Rang key={l.id} lieu={l} vignette rue />)}</ul>
            </section>
          )}
          {habitude.length > 0 && (
            <section>
              <h2>{d.habitude}</h2>
              <ul className="rangs">{habitude.map((l) => <Rang key={l.id} lieu={l} vignette rue />)}</ul>
            </section>
          )}
          {probables.length > 0 && (
            <section>
              <h2>{d.peut}</h2>
              <p className="note">{d.peutDit}</p>
              <ul className="rangs">{probables.map((l) => <Rang key={l.id} lieu={l} vignette rue />)}</ul>
            </section>
          )}
          <div className="actions">
            <a className="plein" href={lien("carte", langue, { h, zone: zone.id, tous: "1" })} onClick={suivre}>{d.carte(nombre(c.total, langue))}</a>
            <a className="creux" href={lien("soiree", langue, { zone: zone.id })} onClick={suivre}>{d.composer}</a>
          </div>
        </div>
        <div className="pile">
          {danser.length > 0 && (
            <section>
              <h2>{d.danser}</h2>
              <ul className="rangs">{danser.map((l) => <Rang key={l.id} lieu={l} vignette rue />)}</ul>
            </section>
          )}
          <section className="retour-nuit">
            <h2>{d.rentrer}</h2>
            <Retour de={zone} jour={moment.jour} />
          </section>
        </div>
      </div>
      <nav aria-label={d.autres} className="voisins">
        <h2>{d.autres}</h2>
        <ul className="chemins">
          {ZONES.filter((z) => GUIDES[z.id] && z !== zone).map((z) => (
            <li key={z.id}><a href={lien("quartier", langue, { h }, z.id)} onClick={suivre}><strong>{z.nom}</strong><ArrowRight aria-hidden="true" /></a></li>
          ))}
        </ul>
      </nav>
    </Feuille>
  );
}
