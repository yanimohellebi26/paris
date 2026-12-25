import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { suivre } from "./adresse";
import { usePage } from "./contexte";
import { useCopie } from "./Partager";

const TEXTES = {
  fr: { envoyer: "Envoyer", copier: "Copier", copie: "Copié", sms: "SMS", voir: "Voir ce que vos amis verront" },
  en: { envoyer: "Send", copier: "Copy", copie: "Copied", sms: "Text message", voir: "See what your friends will see" },
};

/** A message ready to go, through whatever the visitor uses. Nothing leaves without them. */
export function Envoyer({ texte, adresse }: { texte: string; adresse?: string }) {
  const { langue } = usePage();
  const d = TEXTES[langue];
  const [copie, copier] = useCopie();
  const url = adresse && new URL(adresse, window.location.origin).href;
  const tout = [texte, url].filter(Boolean).join(" ");
  const e = encodeURIComponent(tout);
  return (
    <div className="envoi">
      <p className="message-pret">{texte}{url && <> <span className="url">{url}</span></>}</p>
      <div className="actions">
        {"share" in navigator && <button type="button" className="plein" onClick={() => void navigator.share({ text: tout }).catch(() => {})}><Share2 aria-hidden="true" /> {d.envoyer}</button>}
        <button type="button" className={"share" in navigator ? "creux" : "plein"} onClick={() => void copier(tout)}>{copie ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} <span aria-live="polite">{copie ? d.copie : d.copier}</span></button>
        <a className="creux" href={`https://wa.me/?text=${e}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <a className="creux" href={`sms:?&body=${e}`}><MessageCircle aria-hidden="true" /> {d.sms}</a>
      </div>
      {adresse && <p><a className="lien" href={adresse} onClick={suivre}>{d.voir}</a></p>}
    </div>
  );
}
