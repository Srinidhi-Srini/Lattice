# Lattice visual research summaries

## Product goal

Make the first graphic explain the paper’s main contribution at a glance. A reader should be able to tell what the authors found or proposed, how they got there, and how far the evidence goes. Use the remaining slides to unpack the mechanism, evidence, and limits. Keep the feed, search, bookmarks, share links, and direct access to the paper.

InstaXiv’s paper pages show useful editorial patterns. They lead with a finding, use diagrams or comparisons to explain an idea, annotate figures from the source, and devote space to the limits. Lattice should use those patterns in its own visual system, with layouts suited to proofs, experiments, observations, simulations, and methods across disciplines. [Transformer example](https://instaxiv.com/p/1706.03762) · [Direct Preference Optimization example](https://instaxiv.com/p/2305.18290)

This plan updates the slide contract, generation, frontend, category coverage, and related tests in the [original implementation prompt](Lattice_Implementation_Prompt.txt). The current repository has the four-paper demo. The live archive and ingestion pieces below are planned work.

## The reader experience

1. **Start with the key result.** Each feed card opens with one claim headline and a large explanatory graphic. Put labels and callouts next to the parts of the graphic they explain. Show the baseline, condition, or main assumption wherever it changes the meaning.
2. **Explain the paper in four to seven slides.** Require a finding, a method or proof idea, supporting evidence, and a boundary on the claim. Give context or a secondary result its own slide when it helps. Give each slide one graphic or evidence view with short labels and a caption. A review or conceptual paper can lead with its synthesis or proposal and label it accordingly.
3. **Match the graphic to the evidence.** Use a schematic for a mechanism, a proof map for an argument, an annotated source figure for an observation, or a chart for comparable reported values. Label schematics and worked examples. Keep equations as live KaTeX when they help interpret the graphic.
4. **Make the evidence easy to inspect.** Each slide exposes **View source**, linked to the relevant paper section, table, figure, theorem, or PDF page. The detail page gives figures more room and supports zoom. Keep labels legible at phone widths, provide a reading-order description and an accessible table for plots, and support keyboard navigation and reduced motion.

## First milestone — rebuild the four-paper demo

Hand-author four visual explainers using the existing fictional records. Keep the same demo IDs and bookmark key so saved papers and shared detail links work after the change. Use local assets and label fictional evidence throughout.

| Demo paper | Cover graphic | Supporting visual |
| --- | --- | --- |
| Physics · quantum edge modes | Two annotated chains compare timing errors alone with timing errors plus interior dephasing. Highlight where the modeled leakage changes. | A step diagram shows how the simulation measures edge occupation. Use a qualitative comparison because the fixture supplies no time series. |
| Math · separated sumsets | A number line groups pairwise sums into disjoint intervals, with an adjacent example showing how coincident pair sums change the count. | A worked example links one pair of blocks to an interval, then connects the count to the theorem and its separation hypothesis. |
| Astronomy · exomoon transit timing | A planet–moon schematic links motion around a shared center to earlier and later transit times. | A timeline shows how uncertainty affects the weight of each transit. Label it **Abstract only** and distinguish illustrative timing from the reported qualitative finding. |
| Materials science · perovskite strain | Two lattice drawings show how bond lengths and octahedral tilts can each respond to compression. Highlight the favored response in the calculation. | Compare fixed-tilt and relaxed calculations, mark the measured angle, and label the model’s zero-temperature scope. |

Replace the fixed seven-slide tuple in `lib/types.ts` with a versioned visual summary contract. A summary carries the paper version, source scope, source references, evidence entries, and ordered slides. Each slide carries an editorial role, headline, typed visual, evidence IDs, accessible description, and optional equation. Update `lib/mockData.ts` and use shared visuals through `PaperCard` and `SlideCarousel` on the feed and detail routes. The initial renderers cover schematics, process or proof maps, comparisons or number lines, and figures with callouts. Build the feed graphic from the same data as the detailed graphic.

## From a real paper to a visual summary

1. **Extract an evidence inventory.** Use the versioned arXiv HTML, PDF, or abstract in that order. Assign stable IDs to findings, assumptions, theorem statements, methods, tables, and figures. Capture original locators. For numeric results, retain the value, unit, baseline, conditions, and uncertainty or sample size where reported. Record whether a claim is a proof, experiment, observation, simulation, conjecture, or proposal.
2. **Generate a structured storyboard.** The model chooses an editorial sequence and a visual template per slide, with short headings, annotations, reading-order text, and evidence IDs. Quantitative templates resolve values from the evidence inventory. Schematic templates use labeled entities and relationships supported by their source references. Separate the author’s claims from evidence strength and editorial interpretation.
3. **Validate and render.** Share the contract between Python ingestion and TypeScript rendering. Reject unknown IDs, unsupported annotations, out-of-scope claims, and comparisons with incompatible measures or conditions. Keep units and uncertainty visible. Render plots and diagrams from typed values and a closed set of components. Use original paper figures where reuse is permitted and retain attribution and a link to the exact panel. When only qualitative evidence is available, use a labeled qualitative graphic, including for abstract-only records. A paper without enough support for a faithful explainer can remain available as a source record with its visual summary pending.
4. **Publish a complete revision.** Store the validated storyboard, source references, source version, and summary format version alongside the paper. Cache completed summaries by paper version and format. Make retries idempotent. Update the visible revision only after validation succeeds. Keep a small, manually reviewed set spanning different paper types to check scientific claims and the presentation together.

Numeric charts should preserve the paper’s unit, axis scale, and comparison groups. Derived values should use a recorded calculation. Measure success by whether a reader can recover the source claim and its boundary from the graphic. Schema validation checks the links between fields. Editorial review checks whether the framing is faithful.

## Coverage beyond computer science

Treat **all papers** as any arXiv subject area being eligible. Replace the hard-coded eligibility list with an official taxonomy mapping and keep each paper’s primary category and cross-lists. Preserve Astronomy and Materials Science as useful browse filters alongside broader arXiv groups. Select visual templates by the evidence in the paper, so a proof in computer science and a proof in mathematics can share the same renderer. [arXiv category taxonomy](https://arxiv.org/category_taxonomy)

Keep daily selection bounded by configurable quotas across subject groups. Add a path to request a visual summary for a specific arXiv ID outside the daily selection. Start with the ingestion CLI, then expose it in the app once requests can be queued, deduplicated, and rate-limited. This gives readers access across the archive as demand grows. An exhaustive backfill would need a separate throughput and budget decision.

## Sequence and acceptance criteria

1. **Visual demo.** Deliver the four redesigned cards first, with zero provider usage. Do a cold-read check with someone unfamiliar with each paper. They should be able to explain the main contribution and identify the evidence or assumption from the cover and one supporting slide.
2. **Evidence pipeline pilot.** Build the extraction, validation, and rendering path using offline fixtures for proofs, simulations, experiments, and abstracts. Check that missing units, incorrect baselines, unsupported references, and fabricated plot values are rejected. Review a small set of authorized real-paper runs against the cited source passages or figures before enabling unattended publication.
3. **Live archive and broader coverage.** Connect validated revisions to the archive. Enable more arXiv groups and specific-ID requests as ingestion capacity allows. Check cross-list deduplication, repeat requests, readable pending states, and whether each group yields useful summaries at the chosen quotas.
4. **Browser verification for each release.** Test the cover and evidence slides at desktop and 360–390 px mobile widths, including swipe, keyboard navigation, longer labels, zoom, and source access. Inspect the accessible reading order, figure attribution, and visible source scope. Recheck search, bookmarks, and direct detail links with the visual format.
