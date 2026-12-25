import { useEffect, useRef, type ReactNode } from "react";
import { dateCourte } from "../lib/langue";
import { aller, enRoute, lien, suivre, useAdresse } from "./adresse";
import { usePage } from "./contexte";
import { Installer } from "./Installer";
import { CREDITS } from "./photos";

export function Langues() {
  const { t, langue } = usePage();
  const { ecran, suite } = useAdresse();
  const autre = langue === "fr" ? "en" : "fr";
  return (
    <a
      className="langue"
      href={lien(ecran, autre, {}, suite)}
      hrefLang={autre}
      lang={autre}
      onClick={(e) => {
        // Same screen, same hour, same place, in the other language.
        e.preventDefault();
        aller(lien(ecran, autre, {}, suite) + window.location.search);
      }}
    >
      {t.autreLangue}
    </a>
  );
}

export function Entete() {
  const { t, langue, h } = usePage();
  const { ecran } = useAdresse();
  return (
    <header className={ecran === "accueil" ? "entete sur-photo" : "entete"}>
      <a className="nom" href={lien("accueil", langue)} onClick={suivre}>Paris by Night</a>
      <nav>
        <a href={lien("carte", langue, { h })} onClick={suivre}>{t.carte}</a>
        <a className="large" href={lien("soiree", langue)} onClick={suivre} aria-current={ecran === "soiree" ? "page" : undefined}>{t.soiree}</a>
        <a className="large" href={lien("premiere", langue)} onClick={suivre} aria-current={ecran === "premiere" ? "page" : undefined}>{t.premiere}</a>
        <Langues />
      </nav>
    </header>
  );
}

export function Pied() {
  const { t, langue, donnees, pret } = usePage();
  return (
    <footer hidden={!pret}>
      <nav>
        {(["carte", "soiree", "sortie", "premiere", "prix"] as const).map((e) => <a key={e} href={lien(e, langue)} onClick={suivre}>{t[e]}</a>)}
        <a href="https://github.com/yanimohellebi26/paris" target="_blank" rel="noreferrer">{t.codeSource}</a>
        <Installer />
      </nav>
      <p>{pret && t.sources(dateCourte(donnees.collecte, langue), donnees.agenda && dateCourte(donnees.agenda, langue))}</p>
      <details>
        <summary>{t.credits}</summary>
        <ul>
          {CREDITS.map((c) => (
            <li key={c.source}><a href={c.source} target="_blank" rel="noreferrer">{c.sujet}</a>, {c.auteur}, <a href={c.licenceUrl} target="_blank" rel="noreferrer">{c.licence}</a></li>
          ))}
        </ul>
      </details>
    </footer>
  );
}

/** Every page but the home page and the map. Reached from another screen, it is read from its title. */
export function Feuille({ titre, chapo, photo, children }: { titre: ReactNode; chapo?: ReactNode; photo?: ReactNode; children?: ReactNode }) {
  const { t } = usePage();
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enRoute) h1.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <a className="passer" href="#contenu">{t.passer}</a>
      <Entete />
      <main id="contenu" className="feuille">
        <header className={photo ? "avec-photo" : undefined}>
          <div>
            <h1 ref={h1} tabIndex={-1}>{titre}</h1>
            {chapo && <p className="chapo">{chapo}</p>}
          </div>
          {photo}
        </header>
        {children}
      </main>
      <Pied />
    </>
  );
}
