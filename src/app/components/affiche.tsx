import { useEffect, useRef } from "react";
import type { Bar } from "./data";
import { imprimer, policesAffiche } from "../../lib/affiche";

/** A bar's poster, flat. Decorative: every caller prints the same facts as text. */
export function Affiche({ bar }: { bar: Bar }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let annule = false;
    const tirer = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (annule || !w || !h) return;
      const d = Math.max(window.devicePixelRatio || 1, 2);
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.scale(d, d);
      imprimer(ctx, bar, { x: 0, y: 0, w, h });
    };
    Promise.all(policesAffiche.map((f) => document.fonts?.load(f, "Éà9€"))).then(tirer, tirer);
    const observateur = new ResizeObserver(tirer);
    observateur.observe(canvas);
    return () => {
      annule = true;
      observateur.disconnect();
    };
  }, [bar]);

  return <canvas ref={ref} className="affiche" aria-hidden="true" />;
}
