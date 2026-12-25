import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { lireInvitation, parametres, rendezVous } from "../lib/invitation";
import { dateLongue, heure } from "../lib/langue";
import { estFerie, estVeille, lireHeure } from "../lib/nuit";
import type { Lieu } from "../lib/types";
import { lien, lienLieu, suivre, useAdresse } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";
import { Envoyer } from "./Envoyer";
import { Rang } from "./Rang";
import { Retour } from "./Retour";

const TEXTES = {
  fr: {
    titre: (de: string) => (de ? `${de} propose de sortir` : "On sort ?"),
    a: (j: string, h: string) => [j, h && `à ${h}`].filter(Boolean).join(", "),
    passe: "Cette date est passée.",
    rdv: "Rendez-vous",
    choix: (n: number) => (n > 1 ? "Les adresses au choix" : "L'adresse"),
    reponse: "Votre réponse",
    reponseDit: "Le site n'enregistre rien et ne prévient personne : préparez votre réponse, puis envoyez-la.",
    oui: "Je viens",
    peut: "Peut-être",
    non: "Pas cette fois",
    prefere: "Votre préférence",
    egal: "Peu importe",
    message: (r: "oui" | "peut" | "non", quand: string, lieu: string) =>
      `${{ oui: "Je viens", peut: "Peut-être", non: "Pas cette fois" }[r]}${quand && r !== "non" ? `, ${quand}` : ""}.${lieu && r !== "non" ? ` Je préfère ${lieu}.` : ""}`,
    agenda: "Ajouter au calendrier",
    vide: "Ce lien ne contient aucune adresse connue du guide.",
    proposer: "Proposer une sortie",
    rentrer: "Pour rentrer",
    evenement: "Sortie à Paris",
  },
  en: {
    titre: (de: string) => (de ? `${de} suggests going out` : "Going out?"),
    a: (j: string, h: string) => [j, h && `at ${h}`].filter(Boolean).join(", "),
    passe: "This date has passed.",
    rdv: "Meeting point",
    choix: (n: number) => (n > 1 ? "Places to choose from" : "The place"),
    reponse: "Your answer",
    reponseDit: "The site stores nothing and tells nobody: prepare your answer, then send it.",
    oui: "I'm in",
    peut: "Maybe",
    non: "Not this time",
    prefere: "Your preference",
    egal: "No preference",
    message: (r: "oui" | "peut" | "non", quand: string, lieu: string) =>
      `${{ oui: "I'm in", peut: "Maybe", non: "Not this time" }[r]}${quand && r !== "non" ? `, ${quand}` : ""}.${lieu && r !== "non" ? ` I'd rather go to ${lieu}.` : ""}`,
    agenda: "Add to calendar",
    vide: "This link holds no place that the guide knows.",
    proposer: "Suggest a night out",
    rentrer: "Getting home",
    evenement: "Night out in Paris",
  },
};

export default function PageInvitation() {
  const { t, langue, donnees, maintenant } = usePage();
  const { params } = useAdresse();
  const d = TEXTES[langue];
  const i = lireInvitation(params);
  const lieux = i.lieux.flatMap((id): Lieu[] => donnees.lieux.filter((l) => l.id === id));
  const [reponse, setReponse] = useState<"oui" | "peut" | "non" | null>(null);
  const [prefere, setPrefere] = useState("");
  const minute = lireHeure(i.heure);
  const quand = d.a(i.jour && dateLongue(i.jour, langue), minute === null ? "" : heure(minute, langue));
  const moment = i.jour && minute !== null ? { jour: i.jour, minute } : undefined;
  if (!lieux.length)
    return (
      <Feuille titre={d.titre("")} chapo={d.vide}>
        <p className="actions"><a className="plein" href={lien("sortie", langue)} onClick={suivre}>{d.proposer}</a></p>
      </Feuille>
    );

  const telecharger = () => {
    const ics = rendezVous(i, d.evenement, lieux, new URL(lien("invitation", langue, parametres(i)), window.location.origin).href);
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sortie.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Feuille titre={d.titre(i.de.trim())} chapo={i.mot && <q>{i.mot.trim()}</q>}>
      <dl className="rendez-vous">
        {quand && <div><dt className="cache">{t.heure}</dt><dd className="quand-grand">{quand}</dd></div>}
        {i.rdv && <div><dt>{d.rdv}</dt><dd>{i.rdv.trim()}</dd></div>}
      </dl>
      {i.jour && i.jour < maintenant.jour ? <p className="alerte">{d.passe}</p> : i.jour && (estFerie(i.jour) || estVeille(i.jour)) && <p className="alerte">{estFerie(i.jour) ? t.ferie : t.veille}</p>}
      <div className="colonnes">
        <div className="pile">
          <section>
            <h2>{d.choix(lieux.length)}</h2>
            <ul className="rangs">{lieux.map((l) => <Rang key={l.id} lieu={l} a={moment} vers={lienLieu(l, langue)} vignette />)}</ul>
          </section>
          <section>
            <h2>{d.reponse}</h2>
            <p className="note">{d.reponseDit}</p>
            <div className="puces">
              {(["oui", "peut", "non"] as const).map((r) => <button key={r} type="button" aria-pressed={reponse === r} onClick={() => setReponse(r)}>{d[r]}</button>)}
            </div>
            {reponse && reponse !== "non" && lieux.length > 1 && (
              <label className="champ">{d.prefere}
                <select value={prefere} onChange={(e) => setPrefere(e.target.value)}>
                  <option value="">{d.egal}</option>
                  {lieux.map((l) => <option key={l.id}>{l.nom}</option>)}
                </select>
              </label>
            )}
            {reponse && <Envoyer texte={d.message(reponse, quand, prefere)} />}
            {i.jour && i.jour >= maintenant.jour && reponse !== "non" && <p className="actions"><button type="button" className="creux" onClick={telecharger}><CalendarPlus aria-hidden="true" /> {d.agenda}</button></p>}
          </section>
        </div>
        <section className="retour-nuit">
          <h2>{d.rentrer}</h2>
          <Retour de={lieux[0]} jour={i.jour || maintenant.jour} />
        </section>
      </div>
    </Feuille>
  );
}
