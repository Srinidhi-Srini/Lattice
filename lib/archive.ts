import { isArxivId } from "./arxiv";
import { fields, type ArchivePaper, type Field, type Filter } from "./types";
import { isVisualSummary } from "./visualValidation";

export type ArchiveMode = "demo" | "live" | "invalid";
export type Cursor = { date: string; id: string };
export type ArchivePage = { papers: ArchivePaper[]; next: Cursor | null };

function isPublicKey(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8")).role === "anon";
  } catch {
    return false;
  }
}

function config() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!value || !key || !isPublicKey(key)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
    return { url, key };
  } catch {
    return null;
  }
}

export function archiveMode(): ArchiveMode {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return "demo";
  return config() ? "live" : "invalid";
}

export function readerConnection() {
  const credentials = config();
  return credentials ? { url: credentials.url.origin, key: credentials.key } : null;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
}

export function parseCursor(value: string | null): Cursor | undefined {
  if (!value) return undefined;
  const [date, id, extra] = value.split("|");
  if (!isTimestamp(date) || !id || !isArxivId(id) || extra !== undefined) throw new Error("Invalid archive cursor.");
  return { date, id };
}

function stringList(value: unknown, limit: number): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= limit
    && value.every((entry) => typeof entry === "string" && !!entry.trim() && entry.length <= 250);
}

export function parseArchivePaper(value: unknown): ArchivePaper {
  if (!value || typeof value !== "object") throw new Error("Invalid paper record.");
  const row = value as Record<string, unknown>;
  const { arxiv_id, arxiv_version_id, field, primary_category, categories, title, authors, abstract, published_at, summary } = row;
  if (typeof arxiv_id !== "string" || !isArxivId(arxiv_id)
      || typeof arxiv_version_id !== "string" || !arxiv_version_id.startsWith(`${arxiv_id}v`)
      || !/^[1-9]\d*$/.test(arxiv_version_id.slice(arxiv_id.length + 1))
      || typeof field !== "string" || !fields.includes(field as Field)
      || typeof primary_category !== "string" || !stringList(categories, 64) || !categories.includes(primary_category)
      || typeof title !== "string" || !title.trim() || title.length > 700 || !stringList(authors, 400)
      || typeof abstract !== "string" || !abstract.trim() || abstract.length > 15000
      || !isTimestamp(published_at)) throw new Error("Invalid paper metadata.");

  return {
    id: arxiv_id,
    field: field as Field,
    category: primary_category,
    categories,
    title,
    authors,
    abstract,
    date: published_at,
    summary: isVisualSummary(summary, arxiv_version_id) ? summary : null,
    arxivUrl: `https://arxiv.org/abs/${arxiv_version_id}`,
    readMinutes: 2,
  };
}

async function rpc(name: string, payload: Record<string, unknown>): Promise<unknown> {
  const credentials = config();
  if (!credentials) throw new Error("Live archive is unavailable.");
  const { url, key } = credentials;
  const response = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: "POST",
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Live archive lookup failed.");
  return response.json();
}

export async function browseArchive(options: { query?: string; field?: Filter; ids?: readonly string[]; cursor?: Cursor }): Promise<ArchivePage> {
  const body = await rpc("browse_lattice_archive", {
    p_query: options.query?.slice(0, 120) ?? "",
    p_field: options.field ?? "All",
    p_ids: options.ids ?? null,
    p_before_date: options.cursor?.date ?? null,
    p_before_id: options.cursor?.id ?? null,
  });
  if (!Array.isArray(body) || body.length > 21) throw new Error("Invalid archive response.");
  const papers = body.slice(0, 20).map(parseArchivePaper);
  const last = papers.at(-1);
  return { papers, next: body.length > 20 && last ? { date: last.date, id: last.id } : null };
}

const requestStates = ["queued", "processing", "review", "ready", "unavailable", "retry", "rate_limited", "invalid"] as const;
export type RequestState = (typeof requestStates)[number];
export type PaperRequestResult = { state: RequestState; paperId: string | null };

export function requestsEnabled() {
  return archiveMode() === "live" && process.env.LATTICE_ENABLE_REQUESTS === "1";
}

export async function requestArchivePaper(id: string): Promise<PaperRequestResult> {
  const response = await rpc("request_lattice_visual", { p_requested_id: id });
  if (!Array.isArray(response) || response.length !== 1 || !requestStates.includes(response[0]?.state)) {
    throw new Error("Invalid request response.");
  }
  const { state, paper_id } = response[0];
  return { state, paperId: typeof paper_id === "string" && isArxivId(paper_id) ? paper_id : null };
}
