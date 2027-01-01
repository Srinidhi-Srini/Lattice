"""Extract locatable evidence from a versioned arXiv paper."""

import json
import math
import re
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit

import pymupdf
from bs4 import BeautifulSoup

from .arxiv import Arxiv, Paper, clean, is_arxiv_url

CC_LICENSE = re.compile(r"https?://creativecommons\.org/(?:licenses/by/(?:2\.0|2\.5|3\.0|4\.0)|publicdomain/(?:zero|mark)/1\.0)/?")
ATTRIBUTION_WARNING = re.compile(r"reprinted|by permission|adapted from|courtesy of|third.party|source\s*:|©", re.I)
MEASURE_HEADER = re.compile(r"(.{2,65}?)\s*(?:\[([^\]]{1,25})\]|\(([^)]{1,25})\))$")
MEASUREMENT = re.compile(r"([-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?)\s*(?:±\s*(\d+(?:\.\d+)?))?")
MATH_COMMANDS = set(json.loads((Path(__file__).resolve().parents[1] / "shared" / "katex-commands.json").read_text()))
MAX_CONTEXT_CHARS = 18000
SOURCE_CONTEXT_CHARS = 1500
MAX_EVIDENCE = 48
GROUP_HEADERS = {"group", "method", "model", "arm", "condition", "treatment", "variant", "system", "strategy"}


@dataclass
class Inventory:
    scope: str
    paper: Paper
    sources: list[dict] = field(default_factory=list)
    evidence: list[dict] = field(default_factory=list)
    figures: dict[str, dict] = field(default_factory=dict)
    equations: dict[str, str] = field(default_factory=dict)
    contexts: dict[str, str] = field(default_factory=dict)

    def remember_context(self, label: str, url: str, text: str) -> None:
        source = next((item for item in self.sources if item["label"] == label[:160] and item["url"] == url), None)
        if not source or source["id"] in self.contexts:
            return
        budget = min(SOURCE_CONTEXT_CHARS, MAX_CONTEXT_CHARS - sum(map(len, self.contexts.values())))
        if budget <= 0:
            return
        text = clean(text)
        if len(text) > budget:
            text = text[:budget].rsplit(" ", 1)[0]
        if text:
            self.contexts[source["id"]] = text

    def add(self, label: str, url: str, kind: str, claim: str, measurement=None) -> str | None:
        claim = clean(claim)
        label = label[:160]
        if len(self.evidence) >= MAX_EVIDENCE or not claim or any(item["claim"] == claim and "measurement" not in item for item in self.evidence):
            return None
        source = next((source for source in self.sources if source["url"] == url and source["label"] == label), None)
        if source is None:
            source = {"id": f"s-{len(self.sources)+1}", "label": label[:160], "url": url}
            self.sources.append(source)
        identity = f"e-{len(self.evidence)+1}"
        item = {"id": identity, "kind": kind, "claim": claim[:250], "sourceRefId": source["id"]}
        if measurement is not None:
            item["measurement"] = measurement
        self.evidence.append(item)
        return identity


def excerpts(text: str, max_count: int = 4) -> list[str]:
    items = re.split(r"(?<=[.!?])\s+(?=[A-Z\\(])", clean(text))
    snippets = []
    for item in items:
        if len(item) < 24:
            continue
        if len(item) > 250 or len(item.split()) > 25:
            prefix = " ".join(item.split()[:25])
            if len(prefix) > 249:
                prefix = prefix[:249].rsplit(" ", 1)[0]
            item = prefix + "…"
        snippets.append(item)
        if len(snippets) == max_count:
            break
    return snippets


def section_kind(title: str, sentence: str) -> str:
    if re.search(r"limit|caveat|assumption|out of scope|future work", title, re.I):
        return "limit" if not re.search(r"assumption", title, re.I) else "assumption"
    if re.search(r"theorem|lemma|proposition|corollary", title, re.I):
        return "theorem"
    if re.search(r"method|proof|approach|protocol|design|setup|implementation|experiment.*setup", title, re.I):
        return "method"
    if re.search(r"result|finding|conclusion|evaluation|outcome", title, re.I):
        return "finding"
    if re.search(r"conjecture|hypothesi[sz]e|we propose|we outline", sentence, re.I):
        return "proposal"
    if re.search(r"we use|we measur|we train|we compare|we simulat|we develop|we prov|our method", sentence, re.I):
        return "method"
    if re.search(r"limit|uncertain|remains|not (?:measured|tested)|simulation only", sentence, re.I):
        return "limit"
    if re.search(r"we (?:find|show|observ|report|demonstra)|yield|increas|decreas|reduc|achiev", sentence, re.I):
        return "finding"
    return "evidence"


def locator(node, document: str) -> str:
    identity = node.get("id", "")
    return f"{document}#{quote(identity, safe='-_.:')}" if identity else document


def section_label(element) -> str:
    heading = element.find(re.compile(r"^h[1-6]$"), recursive=False)
    return clean(heading.get_text(" ", strip=True)) if heading else ""


def parse_table(table, document: str, inventory: Inventory) -> None:
    figure = table.find_parent("figure")
    caption = table.find("caption") or (figure.find("figcaption") if figure else None)
    context = clean(caption.get_text(" ", strip=True)) if caption else ""
    if not context or len(context) > 135:
        return
    rows = table.find_all("tr")
    if not 3 <= len(rows) <= 15:
        return
    headers = rows[0].find_all(["th", "td"], recursive=False)
    columns = [clean(cell.get_text(" ", strip=True)) for cell in headers]
    if len(columns) < 2 or columns[0].casefold() not in GROUP_HEADERS:
        return
    cell_values = [row.find_all(["th", "td"], recursive=False) for row in rows[1:]]
    if any(len(row) != len(columns) for row in cell_values):
        return
    label = f"Table · {context}"
    url = locator(table if table.get("id") else figure or table, document)
    for column, header in enumerate(columns[1:], 1):
        match = MEASURE_HEADER.fullmatch(header)
        if not match:
            continue
        metric, square_unit, round_unit = match.groups()
        units = (square_unit or round_unit).strip()
        quantity = f"{context} · {metric}"
        if len(quantity) > 180 or not units:
            continue
        measurements = []
        for row in cell_values:
            group = clean(row[0].get_text(" ", strip=True))
            number = MEASUREMENT.fullmatch(clean(row[column].get_text(" ", strip=True)).replace("−", "-"))
            if not group or len(group) > 85 or not number:
                break
            value = float(number[1])
            if not math.isfinite(value):
                break
            measure = {"label": group, "value": value, "unit": units, "context": quantity}
            if number[2] is not None:
                measure["uncertainty"] = float(number[2])
                note = re.search(r"\b(?:standard deviation|standard error|confidence interval|SD|SEM|CI)\b", context, re.I)
                if note:
                    measure["uncertaintyLabel"] = note[0]
            sample_column = next((index for index, value in enumerate(columns) if value.casefold() in ("n", "sample size")), None)
            if sample_column is not None:
                sample = clean(row[sample_column].get_text(" ", strip=True))
                if sample.isdigit() and 0 < int(sample) <= 10**9:
                    measure["sampleSize"] = int(sample)
            if re.search(r"\bbaseline\b|^control$", group, re.I):
                measure["baseline"] = True
            measurements.append(measure)
        if (len(measurements) == len(cell_values) and len(inventory.evidence) + len(measurements) <= 18
                and len({item["label"] for item in measurements}) == len(measurements)):
            for item in measurements:
                uncertainty = f" ± {item['uncertainty']:g}" if "uncertainty" in item else ""
                inventory.add(label, url, "evidence",
                              f"{item['label']}: {item['value']:g}{uncertainty} {units} in {quantity}.", item)


def article_inventory(body: bytes, paper: Paper) -> Inventory | None:
    doc = BeautifulSoup(body, "html.parser")
    article = doc.find("article")
    if article is None:
        return None
    for tag in article.select("nav, header, footer, script, style, .ltx_bibliography, .ltx_acknowledgements"):
        tag.decompose()
    if len(article.get_text(" ", strip=True)) < 420:
        return None
    result = Inventory("html", paper)
    document = paper.url("html")
    headings = []
    for section in article.find_all("section"):
        title = section_label(section)
        if title:
            headings.append((title, section))

    for table in article.find_all("table")[:12]:
        parse_table(table, document, result)

    # A short caption can ground a qualitative redraw even when no reusable image is available.
    license_links = doc.select("a[rel~=license], .ltx_role_license a")
    license_url = next((link["href"] for link in license_links if link.get("href") and CC_LICENSE.fullmatch(link["href"])), None)
    if license_url:
        license_url = "https://" + license_url.split("://", 1)[1]
    for figure in article.find_all("figure")[:8]:
        caption = figure.find("figcaption")
        text = clean(caption.get_text(" ", strip=True)) if caption else ""
        if not 15 <= len(text) <= 250 or len(text.split()) > 25 or not figure.get("id"):
            continue
        figure_url = locator(figure, document)
        item = result.add("Figure · " + figure["id"], figure_url, "evidence", text)
        image = figure.find("img")
        if not (item and license_url and image and not ATTRIBUTION_WARNING.search(text)):
            continue
        url = urljoin(document + "/", image.get("src", ""))
        address = urlsplit(url)
        if (not is_arxiv_url(url) or address.netloc != "arxiv.org" or address.query or address.fragment
                or not address.path.startswith(f"/html/{paper.version_id}/")
                or not re.search(r"\.(?:png|jpe?g|webp|gif)$", address.path, re.I)):
            continue
        result.figures[item] = {"imageUrl": url, "alt": text[:220], "credit": f"{paper.authors[0]} et al. · {license_url}"}

    def priority(label):
        label = label.lower()
        if re.search(r"result|finding|theorem|proposition|proof|conclusion", label):
            return 0
        return 1 if re.search(r"method|approach|analysis|discussion|limitation", label) else 2

    formulas = []
    for formula in article.select("math[alttext]"):
        section = formula.find_parent("section")
        if section is not None:
            title = section_label(section) or "Article section"
            formulas.append((formula, title, section))

    equations = {}
    for formula, title, section in sorted(formulas, key=lambda item: (item[0].get("display") != "block", priority(item[1]))):
        latex = clean(formula["alttext"]).removeprefix(r"\displaystyle").strip()
        if (latex.startswith(r"\(") and latex.endswith(r"\)")) or (latex.startswith(r"\[") and latex.endswith(r"\]")):
            latex = latex[2:-2].strip()
        if (not latex or len(latex) > 500 or latex.endswith("\\") or re.search(r"[$<>%]", latex)
                or any(command not in MATH_COMMANDS for command in re.findall(r"\\([a-zA-Z]+|.)", latex))):
            continue
        if latex not in equations:
            equations[latex] = (title, locator(section, document))
        if len(equations) == 8:
            break

    for title, section in sorted(headings, key=lambda item: priority(item[0]))[:28]:
        paragraphs = []
        for paragraph in section.find_all(["p", "div"]):
            if paragraph.name != "p" and not any(name.startswith("ltx_theorem") for name in paragraph.get("class", [])):
                continue
            if paragraph.find_parent("section") is section and not paragraph.find_parent(["table", "figure"]):
                paragraphs.append(clean(paragraph.get_text(" ", strip=True)))
        context = " ".join(paragraphs)
        url = locator(section, document)
        for quote_text in excerpts(context, 4):
            if len(result.evidence) >= MAX_EVIDENCE - len(equations):
                break
            result.add(title, url, section_kind(title, quote_text), quote_text)
        result.remember_context(title, url, context)
    for latex, (title, url) in equations.items():
        identity = result.add(title, url, "evidence", f"Equation in {title}: {latex}")
        if identity:
            result.equations[identity] = latex

    for quote_text in excerpts(paper.abstract, 5):
        result.add("Abstract", paper.url("abs"), section_kind("Abstract", quote_text), quote_text)
    result.remember_context("Abstract", paper.url("abs"), paper.abstract)
    return result if len({item["sourceRefId"] for item in result.evidence}) >= 2 and len(result.evidence) >= 4 else None


def pdf_inventory(data: bytes, paper: Paper) -> Inventory | None:
    result = Inventory("pdf", paper)
    try:
        with pymupdf.open(stream=data, filetype="pdf") as document:
            if document.needs_pass or len(document) == 0:
                return None
            length = len(document)
            middle = {length * fraction // 5 for fraction in range(1, 5)}
            indexes = sorted(set(range(min(8, length))) | middle | set(range(max(0, length - 4), length)))
            for index in indexes:
                page = document[index]
                text = page.get_text()
                label = f"PDF page {index + 1}"
                url = f"{paper.url('pdf')}#page={index + 1}"
                current_heading = ""
                for block in re.split(r"\n\s*\n", text):
                    first = block.strip().split("\n", 1)[0]
                    if len(first) <= 80 and re.search(r"\b(methods?|results?|discussion|limitations?|conclusion|theorem|proof)\b", first, re.I):
                        current_heading = first
                    for sentence in excerpts(block, 4):
                        result.add(label, url, section_kind(current_heading, sentence), sentence)
                result.remember_context(label, url, text)
    except (RuntimeError, ValueError):
        return None
    return result if len(result.evidence) >= 4 else None


def abstract_inventory(paper: Paper) -> Inventory:
    result = Inventory("abstract", paper)
    for text in excerpts(paper.abstract, 12):
        result.add("Abstract", paper.url("abs"), section_kind("Abstract", text), text)
    result.remember_context("Abstract", paper.url("abs"), paper.abstract)
    return result


def acquire(client: Arxiv, paper: Paper) -> Inventory:
    for scope, mime, limit, parse in (
        ("html", ("text/html", "application/xhtml+xml"), 5_000_000, article_inventory),
        ("pdf", ("application/pdf",), 25_000_000, pdf_inventory),
    ):
        try:
            downloaded = client.download(paper.url(scope), mime, limit)
        except (RuntimeError, ValueError):
            continue
        if downloaded and urlsplit(downloaded.url).path.rstrip("/") == urlsplit(paper.url(scope)).path:
            found = parse(downloaded.body, paper)
            if found:
                return found
    return abstract_inventory(paper)
