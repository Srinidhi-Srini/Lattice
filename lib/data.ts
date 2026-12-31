import { papers } from "./mockData";
import { fields, type DemoPaper, type Filter, type Paper } from "./types";

export function paperById(id: string): DemoPaper | undefined {
  return papers.find((paper) => paper.id === id);
}

export function paperPath(id: string) {
  return `/paper/${encodeURIComponent(id.replace("/", "~"))}`;
}

export function parseField(value: string | null): Filter {
  return fields.find((field) => field === value) ?? "All";
}

export function filterPapers(collection: readonly Paper[], field: Filter, query: string) {
  const term = query.trim().toLowerCase();

  return collection.filter((paper) => {
    if (field !== "All" && field !== paper.field) return false;

    return [paper.title, paper.category, ...paper.authors, ...("categories" in paper ? paper.categories : [])].some((value) =>
      value.toLowerCase().includes(term),
    );
  });
}

export function feedUrl(path: "/" | "/saved", field: Filter, query: string) {
  const params = new URLSearchParams();
  if (field !== "All") params.set("field", field);
  if (query) params.set("q", query);
  return params.size ? `${path}?${params}` : path;
}
