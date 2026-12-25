import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { reprendre } from "../lib/gardes";
import { TEXTES } from "../lib/langue";
import { metres, ZONES, type Position } from "../lib/lieux";
import { cadran } from "../lib/langue";
import { lireHeure, momentDe, momentParDefaut } from "../lib/nuit";
import type { Lieu, Sortie } from "../lib/types";
import { titre } from "./titres";
import { Accueil } from "./Accueil";
import { aller, useAdresse } from "./adresse";
import { ContextePage, type Contexte, type Donnees, type EtatPosition } from "./contexte";

const Recherche = lazy(() => import("./Recherche"));
const PAGES = {
  quartier: lazy(() => import("./Quartier")),
  soiree: lazy(() => import("./Soiree")),
  sortie: lazy(() => import("./Sortie")),
  invitation: lazy(() => import("./Invitation")),
  premiere: lazy(() => import("./Premiere")),
  prix: lazy(() => import("./Prix")),
  introuvable: lazy(() => import("./Introuvable")),
};
const VIDE: Donnees = { lieux: [], sorties: [], collecte: "", agenda: null };
const CENTRE = { lat: 48.8589, lng: 2.347 };

async function json<T>(fichier: string): Promise<T> {
  const r = await fetch(`/donnees/${fichier}.json`);
  if (!r.ok) throw new Error(`${fichier} ${r.status}`);
  return r.json();
}
const charger = async (): Promise<Donnees> => {
  const [lieux, etat] = await Promise.all([json<Lieu[]>("lieux"), json<{ collecte: string; agenda?: { le: string } }>("etat")]);
  reprendre(lieux);
  // Asked for only when there is one.
  const sorties = etat.agenda ? await json<Sortie[]>("agenda").catch(() => []) : [];
  return { lieux, sorties, collecte: etat.collecte.slice(0, 10), agenda: sorties.length ? etat.agenda!.le : null };
};

function useHorloge() {
  const [maintenant, setMaintenant] = useState(() => momentDe(new Date()));
  useEffect(() => {
    const battre = () =>
      setMaintenant((avant) => {
        const m = momentDe(new Date());
        return m.minute === avant.minute && m.jour === avant.jour ? avant : m;
      });
    const id = setInterval(battre, 5000);
    // A phone taken out of a pocket shows the right time at once.
    document.addEventListener("visibilitychange", battre);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", battre);
    };
  }, []);
  return maintenant;
}

export default function Guide() {
  const { langue, ecran, suite, params } = useAdresse();
  const t = TEXTES[langue];
  const maintenant = useHorloge();
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [panne, setPanne] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const [etatPosition, setEtatPosition] = useState<EtatPosition>("jamais");

  const lire = useCallback(() => {
    setPanne(false);
    charger().then(setDonnees, () => setPanne(true));
  }, []);
  useEffect(lire, [lire]);

  const lieu = ecran === "lieu" ? donnees?.lieux.find((l) => l.id === suite.split("/")[0]) : undefined;
  const zone = ecran === "quartier" ? ZONES.find((z) => z.id === suite) : undefined;
  useEffect(() => {
    document.documentElement.lang = langue;
    document.title = titre(t, ecran, lieu?.nom ?? zone?.nom);
  }, [langue, ecran, t, lieu, zone]);

  const h = params.get("h");
  const choisie = lireHeure(h);
  const moment = useMemo(
    () => (choisie === null ? momentParDefaut(maintenant) : { jour: maintenant.jour, minute: choisie }),
    [choisie, maintenant]
  );

  const choisir = useCallback((minute: number | null) => {
    const p = new URLSearchParams(window.location.search);
    if (minute === null) p.delete("h");
    else p.set("h", cadran(minute).replace(":", ""));
    aller(window.location.pathname + (p.size ? `?${p}` : ""), true);
  }, []);

  const localiser = useCallback(() => {
    if (!navigator.geolocation) return setEtatPosition("refus");
    setEtatPosition("cherche");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const ici = { lat: coords.latitude, lng: coords.longitude };
        if (metres(ici, CENTRE) > 25_000) return setEtatPosition("loin");
        setPosition(ici);
        setEtatPosition("ok");
      },
      () => setEtatPosition("refus"),
      { timeout: 10_000, maximumAge: 120_000 }
    );
  }, []);

  const attente = <div className="attente" role="status"><p>{t.chargement}</p></div>;
  if (panne || (!donnees && ecran !== "accueil"))
    return !panne ? attente : (
      <div className="attente" role="status">
        <p>{t.panne}</p>
        <button type="button" className="plein" onClick={lire}>{t.reessayer}</button>
      </div>
    );

  const contexte: Contexte = {
    t, langue, donnees: donnees ?? VIDE, pret: !!donnees, maintenant, moment, h, choisir, position, etatPosition, localiser,
    estMaintenant: moment.minute === maintenant.minute,
  };
  const Page = ecran === "accueil" || ecran === "carte" || ecran === "lieu" ? null : PAGES[ecran];
  return (
    <ContextePage.Provider value={contexte}>
      {ecran === "accueil" ? <Accueil /> : <Suspense fallback={attente}>{Page ? <Page key={suite} /> : <Recherche />}</Suspense>}
    </ContextePage.Provider>
  );
}
