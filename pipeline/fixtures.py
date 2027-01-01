"""Deterministic offline sources and storyboards used to exercise the live path."""

from datetime import UTC, datetime
from pathlib import Path

import pymupdf

from .arxiv import Paper
from .evidence import abstract_inventory, article_inventory, pdf_inventory
from .storyboard import add_abstract_limit, assemble

FIXTURES = Path(__file__).with_name("fixtures")
DATE = datetime(2026, 7, 1, tzinfo=UTC)
ABSTRACT = (
    "We report that timing measurements recover the inserted signal when individual observations have uneven precision. "
    "We compare an equally weighted fit and a precision weighted fit in a synthetic transit series. "
    "The recovered timing signals are larger in number under precision weighting in the simulated series. "
    "The study used simulated observations only and does not establish recovery from a real telescope."
)


def paper(number: int, title: str, category: str) -> Paper:
    return Paper(f"2607.{number:05d}", 1, title, ("F. Fixture",), ABSTRACT,
                 category, (category,), DATE, DATE)


def simulation_pdf() -> bytes:
    sentences = [
        ("Method", "We simulate a driven particle in the same chain with and without interior dephasing."),
        ("Results", "We find that selective dephasing slows the escape of occupation from the boundary."),
        ("Results", "The added dephasing leaves more boundary occupation in the simulated parameter window."),
        ("Limitations", "The model measures occupation and leaves phase coherence untested in the simulation."),
    ]
    with pymupdf.open() as document:
        for heading, sentence in sentences:
            page = document.new_page()
            page.insert_textbox((55, 50, 550, 750), f"{heading}\n{sentence}", fontsize=11)
        return document.tobytes()


def slide(role, heading, caption, description, evidence_ids, template, *, items=None, graphic_ids=None, copy=None) -> dict:
    result = {"role": role, "heading": heading, "caption": caption, "description": description,
              "evidenceIds": evidence_ids, "template": template}
    if items:
        result["items"] = [{"title": title} for title, _ in items]
    if graphic_ids:
        result["graphicEvidenceIds"] = graphic_ids
    if copy:
        result["explanation"] = [{"kind": "paragraph", "text": copy}]
    return result


def drafts():
    experiment = paper(1, "An insulated fixture changes response time", "physics.ins-det")
    inventory = article_inventory((FIXTURES / "experiment.html").read_bytes(), experiment)
    if inventory is None:
        raise RuntimeError("Invalid experiment fixture.")
    measures = [item["id"] for item in inventory.evidence if "measurement" in item]
    method = next(item["id"] for item in inventory.evidence if item["kind"] == "method")
    finding = next(item["id"] for item in inventory.evidence if item["kind"] == "finding")
    limit = next(item["id"] for item in inventory.evidence if item["kind"] == "limit")
    experiment_draft = {"centralEvidenceId": finding,
                        "cover": {"motif": "measure", "subject": "Two insulated calibration sensors in a chamber"}, "slides": [
        slide("finding", "Insulation slows the sensor response", "Compare the same endpoint in the chamber.",
              "The baseline attained the endpoint sooner than the insulated sensor.", [finding, *measures],
              "chart", graphic_ids=measures),
        slide("reasoning", "Match the chamber conditions", "Compare calibration under the same conditions.",
              "Calibrate both sensors and compare their response times.", [finding, method], "sequence",
              items=[("Calibrate", "Match the instruments"), ("Measure", "Use the same endpoint")],
              copy="The comparison measures the time each sensor takes to reach the same calibration endpoint. Both sensors use matched instruments in one temperature chamber, so the response time is measured against a common environment and target. Holding the endpoint fixed gives the difference in time a direct interpretation as the response delay produced by the insulation in this setup. Repeating the calibration lets each condition be characterized by its mean response time across sensors."),
        slide("evidence", "The reported endpoint takes longer", "Compare mean times for the same calibration endpoint.",
              "Both groups used the same endpoint and chamber.", [finding, *measures], "chart", graphic_ids=measures,
              copy="The reported baseline mean is 12 s and the insulated mean is 18 s. Agreement on the endpoint matters because the longer time would be difficult to interpret if the insulated sensor had been calibrated to a different target. Under the matched chamber conditions, the comparison supports a slower response for the insulated sensor. The means summarize the response of each group across sensors, and the reported standard deviations describe variation around those means."),
        slide("limits", "The chamber stays at one temperature", "Outdoor performance remains open.",
              "The comparison covers the chamber and leaves outdoor conditions untested.", [finding, limit, *measures], "comparison",
              items=[("Tested", "Temperature chamber"), ("Open", "Outdoor performance")],
              copy="The comparison fixes chamber temperature and uses 10 sensors in each condition. The reported variation is a standard deviation describing spread across sensors under that fixed condition. The result describes the tested temperature and calibration endpoint. To assess whether the response delay persists outdoors, the comparison would have to be repeated under the changing environmental conditions where the sensors will actually be used. Such a test would vary the environment while continuing to measure both groups against the same endpoint."),
    ]}
    yield experiment, inventory, experiment_draft

    proof = paper(2, "Counting disjoint intervals in a proof fixture", "math.NT")
    proof_inventory = article_inventory((FIXTURES / "proof.html").read_bytes(), proof)
    if proof_inventory is None:
        raise RuntimeError("Invalid proof fixture.")
    pdf = paper(3, "Selective dephasing in a simulation fixture", "quant-ph")
    pdf_evidence = pdf_inventory(simulation_pdf(), pdf)
    if pdf_evidence is None:
        raise RuntimeError("Invalid PDF fixture.")
    abstract = paper(4, "Uneven precision in a transit fixture", "astro-ph.EP")
    abstract_evidence = abstract_inventory(abstract)
    add_abstract_limit(abstract_evidence)
    for item, source, hook, method_items, summary, caveat, copy in (
        (proof, proof_inventory, "Separated starts yield disjoint intervals",
         [("Group pairs", "Find their starting sums"), ("Count offsets", "Build the intervals")],
         "Each interval contributes its own lengths under the separation condition.",
         "The proof assumes equal widths and separated starting sums.",
         (
             "Grouping integer sums by block pair fixes the sum of the starting points before any offsets are chosen. The two within-block offsets then determine the full range contributed by that pair. This reduction identifies which part of the count is identical across pairs and which part varies with the placement of the original blocks. Choosing consecutive offsets within both blocks ensures that the contributed range fills in between the smallest and largest sums.",
             "The argument compares the largest possible offset with the gap between successive starting sums. If the gap is larger, the interval contributed by the first pair ends before the next one starts. The cardinalities of the sum intervals then add because each integer counted belongs to a unique interval. It suffices to examine consecutive starts in sorted order, since every later interval begins beyond the next start as well.",
             "The separation condition is imposed on the starting sums of the pairs, including a repeated block, because these sums set the positions of the intervals in the union. Equal block widths control the length contributed by each pair. Keeping both hypotheses in view explains exactly where the disjoint-interval count comes from. Two distinct pairs with the same starting sum would contribute the same interval and would be counted together.",
         )),
        (pdf, pdf_evidence, "Interior dephasing can preserve edge occupation",
         [("Simulate", "Keep the same driven chain"), ("Compare", "Change interior dephasing")],
         "The simulated boundary occupation persists more strongly with interior dephasing.",
         "The simulation leaves phase coherence untested.",
         (
             "The simulation holds the driven chain fixed and changes whether interior sites are dephased. This makes the boundary occupation the outcome of a controlled comparison under the same drive. The question is whether changing the noise in the interior alters how quickly population leaves the boundary over the simulated evolution. Keeping the drive fixed means the contrast can be interpreted as a response to the added interior dephasing.",
             "The central result concerns the time dependence of the occupation near the boundary. The simulation with selective dephasing retains more boundary population in the parameter window studied. Because both cases evolve in the same chain, the comparison ties the changed occupation to the interior treatment under those simulation conditions. The change in occupation over time is the evidence that adding noise in the interior can slow escape from the boundary.",
             "The observable records how much population remains on the boundary. Phase coherence would require information about the relationship between amplitudes, which this occupation readout cannot provide. That distinction confines the result to population retention in the simulated window while leaving the ability to store a coherent superposition as an open question. Testing that ability would require an observable sensitive to the relative phases of the retained amplitudes.",
         )),
        (abstract, abstract_evidence, "Precise timings can help recover the signal",
         [("Generate", "Create simulated transits"), ("Compare", "Fit with equal weights and precision weights")],
         "Signal recovery improved in simulations with uneven precision.",
         "The abstract describes simulated observations.",
         (
             "The timing comparison starts from a synthetic series containing an inserted signal. It evaluates an equally weighted fit and a fit that assigns greater influence to precision. Using the same series for both makes signal recovery a check on the weighting rule under the assumed variation in the quality of transit times. The known inserted signal supplies a reference against which either fit's recovered pattern can be judged.",
             "The reported difference emerges when precision varies among the individual transit times. In that setting, assigning greater weight to the precise events changes the contribution of each residual to the fit. The abstract reports more recovered simulated signals under precision weighting, which identifies the result being compared without requiring a change in the injected pattern. The gain therefore measures how weighting affects recovery under the timing uncertainties used in those simulations.",
             "The abstract describes a recovery experiment with simulated observations. It supports a comparison of the fits on those series. Whether the difference would persist with a real telescope is a separate question because both the observing conditions and the underlying cause of the observed timing residuals would then have to be established. A synthetic injection supplies a known reference signal that would have to be inferred from the observations in practice.",
         )),
    ):
        find_id = next(record["id"] for record in source.evidence if record["kind"] in ("finding", "theorem"))
        method_id = next(record["id"] for record in source.evidence if record["kind"] == "method")
        limit_id = next(record["id"] for record in source.evidence if record["kind"] in ("limit", "assumption"))
        motif = {"Math": "interval", "Physics": "nodes", "Astronomy": "orbit"}[item.field]
        closing_role = "reasoning" if item.field == "Math" else "limits"
        yield item, source, {"centralEvidenceId": find_id, "cover": {"motif": motif, "subject": item.title}, "slides": [
            slide("finding", hook, summary, summary, [find_id], "comparison", items=method_items),
            slide("reasoning", "How the comparison isolates the result", method_items[0][1], method_items[1][1],
                  [method_id, find_id], "sequence", items=method_items, copy=copy[0]),
            slide("evidence", "What establishes the result", summary, summary, [find_id], "comparison", items=method_items, copy=copy[1]),
            slide(closing_role, "Where the result applies", caveat, caveat, [limit_id, find_id], "comparison",
                  items=[("Reported scope", caveat), ("Outside scope", "Further evidence is needed")], copy=copy[2]),
        ]}


def offline_papers() -> list[dict]:
    return [{**item.archive_row(), "summary": assemble(inventory, draft)} for item, inventory, draft in drafts()]
