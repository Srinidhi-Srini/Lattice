import type { GraphicGlyph as Glyph } from "@/lib/types";

export function GraphicGlyph({ kind }: { kind: Glyph }) {
  return <span className="graphic-glyph" data-glyph={kind} aria-hidden="true"><i /><i /><i /></span>;
}
