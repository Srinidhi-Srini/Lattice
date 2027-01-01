from copy import deepcopy
import json
from xml.sax.saxutils import escape

import pytest

from pipeline.arxiv import GROUPS, Arxiv, parse_atom, parse_id
from pipeline.evidence import acquire, article_inventory
from pipeline.fixtures import FIXTURES, drafts, offline_papers, paper
from pipeline.storyboard import StoryboardError, assemble


def test_offline_contract_has_chart_proof_pdf_and_abstract():
    rows = offline_papers()
    assert rows[0] == json.loads((FIXTURES / "experiment-summary.json").read_text())
    assert [row["summary"]["sourceScope"] for row in rows] == ["html", "html", "pdf", "abstract"]
    assert rows[2]["summary"]["sourceRefs"][0]["url"].endswith("#page=1")
    assert rows[3]["summary"]["sourceRefs"] == [
        {"id": "s-1", "label": "Abstract", "url": "https://arxiv.org/abs/2607.00004v1"}
    ]
    assert rows[0]["summary"]["evidence"][0]["measurement"] == {
        "label": "Baseline", "value": 12.0, "unit": "s", "context": "Same chamber and endpoint, mean time with SD · Time",
        "uncertainty": 2.0, "uncertaintyLabel": "SD", "sampleSize": 10, "baseline": True,
    }


@pytest.mark.parametrize("mutation", ["fabricated", "reference", "unit", "baseline", "scope", "missing_reasoning", "drift", "descriptor"])
def test_editorial_validation_fails_closed(mutation):
    _, inventory, draft = next(drafts())
    draft = deepcopy(draft)
    if mutation == "fabricated":
        draft["slides"][0]["caption"] = "The endpoint arrived at 999 seconds."
    elif mutation == "reference":
        draft["slides"][0]["evidenceIds"].append("unknown")
    elif mutation == "unit":
        inventory.evidence[1]["measurement"]["unit"] = "min"
    elif mutation == "baseline":
        inventory.evidence[1]["measurement"]["baseline"] = True
    elif mutation == "scope":
        draft["slides"][-1]["evidenceIds"] = draft["slides"][0]["evidenceIds"]
    elif mutation == "missing_reasoning":
        draft["slides"][1]["role"] = "evidence"
    elif mutation == "drift":
        draft["slides"][1]["evidenceIds"].remove(draft["centralEvidenceId"])
    else:
        draft["slides"][1]["explanation"] = [{"kind": "paragraph", "text": "Compare the sensors."}]
    with pytest.raises(StoryboardError):
        assemble(inventory, draft)


def test_table_with_missing_units_yields_qualitative_evidence_only():
    example = paper(1, "Test", "physics.ins-det")
    body = (FIXTURES / "experiment.html").read_bytes().replace(b"Time [s]", b"Time")
    evidence = article_inventory(body, example)
    assert evidence and all("measurement" not in item for item in evidence.evidence)


def test_figure_requires_permitted_license_same_revision_and_no_third_party_credit():
    example = paper(1, "Test", "physics.ins-det")
    body = (FIXTURES / "experiment.html").read_bytes()
    figure = b'<figure id="F1"><img src="panel.png"><figcaption>Chamber sensor response under the calibration load.</figcaption></figure>'
    unlicensed = body.replace(b"</article>", figure + b"</article>")
    licensed = unlicensed.replace(b"</body>", b'<a rel="license" href="https://creativecommons.org/licenses/by/4.0/">CC BY</a></body>')
    assert not article_inventory(unlicensed, example).figures
    good = article_inventory(licensed, example).figures
    assert len(good) == 1
    assert next(iter(good.values()))["imageUrl"] == "https://arxiv.org/html/2607.00001v1/panel.png"
    assert not article_inventory(licensed.replace(b"panel.png", b"https://arxiv.org/html/2607.00001v2/panel.png"), example).figures
    assert not article_inventory(licensed.replace(b"Chamber sensor response", b"Reprinted by permission"), example).figures


def test_only_located_safe_equations_can_be_added_to_a_live_slide():
    example, _, draft = next(drafts())
    latex = r"t_{\mathrm{ins}}-t_{\mathrm{base}}=6\,\mathrm{s}"
    data = (FIXTURES / "experiment.html").read_bytes().replace(
        b"</figure></section>", f'</figure><math display="block" alttext="{latex}"><mi>t</mi></math></section>'.encode(), 1,
    )
    evidence = article_inventory(data, example)
    identity = next(iter(evidence.equations))
    slide = draft["slides"][2]
    formula = {"kind": "equation", "formulaEvidenceId": identity}
    paragraphs = slide["explanation"]
    slide["explanation"] = [formula, *paragraphs]
    with pytest.raises(StoryboardError, match="does not belong to this slide"):
        assemble(evidence, draft)
    slide["evidenceIds"].append(identity)
    slide["explanation"] = [formula, {"kind": "paragraph", "text": "Insulation delays response at the same endpoint."}]
    with pytest.raises(StoryboardError, match="60 or more words"):
        assemble(evidence, draft)
    slide["explanation"] = [formula, *paragraphs]
    assert assemble(evidence, draft)["slides"][2]["explanation"][0] == {
        "kind": "equation", "evidenceId": identity, "latex": latex,
    }
    assert not article_inventory(data.replace(rb"\mathrm", rb"\href"), example).equations


def test_article_inventory_prioritizes_display_math_from_results_with_dense_evidence():
    body = (FIXTURES / "experiment.html").read_text()
    background = "".join(
        f'<section id="method-{i}"><h2>Method {i}</h2>'
        f'<p>We repeated calibration in chamber {i} to measure the delay under controlled temperatures.</p>'
        f'<p>The chamber {i} measurement used the same sensor alignment under the controlled load.</p>'
        f'<math display="block" alttext="x_{{{i}}}"><mi>x</mi></math></section>'
        for i in range(24)
    )
    body = body.replace('<section id="results">', background + '<section id="results">')
    body = body.replace('<h2>Results</h2>', '<h2>Results</h2><math display="block" alttext="y=z"><mi>y</mi></math>')
    inventory = article_inventory(body.encode(), paper(1, "Test", "physics.ins-det"))
    assert len(inventory.evidence) == 48
    assert len(inventory.equations) == 8
    assert next(iter(inventory.equations.values())) == "y=z"


def test_acquisition_visits_html_then_pdf_then_abstract():
    class Unavailable:
        def __init__(self):
            self.calls = []

        def download(self, url, *_):
            self.calls.append(url)
            return None

    api = Unavailable()
    sample = paper(5, "Scope", "econ.TH")
    inventory = acquire(api, sample)
    assert inventory.scope == "abstract"
    assert api.calls == [sample.url("html"), sample.url("pdf")]


def test_parse_atom_normalizes_ids_and_keeps_primary_and_cross_lists():
    xml = f'''
    <feed xmlns="http://www.w3.org/2005/Atom" xmlns:x="http://arxiv.org/schemas/atom">
      <entry>
        <id>http://arxiv.org/abs/hep-th/9901001v2</id><title>Fixture</title>
        <published>1999-01-01T00:00:00Z</published><updated>1999-01-02T00:00:00Z</updated>
        <summary>{escape("Fixture source abstract.")}</summary><author><name>A. Fixture</name></author>
        <x:primary_category term="hep-th"/><category term="hep-th"/><category term="math-ph"/>
      </entry>
    </feed>'''.encode()
    records = parse_atom(xml)
    assert len(records) == 1
    assert records[0].version_id == "hep-th/9901001v2"
    assert records[0].categories == ("hep-th", "math-ph")
    assert parse_id("2607.00001") == ("2607.00001", None)
    with pytest.raises(ValueError):
        parse_id("https://arxiv.org/abs/2607.00001")
    assert set(GROUPS) == {"cs", "econ", "eess", "math", "physics", "q-bio", "q-fin", "stat"}


def test_arxiv_delays_redirect_and_retry_without_a_real_wait():
    class Response:
        headers: dict

        def __init__(self, status, url, headers=None):
            self.status_code, self.url, self.headers = status, url, headers or {}

        @property
        def is_redirect(self):
            return self.status_code == 302

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def raise_for_status(self):
            assert self.status_code == 200

        def iter_content(self, _):
            yield b"ok"

    class Session:
        def __init__(self, replies):
            self.replies = iter(replies)
            self.calls = []

        def get(self, url, **kwargs):
            assert kwargs["allow_redirects"] is False
            self.calls.append(url)
            return next(self.replies)

    first = "https://arxiv.org/html/2607.00001v1"
    second = first + "/"
    session = Session([
        Response(302, first, {"Location": second}),
        Response(429, second, {"Retry-After": "7"}),
        Response(200, second, {"Content-Type": "text/html"}),
    ])
    now = [0.0]
    waits = []

    def sleep(seconds):
        waits.append(seconds)
        now[0] += seconds

    client = Arxiv("Test fixtures (tester@lattice.invalid)", session=session, clock=lambda: now[0], sleep=sleep)
    assert client.download(first, ("text/html",), 10).body == b"ok"
    assert session.calls == [first, second, second]
    assert waits == [3.5, 7]
    with pytest.raises(ValueError):
        client.download("https://example.org/other", ("text/html",), 10)


def test_language_model_receives_located_passages_and_keeps_a_single_cited_finding(monkeypatch):
    from types import SimpleNamespace

    from pipeline.storyboard import GeminiStoryboard

    _, inventory, draft = next(drafts())
    captured = {}

    def generate_content(**kwargs):
        captured.update(json.loads(kwargs["contents"]))
        return SimpleNamespace(text=json.dumps(draft))

    client = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
    monkeypatch.setattr("pipeline.storyboard.genai.Client", lambda **_kwargs: client)
    summary = GeminiStoryboard("fixture-key", "fixture-model").create(inventory)
    assert summary["centralEvidenceId"] == draft["centralEvidenceId"]
    assert all(summary["centralEvidenceId"] in slide["evidenceIds"] for slide in summary["slides"])
    assert any("isolate the effect of insulation" in text for text in captured["sourcePassages"].values())
    assert "sourcePassages" not in summary


def test_a_proof_can_devote_all_later_slides_to_reasoning_without_a_limits_slide():
    proof = offline_papers()[1]["summary"]
    assert [slide["role"] for slide in proof["slides"]] == ["finding", "reasoning", "evidence", "reasoning"]
    assert "explanation" not in proof["slides"][0]
    assert all(slide["explanation"] for slide in proof["slides"][1:])
