import { lazy, Suspense, useState, useMemo, useCallback, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Euro,
  Star,
  Wine,
  PartyPopper,
  Sparkles,
  Heart,
  Navigation,
  X,
  Music,
  GlassWater,
  ArrowUpDown,
  Map as MapIcon,
  LayoutGrid,
  TrendingUp,
  TrendingDown,
  GitCompareArrows,
  Trash2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { barsData, arrondissements } from "./components/data";
import type { Bar, Review } from "./components/data";
import { BarCard } from "./components/bar-card";
import { ReviewModal } from "./components/review-modal";
import { BarComparator } from "./components/bar-comparator";
import { addReview, filterBars, formatRating, haversine, locate } from "../lib/bars";
import type { Coords, SortOption } from "../lib/bars";

// Leaflet is only downloaded when the map is opened
const BarMap = lazy(() => import("./components/bar-map").then((m) => ({ default: m.BarMap })));

const sortLabels: Record<SortOption, { label: string; icon: typeof TrendingUp }> = {
  default: { label: "Par défaut", icon: ArrowUpDown },
  "price-asc": { label: "Prix ↑", icon: TrendingUp },
  "price-desc": { label: "Prix ↓", icon: TrendingDown },
  "rating-desc": { label: "Note ↓", icon: Star },
  "rating-asc": { label: "Note ↑", icon: Star },
  "reviews-desc": { label: "Avis ↓", icon: ArrowUpDown },
};

// localStorage helpers
function loadFavorites(): number[] {
  try {
    const stored = localStorage.getItem("pbn-favorites");
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveFavorites(ids: number[]) {
  try {
    localStorage.setItem("pbn-favorites", JSON.stringify(ids));
  } catch {
    // silently fail
  }
}

export default function App() {
  const [bars, setBars] = useState<Bar[]>(barsData);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArr, setSelectedArr] = useState("Tous");
  const [selectedPrice, setSelectedPrice] = useState<number | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [minRating, setMinRating] = useState(0);
  const [reviewBar, setReviewBar] = useState<Bar | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // Favorites
  const [favorites, setFavorites] = useState<number[]>(loadFavorites);

  useEffect(() => {
    saveFavorites(favorites);
  }, [favorites]);

  const toggleFavorite = useCallback((id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  }, []);

  // Compare
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showComparator, setShowComparator] = useState(false);

  const toggleCompare = useCallback((id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((cid) => cid !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  }, []);

  const removeFromCompare = useCallback((id: number) => {
    setCompareIds((prev) => prev.filter((cid) => cid !== id));
  }, []);

  const compareBars = useMemo(() => {
    return bars.filter((b) => compareIds.includes(b.id));
  }, [bars, compareIds]);

  const [addressInput, setAddressInput] = useState("");
  const [radius, setRadius] = useState(3);
  const [userCoords, setUserCoords] = useState<Coords | null>(null);
  const [addressNotFound, setAddressNotFound] = useState(false);

  const handleAddressSearch = () => {
    if (!addressInput.trim()) return;
    const coords = locate(addressInput);
    setUserCoords(coords);
    setAddressNotFound(coords === null);
  };

  const clearAddressSearch = () => {
    setAddressInput("");
    setUserCoords(null);
    setAddressNotFound(false);
  };

  const activeFiltersCount = [
    selectedArr !== "Tous",
    selectedPrice !== null,
    selectedType !== null,
    minRating > 0,
    userCoords !== null,
    showFavoritesOnly,
  ].filter(Boolean).length;

  const filteredBars = useMemo(
    () =>
      filterBars(bars, {
        query: searchQuery,
        arrondissement: selectedArr,
        priceLevel: selectedPrice,
        type: selectedType,
        minRating,
        onlyIds: showFavoritesOnly ? favorites : null,
        center: userCoords,
        radiusKm: radius,
        sortBy,
      }),
    [bars, searchQuery, selectedArr, selectedPrice, selectedType, minRating, userCoords, radius, sortBy, showFavoritesOnly, favorites]
  );

  const getDistance = (bar: Bar) => (userCoords ? haversine(userCoords, bar) : null);

  const handleAddReview = (barId: number, review: Review) => {
    setBars((prev) => prev.map((b) => (b.id === barId ? addReview(b, review) : b)));
    setReviewBar((prev) => (prev && prev.id === barId ? addReview(prev, review) : prev));
  };

  const handleMapSelectBar = useCallback((bar: Bar) => {
    setReviewBar(bar);
  }, []);

  const typeOptions = [
    { value: "bar-dansant", label: "Bars Dansants", icon: Music },
    { value: "club", label: "Clubs", icon: PartyPopper },
    { value: "lounge", label: "Lounges", icon: GlassWater },
    { value: "bar", label: "Bars", icon: Wine },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-slate-950">
      {/* Demo notice */}
      <p className="bg-purple-900/40 px-4 py-2 text-center text-xs text-purple-100">
        Démo : notes et avis fictifs, photos d'illustration. Prix et horaires relevés début 2026, à vérifier auprès des établissements.
      </p>

      {/* Header */}
      <header className="bg-black/30 backdrop-blur-xl border-b border-white/10 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/30">
                <Wine size={20} className="text-white" />
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-purple-300 to-pink-300 bg-clip-text text-transparent">
                  Paris by Night
                </h1>
                <p className="text-xs text-white/40">Guide des bars dansants parisiens</p>
              </div>
            </div>

            <div className="flex-1 flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  placeholder="Rechercher un bar, quartier, musique..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/10 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400/50 text-sm text-white placeholder-white/40"
                />
              </div>

              {/* View mode toggle */}
              <div className="flex bg-white/10 rounded-xl border border-white/10 overflow-hidden">
                <button
                  aria-label="Vue grille"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={`p-2.5 transition-all ${viewMode === "grid" ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white" : "text-white/50 hover:text-white/80"}`}
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  aria-label="Vue carte"
                  aria-pressed={viewMode === "map"}
                  onClick={() => setViewMode("map")}
                  className={`p-2.5 transition-all ${viewMode === "map" ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white" : "text-white/50 hover:text-white/80"}`}
                >
                  <MapIcon size={16} />
                </button>
              </div>

              {/* Favorites toggle */}
              <button
                aria-label="Favoris"
                aria-pressed={showFavoritesOnly}
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                className={`relative flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm transition-all ${
                  showFavoritesOnly
                    ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/30"
                    : "bg-white/10 text-white/70 hover:bg-white/15 border border-white/10"
                }`}
              >
                <Heart size={14} className={showFavoritesOnly ? "fill-current" : ""} />
                <span className="hidden sm:inline">Favoris</span>
                {favorites.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-pink-500 rounded-full text-xs text-white flex items-center justify-center">
                    {favorites.length}
                  </span>
                )}
              </button>

              {/* Filters */}
              <button
                aria-label="Filtres"
                aria-expanded={showFilters}
                onClick={() => setShowFilters(!showFilters)}
                className={`relative flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-all ${
                  showFilters
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30"
                    : "bg-white/10 text-white/70 hover:bg-white/15 border border-white/10"
                }`}
              >
                <SlidersHorizontal size={16} />
                <span className="hidden sm:inline">Filtres</span>
                {activeFiltersCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-pink-500 rounded-full text-xs text-white flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-black/20 backdrop-blur-xl border-b border-white/10 overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-4 py-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Arrondissement */}
              <div>
                <label className="text-xs text-white/50 mb-1.5 flex items-center gap-1">
                  <MapPin size={12} /> Arrondissement
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {arrondissements.map((arr) => (
                    <button
                      key={arr}
                      onClick={() => setSelectedArr(arr)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition-all ${
                        selectedArr === arr
                          ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md"
                          : "bg-white/10 text-white/60 hover:bg-white/15"
                      }`}
                    >
                      {arr}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price */}
              <div>
                <label className="text-xs text-white/50 mb-1.5 flex items-center gap-1">
                  <Euro size={12} /> Budget
                </label>
                <div className="flex gap-1.5">
                  {[
                    { value: null, label: "Tous" },
                    { value: 1, label: "€ Pas cher" },
                    { value: 2, label: "€€ Modéré" },
                    { value: 3, label: "€€€ Premium" },
                  ].map((opt) => (
                    <button
                      key={String(opt.value)}
                      onClick={() => setSelectedPrice(opt.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition-all ${
                        selectedPrice === opt.value
                          ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-md"
                          : "bg-white/10 text-white/60 hover:bg-white/15"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Type */}
              <div>
                <label className="text-xs text-white/50 mb-1.5 flex items-center gap-1">
                  <Sparkles size={12} /> Type
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedType(null)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs transition-all ${
                      !selectedType
                        ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md"
                        : "bg-white/10 text-white/60 hover:bg-white/15"
                    }`}
                  >
                    Tous
                  </button>
                  {typeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSelectedType(opt.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1 ${
                        selectedType === opt.value
                          ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md"
                          : "bg-white/10 text-white/60 hover:bg-white/15"
                      }`}
                    >
                      <opt.icon size={12} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rating */}
              <div>
                <label className="text-xs text-white/50 mb-1.5 flex items-center gap-1">
                  <Star size={12} /> Note minimum
                </label>
                <div className="flex gap-1.5">
                  {[0, 4, 4.5, 4.8].map((r) => (
                    <button
                      key={r}
                      onClick={() => setMinRating(r)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs transition-all ${
                        minRating === r
                          ? "bg-gradient-to-r from-amber-400 to-orange-400 text-white shadow-md"
                          : "bg-white/10 text-white/60 hover:bg-white/15"
                      }`}
                    >
                      {r === 0 ? "Toutes" : `${r}+ ★`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Address search */}
      <div className="max-w-7xl mx-auto px-4 mt-5">
        <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label htmlFor="address" className="text-xs text-white/50 mb-1 flex items-center gap-1">
                <Navigation size={12} /> Recherche par quartier / adresse
              </label>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  id="address"
                  type="text"
                  placeholder="Châtelet, Montmartre, Bastille, Oberkampf, Pigalle..."
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddressSearch()}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/10 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400/50 text-sm text-white placeholder-white/30"
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor="radius" className="text-xs text-white/50 mb-1 block">Rayon : {radius} km</label>
              <input
                id="radius"
                type="range"
                min={0.5}
                max={10}
                step={0.5}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-full accent-purple-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAddressSearch}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl text-sm hover:shadow-lg hover:shadow-purple-500/30 transition-all whitespace-nowrap"
              >
                Rechercher
              </button>
              {userCoords && (
                <button
                  aria-label="Effacer la recherche par quartier"
                  onClick={clearAddressSearch}
                  className="px-3 py-2.5 bg-white/10 text-white/60 rounded-xl text-sm hover:bg-white/15 transition-all border border-white/10"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
          {addressNotFound && (
            <p role="alert" className="mt-2 text-xs text-amber-300">
              Quartier non reconnu. Essayez par exemple Châtelet, Bastille ou Pigalle.
            </p>
          )}
          {userCoords && (
            <div className="mt-2 text-xs text-purple-300 flex items-center gap-1">
              <MapPin size={12} />
              {filteredBars.length} bar{filteredBars.length > 1 ? "s" : ""} dans un rayon de {radius} km
            </div>
          )}
        </div>
      </div>

      {/* Sort + results count + compare bar */}
      <div className="max-w-7xl mx-auto px-4 mt-5 mb-3 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="text-sm text-white/40">
              {filteredBars.length} {filteredBars.length > 1 ? "établissements trouvés" : "établissement trouvé"}
            </p>
            {showFavoritesOnly && (
              <span className="text-xs text-pink-300 flex items-center gap-1">
                <Heart size={11} className="fill-current" /> Favoris uniquement
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Sort buttons */}
            <div className="flex items-center gap-0.5 bg-white/5 rounded-xl border border-white/10 p-1">
              {(Object.entries(sortLabels) as [SortOption, { label: string; icon: typeof TrendingUp }][]).map(([key, { label }]) => (
                <button
                  key={key}
                  onClick={() => setSortBy(key)}
                  className={`px-2 py-1.5 rounded-lg text-xs transition-all whitespace-nowrap ${
                    sortBy === key
                      ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md"
                      : "text-white/50 hover:text-white/80 hover:bg-white/10"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeFiltersCount > 0 && (
              <button
                onClick={() => {
                  setSelectedArr("Tous");
                  setSelectedPrice(null);
                  setSelectedType(null);
                  setMinRating(0);
                  clearAddressSearch();
                  setSearchQuery("");
                  setSortBy("default");
                  setShowFavoritesOnly(false);
                }}
                className="text-xs text-purple-300 hover:text-purple-200 transition-colors px-2 py-1"
              >
                Tout réinitialiser
              </button>
            )}
          </div>
        </div>

        {/* Compare floating bar */}
        <AnimatePresence>
          {compareIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-gradient-to-r from-purple-900/60 to-pink-900/60 backdrop-blur-xl rounded-2xl border border-purple-400/30 p-3"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <GitCompareArrows size={16} className="text-purple-300" />
                    <span className="text-sm text-white/80">Comparateur ({compareIds.length}/3)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {compareBars.map((bar) => (
                      <div key={bar.id} className="flex items-center gap-1.5 bg-white/10 rounded-full pl-1 pr-2 py-1">
                        <img src={bar.image} alt={bar.name} className="w-6 h-6 rounded-full object-cover" />
                        <span className="text-xs text-white/80 max-w-[80px] truncate">{bar.name}</span>
                        <button
                          aria-label={`Retirer ${bar.name} du comparateur`}
                          onClick={() => removeFromCompare(bar.id)}
                          className="w-4 h-4 rounded-full bg-white/20 text-white/60 flex items-center justify-center hover:bg-red-500/50 hover:text-white transition-colors"
                        >
                          <X size={8} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCompareIds([])}
                    className="flex items-center gap-1 px-3 py-1.5 text-white/50 text-xs hover:text-white/80 transition-colors"
                  >
                    <Trash2 size={12} />
                    Vider
                  </button>
                  <button
                    onClick={() => setShowComparator(true)}
                    disabled={compareIds.length < 2}
                    className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl text-sm hover:shadow-lg hover:shadow-purple-500/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <GitCompareArrows size={14} />
                    Comparer
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 pb-12">
        {/* Map view */}
        {viewMode === "map" && (
          <div className="mb-6">
            <Suspense fallback={<div className="h-[450px] rounded-2xl bg-white/5" />}>
              <BarMap
                bars={filteredBars}
                onSelectBar={handleMapSelectBar}
                userCoords={userCoords}
                radius={radius}
              />
            </Suspense>
          </div>
        )}

        {/* Grid view */}
        {filteredBars.length > 0 ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBars.map((bar) => (
                <BarCard
                  key={bar.id}
                  bar={bar}
                  onShowReviews={setReviewBar}
                  distance={getDistance(bar)}
                  isFavorite={favorites.includes(bar.id)}
                  onToggleFavorite={toggleFavorite}
                  isInCompare={compareIds.includes(bar.id)}
                  onToggleCompare={toggleCompare}
                  compareCount={compareIds.length}
                />
              ))}
            </div>
          ) : (
            /* Compact list below map */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredBars.map((bar) => (
                <button
                  key={bar.id}
                  onClick={() => setReviewBar(bar)}
                  className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl p-3 text-left hover:bg-white/10 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      <img src={bar.image} alt={bar.name} className="w-12 h-12 rounded-lg object-cover" />
                      {favorites.includes(bar.id) && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-pink-500 rounded-full flex items-center justify-center">
                          <Heart size={8} className="text-white fill-current" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-white text-sm truncate">{bar.name}</p>
                      <p className="text-white/40 text-xs truncate">{bar.quartier}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-amber-400 text-xs">★ {formatRating(bar.rating)}</span>
                        {bar.pintePrixHH !== "N/D" && (
                          <span className="text-green-400 text-xs">🍺 {bar.pintePrixHH}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
              {showFavoritesOnly ? (
                <Heart size={32} className="text-white/20" />
              ) : (
                <Search size={32} className="text-white/20" />
              )}
            </div>
            <h2 className="text-white/40">
              {showFavoritesOnly ? "Aucun favori" : "Aucun résultat"}
            </h2>
            <p className="text-sm text-white/30 mt-1">
              {showFavoritesOnly
                ? "Cliquez sur le coeur d'un bar pour l'ajouter à vos favoris"
                : "Essayez de modifier vos filtres ou d'augmenter le rayon"}
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-black/30 border-t border-white/10 py-6 text-center">
        <p className="text-sm text-white/30">
          Paris by Night — Guide des bars dansants parisiens &bull; Photos : Unsplash
        </p>
      </footer>

      {/* Review Modal */}
      <AnimatePresence>
        {reviewBar && (
          <ReviewModal
            bar={reviewBar}
            onClose={() => setReviewBar(null)}
            onAddReview={handleAddReview}
          />
        )}
      </AnimatePresence>

      {/* Comparator Modal */}
      <AnimatePresence>
        {showComparator && compareBars.length >= 2 && (
          <BarComparator
            bars={compareBars}
            onClose={() => setShowComparator(false)}
            onRemoveBar={(id) => {
              removeFromCompare(id);
              if (compareIds.length <= 2) setShowComparator(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
