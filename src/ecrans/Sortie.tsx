import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useGardes } from "../lib/gardes";
import { lireInvitation, MAX_LIEUX, parametres, type Invitation } from "../lib/invitation";
import { cadran, dateLongue, heure } from "../lib/langue";
import { chercher, coin } from "../lib/lieux";
import { lireHeure } from "../lib/nuit";
import { HEURE_BAR } from "../lib/soiree";
import type { Lieu } from "../lib/types";
import { aller, lien, useAdresse } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";
import { Envoyer } from "./Envoyer";
import { Quand } from "./Rang";

/** Ends with a full stop, unless it already ends some way. */
const phrase = (s: string) => (/[\p{L}\p{N}]$/u.test(s) ? `${s}.` : s);

const TEXTES = {
  fr: {
    chapo: "Choisissez jusqu'à quatre adresses, une heure et un rendez-vous. Vos amis reçoivent un lien et vous répondent par message.",
    ou: "Où",
    ajouter: "Ajouter un bar, un club, une salle",
    plein: "Quatre adresses, c'est le maximum.",
    aucun: "Aucun lieu à ce nom.",
    gardes: "Vos adresses gardées",
    retirer: (n: string) => `Retirer ${n}`,
    quand: "Quand",
    jour: "Jour",
    heure: "Heure",
    rdv: "Point de rendez-vous",
    rdvEx: "Métro Bastille, sortie rue de la Roquette",
    de: "Votre prénom",
    mot: "Un mot (facultatif)",
    message: "Le message",
    manque: "Ajoutez au moins une adresse pour préparer le message.",
    rien: "Le site ne garde rien : tout est écrit dans le lien. Toute personne qui a le lien peut le lire.",
    texte: (i: Invitation, noms: string[], quand: string) =>
      [`On sort${quand ? ` ${quand}` : ""} ?`, noms.length > 1 ? `Au choix : ${noms.join(", ")}.` : `Je propose ${noms[0]}.`, i.rdv && `Rendez-vous : ${i.rdv.trim()}.`, i.mot.trim() && phrase(i.mot.trim()), "Les détails et ta réponse ici :"].filter(Boolean).join(" "),
    a: (j: string, h: string) => [j, h && `à ${h}`].filter(Boolean).join(" "),
  },
  en: {
    chapo: "Pick up to four places, a time and a meeting point. Your friends get a link and answer you by message.",
    ou: "Where",
    ajouter: "Add a bar, a club, a venue",
    plein: "Four places is the maximum.",
    aucun: "No place by that name.",
    gardes: "Places you kept",
    retirer: (n: string) => `Remove ${n}`,
    quand: "When",
    jour: "Day",
    heure: "Time",
    rdv: "Meeting point",
    rdvEx: "Bastille metro, rue de la Roquette exit",
    de: "Your first name",
    mot: "A few words (optional)",
    message: "The message",
    manque: "Add at least one place to prepare the message.",
    rien: "The site keeps nothing: everything is written in the link. Anyone who has the link can read it.",
    texte: (i: Invitation, noms: string[], quand: string) =>
      [`Going out${quand ? ` ${quand}` : ""}?`, noms.length > 1 ? `Pick one: ${noms.join(", ")}.` : `I suggest ${noms[0]}.`, i.rdv && `Meeting point: ${i.rdv.trim()}.`, i.mot.trim() && phrase(i.mot.trim()), "Details and your answer here:"].filter(Boolean).join(" "),
    a: (j: string, h: string) => [j && `on ${j}`, h && `at ${h}`].filter(Boolean).join(" "),
  },
};

export default function Sortie() {
  const { t, langue, donnees, maintenant } = usePage();
  const { params } = useAdresse();
  const d = TEXTES[langue];
  const gardes = useGardes();
  const [i, setI] = useState<Invitation>(() => {
    const lue = lireInvitation(params);
    const jour = lue.jour >= maintenant.jour ? lue.jour : maintenant.jour;
    // Later than half past eight already: the next half hour.
    const prochaine = Math.max(HEURE_BAR, jour === maintenant.jour ? Math.ceil(maintenant.minute / 30) * 30 + 30 : 0);
    return { ...lue, jour, heure: lue.heure || cadran(prochaine).replace(":", "") };
  });
  const [q, setQ] = useState("");
  const parId = useMemo(() => new Map(donnees.lieux.map((l) => [l.id, l])), [donnees]);
  const lieux = i.lieux.flatMap((id) => parId.get(id) ?? []);
  const plein = lieux.length >= MAX_LIEUX;
  const dejaMis = (l: Lieu) => i.lieux.includes(l.id);
  const trouves = q.trim().length < 2 ? [] : chercher(donnees.lieux, q).filter((l) => !dejaMis(l)).slice(0, 6);
  const propositions = q ? trouves : donnees.lieux.filter((l) => gardes.includes(l.id) && !dejaMis(l)).slice(0, 6);
  const ajouter = (l: Lieu) => {
    setI({ ...i, lieux: [...i.lieux, l.id] });
    setQ("");
  };
  const minute = lireHeure(i.heure);
  const moment = i.jour && minute !== null ? { jour: i.jour, minute } : undefined;
  const adresse = lien("invitation", langue, parametres(i));
  const quand = d.a(i.jour && dateLongue(i.jour, langue), minute === null ? "" : heure(minute, langue));

  return (
    <Feuille titre={t.sortie} chapo={d.chapo}>
      {/* Written in the address when a field is left: a reload, or the other language, finds it all again. */}
      <form className="colonnes formulaire" onSubmit={(e) => e.preventDefault()} onBlur={() => aller(lien("sortie", langue, parametres(i)), true)}>
        <div className="pile">
          <section>
            <h2>{d.ou}</h2>
            {lieux.length > 0 && (
              <ul className="rangs">
                {lieux.map((l) => (
                  <li key={l.id} className="retenu">
                    <span className="rang"><span className="qui"><strong>{l.nom}</strong><span>{t.type[l.type]}, {coin(l)}</span></span><Quand lieu={l} a={moment} /></span>
                    <button type="button" className="retirer" aria-label={d.retirer(l.nom)} onClick={() => setI({ ...i, lieux: i.lieux.filter((x) => x !== l.id) })}><X aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            )}
            {plein ? <p className="note">{d.plein}</p> : (
              <>
                <label className="champ">{d.ajouter}
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
                </label>
                {!q && propositions.length > 0 && <h3>{d.gardes}</h3>}
                {q.trim().length >= 2 && trouves.length === 0 && <p className="note" role="status">{d.aucun}</p>}
                <ul className="rangs">
                  {propositions.map((l) => (
                    <li key={l.id}>
                      <button type="button" className="rang" onClick={() => ajouter(l)}>
                        <span className="qui"><strong>{l.nom}</strong><span>{t.type[l.type]}, {coin(l)}</span></span><Quand lieu={l} a={moment} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
        <div className="pile">
          <section>
            <h2>{d.quand}</h2>
            <div className="deux">
              <label className="champ">{d.jour}<input type="date" value={i.jour} min={maintenant.jour} onChange={(e) => setI({ ...i, jour: e.target.value })} /></label>
              <label className="champ">{d.heure}<input type="time" value={minute === null ? "" : cadran(minute)} onChange={(e) => setI({ ...i, heure: e.target.value.replace(":", "") })} /></label>
            </div>
            <label className="champ">{d.rdv}<input value={i.rdv} maxLength={120} placeholder={d.rdvEx} onChange={(e) => setI({ ...i, rdv: e.target.value })} /></label>
            <label className="champ">{d.de}<input value={i.de} maxLength={40} autoComplete="given-name" onChange={(e) => setI({ ...i, de: e.target.value })} /></label>
            <label className="champ">{d.mot}<input value={i.mot} maxLength={240} onChange={(e) => setI({ ...i, mot: e.target.value })} /></label>
          </section>
          <section>
            <h2>{d.message}</h2>
            {lieux.length ? <Envoyer texte={d.texte(i, lieux.map((l) => l.nom), quand)} adresse={adresse} /> : <p className="note">{d.manque}</p>}
            <p className="note">{d.rien}</p>
          </section>
        </div>
      </form>
    </Feuille>
  );
}
