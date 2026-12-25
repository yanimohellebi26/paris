import { lien, suivre } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";

export default function Introuvable() {
  const { t, langue } = usePage();
  return (
    <Feuille titre={t.introuvablePage}>
      <p className="actions">
        <a className="plein" href={lien("accueil", langue)} onClick={suivre}>{t.retour}</a>
        <a className="creux" href={lien("carte", langue)} onClick={suivre}>{t.carte}</a>
      </p>
    </Feuille>
  );
}
