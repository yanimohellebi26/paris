import { X, MapPin, Clock, Music, Sparkles, Beer, Users, Star, Euro, Calendar, ExternalLink } from "lucide-react";
import { motion } from "motion/react";
import type { Bar } from "./data";
import { StarRating } from "./star-rating";

interface BarComparatorProps {
  bars: Bar[];
  onClose: () => void;
  onRemoveBar: (id: number) => void;
}

function getBestValue(bars: Bar[], getValue: (b: Bar) => number, lowerIsBetter = false): number[] {
  const values = bars.map(getValue);
  const best = lowerIsBetter ? Math.min(...values.filter(v => v > 0)) : Math.max(...values);
  return bars.map((_, i) => (values[i] === best && values[i] > 0 ? 1 : 0));
}

export function BarComparator({ bars, onClose, onRemoveBar }: BarComparatorProps) {
  const bestPrice = getBestValue(bars, (b) => b.prixMinHH || 999, true);
  const bestRating = getBestValue(bars, (b) => b.rating);
  const bestReviews = getBestValue(bars, (b) => b.totalRatings);

  const typeLabels: Record<string, { label: string; color: string }> = {
    "bar-dansant": { label: "Bar Dansant", color: "bg-fuchsia-500/20 text-fuchsia-300" },
    club: { label: "Club", color: "bg-purple-500/20 text-purple-300" },
    lounge: { label: "Lounge", color: "bg-amber-500/20 text-amber-300" },
    bar: { label: "Bar", color: "bg-cyan-500/20 text-cyan-300" },
  };

  const rows: {
    label: string;
    icon: typeof Star;
    render: (bar: Bar, idx: number) => React.ReactNode;
  }[] = [
    {
      label: "Note",
      icon: Star,
      render: (bar, idx) => (
        <div className={`flex flex-col items-center gap-1 ${bestRating[idx] ? "ring-2 ring-amber-400/50 rounded-xl p-2 bg-amber-400/5" : "p-2"}`}>
          <StarRating rating={bar.rating} size={14} />
          <span className="text-white text-sm">{bar.ratingOutOf}</span>
          <span className="text-white/40 text-xs">{bar.totalRatings} avis</span>
          {bestRating[idx] ? <span className="text-amber-400 text-xs mt-0.5">🏆 Meilleure note</span> : null}
        </div>
      ),
    },
    {
      label: "Prix HH",
      icon: Euro,
      render: (bar, idx) => (
        <div className={`flex flex-col items-center gap-1 ${bestPrice[idx] ? "ring-2 ring-green-400/50 rounded-xl p-2 bg-green-400/5" : "p-2"}`}>
          <span className="text-green-400 text-sm">{bar.pintePrixHH}</span>
          <span className="text-white/40 text-xs">Normal: {bar.pintePrixNormal}</span>
          {bar.cocktailPrix !== "N/D" && <span className="text-white/40 text-xs">Cocktail: {bar.cocktailPrix}</span>}
          {bestPrice[idx] ? <span className="text-green-400 text-xs mt-0.5">💰 Moins cher</span> : null}
        </div>
      ),
    },
    {
      label: "Happy Hour",
      icon: Clock,
      render: (bar) => (
        <div className="text-center p-2">
          <span className="text-purple-300 text-sm">{bar.happyHour}</span>
        </div>
      ),
    },
    {
      label: "Capacité",
      icon: Users,
      render: (bar) => (
        <div className="text-center p-2">
          <span className="text-white/80 text-sm">{bar.capacite}</span>
        </div>
      ),
    },
    {
      label: "Horaires",
      icon: Clock,
      render: (bar) => (
        <div className="text-center p-2">
          <span className={`text-sm ${bar.horaires.includes("Fermé") ? "text-red-400" : "text-white/80"}`}>{bar.horaires}</span>
        </div>
      ),
    },
    {
      label: "Musique",
      icon: Music,
      render: (bar) => (
        <div className="flex flex-wrap gap-1 justify-center p-2">
          {bar.musique.map((m) => (
            <span key={m} className="px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded-full text-xs">{m}</span>
          ))}
        </div>
      ),
    },
    {
      label: "Points forts",
      icon: Sparkles,
      render: (bar) => (
        <div className="flex flex-wrap gap-1 justify-center p-2">
          {bar.extras.slice(0, 4).map((e) => (
            <span key={e} className="px-2 py-0.5 bg-amber-500/15 text-amber-300 rounded-full text-xs">{e}</span>
          ))}
          {bar.extras.length > 4 && <span className="text-white/30 text-xs">+{bar.extras.length - 4}</span>}
        </div>
      ),
    },
    {
      label: "Programmation",
      icon: Calendar,
      render: (bar) => (
        <div className="flex flex-col gap-0.5 items-center p-2">
          {bar.programmation?.map((p) => (
            <span key={p} className="text-xs text-cyan-300">{p}</span>
          )) || <span className="text-white/30 text-xs">—</span>}
        </div>
      ),
    },
    {
      label: "Formules groupe",
      icon: Users,
      render: (bar) => (
        <div className="flex flex-col gap-1 items-center p-2">
          {bar.formulesGroupe && bar.formulesGroupe.length > 0 ? (
            bar.formulesGroupe.map((f) => (
              <div key={f.nom} className="text-center">
                <span className="text-xs text-pink-300">{f.nom}: {f.prix}</span>
                <p className="text-xs text-white/30 line-clamp-2">{f.details}</p>
              </div>
            ))
          ) : (
            <span className="text-white/30 text-xs">—</span>
          )}
        </div>
      ),
    },
    {
      label: "Plateformes",
      icon: ExternalLink,
      render: (bar) => (
        <div className="flex flex-wrap gap-1 justify-center p-2">
          {bar.plateformes?.map((p) => (
            <span key={p} className="px-2 py-0.5 bg-blue-500/15 text-blue-300 rounded-full text-xs">{p}</span>
          )) || <span className="text-white/30 text-xs">—</span>}
        </div>
      ),
    },
    {
      label: "Entrée",
      icon: Euro,
      render: (bar) => (
        <div className="text-center p-2">
          <span className={`text-sm ${bar.entree === "Gratuit" ? "text-green-400" : "text-white/80"}`}>{bar.entree}</span>
        </div>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-gradient-to-b from-slate-900 to-slate-950 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div>
            <h2 className="text-white flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm">VS</span>
              Comparateur
            </h2>
            <p className="text-white/40 text-xs mt-0.5">{bars.length} bar{bars.length > 1 ? "s" : ""} sélectionné{bars.length > 1 ? "s" : ""}</p>
          </div>
          <button onClick={onClose} className="bg-white/10 rounded-full p-2 text-white/60 hover:bg-white/20 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Comparator table */}
        <div className="overflow-auto max-h-[calc(90vh-5rem)]">
          <table className="w-full border-collapse">
            {/* Bar headers */}
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-slate-900 p-3 min-w-[120px]" />
                {bars.map((bar) => {
                  const typeInfo = typeLabels[bar.type];
                  return (
                    <th key={bar.id} className="p-3 min-w-[200px] max-w-[260px]">
                      <div className="relative">
                        <button
                          onClick={() => onRemoveBar(bar.id)}
                          className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500/80 text-white flex items-center justify-center hover:bg-red-500 transition-colors z-10"
                        >
                          <X size={10} />
                        </button>
                        <div className="bg-white/5 rounded-xl overflow-hidden border border-white/10">
                          <img src={bar.image} alt={bar.name} className="w-full h-28 object-cover" />
                          <div className="p-3 text-center">
                            <p className="text-white text-sm">{bar.name}</p>
                            <div className="flex items-center justify-center gap-1.5 mt-1">
                              <span className={`px-2 py-0.5 rounded-full text-xs ${typeInfo.color}`}>{typeInfo.label}</span>
                              <span className="text-white/40 text-xs">{bar.arrondissement}</span>
                            </div>
                            <div className="flex items-center justify-center gap-1 mt-1 text-white/50 text-xs">
                              <MapPin size={10} /> {bar.quartier}
                            </div>
                          </div>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr key={row.label} className={rowIdx % 2 === 0 ? "bg-white/[0.02]" : ""}>
                  <td className="sticky left-0 z-10 bg-slate-900/95 backdrop-blur-sm p-3 border-r border-white/5">
                    <div className="flex items-center gap-2 text-white/50">
                      <row.icon size={13} />
                      <span className="text-xs whitespace-nowrap">{row.label}</span>
                    </div>
                  </td>
                  {bars.map((bar, barIdx) => (
                    <td key={bar.id} className="p-2 text-center border-l border-white/5">
                      {row.render(bar, barIdx)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
