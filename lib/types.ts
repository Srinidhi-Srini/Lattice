export const demoFields = ["Physics", "Math", "Astronomy", "MatSci"] as const;
export const fields = [...demoFields, "Computer Science", "Economics", "Electrical Engineering", "Quantitative Biology", "Quantitative Finance", "Statistics"] as const;

export type Field = (typeof fields)[number];
export type Filter = Field | "All";
export type SourceScope = "demo-full-text" | "demo-abstract" | "html" | "pdf" | "abstract";
export type EvidenceKind = "finding" | "method" | "assumption" | "theorem" | "evidence" | "limit" | "proposal";
export type SlideRole = "finding" | "context" | "method" | "reasoning" | "evidence" | "limits";

export type SourceRef = {
  id: string;
  label: string;
  url?: string;
};

export type Measurement = {
  label: string;
  value: number;
  unit: string;
  context: string;
  uncertainty?: number;
  uncertaintyLabel?: string;
  sampleSize?: number;
  baseline?: boolean;
};

export type Evidence = {
  id: string;
  kind: EvidenceKind;
  claim: string;
  sourceRefId: string;
  measurement?: Measurement;
};

export type GraphicGlyph = "orbit" | "wave" | "lattice" | "interval" | "nodes" | "measure" | "layers" | "signal";
export type CoverArt = {
  motif: GraphicGlyph;
  demo?: "astronomy" | "mathematics" | "materials" | "physics";
  image?: string;
};
export type VisualItem = { title: string; detail?: string; emphasis?: boolean; glyph?: GraphicGlyph };
export type Scene = "quantum-chain" | "transit" | "transit-weights" | "transit-method" | "transit-limits" | "perovskite";
export type Visual =
  | { kind: "sequence" | "comparison"; items: readonly VisualItem[] }
  | { kind: "branch"; center: VisualItem; direction: "in" | "out"; items: readonly VisualItem[] }
  | { kind: "schematic"; scene: Scene }
  | { kind: "number-line"; start: number; end: number; intervals: readonly { start: number; end: number; label: string }[] }
  | { kind: "chart"; evidenceIds: readonly string[] }
  | { kind: "figure"; sourceRefId: string; imageUrl: string; alt: string; credit: string; notes?: readonly { x: number; y: number; text: string }[] };

export type ExplanationBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "equation"; latex: string; evidenceId?: string };

export type Slide = {
  role: SlideRole;
  heading: string;
  caption: string;
  description: string;
  evidenceIds: readonly string[];
  visual: Visual;
  art?: CoverArt;
  explanation?: readonly ExplanationBlock[];
  latex?: string;
};

export type VisualSummary = {
  formatVersion: 1 | 2 | 3;
  centralEvidenceId?: string;
  paperVersion: string;
  sourceScope: SourceScope;
  sourceRefs: readonly SourceRef[];
  evidence: readonly Evidence[];
  slides: readonly Slide[];
};

type PaperBase = {
  id: string;
  field: Field;
  category: string;
  title: string;
  authors: readonly string[];
  date: string;
  readMinutes: number;
};

export type DemoPaper = PaperBase & {
  id: `demo-${string}`;
  summary: VisualSummary;
};

export type ArchivePaper = PaperBase & {
  categories: readonly string[];
  abstract: string;
  summary: VisualSummary | null;
  arxivUrl: string;
};

export type Paper = DemoPaper | ArchivePaper;

export function isArchivePaper(paper: Paper): paper is ArchivePaper {
  return "arxivUrl" in paper;
}
