import type { ReactNode } from "react";
import { RELEVE, typeLabels } from "./data";
import type { Bar } from "./data";
import { lowestFlags } from "../../lib/bars";
import { Affiche } from "./affiche";
import { Fenetre } from "./fenetre";

interface BarComparatorProps {
  bars: Bar[];
  onClose: () => void;
  onRemoveBar: (id: number) => void;
}

const vide = <span className="discret">Non relevé</span>;

export function BarComparator({ bars, onClose, onRemoveBar }: BarComparatorProps) {
  const moinsCher = lowestFlags(bars.map((b) => b.prixMinHH));

  const lignes: [string, (bar: Bar, i: number) => ReactNode][] = [
    [
      "Pinte en happy hour",
      (bar, i) =>
        bar.pinteHH && (
          <>
            <span className="prix">{bar.pinteHH}</span>
            {moinsCher[i] && <span className="moins-cher">Le moins cher</span>}
          </>
        ),
    ],
    ["Happy hour", (bar) => bar.happyHour],
    ["Pinte ensuite", (bar) => bar.pinte],
    ["Cocktail", (bar) => bar.cocktail],
    ["Entrée", (bar) => bar.entree],
    ["Horaires", (bar) => bar.horaires],
    ["Musique", (bar) => bar.musique.join(", ")],
    ["Soirées", (bar) => bar.soirees.join(". ")],
    ["Sur place", (bar) => bar.surPlace.join(". ")],
    ["Capacité", (bar) => bar.capacite],
  ];

  return (
    <Fenetre titre="Comparateur" large onClose={onClose}>
      <div className="comparateur">
        <h2>Comparer {bars.length} bars</h2>
        <div className="comparateur-table" tabIndex={0} role="region" aria-label="Tableau comparatif">
          <table>
            <thead>
              <tr>
                <td />
                {bars.map((bar) => (
                  <th key={bar.id} scope="col">
                    <Affiche bar={bar} />
                    <span className="comparateur-nom">{bar.name}</span>
                    <span className="discret">
                      {typeLabels[bar.type]}, {bar.arrondissement}
                    </span>
                    <button className="lien" aria-label={`Retirer ${bar.name}`} onClick={() => onRemoveBar(bar.id)}>
                      Retirer
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map(([nom, rendre]) => (
                <tr key={nom}>
                  <th scope="row">{nom}</th>
                  {bars.map((bar, i) => (
                    <td key={bar.id}>{rendre(bar, i) || vide}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="releve">Relevé de {RELEVE}, à vérifier auprès des bars.</p>
      </div>
    </Fenetre>
  );
}
