import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { usePage } from "./contexte";

/** Copies, and says so for a moment. Returns false when the browser refuses. */
export function useCopie(): [copie: boolean, copier: (texte: string) => Promise<boolean>] {
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    if (!copie) return;
    const id = setTimeout(() => setCopie(false), 2500);
    return () => clearTimeout(id);
  }, [copie]);
  const copier = async (texte: string) => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      return true;
    } catch {
      return false;
    }
  };
  return [copie, copier];
}

/** The phone's own sharing sheet where there is one, the clipboard elsewhere. */
export function Partager({ titre, adresse, classe = "creux" }: { titre: string; adresse?: string; classe?: string }) {
  const { t } = usePage();
  const [copie, copier] = useCopie();
  const partager = async () => {
    const url = new URL(adresse ?? window.location.href, window.location.origin).href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      // Closing the sheet is not an error.
      await navigator.share({ title: titre, url }).catch(() => {});
    } else if (!(await copier(url))) window.prompt(t.partager, url);
  };
  return (
    <button type="button" className={classe} onClick={() => void partager()}>
      {copie ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />} <span aria-live="polite">{copie ? t.lienCopie : t.partager}</span>
    </button>
  );
}
