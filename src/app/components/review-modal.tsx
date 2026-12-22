import { X, User, MapPin, Clock, Music, Sparkles, Beer } from "lucide-react";
import { useState } from "react";
import type { Bar, Review } from "./data";
import { StarRating } from "./star-rating";
import { formatRating } from "../../lib/bars";

interface ReviewModalProps {
  bar: Bar;
  onClose: () => void;
  onAddReview: (barId: number, review: Review) => void;
}

export function ReviewModal({ bar, onClose, onAddReview }: ReviewModalProps) {
  const [showAddReview, setShowAddReview] = useState(false);
  const [newRating, setNewRating] = useState(0);
  const [newAuthor, setNewAuthor] = useState("");
  const [newComment, setNewComment] = useState("");

  const handleSubmit = () => {
    if (newRating === 0 || !newAuthor.trim() || !newComment.trim()) return;
    const review: Review = {
      id: Date.now(),
      author: newAuthor,
      rating: newRating,
      comment: newComment,
      date: new Date().toISOString().split("T")[0],
    };
    onAddReview(bar.id, review);
    setShowAddReview(false);
    setNewRating(0);
    setNewAuthor("");
    setNewComment("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={bar.name}
        className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header image */}
        <div className="relative h-48 overflow-hidden">
          <img src={bar.image} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <h2 className="text-white">{bar.name}</h2>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <div className="flex items-center gap-1">
                <StarRating rating={bar.rating} size={14} />
                <span className="text-white/90 text-sm">{formatRating(bar.rating)}</span>
              </div>
              <span className="text-white/70 text-sm">({bar.totalRatings} avis)</span>
              <span className="text-white/60 text-xs px-2 py-0.5 bg-white/20 rounded-full">{bar.arrondissement} arr.</span>
            </div>
          </div>
          <button
            aria-label="Fermer"
            onClick={onClose}
            className="absolute top-3 right-3 bg-white/20 backdrop-blur-sm rounded-full p-1.5 text-white hover:bg-white/40 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-12rem)]">
          {/* Bar info section */}
          <div className="p-5 border-b border-gray-100">
            <p className="text-sm text-gray-600 mb-4">{bar.description}</p>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-gray-500 mb-1">
                  <MapPin size={13} />
                  <span className="text-xs">Adresse</span>
                </div>
                <p className="text-sm text-gray-800">{bar.address}</p>
                <p className="text-xs text-gray-500">{bar.quartier}</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-gray-500 mb-1">
                  <Clock size={13} />
                  <span className="text-xs">Horaires</span>
                </div>
                <p className="text-sm text-gray-800">{bar.horaires}</p>
              </div>

              <div className="bg-green-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-green-600 mb-1">
                  <Beer size={13} />
                  <span className="text-xs">Prix</span>
                </div>
                <p className="text-sm text-green-800">Pinte HH: {bar.pintePrixHH}</p>
                <p className="text-xs text-green-600">Standard: {bar.pintePrixNormal}</p>
                {bar.cocktailPrix !== "N/D" && (
                  <p className="text-xs text-green-600">Cocktail: {bar.cocktailPrix}</p>
                )}
              </div>

              <div className="bg-purple-50 rounded-xl p-3">
                <div className="flex items-center gap-1.5 text-purple-600 mb-1">
                  <Clock size={13} />
                  <span className="text-xs">Happy Hour</span>
                </div>
                <p className="text-sm text-purple-800">{bar.happyHour}</p>
                {bar.capacite !== "N/D" && (
                  <p className="text-xs text-purple-600">Capacité: {bar.capacite}</p>
                )}
              </div>
            </div>

            {/* Music & extras */}
            <div className="mt-3">
              <div className="flex items-center gap-1.5 text-gray-500 mb-1.5">
                <Music size={13} />
                <span className="text-xs">Musique</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bar.musique.map((m) => (
                  <span key={m} className="px-2.5 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center gap-1.5 text-gray-500 mb-1.5">
                <Sparkles size={13} />
                <span className="text-xs">Points forts</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bar.extras.map((e) => (
                  <span key={e} className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full text-xs">
                    {e}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Reviews section */}
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3>Avis (exemples fictifs)</h3>
              <button
                onClick={() => setShowAddReview(!showAddReview)}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-full text-sm hover:shadow-lg transition-all"
              >
                {showAddReview ? "Annuler" : "Donner un avis"}
              </button>
            </div>

            {/* Add review form */}
            {showAddReview && (
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-4 mb-4 border border-purple-100">
                <div className="mb-3">
                  <label htmlFor="review-author" className="text-sm text-gray-600 mb-1 block">Votre nom</label>
                  <input
                    id="review-author"
                    type="text"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    placeholder="Ex: Camille S."
                    className="w-full px-3 py-2 bg-white rounded-lg border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 text-sm"
                  />
                </div>
                <div className="mb-3">
                  <p className="text-sm text-gray-600 mb-1">Votre note</p>
                  <StarRating rating={newRating} size={24} interactive onRate={setNewRating} />
                </div>
                <div className="mb-3">
                  <label htmlFor="review-comment" className="text-sm text-gray-600 mb-1 block">Votre avis</label>
                  <textarea
                    id="review-comment"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Partagez votre expérience..."
                    rows={3}
                    className="w-full px-3 py-2 bg-white rounded-lg border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 text-sm resize-none"
                  />
                </div>
                <button
                  onClick={handleSubmit}
                  disabled={!newRating || !newAuthor.trim() || !newComment.trim()}
                  className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-sm hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Publier mon avis
                </button>
                <p className="mt-2 text-xs text-gray-500">Démo : l'avis n'est envoyé nulle part et disparaît au rechargement.</p>
              </div>
            )}

            {/* Reviews list */}
            <div className="space-y-3">
              {bar.reviews.map((review) => (
                <div key={review.id} className="bg-gray-50 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-400 to-pink-400 flex items-center justify-center">
                        <User size={14} className="text-white" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-900">{review.author}</p>
                        <p className="text-xs text-gray-400">{new Date(review.date).toLocaleDateString("fr-FR")}</p>
                      </div>
                    </div>
                    <StarRating rating={review.rating} size={12} />
                  </div>
                  <p className="text-sm text-gray-600">{review.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
