"""Bounded arXiv discovery and downloads."""

import json
import re
import time
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

import requests

API = "https://export.arxiv.org/api/query"
ROOT = "https://arxiv.org"
NAMESPACES = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
ID_PATTERN = re.compile(r"(?P<id>[0-9]{4}\.[0-9]{4,5}|[a-z][a-z.-]*/[0-9]{7})(?:v(?P<version>[1-9][0-9]*))?")
CATEGORY = re.compile(r"[a-z][a-z-]*(?:\.[A-Za-z0-9-]+)?")
TAXONOMY = json.loads(Path(__file__).with_name("taxonomy.json").read_text())
GROUPS = TAXONOMY["groups"]
LABELS = {category: group["label"] for group in GROUPS.values() for category in group["categories"]}


@dataclass(frozen=True)
class Paper:
    arxiv_id: str
    version: int
    title: str
    authors: tuple[str, ...]
    abstract: str
    category: str
    categories: tuple[str, ...]
    published: datetime
    updated: datetime

    @property
    def version_id(self) -> str:
        return f"{self.arxiv_id}v{self.version}"

    @property
    def group(self) -> str:
        if self.category in LABELS:
            return LABELS[self.category]
        prefix = self.category.split(".")[0]
        for group in GROUPS.values():
            if prefix in group["prefixes"]:
                return group["label"]
        return LABELS.get(next((key for key in self.categories if key in LABELS), ""), "Physics")

    @property
    def field(self) -> str:
        if self.category.split(".")[0] == "astro-ph":
            return "Astronomy"
        if self.category == "cond-mat.mtrl-sci":
            return "MatSci"
        return self.group

    def url(self, scope: str) -> str:
        return f"{ROOT}/{scope}/{self.version_id}"

    def archive_row(self) -> dict:
        return {
            "arxiv_id": self.arxiv_id, "version": self.version, "arxiv_version_id": self.version_id,
            "group_name": self.group, "field": self.field, "primary_category": self.category,
            "categories": list(self.categories), "title": self.title, "authors": list(self.authors),
            "abstract": self.abstract, "published_at": self.published.isoformat(), "updated_at": self.updated.isoformat(),
        }


def clean(value: str) -> str:
    return " ".join(value.split())


def parse_id(value: str) -> tuple[str, int | None]:
    match = ID_PATTERN.fullmatch(value)
    if not match:
        raise ValueError("Use an arXiv ID such as 2412.12345, hep-th/9901001, or an explicit version.")
    version = int(match["version"]) if match["version"] else None
    if version is not None and version > 2_147_483_647:
        raise ValueError("arXiv version is outside the supported range.")
    return match["id"], version


def parse_atom(data: bytes) -> list[Paper]:
    if re.search(rb"<!\s*(?:doctype|entity)", data, re.I):
        raise ValueError("Expected plain arXiv Atom without document type declarations.")
    root = ElementTree.fromstring(data)
    if root.tag != f"{{{NAMESPACES['a']}}}feed":
        raise ValueError("Unexpected arXiv feed format.")

    results: list[Paper] = []
    for entry in root.findall("a:entry", NAMESPACES):
        def text(tag: str) -> str:
            return clean(entry.findtext(tag, default="", namespaces=NAMESPACES))

        path = urlsplit(text("a:id"))
        title = text("a:title")
        if path.path.startswith("/api/errors"):
            raise ValueError("arXiv reported an error for the query.")
        if path.hostname not in ("arxiv.org", "export.arxiv.org") or not path.path.startswith("/abs/"):
            continue
        try:
            arxiv_id, version = parse_id(unquote(path.path.removeprefix("/abs/")))
            published, updated = (datetime.fromisoformat(text(tag).replace("Z", "+00:00")).astimezone(UTC)
                                  for tag in ("a:published", "a:updated"))
        except (ValueError, OverflowError):
            continue
        category = entry.find("x:primary_category", NAMESPACES)
        primary = category.get("term", "") if category is not None else ""
        categories = tuple(dict.fromkeys(node.get("term", "") for node in entry.findall("a:category", NAMESPACES)))
        authors = tuple(clean(node.text or "") for node in entry.findall("a:author/a:name", NAMESPACES))
        abstract = text("a:summary")
        if not (version and 0 < len(title) <= 700 and 0 < len(abstract) <= 15000 and authors and len(authors) <= 400
                and all(0 < len(name) <= 250 for name in authors) and primary in categories and len(categories) <= 64
                and all(CATEGORY.fullmatch(term) for term in categories)):
            continue
        results.append(Paper(arxiv_id, version, title, authors, abstract, primary, categories, published, updated))
    return list({paper.version_id: paper for paper in results}.values())


@dataclass(frozen=True)
class Download:
    url: str
    mime: str
    body: bytes


def is_arxiv_url(url: str) -> bool:
    path = urlsplit(url)
    return path.scheme == "https" and path.netloc in ("arxiv.org", "export.arxiv.org")


def retry_after(raw: str) -> float:
    try:
        if raw.isdigit():
            return min(120, float(raw))
        return min(120, max(0, (parsedate_to_datetime(raw) - datetime.now(UTC)).total_seconds()))
    except (ValueError, TypeError, OverflowError):
        return 0


class Arxiv:
    def __init__(self, agent: str, *, session=None, clock=time.monotonic, sleep=time.sleep):
        if not re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", agent) or re.search(
            r"@(?:example\.(?:com|org|net)|localhost)\b", agent, re.I
        ):
            raise ValueError("ARXIV_USER_AGENT must identify the client and include a real contact email.")
        self.session = session if session is not None else requests.Session()
        self.agent = agent
        self.clock = clock
        self.sleep = sleep
        self.started = -float("inf")

    def download(self, url: str, accept: tuple[str, ...], limit: int, params=None) -> Download | None:
        for redirect in range(4):
            if not is_arxiv_url(url):
                raise ValueError("Unexpected download host.")
            for attempt in range(4):
                wait = 3.5 - (self.clock() - self.started)
                if wait > 0:
                    self.sleep(wait)
                self.started = self.clock()
                delay = 0.0
                try:
                    with self.session.get(url, params=params, stream=True, allow_redirects=False,
                                          headers={"User-Agent": self.agent, "Accept": ", ".join(accept)},
                                          timeout=(8, 20)) as response:
                        if response.is_redirect:
                            if redirect == 3:
                                raise ValueError("arXiv redirect limit reached.")
                            url = urljoin(response.url, response.headers["Location"])
                            params = None
                            break
                        if response.status_code in (403, 404, 410):
                            return None
                        if response.status_code == 429 or response.status_code >= 500:
                            delay = retry_after(response.headers.get("Retry-After", ""))
                        else:
                            response.raise_for_status()
                            mime = response.headers.get("Content-Type", "").split(";")[0].lower().strip()
                            if mime not in accept:
                                return None
                            content = bytearray()
                            deadline = self.clock() + 40
                            for chunk in response.iter_content(65536):
                                content.extend(chunk)
                                if len(content) > limit or self.clock() > deadline:
                                    return None
                            return Download(response.url, mime, bytes(content))
                except (requests.ConnectionError, requests.Timeout, requests.exceptions.ChunkedEncodingError) as exc:
                    if isinstance(exc, requests.exceptions.SSLError):
                        raise
                if attempt < 3:
                    self.sleep(max(2 ** attempt, delay))
            else:
                raise RuntimeError("arXiv download failed after bounded retries.")
        return None

    def query(self, **parameters) -> list[Paper]:
        result = self.download(API, ("application/atom+xml", "application/xml", "text/xml"), 2_500_000, parameters)
        if not result:
            raise RuntimeError("arXiv returned no readable Atom response.")
        return parse_atom(result.body)

    def find(self, requested: str) -> Paper | None:
        paper_id, version = parse_id(requested)
        return next((item for item in self.query(id_list=requested, max_results=1)
                     if item.arxiv_id == paper_id and (version is None or item.version == version)), None)

    def recent(self, group: str, limit: int, lookback: int) -> list[Paper]:
        end = datetime.now(UTC)
        start = end - timedelta(days=lookback)
        query = "(" + " OR ".join(f"cat:{category}" for category in GROUPS[group]["categories"]) + ")"
        query += f" AND submittedDate:[{start:%Y%m%d%H%M} TO {end:%Y%m%d%H%M}]"
        results: dict[str, Paper] = {}
        for page in range(3):
            entries = self.query(search_query=query, start=page * limit, max_results=limit,
                                 sortBy="submittedDate", sortOrder="descending")
            for paper in entries:
                if paper.group == GROUPS[group]["label"] and start <= paper.published <= end:
                    results.setdefault(paper.arxiv_id, paper)
            if len(results) >= limit or len(entries) < limit:
                break
        return sorted(results.values(), key=lambda item: (item.published, item.arxiv_id), reverse=True)[:limit]
