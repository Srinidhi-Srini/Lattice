# Lattice figure protocol

## Visual direction

The first slide pairs a science-magazine illustration with a compact explanatory diagram and the paper's technical advance. The art is label-free and visibly identified as a concept illustration. Each later slide has one textbook-style diagram with thin lines, a charcoal field, a fine dot grid, and one area of emphasis. Short labels sit inside the graphic. A headline and prose underneath carry the explanation. The visual and explanation share the slide, with room for accessible text and mobile reflow.

The astronomy sequence is the reference. The method shifts two of the same five illustrative transit markers. The evidence slide aligns both uncertainty intervals on a common center so the difference in width is clear. The limits slide shows two explanations for the same timing shift.

## What gets drawn

| Paper evidence | Figure treatment |
| --- | --- |
| A mechanism or procedure with supported steps | A sequence with compact glyphs and directional links. |
| Alternative causes, hypotheses, or outcomes | A branch with a named center and an explicit arrow direction. |
| A conceptual contrast without comparable values | A qualitative comparison with aligned marks and short labels. |
| Compatible values with recorded units and uncertainty | A source-backed chart with an accessible data table. |
| A figure caption without reliable numeric values | A schematic of the supported relationship with its source link. |
| Abstract-only findings | A labeled schematic or comparison at abstract scope. |

The ingestion worker selects the figure template, short labels, focus, and cited evidence. The app draws the marks and axes using those records. Source-figure captions are evidence for qualitative redraws. Numeric redraws need comparable reported values. Quantities, baselines, conditions, and uncertainty come from the paper. All image artwork is qualitative and passes through the same editorial review as its slide.

## Cover artwork

The four demo illustrations were made with the built-in ImageGen tool and exported as locally served WebP images. Their artwork brief was a wide, label-free science-magazine illustration with a dark field, a central silhouette, safe responsive spacing, and restrained accent lighting. Each asset had the following subject brief.

| Asset | Subject and treatment |
| --- | --- |
| [Astronomy](../public/explainers/astronomy.webp) | An ice-blue planet and a small gold moon, with a fine orbital suggestion and sparse luminous dust. The approved illustrated cover was the visual reference. The image depicts a concept for the fictional paper. |
| [Physics](../public/explainers/physics.webp) | A warm localized point at the left edge of a chain of violet spheres, with the interior receding into indigo. The image uses lighting to suggest edge localization. |
| [Mathematics](../public/explainers/mathematics.webp) | Three visually separate groups of small ivory and amber tiles, with the gaps emphasized by directional light. The tiles are an artistic motif. |
| [Materials science](../public/explainers/materials.webp) | Pale mint octahedra with alternating rotations and restrained directional lighting. The cover illustration evokes tilt in a layered lattice. |

The built-in ImageGen calls used this shared framing.

> Use case: scientific-educational. Asset type: label-free editorial artwork for the upper half of a Lattice research explainer cover. Output a wide single landscape crop, approximately 16:9, full bleed, concentrated visual silhouette in the middle, generous space around it for safe mobile cropping. Sophisticated independent science magazine art in dark tones. No text, signatures, watermarks, labels, titles, numbers, UI chrome, border, annotations or branded appearance. The app will lay out all labels and technical evidence separately.

For live papers, a deterministic motif supplies the cover treatment by default. An operator can set `GEMINI_ART_MODEL` to commission one label-free WebP concept illustration per newly staged paper. The existing Gemini credential is used. Provider failures leave the deterministic motif available. Dry runs and offline fixture runs use the deterministic treatment. [Gemini image generation documentation](https://ai.google.dev/gemini-api/docs/image-generation)

## Format and rollout

The new storyboard format adds one cover illustration brief, visual glyphs, and branching diagrams. New slides use labels of up to four words and a single optional emphasis. The archive can still read the first storyboard format. An approved earlier summary stays visible until its replacement is reviewed. Existing archives apply the [v2 migration](../supabase/visual_archive_v2.sql). A new database takes the [complete archive schema](../supabase/visual_archive.sql).
