import { NextRequest, NextResponse } from "next/server";
import { archiveMode, browseArchive, parseCursor, type Cursor } from "@/lib/archive";
import { isArxivId } from "@/lib/arxiv";
import { parseField } from "@/lib/data";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawIds = params.get("ids");
  const ids = rawIds === null ? undefined : [...new Set(rawIds.split(",").filter(isArxivId))].slice(0, 100);
  if (ids?.length === 0) return NextResponse.json({ papers: [], next: null });
  let cursor: Cursor | undefined;
  try {
    cursor = parseCursor(params.get("after"));
  } catch {
    return NextResponse.json({ error: "Invalid page cursor." }, { status: 400 });
  }
  if (archiveMode() !== "live") return NextResponse.json({ error: "Archive is unavailable." }, { status: 503 });

  try {
    const page = await browseArchive({ query: params.get("q") ?? "", field: parseField(params.get("field")), ids, cursor });
    return NextResponse.json(page);
  } catch {
    return NextResponse.json({ error: "Couldn’t load the live archive." }, { status: 502 });
  }
}
