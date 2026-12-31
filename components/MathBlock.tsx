"use client";

import { BlockMath } from "react-katex";
import { validMath } from "@/lib/math";

export function MathBlock({ latex, active }: { latex: string; active: boolean }) {
  if (!validMath(latex)) return null;

  return (
    <div className="math-block" role="group" aria-label="Equation" tabIndex={active ? 0 : undefined}
      onKeyDown={(event) => {
        const box = event.currentTarget;
        if (box.scrollWidth > box.clientWidth && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          event.stopPropagation();
        }
      }}>
      <BlockMath math={latex} renderError={() => null} />
    </div>
  );
}
