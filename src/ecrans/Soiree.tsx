import { useMemo, useState } from "react";
import { cadran, dateLongue, heure } from "../lib/langue";
import { danse, dansZone, parDistance, saPhoto, ZONES, zoneDe } from "../lib/lieux";
import { estFerie, estVeille, lireHeure, plusJours, type Moment } from "../lib/nuit";
import { aPied, certitude, HEURE_BAR, heureSuite, premiers, suivants, type Suite } from "../lib/soiree";
import type { Lieu } from "../lib/types";
import { aller, lien, lienLieu, suivre, useAdresse } from "./adresse";
import CarteRues, { type Visee } from "./CarteRues";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";
import { Partager } from "./Partager";
import { Quand } from "./Rang";
import { Retour } from "./Retour";

const TEXTES = {
  fr: {
    chapo: "Un bar, puis un endroit où danser ou écouter un concert, à moins de 25 minutes à pied. Changez ce que vous voulez, puis envoyez le lien.",
    soir: "Soir",
    quartier: "Quartier",
    heureBar: "Au bar à",
    heureSuite: "Ensuite à",
    apres: "Et après",
    danser: "Danser",
    concerts: "Un concert",
    sansProgramme: "Le guide n'a pas le programme des salles : regardez sur leur site s'il y a un concert ce soir-là.",
    marche: (n: number) => `${n} min à pied`,
    estimee: "Durée estimée d'après la distance.",
    autresBars: (n: number) => (n > 1 ? `${n} autres bars` : "Un autre bar"),
    autresSuites: (n: number) => (n > 1 ? `${n} autres adresses` : "Une autre adresse"),
    aucunBar: "Aucun bar du guide n'est ouvert ici à cette heure, d'après ce que l'on sait. Changez l'heure ou le quartier.",
    aucuneSuite: "Rien à moins de 25 minutes à pied à cette heure. Changez de quartier, ou de bar.",
    ferme: "Fermé à cette heure-là. Choisissez une autre heure ou une autre adresse.",
    rentrer: "Pour rentrer",
    depuis: (n: string) => `depuis ${n}`,
    amis: "Proposer à des amis",
    carteDe: "Les deux adresses sur la carte",
  },
  en: {
    chapo: "A bar, then somewhere to dance or hear live music, less than 25 minutes away on foot. Change whatever you like, then send the link.",
    soir: "Night",
    quartier: "Area",
    heureBar: "At the bar at",
    heureSuite: "Then at",
    apres: "And after",
    danser: "Dancing",
    concerts: "Live music",
    sansProgramme: "The guide does not have the venues' programmes: check on their website that there is a concert that night.",
    marche: (n: number) => `${n} min walk`,
    estimee: "Estimated from the distance.",
    autresBars: (n: number) => (n > 1 ? `${n} other bars` : "One other bar"),
    autresSuites: (n: number) => (n > 1 ? `${n} other places` : "One other place"),
    aucunBar: "As far as we know, no bar of the guide is open here at that hour. Change the time or the area.",
    aucuneSuite: "Nothing within a 25-minute walk at that hour. Change the area, or the bar.",
    ferme: "Closed at that hour. Pick another time or another place.",
    rentrer: "Getting home",
    depuis: (n: string) => `from ${n}`,
    amis: "Suggest it to friends",
    carteDe: "Both places on the map",
  },
};

const HEURES_BAR = Array.from({ length: 15 }, (_, i) => 18 * 60 + i * 30);
const HEURES_SUITE = Array.from({ length: 17 }, (_, i) => 20 * 60 + i * 30);
const MAX = 12;
const code = (m: number) => cadran(m).replace(":", "");

function Etape({ lieu, quand, autres, choisir, change }: { lieu: Lieu; quand: Moment; autres: Lieu[]; choisir: (l: Lieu) => void; change: (n: number) => string }) {
  const { t, langue } = usePage();
  const [ouvert, setOuvert] = useState(false);
  const ferme = certitude(lieu, quand) === null;
  return (
    <li className="etape">
      <p className="a">{heure(quand.minute, langue)}</p>
      <div className="etape-lieu">
        {saPhoto(lieu) && <img src={`/${lieu.photo!.fichier}`} alt="" width={lieu.photo!.largeur} height={lieu.photo!.hauteur} />}
        <div>
          <h2><a href={lienLieu(lieu, langue)} onClick={suivre}>{lieu.nom}</a></h2>
          <p className="sorte">{t.type[lieu.type]}{lieu.adresse && `, ${lieu.adresse.replace(/, 75\d{3} Paris$/, "")}`}</p>
          <p className="etape-quand">{ferme ? TEXTES[langue].ferme : <Quand lieu={lieu} a={quand} />}</p>
        </div>
      </div>
      {autres.length > 0 && (
        <details open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
          <summary>{change(autres.length)}</summary>
          <ul className="rangs">
            {ouvert && autres.map((l) => (
              <li key={l.id}>
                <button type="button" className="rang" onClick={() => { choisir(l); setOuvert(false); }}>
                  <span className="qui"><strong>{l.nom}</strong><span>{t.type[l.type]}{l.adresse && `, ${l.adresse.split(",")[0]}`}</span></span>
                  <Quand lieu={l} a={quand} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export default function Soiree() {
  const { t, langue, donnees, maintenant } = usePage();
  const { params } = useAdresse();
  const d = TEXTES[langue];
  const [panne, setPanne] = useState(false);

  const demande = params.get("j") ?? "";
  const jours = Array.from({ length: 14 }, (_, i) => plusJours(maintenant.jour, i));
  // A link opened after its night: tonight takes its place.
  const jour = jours.includes(demande) ? demande : maintenant.jour;
  const suite: Suite = params.get("g") === "concerts" ? "concerts" : "danser";
  // Later than that already: from the next half hour.
  const minuteBar = lireHeure(params.get("h")) ?? (jour === maintenant.jour ? Math.min(Math.max(HEURE_BAR, Math.ceil(maintenant.minute / 30) * 30), 25 * 60) : HEURE_BAR);
  const minuteSuite = Math.max(lireHeure(params.get("h2")) ?? Math.max(heureSuite(suite), minuteBar + 60), minuteBar + 30);
  const idBar = params.get("bar"), idPuis = params.get("puis");

  const plan = useMemo(() => {
    const trouver = (id: string | null) => donnees.lieux.find((l) => l.id === id) ?? null;
    const m1 = { jour, minute: minuteBar }, m2 = { jour, minute: minuteSuite };
    const voulu = trouver(idBar), but = trouver(idPuis);
    const zone = ZONES.find((z) => z.id === params.get("zone")) ?? (voulu && zoneDe(voulu)) ?? (but && zoneDe(but)) ?? ZONES.find((z) => z.id === "bastille")!;
    let bars = premiers(donnees.lieux, zone, m1);
    // Started from a club: the bars around it, whatever the name of the area.
    if (but && !params.get("zone")) {
      const pres = donnees.lieux.filter((l) => aPied(l, but) <= 12 && l !== but && (l.type === "bar" || l.type === "pub") && !danse(l) && certitude(l, m1) !== null);
      bars = parDistance(pres, but).sort((a, b) => certitude(a, m1)! - certitude(b, m1)!);
    }
    // The pair we know most about.
    const note = (l: Lieu) => {
      const apres = but ?? suivants(donnees.lieux, l, suite, m2)[0];
      return certitude(l, m1)! + (apres ? (certitude(apres, m2) ?? 3) : 4);
    };
    const bar = voulu ?? bars.slice(0, MAX).map((l) => ({ l, n: note(l) })).sort((a, b) => a.n - b.n)[0]?.l ?? null;
    const suites = bar ? suivants(donnees.lieux, bar, suite, m2) : [];
    const puis = but ?? suites[0] ?? null;
    return { m1, m2, zone, bar, puis, autresBars: bars.filter((l) => l !== bar).slice(0, MAX), autresSuites: suites.filter((l) => l !== puis).slice(0, MAX) };
  }, [donnees, params, jour, suite, minuteBar, minuteSuite, idBar, idPuis]);
  const { m1, m2, zone, bar, puis } = plan;

  const reglages = { j: jour === maintenant.jour ? null : jour, zone: params.get("zone"), g: suite === "danser" ? null : suite, h: params.get("h"), h2: params.get("h2"), bar: idBar, puis: idPuis };
  const changer = (x: Partial<Record<keyof typeof reglages, string | null>>) => aller(lien("soiree", langue, { ...reglages, ...x }), true);
  // What is sent says everything: the same night tomorrow would otherwise draw other places.
  const complet = lien("soiree", langue, { j: jour, zone: zone.id, g: reglages.g, h: code(minuteBar), h2: code(minuteSuite), bar: bar?.id, puis: puis?.id });

  const etapes = useMemo(() => [bar, puis].filter((l): l is Lieu => !!l), [bar, puis]);
  const visee = useMemo<Visee | null>(() => {
    if (!etapes.length) return null;
    const lng = etapes.map((l) => l.lng), lat = etapes.map((l) => l.lat);
    return { cadre: [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)] };
  }, [etapes]);
  const zones = ZONES.filter((z) => donnees.lieux.some((l) => dansZone(l, z)));

  return (
    <Feuille titre={t.soiree} chapo={d.chapo}>
      <div className="reglages">
        <label>{d.soir}
          <select value={jour} onChange={(e) => changer({ j: e.target.value })}>
            {jours.map((j) => <option key={j} value={j}>{dateLongue(j, langue)}</option>)}
          </select>
        </label>
        <label>{d.quartier}
          <select value={zone.id} onChange={(e) => changer({ zone: e.target.value, bar: null, puis: null })}>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.nom}</option>)}
          </select>
        </label>
        <label>{d.heureBar}
          <select value={minuteBar} onChange={(e) => changer({ h: code(Number(e.target.value)) })}>
            {[...new Set([...HEURES_BAR, minuteBar])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{heure(m, langue)}</option>)}
          </select>
        </label>
        <label>{d.heureSuite}
          <select value={minuteSuite} onChange={(e) => changer({ h2: code(Number(e.target.value)) })}>
            {[...new Set([...HEURES_SUITE, minuteSuite])].filter((m) => m >= minuteBar + 30).sort((a, b) => a - b).map((m) => <option key={m} value={m}>{heure(m, langue)}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>{d.apres}</legend>
          <div className="puces">
            {(["danser", "concerts"] as const).map((s) => <button key={s} type="button" aria-pressed={s === suite} onClick={() => changer({ g: s, puis: null, h2: null })}>{d[s]}</button>)}
          </div>
        </fieldset>
      </div>
      {(estFerie(jour) || estVeille(jour)) && <p className="alerte">{estFerie(jour) ? t.ferie : t.veille}</p>}

      <div className="colonnes soiree">
        <div>
          {!bar ? <p className="alerte">{d.aucunBar}</p> : (
            <ol className="parcours">
              <Etape key="bar" lieu={bar} quand={m1} autres={plan.autresBars} change={d.autresBars} choisir={(l) => changer({ bar: l.id })} />
              {puis ? (
                <>
                  <li className="marche"><strong>{d.marche(aPied(bar, puis))}</strong> <span>{d.estimee}</span></li>
                  <Etape key="puis" lieu={puis} quand={m2} autres={plan.autresSuites} change={d.autresSuites} choisir={(l) => changer({ puis: l.id, bar: bar.id })} />
                  {suite === "concerts" && !donnees.agenda && <li><p className="note">{d.sansProgramme}</p></li>}
                </>
              ) : <li><p className="alerte">{d.aucuneSuite}</p></li>}
            </ol>
          )}
          {bar && (
            <div className="actions">
              <Partager titre={t.titreAutre(t.soiree)} adresse={complet} classe="plein" />
              <a className="creux" href={lien("sortie", langue, { l: etapes.map((l) => l.id).join(","), j: jour, h: code(minuteBar) })} onClick={suivre}>{d.amis}</a>
            </div>
          )}
        </div>
        <div className="pile">
          {!panne && etapes.length > 0 && (
            <div className="plan-petit" role="group" aria-label={d.carteDe}>
              <CarteRues lieux={etapes} choisis={etapes} visee={visee} moment={m1} onPanne={() => setPanne(true)} />
            </div>
          )}
          {(puis ?? bar) && (
            <section className="retour-nuit">
              <h2>{d.rentrer} {d.depuis((puis ?? bar)!.nom)}</h2>
              <Retour de={(puis ?? bar)!} jour={jour} />
            </section>
          )}
        </div>
      </div>
    </Feuille>
  );
}
