"""Supabase storage. Validated drafts become public only after approval."""

from datetime import UTC, datetime
from urllib.parse import urlsplit

import base64
import json

import requests

from .arxiv import Paper
from .storyboard import VALIDATOR


class ArchiveStore:
    def __init__(self, url: str, key: str):
        address = urlsplit(url)
        if (address.username or address.password or address.query or address.fragment or address.path not in ("", "/")
                or not address.hostname or (address.scheme != "https" and not (
                    address.scheme == "http" and address.hostname in ("127.0.0.1", "localhost", "::1")))):
            raise ValueError("SUPABASE_URL must be an HTTPS project origin or an HTTP localhost origin.")
        if not key.startswith("sb_secret_"):
            try:
                segment = key.split(".")[1]
                role = json.loads(base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4)))["role"]
            except (IndexError, KeyError, ValueError, TypeError):
                role = None
            if role != "service_role":
                raise ValueError("SUPABASE_SERVICE_ROLE_KEY must be a secret or service-role key.")
        self.url = url.rstrip("/") + "/rest/v1/"
        self.session = requests.Session()
        self.headers = {"apikey": key}
        if key.startswith("eyJ"):
            self.headers["Authorization"] = f"Bearer {key}"

    def request(self, method: str, table: str, *, params=None, body=None, prefer=None) -> list:
        headers = dict(self.headers)
        if prefer:
            headers["Prefer"] = prefer
        response = self.session.request(method, self.url + table, params=params, json=body, headers=headers,
                                        allow_redirects=False, timeout=(8, 20))
        if not 200 <= response.status_code < 300:
            raise RuntimeError(f"Supabase {table} request failed (HTTP {response.status_code}).")
        payload = response.json()
        if not isinstance(payload, list):
            raise RuntimeError("Supabase returned an unexpected response.")
        return payload

    def revision(self, arxiv_id: str, version: int | None = None, format_version: int | None = None) -> dict | None:
        params = {"arxiv_id": f"eq.{arxiv_id}", "order": "version.desc,format_version.desc", "limit": "1"}
        if format_version is not None:
            params["format_version"] = f"eq.{format_version}"
        if version is not None:
            params["version"] = f"eq.{version}"
        rows = self.request("GET", "lattice_visual_revisions", params=params)
        return rows[0] if rows else None

    def index(self, paper: Paper) -> bool:
        rows = self.request("POST", "lattice_papers", body=paper.archive_row(),
                            prefer="resolution=ignore-duplicates,return=representation")
        return bool(rows)

    def save(self, paper: Paper, summary: dict, model: str) -> bool:
        VALIDATOR.validate(summary)
        if summary["paperVersion"] != paper.version_id or summary["sourceScope"].startswith("demo-"):
            raise ValueError("A draft must match its live paper revision.")
        rows = self.request("POST", "lattice_visual_revisions",
                            body={"arxiv_id": paper.arxiv_id, "version": paper.version, "format_version": summary["formatVersion"],
                                  "summary": summary, "model": model},
                            prefer="resolution=ignore-duplicates,return=representation")
        return bool(rows)

    def approve(self, arxiv_id: str, version: int) -> bool:
        revision = self.revision(arxiv_id, version)
        if revision is None:
            raise ValueError("This paper version has no visual draft.")
        VALIDATOR.validate(revision["summary"])
        rows = self.request("PATCH", "lattice_visual_revisions",
                            params={"arxiv_id": f"eq.{arxiv_id}", "version": f"eq.{version}",
                                    "format_version": f"eq.{revision['format_version']}", "reviewed_at": "is.null"},
                            body={"reviewed_at": datetime.now(UTC).isoformat()}, prefer="return=representation")
        return bool(rows)

    def claim(self) -> dict | None:
        rows = self.request("POST", "rpc/claim_lattice_visual_request", body={})
        return rows[0] if rows else None

    def finish(self, request_id: str, ticket: int, state: str, paper_id: str | None = None) -> bool:
        rows = self.request("PATCH", "lattice_visual_requests",
                            params={"requested_id": f"eq.{request_id}", "attempts": f"eq.{ticket}", "status": "eq.processing"},
                            body={"status": state, "resolved_id": paper_id}, prefer="return=representation")
        return bool(rows)
