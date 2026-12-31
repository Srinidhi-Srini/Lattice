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


def slide(role, heading, caption, description, evidence_ids, template, *, items=None, graphic_ids=None) -> dict:
    result = {"role": role, "heading": heading, "caption": caption, "description": description,
              "evidenceIds": evidence_ids, "template": template}
    if items:
        result["items"] = [{"title": title} for title, _ in items]
    if graphic_ids:
        result["graphicEvidenceIds"] = graphic_ids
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
    experiment_draft = {"cover": {"motif": "measure", "subject": "Two insulated calibration sensors in a chamber"}, "slides": [
        slide("finding", "Insulation slows the sensor response", "Compare the same endpoint in the chamber.",
              "The baseline attained the endpoint sooner than the insulated sensor.", [finding, *measures],
              "chart", graphic_ids=measures),
        slide("method", "Match the chamber conditions", "Compare calibration under the same conditions.",
              "Calibrate both sensors and compare their response times.", [method], "sequence",
              items=[("Calibrate", "Match the instruments"), ("Measure", "Use the same endpoint")]),
        slide("evidence", "The reported endpoint takes longer", "The chart includes the reported variation.",
              "Both groups used the same endpoint and chamber.", measures, "chart", graphic_ids=measures),
        slide("limits", "The chamber stays at one temperature", "Outdoor performance remains open.",
              "The comparison covers the chamber and leaves outdoor conditions untested.", [limit], "comparison",
              items=[("Tested", "Temperature chamber"), ("Open", "Outdoor performance")]),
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
    for item, source, hook, method_items, summary, caveat in (
        (proof, proof_inventory, "Separated starts yield disjoint intervals",
         [("Group pairs", "Find their starting sums"), ("Count offsets", "Build the intervals")],
         "Each interval contributes its own lengths under the separation condition.",
         "The proof assumes equal widths and separated starting sums."),
        (pdf, pdf_evidence, "Interior dephasing can preserve edge occupation",
         [("Simulate", "Keep the same driven chain"), ("Compare", "Change interior dephasing")],
         "The simulated boundary occupation persists more strongly with interior dephasing.",
         "The simulation leaves phase coherence untested."),
        (abstract, abstract_evidence, "Precise timings can help recover the signal",
         [("Generate", "Create simulated transits"), ("Compare", "Fit with equal weights and precision weights")],
         "Signal recovery improved in simulations with uneven precision.",
         "The abstract describes simulated observations."),
    ):
        find_id = next(record["id"] for record in source.evidence if record["kind"] in ("finding", "theorem"))
        method_id = next(record["id"] for record in source.evidence if record["kind"] == "method")
        limit_id = next(record["id"] for record in source.evidence if record["kind"] in ("limit", "assumption"))
        motif = {"Math": "interval", "Physics": "nodes", "Astronomy": "orbit"}[item.field]
        yield item, source, {"cover": {"motif": motif, "subject": item.title}, "slides": [
            slide("finding", hook, summary, summary, [find_id], "comparison", items=method_items),
            slide("method", "Follow the comparison", method_items[0][1], method_items[1][1],
                  [method_id], "sequence", items=method_items),
            slide("evidence", "Check the reported result", summary, summary, [find_id], "comparison", items=method_items),
            slide("limits", "Where the result applies", caveat, caveat, [limit_id], "comparison",
                  items=[("Reported scope", caveat), ("Outside scope", "Further evidence is needed")]),
        ]}


def offline_papers() -> list[dict]:
    return [{**item.archive_row(), "summary": assemble(inventory, draft)} for item, inventory, draft in drafts()]
