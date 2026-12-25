import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, Scale, Search } from "lucide-react";
import { arrondissements, barsData, RELEVE, styles, typeLabels } from "./components/data";
import type { Bar } from "./components/data";
import { BarComparator } from "./components/bar-comparator";
import { Colonne } from "./components/colonne";
import type { ColonneHandle } from "./components/colonne";
import { Fiche } from "./components/fiche";
import { filterBars, groupBars, haversine, locate } from "../lib/bars";
import type { Coords, SortOption } from "../lib/bars";
import { insecable } from "../lib/affiche";
import { useStoredList } from "../lib/store";
import type { Note } from "../lib/store";

// Leaflet is only downloaded when the map is opened
const BarMap = lazy(() => import("./components/bar-map").then((m) => ({ default: m.BarMap })));

const ETROIT = "(max-width: 959px)";

function useEtroit() {
  const [etroit, setEtroit] = useState(() => window.matchMedia?.(ETROIT).matches ?? false);
  useEffect(() => {
    const media = window.matchMedia?.(ETROIT);
    const suivre = () => setEtroit(media.matches);
    media?.addEventListener("change", suivre);
    return () => media?.removeEventListener("change", suivre);
  }, []);
  return etroit;
}

const calme = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const km = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;

export default function App() {
  const [query, setQuery] = useState("");
  const [arrondissement, setArrondissement] = useState("");
  const [maxPinte, setMaxPinte] = useState("");
  const [type, setType] = useState("");
  const [musique, setMusique] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [place, setPlace] = useState("");
  const [radius, setRadius] = useState(3);
  const [center, setCenter] = useState<Coords | null>(null);
  const [placeUnknown, setPlaceUnknown] = useState(false);

  const [favorites, setFavorites] = useStoredList<number>("pbn-favorites");
  const [notes, setNotes] = useStoredList<Note>("pbn-notes");
  const [openBar, setOpenBar] = useState<Bar | null>(null);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showComparator, setShowComparator] = useState(false);

  const bars = useMemo(
    () =>
      filterBars(barsData, {
        query,
        arrondissement: arrondissement || null,
        maxPinte: maxPinte ? Number(maxPinte) : null,
        type: type || null,
        musique: musique || null,
        onlyIds: onlyFavorites ? favorites : null,
        center,
        radiusKm: radius,
        sortBy,
      }),
    [query, arrondissement, maxPinte, type, musique, onlyFavorites, favorites, center, radius, sortBy]
  );
  const ordered = sortBy !== "default" || center !== null;
  const groupes = useMemo(() => groupBars(bars, ordered), [bars, ordered]);
  const compareBars = barsData.filter((b) => compareIds.includes(b.id));
  const activeFilters = [arrondissement, maxPinte, type, musique, center, sortBy !== "default"].filter(Boolean).length;

  const etroit = useEtroit();
  const colonne = useRef<ColonneHandle>(null);
  const listeRef = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState(0);
  const faceVue = Math.min(face, Math.max(groupes.length - 1, 0));

  // On a phone the map opens below the screen: bring it into view.
  const carteRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showMap) carteRef.current?.scrollIntoView({ block: "nearest", behavior: calme() ? "auto" : "smooth" });
  }, [showMap]);

  // Wide screens: scrolling through the neighbourhoods turns the column.
  useEffect(() => {
    if (etroit || showMap) return;
    const suivre = () => {
      const sections = [...(listeRef.current?.querySelectorAll("[data-groupe]") ?? [])];
      if (sections.length === 0) return;
      const course = document.documentElement.scrollHeight - window.innerHeight;
      // The reading line slides down with the page, so that the last group is reached too.
      const ligne = window.innerHeight * (course > 0 ? window.scrollY / course : 0);
      const centres = sections.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      const suivant = centres.findIndex((c) => c > ligne);
      if (suivant <= 0) {
        colonne.current?.viser(suivant === 0 ? 0 : sections.length - 1);
        return;
      }
      const t = (ligne - centres[suivant - 1]) / (centres[suivant] - centres[suivant - 1]);
      // Rests on each face, then turns.
      const pose = Math.min(Math.max((t - 0.25) / 0.5, 0), 1);
      colonne.current?.viser(suivant - 1 + pose * pose * (3 - 2 * pose));
    };
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      window.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, [etroit, showMap, groupes]);

  const allerA = (index: number) => {
    if (etroit || showMap) {
      colonne.current?.viser(index);
      return;
    }
    const section = listeRef.current?.querySelectorAll("[data-groupe]")[index];
    if (!section) return;
    // Scroll to where the reading line meets the middle of the section.
    const r = section.getBoundingClientRect();
    const milieu = r.top + r.height / 2 + window.scrollY;
    const hauteur = document.documentElement.scrollHeight;
    window.scrollTo({ top: (milieu / hauteur) * (hauteur - window.innerHeight), behavior: calme() ? "auto" : "smooth" });
  };

  const toggleFavorite = (id: number) =>
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));

  const toggleCompare = (id: number) =>
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : prev.length < 3 ? [...prev, id] : prev
    );

  const ouvrirDepuisCarte = useCallback((bar: Bar) => setOpenBar(bar), []);

  const searchPlace = () => {
    const coords = place.trim() ? locate(place) : null;
    setCenter(coords);
    setPlaceUnknown(place.trim() !== "" && coords === null);
  };

  const reset = () => {
    setQuery("");
    setArrondissement("");
    setMaxPinte("");
    setType("");
    setMusique("");
    setSortBy("default");
    setOnlyFavorites(false);
    setPlace("");
    setCenter(null);
    setPlaceUnknown(false);
  };

  const frise =
    groupes.length === 0
      ? "Relâche"
      : (groupes[faceVue]?.nom ?? (center && sortBy === "default" ? "Au plus près" : "Par prix"));

  return (
    <>
      <a className="evitement" href="#liste">
        Aller à la liste des bars
      </a>
      <div className="page">
        <header className="entete">
          <h1>Paris by Night</h1>
          <p>
            {barsData.length} bars, clubs et lounges où danser à Paris, avec le prix de la pinte en happy hour.
            Relevé de {RELEVE}, à vérifier avant de sortir.
          </p>
        </header>

        <div className="scene">
          <Colonne
            ref={colonne}
            groupes={groupes}
            frise={frise}
            libre={etroit || showMap}
            face={faceVue}
            onFace={setFace}
            onAller={allerA}
            onOuvrir={setOpenBar}
          />
        </div>

        <main id="liste" className="programme">
          <div className="outils">
            <div className="recherche">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                aria-label="Rechercher un bar, un quartier ou une musique"
                placeholder="Bar, quartier ou musique"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button className="bouton" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
              Filtres{activeFilters > 0 && ` (${activeFilters})`}
            </button>
            <button className="bouton" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}>
              Favoris{favorites.length > 0 && ` (${favorites.length})`}
            </button>
            <button className="bouton" aria-pressed={showMap} onClick={() => setShowMap(!showMap)}>
              Carte
            </button>
          </div>

          {showFilters && (
            <div className="filtres">
              <form
                className="filtre-lieu"
                onSubmit={(e) => {
                  e.preventDefault();
                  searchPlace();
                }}
              >
                <div>
                  <label htmlFor="place">Autour d'un quartier</label>
                  <input
                    id="place"
                    type="text"
                    placeholder="Châtelet, Bastille, Pigalle"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="radius">Rayon : {km(radius)}</label>
                  <input
                    id="radius"
                    type="range"
                    min={0.5}
                    max={10}
                    step={0.5}
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                  />
                </div>
                <button type="submit" className="bouton">
                  Chercher autour
                </button>
                {placeUnknown && (
                  <p role="alert">Quartier non reconnu. Essayez Châtelet, Bastille ou Pigalle.</p>
                )}
              </form>
              <Choix id="arr" nom="Arrondissement" valeur={arrondissement} onChange={setArrondissement} tous="Tous">
                {arrondissements.map((a) => [a, a])}
              </Choix>
              <Choix id="prix" nom="Pinte en happy hour" valeur={maxPinte} onChange={setMaxPinte} tous="Tous les prix">
                {[["4", "4 € au plus"], ["5", "5 € au plus"], ["6", "6 € au plus"]]}
              </Choix>
              <Choix id="type" nom="Type" valeur={type} onChange={setType} tous="Tous">
                {Object.entries(typeLabels)}
              </Choix>
              <Choix id="musique" nom="Musique" valeur={musique} onChange={setMusique} tous="Toutes">
                {styles.map((s) => [s, s])}
              </Choix>
              <Choix
                id="tri"
                nom="Ordre"
                valeur={sortBy === "default" ? "" : sortBy}
                onChange={(v) => setSortBy((v || "default") as SortOption)}
                tous={center ? "Du plus proche au plus éloigné" : "Par quartier"}
              >
                {[["price-asc", "Pinte la moins chère d'abord"], ["price-desc", "Pinte la plus chère d'abord"]]}
              </Choix>
            </div>
          )}

          <p className="compte" role="status">
            {bars.length} {bars.length > 1 ? "bars" : "bar"}
            {center && ` à moins de ${km(radius)}`}
            {(activeFilters > 0 || query || onlyFavorites) && (
              <button className="lien" onClick={reset}>
                Tout effacer
              </button>
            )}
          </p>

          {showMap ? (
            <div ref={carteRef} className="carte-cadre">
              <Suspense fallback={<div className="carte">Chargement de la carte</div>}>
                <BarMap bars={bars} onSelectBar={ouvrirDepuisCarte} center={center} radiusKm={radius} />
              </Suspense>
            </div>
          ) : (
            <div ref={listeRef}>
              {groupes.map((g, i) => (
                <section key={g.id} data-groupe aria-label={g.nom ?? `Rang ${i + 1}`}>
                  {g.nom && <h2>{g.nom}</h2>}
                  <ul>
                    {g.bars.map((bar) => (
                      <Ligne
                        key={bar.id}
                        bar={bar}
                        distance={center ? haversine(center, bar) : null}
                        isFavorite={favorites.includes(bar.id)}
                        isCompared={compareIds.includes(bar.id)}
                        compareFull={compareIds.length >= 3}
                        onOpen={setOpenBar}
                        onToggleFavorite={toggleFavorite}
                        onToggleCompare={toggleCompare}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {bars.length === 0 && (
            <div className="vide">
              <h2>{onlyFavorites && favorites.length === 0 ? "Aucun favori" : "Aucun bar ne correspond"}</h2>
              <p>
                {onlyFavorites && favorites.length === 0
                  ? "Le cœur à droite d'un bar le garde ici, dans ce navigateur."
                  : "Retirez un filtre ou agrandissez le rayon."}
              </p>
              <button className="bouton" onClick={reset}>
                Voir tous les bars
              </button>
            </div>
          )}
        </main>
      </div>

      <footer className="pied">
        <p>
          Prix et horaires relevés {RELEVE}, sans contrôle sur place. Fond de carte :{" "}
          <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>. Code sur{" "}
          <a href="https://github.com/yanimohellebi26/paris">GitHub</a>.
        </p>
      </footer>

      {compareIds.length > 0 && (
        <div className="barre-comparer" role="region" aria-label="Bars à comparer">
          <p>{compareBars.map((b) => b.name).join(", ")}</p>
          <button className="lien" onClick={() => setCompareIds([])}>
            Vider
          </button>
          <button className="bouton" disabled={compareIds.length < 2} onClick={() => setShowComparator(true)}>
            {compareIds.length < 2 ? "Ajoutez un 2e bar" : "Comparer"}
          </button>
        </div>
      )}

      {openBar && (
        <Fiche
          key={openBar.id}
          bar={openBar}
          notes={notes.filter((n) => n.barId === openBar.id)}
          isFavorite={favorites.includes(openBar.id)}
          onToggleFavorite={toggleFavorite}
          onAddNote={(note) => setNotes((prev) => [note, ...prev])}
          onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
          onClose={() => setOpenBar(null)}
        />
      )}

      {showComparator && compareBars.length >= 2 && (
        <BarComparator
          bars={compareBars}
          onClose={() => setShowComparator(false)}
          onRemoveBar={(id) => {
            toggleCompare(id);
            if (compareIds.length <= 2) setShowComparator(false);
          }}
        />
      )}
    </>
  );
}

interface ChoixProps {
  id: string;
  nom: string;
  valeur: string;
  tous: string;
  onChange: (valeur: string) => void;
  children: string[][];
}

function Choix({ id, nom, valeur, tous, onChange, children }: ChoixProps) {
  return (
    <div>
      <label htmlFor={id}>{nom}</label>
      <select id={id} value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">{tous}</option>
        {children.map(([v, texte]) => (
          <option key={v} value={v}>
            {texte}
          </option>
        ))}
      </select>
    </div>
  );
}

interface LigneProps {
  bar: Bar;
  distance: number | null;
  isFavorite: boolean;
  isCompared: boolean;
  compareFull: boolean;
  onOpen: (bar: Bar) => void;
  onToggleFavorite: (id: number) => void;
  onToggleCompare: (id: number) => void;
}

function Ligne({ bar, distance, isFavorite, isCompared, compareFull, onOpen, onToggleFavorite, onToggleCompare }: LigneProps) {
  return (
    <li className="ligne">
      <button className="ligne-ouvrir" onClick={() => onOpen(bar)}>
        <span className="ligne-nom">{bar.name}</span>
        <span className="ligne-lieu">
          {typeLabels[bar.type]}, {bar.address ?? bar.quartier}
          {distance !== null && `, à ${km(distance)}`}
        </span>
        <span className="ligne-gros">{bar.affiche.gros}</span>
        <span className="ligne-sous">{insecable(bar.affiche.sous)}</span>
      </button>
      <button
        className="ligne-action"
        aria-label={`Garder ${bar.name} en favori`}
        aria-pressed={isFavorite}
        onClick={() => onToggleFavorite(bar.id)}
      >
        <Heart size={20} fill={isFavorite ? "currentColor" : "none"} />
      </button>
      <button
        className="ligne-action"
        aria-label={`Comparer ${bar.name}`}
        aria-pressed={isCompared}
        disabled={compareFull && !isCompared}
        onClick={() => onToggleCompare(bar.id)}
      >
        <Scale size={20} />
      </button>
    </li>
  );
}
