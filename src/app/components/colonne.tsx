import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Bar } from "./data";
import type { Groupe } from "../../lib/bars";
import { bandeauRelache, imprimer, policesAffiche, poser, vieuxPapiers } from "../../lib/affiche";
import type { Pose } from "../../lib/affiche";

export interface ColonneHandle {
  /** Turns the column to a face; 1.5 is halfway between the second and the third. */
  viser: (position: number) => void;
}

interface ColonneProps {
  groupes: Groupe[];
  /** Text on the frieze. */
  frise: string;
  /** Lets a finger turn the column directly (small screens). */
  libre: boolean;
  onFace: (index: number) => void;
  onAller: (index: number) => void;
  onOuvrir: (bar: Bar) => void;
  face: number;
}

/** Width of a face, in radii. Two neighbours stay visible, foreshortened, on each side. */
const FACE = 1.62;

export const Colonne = forwardRef<ColonneHandle, ColonneProps>(function Colonne(
  { groupes, frise, libre, onFace, onAller, onOuvrir, face },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const etat = useRef({ actuel: 0, cible: 0, raf: 0, dessiner: () => {}, poses: [] as Pose[], rayon: 1 });
  const rappel = useRef({ onFace, face: 0 });
  rappel.current.onFace = onFace;

  const viser = (position: number) => {
    const e = etat.current;
    const max = Math.max(groupes.length - 1, 0);
    const calme = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    e.cible = Math.min(Math.max(position, 0), max);
    if (calme) {
      e.cible = Math.round(e.cible);
      e.actuel = e.cible;
    }
    if (e.raf) return;
    const pas = () => {
      const ecart = e.cible - e.actuel;
      e.actuel = Math.abs(ecart) < 0.002 ? e.cible : e.actuel + ecart * 0.16;
      e.dessiner();
      const index = Math.round(e.actuel);
      if (index !== rappel.current.face) {
        rappel.current.face = index;
        rappel.current.onFace(index);
      }
      e.raf = e.actuel === e.cible ? 0 : requestAnimationFrame(pas);
    };
    e.raf = requestAnimationFrame(pas);
  };
  useImperativeHandle(ref, () => ({ viser }));

  useEffect(() => {
    const canvas = canvasRef.current;
    const e = etat.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const texture = document.createElement("canvas");
    let annule = false;

    const coller = () => {
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (annule || !w || !h) return;
      const d = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2);
      const rayon = w / 2;
      const largeurFace = rayon * FACE;
      const bord = (Math.PI / 2) * rayon;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      texture.width = Math.round((Math.max(groupes.length, 1) * largeurFace + bord * 2) * d);
      texture.height = canvas.height;
      const t = texture.getContext("2d");
      if (!t) return;
      t.scale(d, d);
      vieuxPapiers(t, texture.width / d, h, largeurFace);
      e.poses = poser(groupes, largeurFace, h, bord);
      e.rayon = rayon;
      e.poses.forEach((pose, i) => {
        t.save();
        t.translate(pose.x + pose.w / 2, pose.y + pose.h / 2);
        t.rotate((((i * 7) % 5) - 2) * 0.004);
        t.translate(-pose.x - pose.w / 2, -pose.y - pose.h / 2);
        // The edge of the sheet, seen against the one below.
        t.fillStyle = "rgba(15, 28, 22, 0.35)";
        t.fillRect(pose.x + 1.5, pose.y + 2, pose.w, pose.h);
        imprimer(t, pose.bar, pose);
        t.restore();
      });

      if (groupes.length === 0) bandeauRelache(t, bord + largeurFace / 2, largeurFace, h);

      e.dessiner = () => {
        const centre = bord + (e.actuel + 0.5) * largeurFace;
        const R = canvas.width / 2;
        for (let x = 0; x < canvas.width; x++) {
          const a = Math.asin(Math.max(-1, (x - R) / R));
          const b = Math.asin(Math.min(1, (x + 1 - R) / R));
          const u = (centre + a * rayon) * d;
          ctx.drawImage(texture, u, 0, Math.max((b - a) * R, 0.5), canvas.height, x, 0, 1, canvas.height);
          // Light falls off towards the edges of the cylinder.
          ctx.fillStyle = `rgba(13, 26, 20, ${(0.72 * (1 - Math.cos((a + b) / 2)) ** 1.15).toFixed(3)})`;
          ctx.fillRect(x, 0, 1, canvas.height);
        }
      };
      e.dessiner();
    };

    e.actuel = Math.min(e.actuel, Math.max(groupes.length - 1, 0));
    e.cible = Math.min(e.cible, Math.max(groupes.length - 1, 0));
    coller();
    Promise.all(policesAffiche.map((f) => document.fonts?.load(f, "Éà9€"))).then(coller, coller);
    const observateur = new ResizeObserver(coller);
    observateur.observe(canvas);
    return () => {
      annule = true;
      observateur.disconnect();
      cancelAnimationFrame(e.raf);
      e.raf = 0;
    };
  }, [groupes]);

  const viseSous = (clientX: number, clientY: number): Bar | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const boite = canvas.getBoundingClientRect();
    const { rayon, actuel, poses } = etat.current;
    const angle = Math.asin(Math.min(1, Math.max(-1, (clientX - boite.left - rayon) / rayon)));
    const u = (Math.PI / 2) * rayon + (actuel + 0.5) * rayon * FACE + angle * rayon;
    const v = clientY - boite.top;
    const dessus = poses.filter((p) => u >= p.x && u <= p.x + p.w && v >= p.y && v <= p.y + p.h);
    return dessus[dessus.length - 1]?.bar ?? null;
  };

  const doigt = useRef<{ x: number; depart: number; bouge: boolean } | null>(null);

  return (
    <div className="colonne">
      <Chapeau />
      <div className="colonne-frise">
        <button aria-label="Quartier précédent" disabled={face <= 0} onClick={() => onAller(face - 1)}>
          <ChevronLeft size={22} />
        </button>
        <span aria-live="polite">{frise}</span>
        <button
          aria-label="Quartier suivant"
          disabled={face >= groupes.length - 1}
          onClick={() => onAller(face + 1)}
        >
          <ChevronRight size={22} />
        </button>
      </div>
      {/* The list next to the column says the same thing in text. */}
      <canvas
        ref={canvasRef}
        className="colonne-fut"
        aria-hidden="true"
        onPointerDown={(e) => {
          doigt.current = { x: e.clientX, depart: etat.current.actuel, bouge: false };
        }}
        onPointerMove={(e) => {
          const d = doigt.current;
          if (!d) {
            e.currentTarget.style.cursor = viseSous(e.clientX, e.clientY) ? "pointer" : "";
            return;
          }
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 6) d.bouge = true;
          if (libre && d.bouge) viser(d.depart - dx / (etat.current.rayon * FACE));
        }}
        onPointerUp={(e) => {
          const d = doigt.current;
          doigt.current = null;
          if (!d) return;
          if (!d.bouge) {
            const bar = viseSous(e.clientX, e.clientY);
            if (bar) onOuvrir(bar);
          } else if (libre) {
            // A short flick is enough to reach the next face.
            const dx = e.clientX - d.x;
            viser(Math.abs(dx) > 30 ? Math.round(d.depart) - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / (etat.current.rayon * FACE))) : Math.round(d.depart));
          }
        }}
        onPointerCancel={() => {
          if (doigt.current && libre) viser(Math.round(etat.current.actuel));
          doigt.current = null;
        }}
        onPointerLeave={() => {
          doigt.current = null;
        }}
      />
      <Socle />
    </div>
  );
});

const FONTE = "#1f3b2f";
const CLAIR = "#33594a";
const OMBRE = "#152a21";

/** Cast-iron cap: finial, scaled dome, crest and cornice. */
function Chapeau() {
  const centre = 230;
  // Scales of the dome, row by row, narrower towards the rim as on a round surface.
  const dome = (t: number) => 14 + 146 * Math.sin((t * Math.PI) / 2) ** 0.9;
  const rangs = [0.3, 0.45, 0.6, 0.76, 0.92];
  const crete = Array.from({ length: 17 }, (_, i) => -80 + i * 10).map((deg) => {
    const a = (deg * Math.PI) / 180;
    return { x: centre + 184 * Math.sin(a), l: Math.max(16 * Math.cos(a), 3) };
  });
  return (
    <svg className="colonne-chapeau" viewBox="0 0 460 196" aria-hidden="true">
      <path d="M230 0c3 12 9 17 9 25 0 5-4 8-9 8s-9-3-9-8c0-8 6-13 9-25Z" fill={FONTE} />
      <path d="M224 32h12l3 8h-18z" fill={CLAIR} />
      <path d="M216 40h28v5h-28z" fill={FONTE} />
      <path d="M218 45h24c4 18 22 26 52 36 46 15 88 34 98 66H68c10-32 52-51 98-66 30-10 48-18 52-36Z" fill={FONTE} />
      {rangs.map((t, r) => {
        const y = 52 + t * 88;
        const demi = dome(t) * (0.35 + 0.65 * t);
        const n = 7 + r * 2;
        return Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) / n - 0.5) * Math.PI;
          const x = centre + demi * Math.sin(a);
          const l = ((demi * Math.PI) / n / 2) * Math.cos(a) + 1;
          return (
            <path
              key={`${r}-${i}`}
              d={`M${x - l} ${y - 9}q0 13 ${l} 13t${l} -13`}
              fill="none"
              stroke={CLAIR}
              strokeWidth="1.6"
            />
          );
        });
      })}
      {crete.map(({ x, l }) => (
        <path key={x} d={`M${x - l} 157v-9q0 -11 ${l} -18q${l} 7 ${l} 18v9z`} fill={CLAIR} stroke={OMBRE} strokeWidth="1.2" />
      ))}
      <path d="M34 157h392v9H34z" fill={OMBRE} />
      <path d="M20 166h420v12H20z" fill={FONTE} />
      <path d="M20 166h420v3H20z" fill={CLAIR} />
      <path d="M28 178h404l-8 10H36z" fill={OMBRE} />
      <path d="M36 188h388v8H36z" fill={FONTE} />
    </svg>
  );
}

function Socle() {
  return (
    <svg className="colonne-socle" viewBox="0 0 460 62" aria-hidden="true">
      <path d="M34 0h392v6H34z" fill={CLAIR} />
      <path d="M36 6h388v30H36z" fill={FONTE} />
      {[-60, -36, -12, 12, 36, 60].map((deg) => {
        const a = (deg * Math.PI) / 180;
        const l = 34 * Math.cos(a);
        return (
          <path key={deg} d={`M${230 + 190 * Math.sin(a) - l} 12h${2 * l}v18h-${2 * l}z`} fill="none" stroke={CLAIR} strokeWidth="1.5" />
        );
      })}
      <path d="M28 36h404v8H28z" fill={CLAIR} />
      <path d="M20 44h420v18H20z" fill={OMBRE} />
    </svg>
  );
}
