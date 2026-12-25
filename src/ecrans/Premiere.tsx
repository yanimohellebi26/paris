import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { GUIDES } from "../lib/guides";
import { dateCourte, heure } from "../lib/langue";
import { ZONES } from "../lib/lieux";
import { prixMin } from "../lib/releve";
import { dernieresHeures, nuitDeFete, useTransports } from "../lib/rentrer";
import { lien, suivre } from "./adresse";
import { usePage } from "./contexte";
import { Feuille } from "./Entete";

const VERIFIE = "2026-12-25";
const URGENCES = "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954";
const PRIX = "https://www.service-public.gouv.fr/particuliers/actualites/A15845";
const euros = (n: number, langue: "fr" | "en") => (langue === "fr" ? `${n.toFixed(2).replace(".", ",").replace(",00", "")} €` : `€${n.toFixed(2).replace(".00", "")}`);

const TEXTES = {
  en: {
    titre: "First night in Paris",
    chapo: "What to know before you go out: when the metro stops, what a bar must tell you about its prices, and which number to call.",
    rentrer: "Getting home",
    metro: (s: string, w: string) => `The last trains leave most stations around ${s} from Sunday to Thursday, and around ${w} on Friday and Saturday nights.`,
    metroNote: "The hour depends on the station and on the direction. Each place's page gives those of the nearest station.",
    fete: "Tonight is not an ordinary night: timetables change on holidays and at the end of December. Check before you count on the last metro.",
    bus: "After that, night buses run until the metro opens again. They are called Noctilien, and their numbers start with N. Most lines pass through these places:",
    lignes: (n: number) => `${n} night lines`,
    releve: (du: string, au: string) => `Timetable of Île-de-France Mobilités, downloaded on ${du}, valid until ${au}.`,
    ratp: "Check on ratp.fr",
    danger: "If you feel unsafe on public transport, call 3117 or text 31177.",
    payer: "Paying",
    regles: [
      "Prices must be displayed outside. Look at the board by the door before you sit down.",
      "Service is included in the price you see. A tip is up to you.",
      "Drinking water is free if you ask for it: “une carafe d'eau, s'il vous plaît”.",
      "No alcohol is sold to anyone under 18, and staff ask for proof of age: carry an ID.",
    ],
    prix: (pinte: string, hh: string, n: number) => `In early 2026, in the ${n} bars whose prices we noted, a 50 cl pint started at ${pinte}, and at ${hh} during happy hour. Nobody has checked since: read the board on the spot.`,
    voirPrix: "See the prices, bar by bar",
    urgences: "Emergency numbers",
    urgencesDit: "They are free, day and night.",
    numeros: [
      ["112", "Any emergency, anywhere in Europe"],
      ["17", "Police"],
      ["15", "Medical emergency (Samu)"],
      ["18", "Fire and rescue"],
      ["114", "By text, app or video, if you are deaf, hard of hearing or cannot speak"],
    ],
    choisir: "Choosing an area",
    choisirDit: "Each page counts the places, names the streets and gives the last metros.",
    sources: "Sources, read on",
    srcUrgences: "Emergency numbers, service-public.gouv.fr",
    srcPrix: "Rules on prices in bars and restaurants, service-public.gouv.fr",
  },
  fr: {
    titre: "Première soirée à Paris",
    chapo: "Ce qu'il faut savoir avant de sortir : quand le métro s'arrête, ce qu'un bar doit dire de ses prix et quel numéro appeler.",
    rentrer: "Rentrer",
    metro: (s: string, w: string) => `Les derniers trains quittent la plupart des stations vers ${s} du dimanche au jeudi, et vers ${w} les nuits de vendredi et de samedi.`,
    metroNote: "L'heure dépend de la station et de la direction. La page de chaque lieu donne celles de la station la plus proche.",
    fete: "Cette nuit n'est pas ordinaire : les horaires changent les jours fériés et fin décembre. Vérifiez avant de compter sur le dernier métro.",
    bus: "Ensuite, des bus de nuit roulent jusqu'à la reprise du métro. Ils s'appellent Noctilien et leur numéro commence par N. La plupart des lignes passent par ces endroits :",
    lignes: (n: number) => `${n} lignes de nuit`,
    releve: (du: string, au: string) => `Horaires d'Île-de-France Mobilités, relevés le ${du}, valables jusqu'au ${au}.`,
    ratp: "Vérifier sur ratp.fr",
    danger: "Si vous vous sentez en danger dans les transports, appelez le 3117 ou écrivez au 31177.",
    payer: "Payer",
    regles: [
      "Les prix doivent être affichés à l'extérieur. Regardez l'ardoise près de la porte avant de vous asseoir.",
      "Le service est compris dans le prix affiché. Le pourboire est libre.",
      "L'eau potable est gratuite si vous la demandez : une carafe d'eau suffit.",
      "L'alcool est interdit à la vente aux moins de 18 ans et on vous demandera une preuve de votre âge : gardez une pièce d'identité.",
    ],
    prix: (pinte: string, hh: string, n: number) => `Début 2026, dans les ${n} bars dont nous avons noté les prix, la pinte de 50 cl commençait à ${pinte}, et à ${hh} en happy hour. Personne ne les a revérifiés : lisez l'ardoise sur place.`,
    voirPrix: "Voir les prix, bar par bar",
    urgences: "Numéros d'urgence",
    urgencesDit: "Ils sont gratuits, jour et nuit.",
    numeros: [
      ["112", "Toute urgence, partout en Europe"],
      ["17", "Police"],
      ["15", "Urgence médicale (Samu)"],
      ["18", "Pompiers"],
      ["114", "Par SMS, application ou visio, si vous êtes sourd, malentendant ou ne pouvez pas parler"],
    ],
    choisir: "Choisir un quartier",
    choisirDit: "Chaque page compte les adresses, nomme les rues et donne les derniers métros.",
    sources: "Sources, lues le",
    srcUrgences: "Numéros d'urgence, service-public.gouv.fr",
    srcPrix: "Règles sur les prix dans les bars et restaurants, service-public.gouv.fr",
  },
};

/** "around 1 am": the quarter of an hour below. */
const vers = (m: number) => Math.floor(m / 15) * 15;
const milieu = ([a, b]: [number, number]) => vers((a + b) / 2);

export default function Premiere() {
  const { t, langue, donnees, moment } = usePage();
  const d = TEXTES[langue];
  const transports = useTransports();
  const noeuds = transports && [...transports.noctilien.reduce((m, n) => m.set(n.nom, new Set([...(m.get(n.nom) ?? []), ...n.lignes])), new Map<string, Set<string>>())]
    .map(([nom, l]) => ({ nom, n: l.size })).sort((a, b) => b.n - a.n).slice(0, 5);
  const releves = donnees.lieux.filter((l) => l.releve);
  const prix = (c: "pinte" | "pinteHH") => releves.flatMap((l) => prixMin(l.releve, c) ?? []);
  const externe = (href: string, texte: ReactNode) => <a href={href} target="_blank" rel="noreferrer">{texte}</a>;
  return (
    <Feuille titre={d.titre} chapo={d.chapo}>
      <div className="colonnes">
        <section className="retour-nuit">
          <h2>{d.rentrer}</h2>
          {nuitDeFete(moment.jour) && <p className="alerte">{d.fete}</p>}
          {transports && noeuds && (
            <>
              <p>{d.metro(heure(milieu(dernieresHeures(transports, "semaine")), langue), heure(milieu(dernieresHeures(transports, "samedi")), langue))}</p>
              <p className="note">{d.metroNote}</p>
              <p>{d.bus}</p>
              <ul className="noeuds">{noeuds.map((n) => <li key={n.nom}><strong>{n.nom}</strong> <span>{d.lignes(n.n)}</span></li>)}</ul>
              <p className="note">{d.releve(dateCourte(transports.releve, langue), dateCourte(transports.valable.au, langue))} {externe(transports.verifier, d.ratp)}</p>
            </>
          )}
          <p>{d.danger}</p>
        </section>
        <section>
          <h2>{d.urgences}</h2>
          <p className="note">{d.urgencesDit}</p>
          <ul className="etapes numeros">
            {d.numeros.map(([n, dit]) => <li key={n}><a href={`${n === "114" ? "sms" : "tel"}:${n}`}><strong>{n}</strong><span>{dit}</span></a></li>)}
          </ul>
        </section>
      </div>
      <div className="colonnes">
        <section>
          <h2>{d.payer}</h2>
          <ul className="regles">{d.regles.map((r) => <li key={r}>{r}</li>)}</ul>
          <p>{d.prix(euros(Math.min(...prix("pinte")), langue), euros(Math.min(...prix("pinteHH")), langue), releves.filter((l) => prixMin(l.releve, "pinte") ?? prixMin(l.releve, "pinteHH")).length)}</p>
          <p><a className="lien" href={lien("prix", langue)} onClick={suivre}>{d.voirPrix}</a></p>
        </section>
        <section>
          <h2>{d.choisir}</h2>
          <p className="note">{d.choisirDit}</p>
          <ul className="chemins seuls">
            {ZONES.filter((z) => GUIDES[z.id]).map((z) => <li key={z.id}><a href={lien("quartier", langue, {}, z.id)} onClick={suivre}><strong>{z.nom}</strong><ArrowRight aria-hidden="true" /></a></li>)}
          </ul>
        </section>
      </div>
      <p className="note">{d.sources} {dateCourte(VERIFIE, langue)}{t.dp} {externe(URGENCES, d.srcUrgences)}. {externe(PRIX, d.srcPrix)}.</p>
    </Feuille>
  );
}
