import { useState } from "react";
import { RELEVE, typeLabels } from "./data";
import type { Bar } from "./data";
import { insecable } from "../../lib/affiche";
import type { Note } from "../../lib/store";
import { Affiche } from "./affiche";
import { Fenetre } from "./fenetre";

interface FicheProps {
  bar: Bar;
  notes: Note[];
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  onAddNote: (note: Note) => void;
  onDeleteNote: (id: number) => void;
  onClose: () => void;
}

export function Fiche({ bar, notes, isFavorite, onToggleFavorite, onAddNote, onDeleteNote, onClose }: FicheProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const faits: [string, string | null][] = [
    ["Adresse", bar.address ? `${bar.address}, ${bar.arrondissement}` : `${bar.quartier}, adresse exacte non relevée`],
    ["Happy hour", bar.happyHour],
    ["Pinte en happy hour", bar.pinteHH],
    ["Pinte ensuite", bar.pinte],
    ["Cocktail", bar.cocktail],
    ["Horaires", bar.horaires],
    ["Entrée", bar.entree],
    ["Capacité", bar.capacite],
    ["Musique", bar.musique.join(", ") || null],
    ["Soirées", bar.soirees.join(". ") || null],
    ["Sur place", bar.surPlace.join(". ") || null],
  ];
  const connus = faits.filter(([, valeur]) => valeur !== null);
  const inconnus = faits.filter(([, valeur]) => valeur === null).map(([nom]) => nom.toLocaleLowerCase("fr"));

  return (
    <Fenetre titre={bar.name} onClose={onClose}>
      <div className="fiche">
        <div className="fiche-affiche">
          <Affiche bar={bar} />
        </div>
        <div className="fiche-texte">
          <h2>{bar.name}</h2>
          <p className="fiche-genre">
            {typeLabels[bar.type]}, {bar.quartier}
          </p>
          <p>{bar.description}</p>
          <button className="bouton" aria-pressed={isFavorite} onClick={() => onToggleFavorite(bar.id)}>
            {isFavorite ? "Retirer des favoris" : "Garder en favori"}
          </button>

          <dl className="faits">
            {connus.map(([nom, valeur]) => (
              <div key={nom}>
                <dt>{nom}</dt>
                <dd>{valeur}</dd>
              </div>
            ))}
          </dl>
          {bar.formulesGroupe && (
            <>
              <h3>Formules de groupe</h3>
              <dl className="faits">
                {bar.formulesGroupe.map((f) => (
                  <div key={f.nom}>
                    <dt>
                      {f.nom}, {insecable(f.prix)}
                    </dt>
                    <dd>{f.details}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <p className="releve">
            Relevé de {RELEVE}, à vérifier auprès du bar.
            {inconnus.length > 0 && ` Non relevé : ${inconnus.join(", ")}.`}
          </p>

          <h3>Vos notes</h3>
          <p className="discret">Gardées dans ce navigateur. Personne d'autre ne les voit.</p>
          {notes.length > 0 && (
            <ul className="notes">
              {notes.map((note) => (
                <li key={note.id}>
                  <p>
                    <strong>{note.rating} sur 5</strong>, le {new Date(note.date).toLocaleDateString("fr-FR")}
                  </p>
                  <p>{note.comment}</p>
                  <button className="lien" onClick={() => onDeleteNote(note.id)}>
                    Supprimer cette note
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="note-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!rating || !comment.trim()) return;
              onAddNote({
                id: Date.now(),
                barId: bar.id,
                rating,
                comment: comment.trim(),
                date: new Date().toISOString(), // full instant: the UTC day alone is wrong after midnight in Paris
              });
              setRating(0);
              setComment("");
            }}
          >
            <fieldset>
              <legend>Votre note sur 5</legend>
              <div className="note-choix">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n}>
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                    <span>{n}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label htmlFor="comment">Ce que vous voulez retenir</label>
            <textarea id="comment" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
            <button type="submit" className="bouton" disabled={!rating || !comment.trim()}>
              Garder cette note
            </button>
          </form>
        </div>
      </div>
    </Fenetre>
  );
}
