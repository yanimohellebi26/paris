import { useSyncExternalStore } from "react";
import { usePage } from "./contexte";

interface Invite extends Event {
  prompt: () => Promise<unknown>;
}
let invite: Invite | null = null;
const abonnes = new Set<() => void>();
const dire = (i: Invite | null) => {
  invite = i;
  abonnes.forEach((f) => f());
};
// The browser says once, early, that the site can be installed: it is kept for the button at the foot of the page.
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  dire(e as Invite);
});
window.addEventListener("appinstalled", () => dire(null));

/** Only there when the browser can really install. */
export function Installer() {
  const { t } = usePage();
  const pret = useSyncExternalStore((f) => {
    abonnes.add(f);
    return () => abonnes.delete(f);
  }, () => invite);
  if (!pret) return null;
  return <button type="button" className="lien" onClick={() => void pret.prompt().finally(() => dire(null))}>{t.installer}</button>;
}
