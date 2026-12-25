import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { ArrowRight, LocateFixed, Search } from "lucide-react";
import { cadran, dateLongue, heure, nombre, nomJour } from "../lib/langue";
import { coin, comptes, danse, dansZone, enGrand, ouvertsDHabitude, parDistance, parFermeture, quiVaut, selection, ZONES } from "../lib/lieux";
import { certitude } from "../lib/soiree";
import { AUBE, cetteNuit, DEBUT_NUIT, estFerie, estOuvert, estVeille, FIN_NUIT, JOUR, minuteDeNuit, seSait, statut, type Moment } from "../lib/nuit";
import type { Lieu, Sortie } from "../lib/types";
import { aller, lien, lienLieu, suivre } from "./adresse";
import { usePage } from "./contexte";
import { Courbe } from "./Courbe";
import { Entete, Pied } from "./Entete";
import { photoDuMoment, PHOTOS_ZONES } from "./photos";
import { Quand, Rang } from "./Rang";

const DUREE_SORTIE = 90;
const RETARD = 10;

function Haut({ ouverts, sus }: { ouverts: number; sus: number }) {
  const { t, langue, moment, maintenant, estMaintenant, choisir, pret } = usePage();
  const { fichier: photo, cadrage } = photoDuMoment(moment.minute);
  const ferie = estFerie(moment.jour);
  // At night "now" is where the page starts: no hour in the address. During the day it has to be asked for.
  const jourPlein = maintenant.minute < DEBUT_NUIT;
  return (
    <section className="haut">
      <img key={photo} className="fond" src={`/photos/${photo}-900.webp`} srcSet={[900, 1300, 1800].map((w) => `/photos/${photo}-${w}.webp ${w}w`).join(", ")} sizes="(max-width: 900px) 110vw, 100vw" style={{ "--etroit": cadrage[0], "--large": cadrage[1] } as CSSProperties} alt="" fetchPriority="high" />
      <div className="haut-texte">
        <p className="date">{dateLongue(moment.jour, langue)}</p>
        <h1>
          <span className="horloge">{cadran(moment.minute)}</span>
          <span className="compte">{!pret ? t.chargement : <><strong>{nombre(ouverts, langue)}</strong> {t.ouverts(ouverts)}</>}<small>{!pret ? "\u00a0" : !sus && ferie ? t.aucunFerie : (ferie ? t.surFeries : t.surConnus)(nombre(sus, langue))}</small></span>
        </h1>
        <button type="button" className="revenir" hidden={estMaintenant} aria-label={`${t.revenir}, ${cadran(maintenant.minute)}`} onClick={() => choisir(jourPlein ? maintenant.minute : null)}>
          {t.maintenant}
        </button>
      </div>
      <Courbe ouverts={ouverts} />
    </section>
  );
}

function Demande() {
  const { t, langue, h, etatPosition, localiser } = usePage();
  const [q, setQ] = useState("");
  const chercher = (e: FormEvent) => {
    e.preventDefault();
    aller(lien("carte", langue, { h, q: q.trim() }));
    window.scrollTo(0, 0);
  };
  const message = { cherche: t.localise, refus: t.localRefus, loin: t.localLoin, jamais: "", ok: "" }[etatPosition];
  return (
    <div className="demande">
      <form role="search" onSubmit={chercher}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.chercher} aria-label={t.chercher} enterKeyHint="search" />
        <button type="submit" aria-label={t.lancer}><Search aria-hidden="true" /></button>
      </form>
      <div className="raccourcis">
        <button type="button" onClick={localiser} aria-pressed={etatPosition === "ok"}>
          <LocateFixed aria-hidden="true" /> {etatPosition === "ok" ? t.presActif : t.pres}
        </button>
        <a href={lien("carte", langue, { h, f: "danser" })} onClick={suivre}>{t.danser}</a>
        <a href={lien("carte", langue, { h, f: "concerts" })} onClick={suivre}>{t.concerts}</a>
        <a href={lien("carte", langue, { h, f: "happy" })} onClick={suivre}>{t.happy}</a>
      </div>
      <p className="message" role="status">{message}</p>
    </div>
  );
}

/** One place in large, with its photo, and the others in a list. */
function Choix({ lieux, titre, note }: { lieux: Lieu[]; titre: string; note: string }) {
  const { t, langue, position, h } = usePage();
  const une = lieux.find(enGrand);
  const p = une?.photo;
  const autres = lieux.filter((l) => l !== une);
  return (
    <>
      <h2>{titre}</h2>
      <p className="note">{note}</p>
      <div className={une ? "choix" : "choix sans-une"}>
        {une && p && (
          <figure className="une">
            <a href={lienLieu(une, langue, { h })} onClick={suivre}>
              <img src={`/${p.fichier}`} alt={p.alt} lang="fr" width={p.largeur} height={p.hauteur} />
              <span className="rang">
                <span className="qui"><strong>{une.nom}</strong><span>{t.type[une.type]}, {coin(une)}</span></span>
                <Quand lieu={une} />
              </span>
            </a>
            <figcaption>{t.photo}{t.dp} <a href={p.source} target="_blank" rel="noreferrer">{p.auteur}</a>, {p.licence}</figcaption>
          </figure>
        )}
        <ul className="rangs">{autres.map((l) => <Rang key={l.id} lieu={l} de={position} vignette />)}</ul>
      </div>
    </>
  );
}

function Ouverts({ ouverts }: { ouverts: number }) {
  const { t, langue, donnees, moment, estMaintenant, position, h } = usePage();
  const { choix, dHabitude, autres } = useMemo(() => {
    const choisir = (l: Lieu[], n: number) => (position ? parDistance(l, position).slice(0, n) : selection(l, moment.jour, n));
    const choix = choisir(quiVaut(donnees.lieux, moment), 6);
    return {
      choix,
      // A holiday: almost nobody says whether they open.
      dHabitude: choix.length < 6 ? choisir(ouvertsDHabitude(donnees.lieux, moment), 6) : [],
      autres: donnees.lieux.length - comptes(donnees.lieux, moment).sus,
    };
  }, [donnees, moment, position]);
  const titre = estMaintenant ? t.ouvertsMaintenant : t.ouvertsA(heure(moment.minute, langue));
  return (
    <section>
      {choix.length > 0 ? <Choix lieux={choix} titre={titre} note={position ? t.ordrePres : t.ordre} /> : !dHabitude.length && <><h2>{titre}</h2><p className="note">{t.aucunOuvert}</p></>}
      {dHabitude.length > 0 && (
        <div className={choix.length ? "encore" : undefined}>
          <Choix lieux={dHabitude} titre={t.dHabitudeOuverts} note={t.ordreFerie(nomJour(moment.jour, langue))} />
        </div>
      )}
      <div className="voir">
        {ouverts > 0 && <a className="suite" href={lien("carte", langue, { h })} onClick={suivre}>{ouverts > 1 ? t.toutVoir(nombre(ouverts, langue)) : t.carte}</a>}
        <p className="note">{t.aConfirmerTous(nombre(autres, langue))} <a href={lien("carte", langue, { h, tous: "1" })} onClick={suivre}>{t.lesVoir}</a></p>
      </div>
    </section>
  );
}

function Preparer() {
  const { t, langue } = usePage();
  const pages = [["soiree", t.soireeDit], ["sortie", t.sortieDit], ["premiere", t.premiereDit], ["prix", t.prixDit]] as const;
  return (
    <section>
      <h2>{t.preparer}</h2>
      <ul className="chemins">
        {pages.map(([ecran, dit]) => (
          <li key={ecran}>
            <a href={lien(ecran, langue)} onClick={suivre}>
              <span className="qui"><strong>{t[ecran]}</strong><span>{dit}</span></span>
              <ArrowRight aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const statutFerme = (l: Lieu, m: Moment) => {
  const s = statut(l, m);
  return s.etat === "ouvert" ? s.ferme : null;
};

function ApresMinuit() {
  const { t, langue, donnees, moment } = usePage();
  const nuit = useMemo(
    () => [JOUR + 30, JOUR + 120, JOUR + 240].map((minute) => ({ minute, n: donnees.lieux.filter((l) => estOuvert(l, { jour: moment.jour, minute })).length })),
    [donnees, moment.jour]
  );
  const etapes = nuit.filter((e) => e.minute > moment.minute && e.n > 0);
  // Those that close last, clubs apart: they have their own list. "Round the clock" is too often a mistake to be put forward.
  const derniers = useMemo(() => {
    const m = { jour: moment.jour, minute: Math.max(moment.minute, JOUR + 120) };
    return parFermeture(donnees.lieux.filter((l) => !danse(l) && (statutFerme(l, m) ?? 0) > m.minute), m).slice(0, 3);
  }, [donnees, moment]);
  if (!derniers.length && !etapes.length) return null;
  return (
    <section>
      <h2>{t.apres}</h2>
      <ul className="etapes">
        {etapes.map(({ minute, n }) => (
          <li key={minute}>
            <a href={lien("carte", langue, { h: cadran(minute).replace(":", "") })} onClick={suivre}>
              <strong>{nombre(n, langue)}</strong>
              <span>{t.encore} {t.a(heure(minute, langue))}</span>
              <ArrowRight aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {derniers.length > 0 && <h3>{t.tard}</h3>}
      <ul className="rangs">{derniers.map((l) => <Rang key={l.id} lieu={l} />)}</ul>
    </section>
  );
}

function Danser() {
  const { t, langue, donnees, moment, position, h } = usePage();
  const { choix, inconnus } = useMemo(() => {
    const pistes = donnees.lieux.filter(danse);
    // Closing before one in the morning is dinner, not dancing.
    const bons = pistes.filter((l) => {
      if (!cetteNuit(l, moment)) return false;
      const s = statut(l, moment);
      return s.etat !== "ouvert" || (s.ferme ?? 0) > Math.max(JOUR + 60, moment.minute + 45);
    });
    // Nothing certain, on a holiday: those that an ordinary week has open at half past midnight.
    const plus = { jour: moment.jour, minute: Math.max(moment.minute, JOUR + 30) };
    const vus = bons.length ? bons : pistes.filter((l) => certitude(l, plus) === 1);
    return {
      choix: (position ? parDistance(vus, position) : bons.length ? parFermeture(bons, moment) : selection(vus, moment.jour, 5)).slice(0, 5),
      inconnus: pistes.filter((l) => !seSait(l, moment)).length - (bons.length ? 0 : Math.min(vus.length, 5)),
    };
  }, [donnees, moment, position]);
  return (
    <section>
      <h2>{t.ouDanser}</h2>
      <ul className="rangs">{choix.map((l) => <Rang key={l.id} lieu={l} de={position} />)}</ul>
      {inconnus > 0 && (
        <p className="note">
          {t.clubsInconnus(inconnus)}{" "}
          <a href={lien("carte", langue, { h, f: "danser", tous: "1" })} onClick={suivre}>{t.lesVoir}</a>
        </p>
      )}
    </section>
  );
}

function Programme() {
  const { t, donnees, moment } = usePage();
  const [tout, setTout] = useState(false);
  const soir = useMemo(
    () =>
      donnees.sorties.flatMap((s): { s: Sortie; debut: number }[] => {
        const debut = minuteDeNuit(s.debut, moment.jour);
        if (debut === null || debut < 17 * 60) return [];
        const fin = (s.fin && minuteDeNuit(s.fin, moment.jour)) || (s.fin ? FIN_NUIT : debut + DUREE_SORTIE);
        // One walks into a party late, not into a play.
        return moment.minute < (s.genre === "soiree" ? fin - 60 : debut + RETARD) ? [{ s, debut }] : [];
      })
        // What one can still catch comes before what has begun.
        .sort((a, b) => Number(a.debut < moment.minute) - Number(b.debut < moment.minute) || a.debut - b.debut),
    [donnees, moment]
  );
  const vus = tout ? soir : soir.slice(0, 7);
  return (
    <section className="programme">
      <h2>{t.ceSoir}</h2>
      {soir.length === 0 ? (
        <p className="note">{t.rien}</p>
      ) : (
        <>
          <p className="note">{t.sorties}</p>
          <ul>
            {vus.map(({ s, debut }) => (
              <li key={s.id}>
                <a href={s.lien} target="_blank" rel="noreferrer">
                  <time dateTime={s.debut}>{cadran(debut)}</time>
                  <span className="qui">
                    <strong lang="fr">{s.titre}</strong>
                    <span>{t.genreSortie[s.genre]}{s.lieu && `, ${s.lieu}`}{debut < moment.minute && `, ${t.dejaCommence}`}</span>
                  </span>
                  {s.gratuit && <span className="gratuit">{t.gratuit}</span>}
                </a>
              </li>
            ))}
          </ul>
          {soir.length > vus.length && (
            <button type="button" className="suite" onClick={() => setTout(true)}>{t.plusSorties(soir.length - vus.length)}</button>
          )}
        </>
      )}
    </section>
  );
}

/** "0 open" would be a false statement on a night when most places say nothing. */
function Compte({ n }: { n: number }) {
  const { t } = usePage();
  return n > 0 ? <span>{t.ouvertsCourt(n)}</span> : null;
}

function Quartiers({ ouverts }: { ouverts: Lieu[] }) {
  const { t, langue, h } = usePage();
  return (
    <section className="quartiers">
      <h2>{t.quartiers}</h2>
      <ul>
        {ZONES.filter((z) => PHOTOS_ZONES[z.id]).map((z) => (
          <li key={z.id}>
            <a href={lien("quartier", langue, { h }, z.id)} onClick={suivre}>
              <img src={`/photos/${PHOTOS_ZONES[z.id]}-600.webp`} alt="" loading="lazy" decoding="async" width="600" height="450" />
              <strong>{z.nom}</strong>
              <Compte n={ouverts.filter((l) => dansZone(l, z)).length} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Accueil() {
  const { t, donnees, moment, pret } = usePage();
  const ouverts = useMemo(() => donnees.lieux.filter((l) => estOuvert(l, moment)), [donnees, moment]);
  const sus = useMemo(() => comptes(donnees.lieux, moment).sus, [donnees, moment]);
  const alerte = moment.minute < JOUR + AUBE && (estFerie(moment.jour) ? t.ferie : estVeille(moment.jour) ? t.veille : null);
  return (
    <>
      <a className="passer" href="#contenu">{t.passer}</a>
      <Entete />
      <Haut ouverts={ouverts.length} sus={sus} />
      <main id="contenu">
        <Demande />
        {pret && (
          <>
            {alerte && <p className="alerte">{alerte}</p>}
            <Ouverts ouverts={ouverts.length} />
            {donnees.agenda && <Programme />}
            <Quartiers ouverts={ouverts} />
            <div className="colonnes">
              <Danser />
              <ApresMinuit />
            </div>
            <Preparer />
          </>
        )}
      </main>
      <Pied />
    </>
  );
}
