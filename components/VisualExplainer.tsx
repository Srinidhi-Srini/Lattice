"use client";

import { ArrowRight, CircleHelp } from "lucide-react";
import Image from "next/image";
import { useState, type CSSProperties } from "react";
import type { CoverArt, Evidence, Scene, Slide, Visual, VisualItem } from "@/lib/types";
import { Transit, TransitLimits, TransitMethod, TransitWeights } from "./AstronomyDiagrams";
import { GraphicGlyph } from "./GraphicGlyph";
import { MathBlock } from "./MathBlock";

function Chain({ isolated }: { isolated: boolean }) {
  return (
    <div className="quantum-track">
      <div className="quantum-sites" data-isolated={isolated}>
        {Array.from({ length: 7 }, (_, index) => <i key={index} />)}
      </div>
      <span>{isolated ? "Leakage slows" : "More leakage"} <ArrowRight size={14} /></span>
    </div>
  );
}

function QuantumChain() {
  return (
    <div className="scene-stack">
      <div className="scene-panel">
        <strong>Timing errors alone</strong>
        <Chain isolated={false} />
      </div>
      <div className="scene-panel scene-highlight">
        <strong>+ Interior dephasing</strong>
        <Chain isolated />
      </div>
      <div className="scene-key"><span /><b>Boundary</b> <i /><b>Interior sites</b></div>
    </div>
  );
}

function LatticeStrip({ compressed }: { compressed: boolean }) {
  return (
    <div className="lattice-strip" data-compressed={compressed}>
      {Array.from({ length: 4 }, (_, index) => <i key={index}><b /></i>)}
    </div>
  );
}

function Perovskite() {
  return (
    <div className="scene-stack">
      <div className="scene-panel"><strong>Before compression</strong><LatticeStrip compressed={false} /></div>
      <div className="scene-panel scene-highlight"><strong>Weak compression · tilts increase</strong><LatticeStrip compressed /></div>
    </div>
  );
}

const scenes = {
  "quantum-chain": QuantumChain, transit: Transit, "transit-weights": TransitWeights,
  "transit-method": TransitMethod, "transit-limits": TransitLimits, perovskite: Perovskite,
};

function Schematic({ scene, cover }: { scene: Scene; cover: boolean }) {
  const Diagram = scenes[scene];
  return <div className="schematic" aria-hidden="true">{scene === "transit" ? <Transit compact={cover} /> : <Diagram />}</div>;
}

function Item({ item }: { item: VisualItem }) {
  return (
    <div className="figure-item" data-emphasis={item.emphasis || undefined}>
      <GraphicGlyph kind={item.glyph ?? "nodes"} />
      <strong>{item.title}</strong>
    </div>
  );
}

function DiagramItems({ items, sequence }: { items: readonly VisualItem[]; sequence: boolean }) {
  const List = sequence ? "ol" : "ul";
  return (
    <List className={sequence ? "visual-sequence" : "visual-comparison"} aria-hidden="true">
      {items.map((item, index) => <li key={index}><Item item={item} /></li>)}
    </List>
  );
}

function Branch({ visual }: { visual: Extract<Visual, { kind: "branch" }> }) {
  return (
    <div className="visual-branch" data-direction={visual.direction} aria-hidden="true">
      <Item item={visual.center} />
      <span className="branch-join"><ArrowRight size={18} /></span>
      <div className="branch-items">
        {visual.items.map((item, index) => <Item item={item} key={index} />)}
      </div>
    </div>
  );
}

function CoverIllustration({ art }: { art: CoverArt }) {
  const source = art.demo ? `/explainers/${art.demo}.webp` : art.image;
  const [failed, setFailed] = useState(false);
  return (
    <div className="cover-illustration" data-motif={art.motif}>
      {source && !failed
        ? <Image src={source} alt="" width={1140} height={641} unoptimized onError={() => setFailed(true)} />
        : <div className="motif-art" aria-hidden="true"><GraphicGlyph kind={art.motif} /></div>}
      <span>Concept illustration</span>
    </div>
  );
}

function NumberLine({ visual }: { visual: Extract<Visual, { kind: "number-line" }> }) {
  const length = visual.end - visual.start;
  const percent = (value: number) => `${((value - visual.start) / length) * 100}%`;
  return (
    <div className="number-line" aria-hidden="true">
      <div className="number-line-axis">
        {visual.intervals.map((interval, index) => (
          <div className="number-line-band" key={index} data-row={index % 2}
            style={{ left: percent(interval.start), width: `${((interval.end - interval.start) / length) * 100}%` }}>
            <span>{interval.label}</span>
          </div>
        ))}
        <span className="number-line-tick">{visual.start}</span>
        <span className="number-line-tick number-line-end">{visual.end}</span>
      </div>
      <span className="number-line-label">Sum of two integers</span>
    </div>
  );
}

function Chart({ evidence, ids }: { evidence: readonly Evidence[]; ids: readonly string[] }) {
  const data = ids.flatMap((id) => {
    const measurement = evidence.find((entry) => entry.id === id)?.measurement;
    return measurement ? [measurement] : [];
  });
  if (!data.length) return null;
  const minimum = Math.min(0, ...data.map((value) => value.value - (value.uncertainty ?? 0)));
  const maximum = Math.max(0, ...data.map((value) => value.value + (value.uncertainty ?? 0)));
  const percent = (value: number) => ((value - minimum) / (maximum - minimum || 1)) * 100;

  return (
    <div className="visual-chart">
      <p>{data[0].context}</p>
      <ul aria-hidden="true">
        {data.map((value, index) => (
          <li key={index} data-baseline={value.baseline || undefined}>
            <div className="chart-label"><strong>{value.label}</strong><span>{value.value} {value.unit}{value.uncertainty !== undefined && ` ± ${value.uncertainty} ${value.unit}${value.uncertaintyLabel ? ` (${value.uncertaintyLabel})` : ""}`}</span></div>
            <div className="chart-track" style={{ "--chart-zero": `${percent(0)}%` } as CSSProperties}>
              <i style={{ left: `${Math.min(percent(0), percent(value.value))}%`, width: `${Math.abs(percent(value.value) - percent(0))}%` }} />
              {value.uncertainty !== undefined && <b style={{ left: `${percent(value.value - value.uncertainty)}%`, width: `${percent(value.value + value.uncertainty) - percent(value.value - value.uncertainty)}%` }} />}
            </div>
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <caption>{data[0].context}</caption>
        <thead><tr><th scope="col">Group</th><th scope="col">Value ({data[0].unit})</th><th scope="col">Uncertainty</th><th scope="col">Sample size</th></tr></thead>
        <tbody>{data.map((value, index) => <tr key={index}><th scope="row">{value.label}{value.baseline && " (baseline)"}</th><td>{value.value}</td><td>{value.uncertainty === undefined ? "Unreported" : `${value.uncertainty} ${value.uncertaintyLabel ?? ""}`}</td><td>{value.sampleSize ?? "Unreported"}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function PaperFigure({ visual }: { visual: Extract<Visual, { kind: "figure" }> }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="visual-paper-figure">
      {failed
        ? <p><CircleHelp size={18} aria-hidden /> Figure unavailable. The original is linked under View source.</p>
        : <div className="paper-image">
            {/* eslint-disable-next-line @next/next/no-img-element -- Verified arXiv figures keep their original URL. */}
            <img src={visual.imageUrl} alt={visual.alt} loading="lazy" onError={() => setFailed(true)} />
            {visual.notes?.map((note, index) => <span aria-hidden="true" key={index} style={{ left: `${note.x}%`, top: `${note.y}%` }}>{index + 1}</span>)}
          </div>}
      {visual.notes && <ol>{visual.notes.map((note, index) => <li key={index}>{note.text}</li>)}</ol>}
      <small>{visual.credit}</small>
    </div>
  );
}

function visualLabel(visual: Visual, illustrative: boolean) {
  switch (visual.kind) {
    case "schematic": return "Illustrative schematic";
    case "number-line": return "Worked example";
    case "sequence": return "Process diagram";
    case "comparison": return "Comparison";
    case "branch": return "Relationship diagram";
    case "chart": return illustrative ? "Illustrative values" : "Reported data";
    case "figure": return "Figure from the paper";
  }
}

export function VisualExplainer({ slide, evidence, illustrative = false, enlarged = false, legacy = false, active = false }: {
  slide: Slide;
  evidence: readonly Evidence[];
  illustrative?: boolean;
  enlarged?: boolean;
  legacy?: boolean;
  active?: boolean;
}) {
  const { visual, art } = slide;
  const oldItems = legacy && (visual.kind === "comparison" || visual.kind === "sequence") ? visual.items : [];
  return (
    <figure className="visual-explainer" data-cover={!!art || undefined}>
      <div className="visual-frame" data-visual={visual.kind}>
        {art && <CoverIllustration art={art} key={art.demo ?? art.image ?? art.motif} />}
        <div className="visual-linework">
          {!art && <span className="visual-kind">{visualLabel(visual, illustrative)}</span>}
          {visual.kind === "schematic" && <Schematic scene={visual.scene} cover={!!art} />}
          {(visual.kind === "comparison" || visual.kind === "sequence") && <DiagramItems items={visual.items} sequence={visual.kind === "sequence"} />}
          {visual.kind === "branch" && <Branch visual={visual} />}
          {visual.kind === "number-line" && <NumberLine visual={visual} />}
          {visual.kind === "chart" && <Chart evidence={evidence} ids={visual.evidenceIds} />}
          {visual.kind === "figure" && <PaperFigure key={visual.imageUrl} visual={visual} />}
          <span className="sr-only">{slide.description}</span>
        </div>
      </div>
      <figcaption>
        {!enlarged && <h3>{slide.heading}</h3>}
        {slide.explanation && !enlarged
          ? <div className="technical-copy">
              {slide.explanation.map((block, index) => block.kind === "paragraph"
                ? <p key={index}>{block.text}</p>
                : <MathBlock key={index} latex={block.latex} active={active} />)}
            </div>
          : <p>{slide.caption}</p>}
        {oldItems.some((item) => item.detail) && <ul className="legacy-figure-notes">
          {oldItems.filter((item) => item.detail).map((item, index) => <li key={index}>{item.title} · {item.detail}</li>)}
        </ul>}
      </figcaption>
    </figure>
  );
}
