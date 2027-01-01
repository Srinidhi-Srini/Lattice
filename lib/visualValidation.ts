import Ajv from "ajv";
import schema from "../shared/visual-summary.schema.json";
import { validMath } from "./math";
import type { VisualSummary } from "./types";

const validateShape = new Ajv().compile<VisualSummary>(schema);

function arxivReference(value: string, version: string, asset = false, abstractOnly = false): boolean {
  try {
    const url = new URL(value);
    if (url.origin !== "https://arxiv.org" || url.username || url.password || url.search) return false;
    const path = url.pathname;
    if (asset) return path.startsWith(`/html/${version}/`) && /\.(?:png|jpe?g|webp|gif)$/i.test(path);
    if (abstractOnly) return path === `/abs/${version}`;
    return [`/abs/${version}`, `/pdf/${version}`, `/html/${version}`, `/html/${version}/`].includes(path);
  } catch {
    return false;
  }
}

export function isVisualSummary(value: unknown, paperVersion: string, demo = false): value is VisualSummary {
  if (!validateShape(value) || value.paperVersion !== paperVersion || value.sourceScope.startsWith("demo-") !== demo) return false;
  const { sourceRefs, evidence, slides, sourceScope } = value;
  const ids = new Set(sourceRefs.map((source) => source.id));
  const records = new Map(evidence.map((entry) => [entry.id, entry]));
  const abstractOnly = sourceScope === "abstract" || sourceScope === "demo-abstract";
  if (ids.size !== sourceRefs.length || records.size !== evidence.length) return false;
  if (abstractOnly && sourceRefs.length !== 1) return false;
  if (sourceRefs.some(({ url }) => demo ? !!url : !url || !arxivReference(url, paperVersion, false, abstractOnly))) return false;
  if (evidence.some(({ sourceRefId }) => !ids.has(sourceRefId))) return false;
  if (new Set(slides.map((slide) => slide.heading)).size !== slides.length) return false;
  if (slides[0].role !== "finding") return false;

  const technical = value.formatVersion === 3;
  const central = value.centralEvidenceId;
  if (technical) {
    const finding = central && records.get(central);
    const limits = slides.filter(({ role }) => role === "limits");
    if (!finding || !["finding", "theorem", "proposal"].includes(finding.kind)
      || !slides.some(({ role }) => role === "reasoning")
      || limits.length > 1 || (limits.length === 1 && slides.at(-1)?.role !== "limits")) return false;
  } else if (central !== undefined || slides.at(-1)?.role !== "limits"
    || !["method", "evidence"].every((role) => slides.some((slide) => slide.role === role))) return false;

  return slides.every(({ visual, evidenceIds, latex, art, explanation, role }, index) => {
    if (technical) {
      if (!central || !evidenceIds.includes(central) || latex !== undefined) return false;
      if (index === 0) {
        if (explanation) return false;
      } else {
        if (!explanation || !["reasoning", "evidence", "limits"].includes(role)) return false;
        const paragraphs = explanation.flatMap((block) => block.kind === "paragraph" ? [block.text.trim()] : []);
        const prose = paragraphs.join(" ");
        const words = prose.split(/\s+/).filter(Boolean).length;
        const minimumWords = explanation.some((block) => block.kind === "equation") ? 20 : 30;
        if (paragraphs.some((text) => !text) || words < minimumWords || prose.length > 1800) return false;
        if (explanation.some((block) => block.kind === "equation"
          && (!validMath(block.latex) || (block.evidenceId ? !evidenceIds.includes(block.evidenceId) : !demo)))) return false;
      }
    } else if (explanation || role === "reasoning") return false;

    if (value.formatVersion >= 2) {
      if ((index === 0) !== !!art || visual.kind === "figure") return false;
      if (visual.kind === "chart" && index === 0 && visual.evidenceIds.length > 3) return false;
      if (visual.kind === "branch" || visual.kind === "sequence" || visual.kind === "comparison") {
        const items = visual.kind === "branch" ? [visual.center, ...visual.items] : visual.items;
        if (items.some(({ title, detail }) => detail !== undefined || !title.trim() || title.length > 32 || title.trim().split(/\s+/).length > 4)
          || items.filter((item) => item.emphasis).length > 1) return false;
      }
    } else if (art || visual.kind === "branch") return false;
    if (art && (demo ? !!art.image : !!art.demo)) return false;
    if (evidenceIds.some((id) => !records.has(id)) || (latex && !validMath(latex))) return false;
    if (visual.kind === "schematic") return demo;
    if (visual.kind === "number-line") {
      return visual.end > visual.start && Number.isFinite(visual.end - visual.start)
        && visual.intervals.every((value) => value.start >= visual.start && value.end <= visual.end && value.end > value.start);
    }
    if (visual.kind === "figure") {
      return sourceScope === "html" && arxivReference(visual.imageUrl, paperVersion, true)
        && evidenceIds.some((id) => records.get(id)?.sourceRefId === visual.sourceRefId);
    }
    if (visual.kind !== "chart") return true;
    const values = visual.evidenceIds.map((id) => records.get(id)?.measurement);
    const first = values[0];
    return !!first && values.every((value, index) =>
      evidenceIds.includes(visual.evidenceIds[index]) && !!value && value.unit === first.unit && value.context === first.context
      && Number.isFinite(value.value + (value.uncertainty ?? 0)))
      && values.filter((value) => value?.baseline).length <= 1
      && new Set(values.map((value) => value?.label)).size === values.length;
  });
}
