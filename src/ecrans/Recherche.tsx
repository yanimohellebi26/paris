import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ChevronDown, LocateFixed, Search, X } from "lucide-react";
import { cadran, heure } from "../lib/langue";
import { chercher, endroits, garde, metres, parDistance, ZONES, type Endroit, type Filtres, type Position } from "../lib/lieux";
import { useGardes } from "../lib/gardes";
import { aVerifier, cetteNuit, estFerie, estVeille, lireHeure, momentParDefaut, statut } from "../lib/nuit";
import { aller, lien, lienLieu, suivre, useAdresse } from "./adresse";
import CarteRues, { type Cadre, type Visee } from "./CarteRues";
import { usePage } from "./contexte";
import { Langues } from "./Entete";
import { Fiche } from "./Fiche";
import { Rang } from "./Rang";
import type { Lieu } from "../lib/types";

const CENTRE: Position = { lat: 48.8625, lng: 2.3585 };
const PAGE = 40;
const HEURES = [18, 20, 22, 23, 24, 25, 26, 27, 28, 29].map((h) => h * 60);

const autour = (z: { lat: number; lng: number; rayon: number }): Visee => {
  const dLat = z.rayon / 111_320, dLng = dLat / Math.cos((z.lat * Math.PI) / 180);
  return { cadre: [z.lng - dLng, z.lat - dLat, z.lng + dLng, z.lat + dLat] };
};
const dedans = (p: Position, [o, s, e, n]: Cadre) => p.lng >= o && p.lng <= e && p.lat >= s && p.lat <= n;

export default function Recherche() {
  const page = usePage();
  const { t, langue, donnees, moment, maintenant, h, position, etatPosition, localiser } = page;
  const { params, ecran, suite } = useAdresse();
  const gardes = useGardes();
  const f = params.get("f")?.split(",") ?? [];
  const tous = params.get("tous") === "1";
  const touteHeure = h === "tout";
  const q = params.get("q") ?? "";
  const [texte, setTexte] = useState(q);
  const [cadre, setCadre] = useState<Cadre | null>(null);
  const [survole, setSurvole] = useState<string | null>(null);
  const [panne, setPanne] = useState(false);
  const [sansCarte, setSansCarte] = useState(false);
  const [combien, setCombien] = useState(PAGE);
  const liste = useRef<HTMLDivElement>(null);
  const defilement = useRef(0);

  const parId = useMemo(() => new Map(donnees.lieux.map((l) => [l.id, l])), [donnees]);
  const idDemande = ecran === "lieu" ? suite.split("/")[0] : "";
  const choisi = parId.get(idDemande) ?? null;

  const choisis = useMemo(() => (choisi ? [choisi] : []), [choisi]);

  /** The same address with some of its parts changed. */
  const reste = (change: Record<string, string | null>) => ({ h, f: params.get("f"), tous: params.get("tous"), q: params.get("q"), ...change });
  const adresse = (change: Record<string, string | null> = {}) => lien("carte", langue, reste(change));
  const adresseDe = (l: Lieu) => lienLieu(l, langue, reste({}));
  const basculer = (nom: string) => {
    const actifs = f.includes(nom) ? f.filter((x) => x !== nom) : [...f, nom];
    setCombien(PAGE);
    aller(adresse({ f: actifs.join(",") || null }), true);
  };

  /* Where to look first: the place asked for, the area of the address, the visitor, or the centre. */
  const versEndroit = (e: Endroit): Visee => {
    if ("zone" in e) return autour(e.zone);
    const la = donnees.lieux.filter((l) => l.arrondissement === e.arrondissement);
    return { cadre: [Math.min(...la.map((l) => l.lng)), Math.min(...la.map((l) => l.lat)), Math.max(...la.map((l) => l.lng)), Math.max(...la.map((l) => l.lat))] };
  };
  const [visee, setVisee] = useState<Visee | null>(() => {
    if (choisi) return { centre: choisi, zoom: 15.5 };
    const zone = ZONES.find((z) => z.id === params.get("zone")) ?? null;
    if (zone) return autour(zone);
    const e = endroits(q)[0];
    if (e) return versEndroit(e);
    return { centre: position ?? CENTRE, zoom: position ? 14.7 : window.innerWidth < 900 ? 12.2 : 12.9 };
  });
  // An area typed on the home page has done its work: the field is left free for a name.
  useEffect(() => {
    if (!endroits(q)[0]) return;
    setTexte("");
    aller(adresse({ q: null }), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const nom = texte.trim().length >= 2 ? texte.trim() : "";
  const coins = nom ? endroits(nom).slice(0, 3) : [];

  const cleFiltres = f.join();
  const { montres, sans } = useMemo(() => {
    const actifs = cleFiltres.split(",");
    const filtres: Filtres = { danser: actifs.includes("danser"), concerts: actifs.includes("concerts"), pubs: actifs.includes("pubs"), terrasse: actifs.includes("terrasse"), happy: actifs.includes("happy") };
    // A name is looked for everywhere, open or not.
    if (nom) return { montres: chercher(donnees.lieux, nom), sans: [] };
    const candidats = donnees.lieux.filter((l) => garde(l, filtres));
    // The visitor's own list: all of it, whatever the hour.
    if (actifs.includes("gardes")) return { montres: candidats.filter((l) => gardes.includes(l.id)), sans: [] };
    if (touteHeure) return { montres: candidats, sans: [] };
    const doutes = candidats.filter((l) => aVerifier(l, moment));
    // Clubs open late: those of tonight count before they open their doors.
    const bons = candidats.filter((l) => (filtres.danser || filtres.concerts ? cetteNuit(l, moment) : statut(l, moment).etat === "ouvert"));
    return { montres: tous ? [...bons, ...doutes] : bons, sans: doutes };
  }, [donnees, nom, cleFiltres, moment, touteHeure, tous, gardes]);

  // The visitor located: close enough to see the streets, wide enough to hold a few answers.
  const situe = useRef(false);
  useEffect(() => {
    if (!position || situe.current) return;
    situe.current = true;
    if (choisi || params.get("zone")) return;
    const la = [position, ...parDistance(montres, position).slice(0, 5)];
    const dLat = Math.max(0.003, ...la.map((l) => Math.abs(l.lat - position.lat))), dLng = Math.max(0.0045, ...la.map((l) => Math.abs(l.lng - position.lng)));
    setVisee({ cadre: [position.lng - dLng, position.lat - dLat, position.lng + dLng, position.lat + dLat] });
    // Once, when the position comes: later the map is the visitor's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position]);

  /* The list follows the map. */
  const milieu = useMemo<Position>(() => position && (!cadre || dedans(position, cadre)) ? position : cadre ? { lat: (cadre[1] + cadre[3]) / 2, lng: (cadre[0] + cadre[2]) / 2 } : CENTRE, [cadre, position]);
  const deplace = nom || cleFiltres.split(",").includes("gardes");
  const ici = useMemo(() => {
    const vus = deplace || !cadre || panne ? montres : montres.filter((l) => dedans(l, cadre));
    const proches = parDistance(vus, milieu);
    // What we know to be open comes before what has to be confirmed.
    return tous && !deplace ? [...proches.filter((l) => !aVerifier(l, moment)), ...proches.filter((l) => aVerifier(l, moment))] : proches;
  }, [montres, cadre, milieu, deplace, panne, tous, moment]);
  const sansIci = cadre && !panne ? sans.filter((l) => dedans(l, cadre)).length : sans.length;

  // A name found: the map goes to it.
  const premier = deplace && ici.length > 0 && ici.length <= 30 ? ici.map((l) => l.id).sort().join() : "";
  useEffect(() => {
    if (!premier) return;
    const id = setTimeout(() => {
      const la = premier.split(",").map((i) => parId.get(i)!);
      setVisee({ cadre: [Math.min(...la.map((l) => l.lng)), Math.min(...la.map((l) => l.lat)), Math.max(...la.map((l) => l.lng)), Math.max(...la.map((l) => l.lat))] });
    }, 450);
    return () => clearTimeout(id);
  }, [premier, parId]);

  const allerVers = (e: Endroit) => {
    setTexte("");
    setVisee(versEndroit(e));
    aller(adresse({ q: null }), true);
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const valider = (e: FormEvent) => {
    e.preventDefault();
    if (coins[0]) return allerVers(coins[0]);
    aller(adresse({ q: nom || null }), true);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  // Back from a place, the list is where it was.
  const ouvrir = (id: string) => {
    defilement.current = liste.current?.scrollTop ?? 0;
    const l = parId.get(id);
    if (l) aller(adresseDe(l), !!choisi);
  };
  const fermer = () => aller(adresse(), true);
  const idChoisi = choisi?.id;
  useEffect(() => {
    if (liste.current) liste.current.scrollTop = idChoisi ? 0 : defilement.current;
  }, [idChoisi]);
  useEffect(() => {
    if (!idChoisi) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  });

  const nomEndroit = (e: Endroit) => ("zone" in e ? e.zone.nom : langue === "fr" ? `Paris ${e.arrondissement}${e.arrondissement === 1 ? "er" : "e"}` : `Paris ${e.arrondissement}`);
  const defaut = momentParDefaut(maintenant);
  const valeurHeure = touteHeure ? "tout" : lireHeure(h) === null ? "" : String(moment.minute);
  const puces = [["danser", t.danser], ["concerts", t.concerts], ["happy", t.happy], ["pubs", t.pubs], ["terrasse", t.terrasse], ...(gardes.length ? [["gardes", t.gardes(gardes.length)] as const] : [])] as const;

  return (
    <div className={`recherche${sansCarte || panne ? " sans-carte" : ""}${choisi ? " avec-fiche" : ""}`}>
      <header className="barre">
        <a className="retour" href={lien("accueil", langue, { h: touteHeure ? null : h })} onClick={suivre} aria-label={t.retour}><ArrowLeft aria-hidden="true" /><span>Paris by Night</span></a>
        <form role="search" onSubmit={valider}>
          <input type="search" value={texte} onChange={(e) => { setTexte(e.target.value); setCombien(PAGE); if (choisi) fermer(); }} placeholder={t.chercher} aria-label={t.chercher} enterKeyHint="search" />
          {texte ? (
            <button type="button" aria-label={t.effacer} onClick={() => { setTexte(""); aller(adresse({ q: null }), true); }}><X aria-hidden="true" /></button>
          ) : (
            <button type="submit" aria-label={t.lancer}><Search aria-hidden="true" /></button>
          )}
        </form>
        <Langues />
      </header>
      <div className="filtres">
        <label className="choix-heure">
          <span className="cache">{t.heure}</span>
          <select value={valeurHeure} onChange={(e) => aller(adresse({ h: e.target.value === "tout" ? "tout" : e.target.value ? cadran(Number(e.target.value)).replace(":", "") : null }), true)}>
            <option value="">{defaut.minute === maintenant.minute ? `${t.maintenant}, ${cadran(maintenant.minute)}` : heure(defaut.minute, langue)}</option>
            {HEURES.filter((m) => m !== defaut.minute).map((m) => <option key={m} value={m}>{heure(m, langue)}</option>)}
            {valeurHeure && !touteHeure && !HEURES.includes(moment.minute) && <option value={valeurHeure}>{heure(moment.minute, langue)}</option>}
            <option value="tout">{t.nImporte}</option>
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
        {puces.map(([id, libelle]) => (
          <button key={id} type="button" aria-pressed={f.includes(id)} onClick={() => basculer(id)}>{libelle}</button>
        ))}
      </div>

      <div className="plan">
        {!panne && (
          <CarteRues
            lieux={montres}
            choisis={choisis}
            survole={survole ? (parId.get(survole) ?? null) : null}
            visee={visee}
            onCadre={(c) => { setCadre(c); setCombien(PAGE); }}
            onChoisir={ouvrir}
            onPanne={() => setPanne(true)}
          />
        )}
        <button type="button" className="moi" onClick={localiser} aria-label={t.pres} aria-pressed={etatPosition === "ok"}><LocateFixed aria-hidden="true" /></button>
      </div>

      <main className="liste" ref={liste}>
        {choisi ? (
          <Fiche lieu={choisi} onFermer={fermer} />
        ) : (
          <>
            {idDemande && <p className="alerte">{t.introuvable}</p>}
            {panne && <p className="alerte">{t.carteAbsente}</p>}
            {(estFerie(moment.jour) || estVeille(moment.jour)) && !nom && <p className="alerte">{estFerie(moment.jour) ? t.ferie : t.veille}</p>}
            {(etatPosition === "refus" || etatPosition === "loin") && <p className="note" role="status">{etatPosition === "refus" ? t.localRefus.split(".")[0] : t.localLoin.split(".")[0]}.</p>}
            <div className="tete">
              <h1 role="status">{panne || deplace ? t.trouves(ici.length) : t.zone(ici.length)}</h1>
              {!panne && <button type="button" className="bascule" aria-expanded={!sansCarte} onClick={() => setSansCarte(!sansCarte)}>{sansCarte ? t.montrerCarte : t.cacherCarte}</button>}
            </div>
            {coins.length > 0 && (
              <div className="coins">{coins.map((e) => <button key={nomEndroit(e)} type="button" className="creux" onClick={() => allerVers(e)}>{t.allerA(nomEndroit(e))}</button>)}</div>
            )}
            {ici.length === 0 && (nom ? coins.length === 0 && <p className="note">{t.aucunNom(nom)}</p> : <p className="note"><strong>{t.vide}</strong> {t.videConseil}</p>)}
            {sansIci > 0 && !deplace && (
              <p className="note doutes">{t.sansHoraires(sansIci)}. <button type="button" className="lien" onClick={() => aller(adresse({ tous: tous ? null : "1" }), true)}>{tous ? t.cacher : t.montrer}</button></p>
            )}
            <ul className="rangs">
              {ici.slice(0, combien).map((l) => <Rang key={l.id} lieu={l} de={position && metres(position, l) < 25_000 ? position : null} vers={adresseDe(l)} actif={survole === l.id} onSurvol={setSurvole} />)}
            </ul>
            {ici.length > combien && <button type="button" className="suite" onClick={() => setCombien(combien + PAGE)}>{t.suite(Math.min(PAGE, ici.length - combien))}</button>}
            {!panne && <p className="note">{t.legende}</p>}
          </>
        )}
      </main>
    </div>
  );
}
