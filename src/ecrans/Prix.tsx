import { useMemo, useState } from "react";
import { coin } from "../lib/lieux";
import { dire, parPrix, type Colonne } from "../lib/releve";
import { lienLieu, suivre } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";

const TEXTES = {
  fr: {
    titre: (n: number) => `Les prix de ${n} bars`,
    chapo: "Ces prix ont été notés début 2026 pour la première version du site. Personne ne les a revérifiés : regardez l'ardoise ou la carte avant de commander.",
    trier: "Du moins cher au plus cher",
    colonnes: { pinteHH: "Pinte en happy hour", pinte: "Pinte", cocktail: "Cocktail" },
    rien: "Pas noté",
    pas: "Un demi fait 25 cl, une pinte 50 cl. Les bars dont le prix n'a pas été noté viennent en dernier.",
  },
  en: {
    titre: (n: number) => `Prices in ${n} bars`,
    chapo: "These prices were noted in early 2026 for the first version of the site. Nobody has checked them since: read the board or the menu before you order.",
    trier: "Cheapest first",
    colonnes: { pinteHH: "Happy hour pint", pinte: "Pint", cocktail: "Cocktail" },
    rien: "Not noted",
    pas: "A “demi” is 25 cl, a “pinte” 50 cl. Bars whose price was not noted come last.",
  },
};

export default function Prix() {
  const { t, langue, donnees } = usePage();
  const [colonne, setColonne] = useState<Colonne>("pinteHH");
  const d = TEXTES[langue];
  const bars = useMemo(() => parPrix(donnees.lieux, colonne), [donnees, colonne]);
  return (
    <Feuille titre={d.titre(bars.length)} chapo={d.chapo}>
      <section>
        <h2>{d.trier}</h2>
        <div className="puces">
          {(Object.keys(d.colonnes) as Colonne[]).map((c) => <button key={c} type="button" aria-pressed={c === colonne} onClick={() => setColonne(c)}>{d.colonnes[c]}</button>)}
        </div>
        <ul className="rangs">
          {bars.map((l) => {
            const prix = l.releve![colonne], hh = l.releve!.happyHour;
            return (
              <li key={l.id}>
                <a className="rang" href={lienLieu(l, langue)} onClick={suivre}>
                  <span className="qui">
                    <strong>{l.nom}</strong>
                    <span>{coin(l)}{hh && <>. {t.happyHours}{t.dp} {dire(hh, langue)}</>}</span>
                  </span>
                  <span className={prix ? "quand tarif" : "quand muet"}>{prix ? <strong>{dire(prix, langue)}</strong> : d.rien}</span>
                </a>
              </li>
            );
          })}
        </ul>
        <p className="note">{d.pas}</p>
      </section>
    </Feuille>
  );
}
