"""Discover arXiv papers, stage visual drafts, and publish reviewed revisions."""

import argparse
import json
import os
import sys
from itertools import zip_longest
from pathlib import Path
from xml.etree.ElementTree import ParseError

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    __package__ = "pipeline"

import requests
from dotenv import load_dotenv

from .arxiv import GROUPS, Arxiv, parse_id
from .evidence import acquire
from .fixtures import offline_papers
from .storage import ArchiveStore
from .storyboard import FORMAT_VERSION, GeminiStoryboard, StoryboardError, add_abstract_limit


def bounded(lower: int, upper: int):
    def parse(value: str):
        number = int(value)
        if not lower <= number <= upper:
            raise argparse.ArgumentTypeError(f"Expected a value between {lower} and {upper}.")
        return number
    return parse


def parameters(argv):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--offline-fixture", action="store_true", help="Run against four synthetic sources.")
    mode.add_argument("--paper", metavar="ARXIV_ID", help="Request a draft for one modern or legacy arXiv ID.")
    mode.add_argument("--approve", metavar="VERSIONED_ARXIV_ID", help="Publish this exact revision after editorial review.")
    mode.add_argument("--process-queue", action="store_true", help="Process the bounded public request queue.")
    mode.add_argument("--review", metavar="VERSIONED_ARXIV_ID", help="Read this exact draft for editorial review.")
    parser.add_argument("--dry-run", action="store_true", help="Output one visual summary without writing to Supabase.")
    parser.add_argument("--group", choices=tuple(GROUPS), action="append", help="Limit discovery to selected groups.")
    parser.add_argument("--per-group", type=bounded(1, 10), default=2)
    parser.add_argument("--candidate-limit", type=bounded(1, 50), default=12)
    parser.add_argument("--lookback-days", type=bounded(1, 30), default=7)
    parser.add_argument("--max-summaries", type=bounded(1, 30), default=8)
    args = parser.parse_args(argv)
    if args.candidate_limit < args.per_group:
        parser.error("--candidate-limit must be at least --per-group.")
    if args.dry_run and (args.approve or args.review or args.process_queue):
        parser.error("Review, approval, and queue processing require the archive.")
    return args


def required(name):
    value = os.getenv(name, "").strip()
    if not value:
        raise ValueError(f"Set {name} before running this command.")
    return value


def store():
    return ArchiveStore(required("SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"))


def generate(client, paper, generator):
    inventory = acquire(client, paper)
    add_abstract_limit(inventory)
    if len(inventory.evidence) < 4:
        raise StoryboardError("Insufficient evidence for a visual summary.")
    return generator().create(inventory)


def process_queue(client, archive, generator, budget):
    outcomes = {"review": 0, "ready": 0, "unavailable": 0}
    for _ in range(budget):
        request = archive.claim()
        if request is None:
            break
        request_id, ticket = request["request_id"], request["ticket"]
        canonical = None
        try:
            paper = client.find(request_id)
            state = "unavailable"
            if paper:
                canonical = paper.arxiv_id
                archive.index(paper)
                cached = archive.revision(paper.arxiv_id, paper.version, FORMAT_VERSION)
                if not cached:
                    summary = generate(client, paper, generator)
                    archive.save(paper, summary, generator().model)
                    cached = archive.revision(paper.arxiv_id, paper.version, FORMAT_VERSION)
                if not cached:
                    raise RuntimeError("Draft write could not be confirmed.")
                state = "ready" if cached["reviewed_at"] else "review"
        except StoryboardError as exc:
            print(f"{request_id}: {exc}", file=sys.stderr)
            state = "unavailable"
        except (ValueError, ParseError, RuntimeError, requests.RequestException):
            archive.finish(request_id, ticket, "retry", canonical)
            raise
        if archive.finish(request_id, ticket, state, canonical):
            outcomes[state] += 1
    print(json.dumps(outcomes))
    return 0


def execute(args):
    if args.offline_fixture:
        rows = offline_papers()
        print(json.dumps(rows[0] if args.dry_run else rows, ensure_ascii=False, indent=2))
        return 0

    load_dotenv()
    if args.review or args.approve:
        arxiv_id, version = parse_id(args.review or args.approve)
        if version is None:
            raise ValueError("Review and approval require an explicit version, such as 2412.12345v1.")
        archive = store()
        if args.review:
            entry = archive.revision(arxiv_id, version)
            if entry is None:
                raise ValueError("This paper version has no visual draft.")
            print(json.dumps(entry, ensure_ascii=False, indent=2))
        else:
            print(json.dumps({"arxiv_id": arxiv_id, "version": version, "approved": archive.approve(arxiv_id, version)}))
        return 0

    client = Arxiv(required("ARXIV_USER_AGENT"))
    archive = None if args.dry_run else store()
    model_client = None

    def generator():
        nonlocal model_client
        if model_client is None:
            model = os.getenv("GEMINI_MODEL", "").strip() or "gemini-2.5-flash"
            art_model = "" if args.dry_run else os.getenv("GEMINI_ART_MODEL", "").strip()
            model_client = GeminiStoryboard(required("GEMINI_API_KEY"), model, art_model)
        return model_client

    if args.process_queue:
        return process_queue(client, archive, generator, args.max_summaries)
    if args.paper:
        paper = client.find(args.paper)
        if paper is None:
            raise ValueError("No matching paper was returned by arXiv.")
        batches = [[paper]]
    else:
        groups = dict.fromkeys(args.group or GROUPS)
        batches = [client.recent(group, args.candidate_limit, args.lookback_days) for group in groups]

    seen = set()
    per_group: dict[str, int] = {}
    counts = {"drafts": 0, "indexed": 0, "cached": 0, "pending": 0}
    attempts = 0
    limit = 1 if args.dry_run else args.max_summaries
    for batch in zip_longest(*batches):
        for paper in batch:
            if not paper or paper.arxiv_id in seen or per_group.get(paper.group, 0) >= args.per_group:
                continue
            if attempts >= limit:
                break
            seen.add(paper.arxiv_id)
            if archive:
                counts["indexed"] += int(archive.index(paper))
                if archive.revision(paper.arxiv_id, paper.version, FORMAT_VERSION):
                    counts["cached"] += 1
                    continue
            attempts += 1
            try:
                summary = generate(client, paper, generator)
            except StoryboardError as exc:
                counts["pending"] += 1
                print(f"{paper.version_id}: {exc}", file=sys.stderr)
                continue
            if not archive:
                print(json.dumps({**paper.archive_row(), "summary": summary}, ensure_ascii=False, indent=2))
                return 0
            if archive.save(paper, summary, generator().model):
                counts["drafts"] += 1
                per_group[paper.group] = per_group.get(paper.group, 0) + 1
            else:
                counts["cached"] += 1
        if attempts >= limit:
            break

    if args.dry_run:
        raise ValueError("No paper yielded a validated visual summary.")
    print(json.dumps(counts))
    return 0


def main(argv=None):
    try:
        return execute(parameters(argv))
    except (ValueError, ParseError, RuntimeError, requests.RequestException) as exc:
        print(f"Lattice ingestion: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
