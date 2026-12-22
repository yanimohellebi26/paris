import { MapPin, MessageCircle, Clock, Music, Sparkles, Heart, GitCompareArrows, Check } from "lucide-react";
import { motion } from "motion/react";
import type { Bar } from "./data";
import { StarRating } from "./star-rating";
import { formatRating } from "../../lib/bars";

interface BarCardProps {
  bar: Bar;
  onShowReviews: (bar: Bar) => void;
  distance?: number | null;
  isFavorite?: boolean;
  onToggleFavorite?: (id: number) => void;
  isInCompare?: boolean;
  onToggleCompare?: (id: number) => void;
  compareCount?: number;
}

const typeLabels: Record<string, { label: string; color: string }> = {
  "bar-dansant": { label: "Bar Dansant", color: "from-fuchsia-500 to-pink-500" },
  club: { label: "Club", color: "from-purple-600 to-indigo-500" },
  lounge: { label: "Lounge", color: "from-amber-500 to-orange-500" },
  bar: { label: "Bar", color: "from-cyan-500 to-blue-500" },
};

export function BarCard({ bar, onShowReviews, distance, isFavorite, onToggleFavorite, isInCompare, onToggleCompare, compareCount = 0 }: BarCardProps) {
  const typeInfo = typeLabels[bar.type];
  const isClosed = bar.horaires.includes("Fermé");
  const canAddToCompare = (compareCount < 3) || isInCompare;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={`group bg-white rounded-2xl shadow-md hover:shadow-2xl transition-all duration-300 overflow-hidden border ${isInCompare ? "border-purple-400 ring-2 ring-purple-400/30" : "border-gray-100"} ${isClosed ? "opacity-75" : ""}`}
    >
      {/* Image */}
      <div className="relative h-52 overflow-hidden">
        <img
          src={bar.image}
          alt=""
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

        {/* Type badge */}
        <div className={`absolute top-3 left-3 px-3 py-1 rounded-full bg-gradient-to-r ${typeInfo.color} text-white text-xs backdrop-blur-sm`}>
          {typeInfo.label}
        </div>

        {/* Top right actions */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {/* Favorite button */}
          {onToggleFavorite && (
            <button
              aria-label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
              aria-pressed={isFavorite}
              onClick={(e) => { e.stopPropagation(); onToggleFavorite(bar.id); }}
              className={`w-8 h-8 rounded-full backdrop-blur-sm flex items-center justify-center transition-all ${
                isFavorite
                  ? "bg-pink-500/90 text-white scale-110"
                  : "bg-white/80 text-gray-400 hover:text-pink-500 hover:bg-white"
              }`}
            >
              <Heart size={14} className={isFavorite ? "fill-current" : ""} />
            </button>
          )}

          {/* Compare button */}
          {onToggleCompare && (
            <button
              onClick={(e) => { e.stopPropagation(); if (canAddToCompare) onToggleCompare(bar.id); }}
              className={`w-8 h-8 rounded-full backdrop-blur-sm flex items-center justify-center transition-all ${
                isInCompare
                  ? "bg-purple-500/90 text-white scale-110"
                  : canAddToCompare
                  ? "bg-white/80 text-gray-400 hover:text-purple-500 hover:bg-white"
                  : "bg-white/40 text-gray-300 cursor-not-allowed"
              }`}
              title={isInCompare ? "Retirer du comparateur" : compareCount >= 3 ? "Maximum 3 bars" : "Ajouter au comparateur"}
            >
              {isInCompare ? <Check size={14} /> : <GitCompareArrows size={14} />}
            </button>
          )}

          {/* Price badge */}
          <div className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center">
            <span className="text-xs text-green-700">{bar.priceLevel === 1 ? "€" : bar.priceLevel === 2 ? "€€" : "€€€"}</span>
          </div>
        </div>

        {/* Arrondissement badge */}
        <div className="absolute top-3 left-[calc(50%-1rem)] px-2 py-1 rounded-full bg-white/90 backdrop-blur-sm text-xs text-gray-700">
          {bar.arrondissement} arr.
        </div>

        {/* Rating overlay */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1.5">
          <StarRating rating={bar.rating} size={13} />
          <span className="text-white text-sm">{formatRating(bar.rating)}</span>
        </div>

        {/* Closed badge */}
        {isClosed && (
          <div className="absolute bottom-3 right-3 bg-red-500/90 backdrop-blur-sm rounded-full px-2.5 py-1 text-xs text-white">
            Fermé temporairement
          </div>
        )}

        {distance !== null && distance !== undefined && !isClosed && (
          <div className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm rounded-full px-2.5 py-1 text-xs text-gray-700 flex items-center gap-1">
            <MapPin size={11} />
            {distance.toFixed(1)} km
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="mb-1 text-gray-900 truncate">{bar.name}</h3>
          {isFavorite && (
            <span className="shrink-0 text-xs text-pink-500 flex items-center gap-0.5">
              <Heart size={10} className="fill-current" /> Favori
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-gray-500 mb-1">
          <MapPin size={13} />
          <span className="text-xs truncate">{bar.address} — {bar.quartier}</span>
        </div>

        <p className="text-sm text-gray-500 mb-3 line-clamp-2">{bar.description}</p>

        {/* Price info */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {bar.pintePrixHH !== "N/D" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-xs">
              🍺 HH: {bar.pintePrixHH}
            </span>
          )}
          {bar.happyHour !== "N/D" && bar.happyHour !== "Variable" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full text-xs">
              <Clock size={10} /> {bar.happyHour}
            </span>
          )}
        </div>

        {/* Music tags */}
        <div className="flex flex-wrap gap-1 mb-3">
          {bar.musique.slice(0, 3).map((m) => (
            <span key={m} className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">
              <Music size={9} /> {m}
            </span>
          ))}
          {bar.musique.length > 3 && (
            <span className="px-2 py-0.5 bg-gray-100 text-gray-400 rounded-full text-xs">
              +{bar.musique.length - 3}
            </span>
          )}
        </div>

        {/* Extras highlight */}
        {bar.extras.length > 0 && (
          <div className="flex items-center gap-1 mb-3 text-xs text-amber-600">
            <Sparkles size={11} />
            <span className="truncate">{bar.extras[0]}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-xs text-gray-400">{bar.totalRatings} avis</span>
          <button
            onClick={() => onShowReviews(bar)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-full text-sm hover:shadow-lg hover:scale-105 transition-all"
          >
            <MessageCircle size={13} />
            Voir les avis
          </button>
        </div>
      </div>
    </motion.div>
  );
}
