import type { DemoPaper } from "./types";

export const papers: readonly DemoPaper[] = [
  {
    id: "demo-quantum-edge-modes",
    source: "demo-full-text",
    field: "Physics",
    category: "quant-ph",
    title: "Noise-stabilized edge modes in a driven quantum chain",
    authors: ["A. Vesperlin", "M. Nacrewood", "S. Tesselby"],
    date: "2026-12-18",
    readMinutes: 2,
    slides: [
      {
        type: "hook", heading: "When noise helps the edge",
        body: "Periodic driving can trap quantum states at the ends of a chain. But how quickly do those states leak into the bulk when the timing is imperfect? This model tests whether adding a specific kind of noise can suppress that leakage.",
        sourceLabel: "Demo introduction",
      },
      {
        type: "context", heading: "A state at the boundary",
        body: "In a dimerized chain, strong and weak bonds alternate. Open ends can host a state whose amplitude falls away from the boundary. Timing errors in a repeated drive may couple the state to nearby bulk modes, eroding the edge signal.",
        sourceLabel: "Demo background",
      },
      {
        type: "idea", heading: "Dephase the bulk selectively",
        body: "The authors add dephasing to interior sites while leaving the edge sites untouched. In their model, rapid loss of phase coherence in the bulk interrupts coherent transfer out of the edge. The proposal relies on spatial selectivity.",
        sourceLabel: "Demo model",
      },
      {
        type: "method", heading: "Follow each drive cycle",
        body: "Numerical simulations start with a particle on one edge. They repeat a two-step hopping drive, apply interior dephasing, and track edge occupation after each cycle. An otherwise identical simulation with timing errors alone provides the baseline.",
        sourceLabel: "Demo methods",
      },
      {
        type: "evidence", heading: "Measure the edge survival",
        body: "The observable is the probability of finding the particle on the first two sites after cycle n. The trace sums those two site occupations, so it measures occupation rather than phase coherence.",
        latex: String.raw`P_{\mathrm{edge}}(n)=\operatorname{Tr}\!\left[\rho_n\left(|1\rangle\langle1|+|2\rangle\langle2|\right)\right]`,
        sourceLabel: "Demo observable",
      },
      {
        type: "result", heading: "Leakage slows in one regime",
        body: "In the simulated open chains, sufficiently strong interior dephasing slows the decay of edge occupation relative to timing errors alone. Applying dephasing to all sites removes the advantage in the same parameter window.",
        sourceLabel: "Demo results",
      },
      {
        type: "takeaway", heading: "Protection has a cost",
        body: "The simulation tracks edge occupation. It leaves open whether a superposition retains useful coherence. A physical test would also need enough spatial control to dephase the interior without appreciably disturbing the boundary.",
        sourceLabel: "Demo discussion",
      },
    ],
  },
  {
    id: "demo-sparse-sumsets",
    source: "demo-full-text",
    field: "Math",
    category: "math.NT",
    title: "Sumset growth for separated arithmetic blocks",
    authors: ["E. Quillmere", "T. Ravelin"],
    date: "2026-12-17",
    readMinutes: 2,
    slides: [
      {
        type: "hook", heading: "How fast do sums spread?",
        body: "Add a finite set of integers to itself and ask how many distinct sums appear. This example counts the sums exactly for a union of equally wide integer blocks whose pairwise sums land in separate intervals.",
        sourceLabel: "Demo introduction",
      },
      {
        type: "context", heading: "Overlap controls the count",
        body: "A block of m consecutive integers has just 2m − 1 distinct pairwise sums. For several blocks, each pair produces an interval of that length. The placement of the blocks determines whether those intervals coincide, overlap, or stay disjoint.",
        sourceLabel: "Demo background",
      },
      {
        type: "idea", heading: "Separate the block sums",
        body: "Choose distinct block starts whose unordered pair sums, including repeated starts, differ by at least 2m − 1. That separation turns a count of individual integer sums into a count of disjoint intervals.",
        sourceLabel: "Demo construction",
      },
      {
        type: "method", heading: "Group by pairs of blocks",
        body: "For each unordered pair of starts, the offsets range independently from 0 to m − 1. Every integer offset from 0 to 2m − 2 appears. The interval contributed by each pair therefore has exactly 2m − 1 elements.",
        sourceLabel: "Demo proof",
      },
      {
        type: "theorem", heading: "An exact count",
        body: "If A consists of k integer blocks of width m and the pair sums of their starts satisfy the separation condition, each of the k(k + 1)/2 unordered pairs contributes its full interval to the sumset.",
        latex: String.raw`|A+A|=\frac{k(k+1)}{2}(2m-1)`,
        sourceLabel: "Demo proposition",
      },
      {
        type: "result", heading: "Spacing affects growth",
        body: "For equally spaced block starts with spacing at least 2m − 1, many index pairs share a start sum. The same counting argument gives just 2k − 1 intervals, compared with k(k + 1)/2 in the separated construction.",
        sourceLabel: "Demo comparison",
      },
      {
        type: "takeaway", heading: "What spacing leaves open",
        body: "The formula covers evenly sized blocks and a strong separation condition. When sum intervals overlap, their lengths alone no longer determine the answer. The next question is how to bound growth from partial information about those overlaps.",
        sourceLabel: "Demo discussion",
      },
    ],
  },
  {
    id: "demo-moon-transit-timing",
    source: "demo-abstract",
    field: "Astronomy",
    category: "astro-ph.EP",
    title: "Tracing unseen moons through transit timing",
    authors: ["L. Asterwick", "R. Halefern"],
    date: "2026-12-16",
    readMinutes: 2,
    slides: [
      {
        type: "hook", heading: "A moon in the timing",
        body: "A moon can make a planet arrive slightly early or late in front of its star. This simulated study asks whether that pattern remains detectable when timing precision varies across transits.",
        sourceLabel: "Demo abstract",
      },
      {
        type: "context", heading: "A moving target",
        body: "A planet and moon both orbit their shared center of mass. The planet’s slight back-and-forth motion shifts its observed mid-transit times. A series of those shifts may contain evidence even when the moon’s own transit is too faint.",
        sourceLabel: "Demo abstract",
      },
      {
        type: "idea", heading: "Weight each transit by precision",
        body: "The simulated comparison gives the most weight to reliably timed transits. An imprecise measurement can still contribute, while its residual has less influence on the overall fit.",
        sourceLabel: "Demo abstract",
      },
      {
        type: "method", heading: "Compare on simulated timings",
        body: "The abstract describes injecting periodic shifts into simulated transit-time series and comparing precision-weighted and equally weighted fits. It leaves the noise distribution and detection threshold unspecified.",
        sourceLabel: "Demo abstract",
      },
      {
        type: "evidence", heading: "The weighting used",
        body: "The abstract specifies inverse-variance weighting. Here σᵢ is the timing uncertainty for transit i, and wᵢ is its contribution to a weighted squared-residual fit.",
        latex: String.raw`w_i=\frac{1}{\sigma_i^2}`,
        sourceLabel: "Demo abstract",
      },
      {
        type: "result", heading: "Recovery improves with uneven noise",
        body: "The abstract reports better recovery of the injected shifts when transit uncertainties differ substantially. It gives no numerical detection rates or evidence from observed planetary systems.",
        sourceLabel: "Demo abstract",
      },
      {
        type: "takeaway", heading: "A signal has several explanations",
        body: "A periodic timing shift can have other causes, including unseen planets. The abstract-only example supports a comparison on simulations. Confirming a moon would require independent evidence.",
        sourceLabel: "Demo abstract",
      },
    ],
  },
  {
    id: "demo-layered-perovskite-strain",
    source: "demo-full-text",
    field: "MatSci",
    category: "cond-mat.mtrl-sci",
    title: "How layered perovskites redistribute strain",
    authors: ["I. Calderleaf", "N. Flintmere", "Y. Emberlin"],
    date: "2026-12-15",
    readMinutes: 2,
    slides: [
      {
        type: "hook", heading: "Where does the lattice bend?",
        body: "A thin crystal grown on a mismatched substrate must accommodate strain. In this calculation, the strain can change the lengths of individual bonds or rotate linked octahedra, with different consequences for the crystal structure.",
        sourceLabel: "Demo introduction",
      },
      {
        type: "context", heading: "Layers have room to rotate",
        body: "In the modeled perovskite, metal-halide octahedra share corners within inorganic sheets. An organic spacer separates the sheets. The resulting geometry allows in-plane lattice dimensions to change partly through rotations of the octahedra.",
        sourceLabel: "Demo background",
      },
      {
        type: "idea", heading: "Compare relaxed and fixed tilts",
        body: "The authors compare two calculations at each in-plane strain. One lets atoms relax fully. In the other, the octahedral tilts are held at their unstrained values. The energy difference measures the benefit of relaxing those tilts within the model.",
        sourceLabel: "Demo model",
      },
      {
        type: "method", heading: "Compress the simulated cell",
        body: "The calculation fixes both in-plane cell lengths at the same fractional compression. It allows the cell height to relax, then estimates metal–halide bond lengths and octahedral angles from the resulting atomic positions.",
        sourceLabel: "Demo methods",
      },
      {
        type: "evidence", heading: "Read the angle between octahedra",
        body: "For a symmetric tilt pattern, an angle θ between adjacent metal–halide bonds corresponds to a tilt magnitude φ. The calculation compares that angle-based measure across strain levels.",
        latex: String.raw`\phi=\frac{180^\circ-\theta}{2}`,
        sourceLabel: "Demo structural analysis",
      },
      {
        type: "result", heading: "Rotation accommodates weak compression",
        body: "At small compressive strains in the calculation, the metal–halide–metal angle decreases while average bond lengths change only slightly. Total energy is lower with relaxed tilts than with fixed tilts. The result is specific to the structure modeled here.",
        sourceLabel: "Demo results",
      },
      {
        type: "takeaway", heading: "Temperature could change the balance",
        body: "The relaxed structures describe an idealized zero-temperature crystal. Measurements at finite temperature could test whether the same tilt pattern survives thermal motion and defects in a real film.",
        sourceLabel: "Demo discussion",
      },
    ],
  },
];
