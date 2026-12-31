import type { DemoPaper, EvidenceKind, SlideRole, Visual, VisualSummary } from "./types";

type DemoBeat = {
  role: SlideRole;
  section: string;
  heading: string;
  caption: string;
  description: string;
  evidence: string;
  kind?: EvidenceKind;
  visual: Visual;
  latex?: string;
};

function demoSummary(id: DemoPaper["id"], beats: readonly DemoBeat[], abstractOnly = false): VisualSummary {
  const sourceRefId = (index: number) => abstractOnly ? "abstract" : `section-${index + 1}`;
  return {
    formatVersion: 1,
    paperVersion: id,
    sourceScope: abstractOnly ? "demo-abstract" : "demo-full-text",
    sourceRefs: abstractOnly
      ? [{ id: "abstract", label: "Fictional abstract" }]
      : beats.map((beat, index) => ({ id: sourceRefId(index), label: `Demo ${beat.section}` })),
    evidence: beats.map((beat, index) => ({
      id: `e-${index + 1}`,
      kind: beat.kind ?? (beat.role === "limits" ? "limit" : beat.role === "context" ? "assumption" : beat.role),
      claim: beat.evidence,
      sourceRefId: sourceRefId(index),
    })),
    slides: beats.map(({ role, heading, caption, description, visual, latex }, index) => ({
      role, heading, caption, description, visual, latex, evidenceIds: [`e-${index + 1}`],
    })),
  };
}

const quantum = "demo-quantum-edge-modes";
const sumsets = "demo-sparse-sumsets";
const transit = "demo-moon-transit-timing";
const perovskite = "demo-layered-perovskite-strain";

export const papers: readonly DemoPaper[] = [
  {
    id: quantum, field: "Physics", category: "quant-ph",
    title: "Noise-stabilized edge modes in a driven quantum chain",
    authors: ["A. Vesperlin", "M. Nacrewood", "S. Tesselby"],
    date: "2026-12-18", readMinutes: 2,
    summary: demoSummary(quantum, [
      {
        role: "finding", section: "results", heading: "Interior dephasing slows edge leakage",
        caption: "In the model, dephasing the interior helps a particle remain at the boundary when the drive timing is imperfect.",
        description: "Two chains start with the same occupied boundary. With timing errors alone, occupation spreads into the interior more readily. With interior-only dephasing, more occupation stays near the boundary.",
        evidence: "In the simulated open chains, sufficiently strong interior dephasing slowed the loss of edge occupation relative to timing errors alone.",
        visual: { kind: "schematic", scene: "quantum-chain" },
      },
      {
        role: "method", section: "methods", heading: "Start at the edge and repeat the drive",
        caption: "Run the same imperfect drive in both cases and change only the interior dephasing.",
        description: "Prepare a particle at one end, repeat a two-step hopping drive with timing errors, and measure occupation of the first two sites.",
        evidence: "The simulations used timing errors alone as the baseline and followed edge occupation cycle by cycle.",
        visual: { kind: "sequence", items: [
          { title: "Prepare", detail: "Particle on the first site" },
          { title: "Drive", detail: "Repeat the two hopping steps" },
          { title: "Read out", detail: "Measure the first two sites", emphasis: true },
        ] },
      },
      {
        role: "evidence", section: "observable", heading: "The observable is occupation",
        caption: "Add the probabilities at sites 1 and 2 after cycle n.",
        description: "The edge observable includes the first two lattice sites. Sites farther into the bulk are outside this measurement.",
        evidence: "The first two site occupations are summed to measure edge survival; the observable does not track phase coherence.",
        latex: String.raw`P_{\mathrm{edge}}(n)=P_1(n)+P_2(n)`,
        visual: { kind: "comparison", items: [
          { title: "Sites 1 + 2", detail: "Counted as the boundary", emphasis: true },
          { title: "Remaining sites", detail: "Outside the readout" },
        ] },
      },
      {
        role: "limits", section: "discussion", heading: "Edge occupation leaves coherence open",
        caption: "The advantage depends on where the dephasing acts. A useful superposition would need a separate test.",
        description: "Selective interior dephasing showed an occupation advantage in the simulated regime. Applying dephasing everywhere removed that advantage.",
        evidence: "Uniform dephasing removed the advantage in the same simulation window. The study leaves preservation of useful coherence open.",
        visual: { kind: "comparison", items: [
          { title: "Interior only", detail: "Edge occupation lasts longer", emphasis: true },
          { title: "All sites", detail: "The modeled advantage disappears" },
        ] },
      },
    ]),
  },
  {
    id: sumsets, field: "Math", category: "math.NT",
    title: "Sumset growth for separated arithmetic blocks",
    authors: ["E. Quillmere", "T. Ravelin"],
    date: "2026-12-17", readMinutes: 2,
    summary: demoSummary(sumsets, [
      {
        role: "finding", kind: "theorem", section: "proposition", heading: "Each separated pair adds a full interval",
        caption: "Two blocks of width 2 starting at 0 and 6 produce three disjoint sum intervals.",
        description: "The worked example places sum intervals at 0–2, 6–8, and 12–14. Each contributes three distinct integers.",
        evidence: "With k blocks of width m and separation of at least 2m − 1 between unordered start sums, each pair contributes a full distinct interval.",
        visual: { kind: "number-line", start: 0, end: 14, intervals: [
          { start: 0, end: 2, label: "0–2" }, { start: 6, end: 8, label: "6–8" }, { start: 12, end: 14, label: "12–14" },
        ] },
      },
      {
        role: "method", section: "proof", heading: "Group by unordered block pairs",
        caption: "Add the block starts, then account for all within-block offsets.",
        description: "Choose a pair of blocks, add their start positions, then let both offsets range from zero to m minus one.",
        evidence: "All offsets from 0 to 2m − 2 occur, so each start sum generates an integer interval of length 2m − 1.",
        visual: { kind: "sequence", items: [
          { title: "Select a pair", detail: "Repeated starts are allowed" },
          { title: "Add the starts", detail: "This sets the left endpoint" },
          { title: "Add the offsets", detail: "This fills the interval", emphasis: true },
        ] },
      },
      {
        role: "evidence", kind: "theorem", section: "proposition", heading: "An exact count",
        caption: "With enough separation, multiply the number of unordered pairs by the width of each sum interval.",
        description: "There are k(k + 1)/2 pairs of blocks and 2m − 1 integers per sum interval. The separation condition makes the intervals disjoint.",
        evidence: "The disjoint interval argument gives k(k + 1)(2m − 1)/2 for the size of the sumset.",
        latex: String.raw`|A+A|=\frac{k(k+1)}{2}(2m-1)`,
        visual: { kind: "comparison", items: [
          { title: "k(k + 1)/2", detail: "Unordered pairs" },
          { title: "2m − 1", detail: "Integers per pair", emphasis: true },
        ] },
      },
      {
        role: "limits", section: "discussion", heading: "Coincident starts change the count",
        caption: "For equally spaced starts 0, 4, 8, both 0 + 8 and 4 + 4 produce the interval at 8.",
        description: "The worked example shows five distinct sum intervals. Two different pairs share the sum interval starting at eight.",
        evidence: "Equally spaced starts can share pair sums. Counting all pairs as distinct then overcounts the sumset.",
        visual: { kind: "number-line", start: 0, end: 18, intervals: [
          { start: 0, end: 2, label: "0–2" }, { start: 4, end: 6, label: "4–6" },
          { start: 8, end: 10, label: "8–10" }, { start: 12, end: 14, label: "12–14" },
          { start: 16, end: 18, label: "16–18" },
        ] },
      },
    ]),
  },
  {
    id: transit, field: "Astronomy", category: "astro-ph.EP",
    title: "Tracing unseen moons through transit timing",
    authors: ["L. Asterwick", "R. Halefern"],
    date: "2026-12-16", readMinutes: 2,
    summary: demoSummary(transit, [
      {
        role: "finding", section: "abstract", heading: "Precise transits carry more of the signal",
        caption: "A moon can shift a planet’s transit time. In the simulated comparison, weighting precise transits improved recovery when timing errors varied.",
        description: "A planet and moon move around a shared center. The planet can cross sooner or later than expected. The arrangement is a schematic, not an observed orbit.",
        evidence: "The fictional abstract reports improved recovery of injected periodic timing shifts when transit timing uncertainties varied substantially.",
        visual: { kind: "schematic", scene: "transit" },
      },
      {
        role: "method", section: "abstract", heading: "Inject a shift, then fit the timings",
        caption: "Compare a precision-weighted fit with an equally weighted fit on the same simulated transits.",
        description: "Start with simulated times, inject periodic shifts, and compare how often both fits recover the shifts.",
        evidence: "The comparison used simulated transit-time series with periodic shifts and evaluated precision-weighted versus equally weighted fits.",
        visual: { kind: "sequence", items: [
          { title: "Simulate", detail: "Generate transit times" },
          { title: "Inject", detail: "Add periodic shifts" },
          { title: "Compare", detail: "Weight by precision or equally", emphasis: true },
        ] },
      },
      {
        role: "evidence", section: "abstract", heading: "A narrower uncertainty gets more weight",
        caption: "The timeline illustrates the weighting rule. Its markers and intervals are schematic.",
        description: "A transit with a short uncertainty interval carries greater weight than one with a longer uncertainty interval.",
        evidence: "The abstract specifies inverse-variance weighting and gives no measured transit times or numerical detection rates.",
        latex: String.raw`w_i=\frac{1}{\sigma_i^2}`,
        visual: { kind: "schematic", scene: "transit-weights" },
      },
      {
        role: "limits", section: "abstract", heading: "A timing signal has multiple explanations",
        caption: "The abstract supports a simulation result. A claim about an observed moon would require independent evidence.",
        description: "The simulations support a recovery comparison. An observed signal could arise from another planet or other effects.",
        evidence: "The abstract describes simulations and gives no observational confirmation of an exomoon.",
        visual: { kind: "comparison", items: [
          { title: "Supported", detail: "Recovery of injected timing shifts", emphasis: true },
          { title: "Still open", detail: "Whether an observed signal is due to a moon" },
        ] },
      },
    ], true),
  },
  {
    id: perovskite, field: "MatSci", category: "cond-mat.mtrl-sci",
    title: "How layered perovskites redistribute strain",
    authors: ["I. Calderleaf", "N. Flintmere", "Y. Emberlin"],
    date: "2026-12-15", readMinutes: 2,
    summary: demoSummary(perovskite, [
      {
        role: "finding", section: "results", heading: "Under weak compression, the lattice tilts",
        caption: "In the modeled layers, adjacent octahedra rotate while their average bond lengths change only slightly.",
        description: "The first structural schematic has aligned octahedra. Under weak in-plane compression, the second shows rotated octahedra with approximately unchanged bond lengths. The drawing is not to scale.",
        evidence: "At small compressive strains the simulated metal–halide–metal angle fell, while average metal–halide bond lengths changed only slightly.",
        visual: { kind: "schematic", scene: "perovskite" },
      },
      {
        role: "method", section: "methods", heading: "Hold the strain fixed and vary the tilt",
        caption: "Compare calculations under the same in-plane compression, with the cell height allowed to relax.",
        description: "The two calculation branches hold the same strain. One fixes the unstrained octahedral angles and the other relaxes them.",
        evidence: "The model evaluated both fixed-tilt and relaxed configurations at each imposed in-plane strain.",
        visual: { kind: "comparison", items: [
          { title: "Fixed tilt", detail: "Keep the unstrained octahedral angles" },
          { title: "Relaxed tilt", detail: "Allow the angles to change", emphasis: true },
        ] },
      },
      {
        role: "evidence", section: "structural analysis", heading: "The angle reveals the tilt",
        caption: "In a symmetric tilt pattern, an angle θ between neighboring bonds corresponds to tilt magnitude φ.",
        description: "The structural comparison tracks the metal–halide–metal angle. A smaller angle corresponds to a larger rotation.",
        evidence: "The relaxed-tilt calculation had lower total energy than the fixed-tilt calculation in the small-strain regime.",
        latex: String.raw`\phi=\frac{180^\circ-\theta}{2}`,
        visual: { kind: "sequence", items: [
          { title: "Measure θ", detail: "Angle at shared halide" },
          { title: "Infer φ", detail: "Tilt of each neighbor", emphasis: true },
        ] },
      },
      {
        role: "limits", section: "discussion", heading: "Real films add temperature and defects",
        caption: "The result describes one ideal crystal at zero temperature. A film measurement would test whether that pattern persists.",
        description: "The calculation assumes idealized zero-temperature layers. Finite-temperature motion and defects are outside the modeled result.",
        evidence: "The zero-temperature result is specific to the modeled structure and does not account for thermal motion or defects.",
        visual: { kind: "comparison", items: [
          { title: "Modeled", detail: "Ideal crystal at zero temperature", emphasis: true },
          { title: "Open question", detail: "Tilt pattern in a real film" },
        ] },
      },
    ]),
  },
];
