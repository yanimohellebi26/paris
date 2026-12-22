import { Star } from "lucide-react";

interface StarRatingProps {
  rating: number;
  size?: number;
  interactive?: boolean;
  onRate?: (rating: number) => void;
}

const stars = [1, 2, 3, 4, 5];

function starClass(star: number, rating: number) {
  if (star <= Math.floor(rating)) return "fill-amber-400 text-amber-400";
  if (star === Math.ceil(rating) && rating % 1 >= 0.3) return "fill-amber-400/50 text-amber-400";
  return "fill-gray-200 text-gray-300";
}

export function StarRating({ rating, size = 16, interactive = false, onRate }: StarRatingProps) {
  if (!interactive) {
    return (
      <div className="flex items-center gap-0.5" role="img" aria-label={`Note : ${rating.toFixed(1)} sur 5`}>
        {stars.map((star) => (
          <Star key={star} size={size} className={starClass(star, rating)} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-0.5" role="group" aria-label="Votre note">
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} sur 5`}
          aria-pressed={star === rating}
          onClick={() => onRate?.(star)}
          className="cursor-pointer hover:scale-125 transition-transform p-0 border-0 bg-transparent"
        >
          <Star size={size} className={`${starClass(star, rating)} transition-colors`} />
        </button>
      ))}
    </div>
  );
}
