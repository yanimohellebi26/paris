import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

interface FenetreProps {
  titre: string;
  large?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Modal sheet: focus goes in, stays in, and comes back where it was. */
export function Fenetre({ titre, large, onClose, children }: FenetreProps) {
  const ref = useRef<HTMLDivElement>(null);
  const fermer = useRef(onClose);
  fermer.current = onClose;

  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const debordement = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer.current();
      if (e.key !== "Tab" || !ref.current) return;
      const cibles = ref.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input, select, textarea");
      const premier = cibles[0];
      const dernier = cibles[cibles.length - 1];
      const actif = document.activeElement;
      if (e.shiftKey && (actif === premier || actif === ref.current)) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && actif === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("keydown", touche);
      document.documentElement.style.overflow = debordement;
      avant?.focus?.();
    };
  }, []);

  return (
    <div className="voile" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        tabIndex={-1}
        className={large ? "fenetre fenetre-large" : "fenetre"}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="fenetre-fermer" aria-label="Fermer" onClick={onClose}>
          <X size={22} />
        </button>
        {children}
      </div>
    </div>
  );
}
