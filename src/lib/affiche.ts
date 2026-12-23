import type { Bar, Papier } from "../app/components/data";
import type { Groupe } from "./bars";

/** One paper, one ink: these posters go through the press once. */
export const papiers: Record<Papier, { fond: string; encre: string }> = {
  jaune: { fond: "#dfbd62", encre: "#1a2621" },
  bleu: { fond: "#3f6382", encre: "#f3f4f0" },
  rouge: { fond: "#984c44", encre: "#f6f3ee" },
  blanc: { fond: "#eef0eb", encre: "#8a3a33" },
};

const GOTHIQUE = '"League Gothic"';
const EGYPTIENNE = "Bevan";
const LABEUR = '"Libre Franklin Variable"';

export const policesAffiche = [`40px ${GOTHIQUE}`, `40px ${EGYPTIENNE}`, `600 16px ${LABEUR}`];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Ligne {
  texte: string;
  font: (size: number) => string;
  size: number;
  largeur: number;
  haut: number;
}

function mesurer(ctx: CanvasRenderingContext2D, texte: string, famille: string, maxW: number, maxH: number): Ligne {
  const font = (size: number) => `${size}px ${famille}`;
  ctx.font = font(100);
  const m = ctx.measureText(texte);
  const encre = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const size = Math.min((maxW / encre) * 100, (maxH / m.actualBoundingBoxAscent) * 100);
  return { texte, font, size, largeur: (encre * size) / 100, haut: (m.actualBoundingBoxAscent * size) / 100 };
}

/** Picks the wood type that fills the line best: tall gothic or wide slab. */
function composer(ctx: CanvasRenderingContext2D, texte: string, maxW: number, maxH: number): Ligne {
  const a = mesurer(ctx, texte, GOTHIQUE, maxW, maxH);
  const b = mesurer(ctx, texte, EGYPTIENNE, maxW, maxH);
  return a.largeur * a.haut >= b.largeur * b.haut ? a : b;
}

function couper(ctx: CanvasRenderingContext2D, texte: string, maxW: number): string[] {
  const lignes: string[] = [];
  for (const mot of texte.split(" ")) {
    const derniere = lignes[lignes.length - 1];
    if (derniere !== undefined && ctx.measureText(`${derniere} ${mot}`).width <= maxW) {
      lignes[lignes.length - 1] = `${derniere} ${mot}`;
    } else {
      lignes.push(mot);
    }
  }
  return lignes;
}

/** Keeps an amount and its currency on the same line. */
export const insecable = (texte: string) => texte.replace(/(\d) €/g, "$1\u00a0€");

// "9b" is a name, not a word to set in capitals.
const capitales = (texte: string) => (/\d/.test(texte) ? texte : texte.toLocaleUpperCase("fr"));

/** Prints one bar's poster in the given rectangle. */
export function imprimer(ctx: CanvasRenderingContext2D, bar: Bar, { x, y, w, h }: Rect) {
  const { papier, nom, gros, sous } = bar.affiche;
  const { fond, encre } = papiers[papier];
  ctx.save();
  ctx.fillStyle = fond;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = encre;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const marge = w * 0.07;
  const utile = w - marge * 2;
  const ecart = Math.min(h * 0.028, w * 0.05);

  // Small print first, from the bottom up: what is left goes to the wood type.
  const corps = Math.max(Math.min(w * 0.072, h * 0.05), 8);
  ctx.font = `600 ${corps}px ${LABEUR}`;
  const petites = [...couper(ctx, insecable(sous), utile), ...couper(ctx, bar.address ?? bar.quartier, utile)];
  const interligne = corps * 1.22;
  const bas = y + h - marge * 0.8;
  petites.forEach((ligne, i) => {
    ctx.fillText(ligne, x + marge, bas - (petites.length - 1 - i) * interligne);
  });

  const reste = bas - petites.length * interligne - ecart - (y + marge);
  const lignes = nom.map(capitales);
  // Articles are set small, as on the real thing.
  const poids = [...lignes.map((l) => (l.length <= 2 ? 0.4 : 1)), 0.95];
  const total = poids.reduce((s, p) => s + p, 0);
  const place = reste - ecart * lignes.length;
  const composees = [...lignes, gros].map((texte, i) => composer(ctx, texte, utile, (place * poids[i]) / total));
  const occupe = composees.reduce((s, l) => s + l.haut, 0);
  const blanc = (reste - occupe) / composees.length;

  let curseur = y + marge;
  for (const l of composees) {
    curseur += l.haut;
    ctx.font = l.font(l.size);
    const m = ctx.measureText(l.texte);
    ctx.fillText(l.texte, x + marge + (utile - l.largeur) / 2 + m.actualBoundingBoxLeft, curseur);
    curseur += blanc;
  }
  ctx.restore();
}

export interface Pose extends Rect {
  bar: Bar;
}

/**
 * Where each poster is pasted on its face, in fractions of the face.
 * Sheets overlap by less than their margin: no line of text gets covered.
 */
const plans: Rect[][] = [
  [{ x: 0.06, y: 0.05, w: 0.86, h: 0.88 }],
  [
    { x: 0.45, y: 0.13, w: 0.52, h: 0.83 },
    { x: 0.02, y: 0.03, w: 0.445, h: 0.72 },
  ],
  [
    { x: 0.5, y: 0.02, w: 0.47, h: 0.485 },
    { x: 0.495, y: 0.502, w: 0.485, h: 0.468 },
    { x: 0.02, y: 0.06, w: 0.49, h: 0.84 },
  ],
];

export function poser(groupes: Groupe[], face: number, hauteur: number, debut: number): Pose[] {
  return groupes.flatMap((g, i) => {
    const plan = plans[Math.min(g.bars.length, 3) - 1];
    // The first bar of a face gets the last sheet pasted, the one on top.
    return [...g.bars].slice(0, 3).reverse().map((bar, k) => ({
      bar,
      x: debut + (i + plan[k].x) * face,
      y: plan[k].y * hauteur,
      w: plan[k].w * face,
      h: plan[k].h * hauteur,
    }));
  });
}

/** The strip pasted across the column when no bar is left. */
export function bandeauRelache(ctx: CanvasRenderingContext2D, centre: number, face: number, hauteur: number) {
  const w = face * 0.96;
  const h = Math.min(hauteur * 0.3, w * 0.42);
  const y = (hauteur - h) / 2;
  const { fond, encre } = papiers.blanc;
  ctx.save();
  ctx.translate(centre, hauteur / 2);
  ctx.rotate(-0.05);
  ctx.translate(-centre, -hauteur / 2);
  ctx.fillStyle = "rgba(15, 28, 22, 0.35)";
  ctx.fillRect(centre - w / 2 + 1.5, y + 2, w, h);
  ctx.fillStyle = fond;
  ctx.fillRect(centre - w / 2, y, w, h);
  const l = mesurer(ctx, "Relâche", EGYPTIENNE, w * 0.82, h * 0.6);
  ctx.fillStyle = encre;
  ctx.font = l.font(l.size);
  ctx.textAlign = "center";
  ctx.fillText("Relâche", centre, y + h / 2 + l.haut / 2);
  ctx.restore();
}

/** Last season's sheets, still showing between the new ones. */
export function vieuxPapiers(ctx: CanvasRenderingContext2D, largeur: number, hauteur: number, face: number) {
  const teintes = ["#b9beb4", "#b5a882", "#9ba7aa", "#c9ccc4", "#a88f88"];
  // Bare zinc under everything: a gap would let the previous frame show through.
  ctx.fillStyle = "#c1c6be";
  ctx.fillRect(0, 0, largeur, hauteur);
  const pas = face * 0.37;
  for (let i = 0; i * pas < largeur; i++) {
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = teintes[(i * 3 + j * 2) % teintes.length];
      const dy = ((i * 37 + j * 11) % 17) / 17;
      ctx.fillRect(i * pas - face * 0.04, (j * 0.34 - 0.05 + dy * 0.06) * hauteur, pas * 1.12, hauteur * 0.33);
    }
  }
}
