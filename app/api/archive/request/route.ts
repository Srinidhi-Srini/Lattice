import { NextRequest, NextResponse } from "next/server";
import { requestArchivePaper, requestsEnabled } from "@/lib/archive";
import { isArxivRequestId } from "@/lib/arxiv";

export async function POST(request: NextRequest) {
  if (!requestsEnabled()) return NextResponse.json({ error: "Paper requests are closed." }, { status: 503 });
  if (request.headers.get("content-type") !== "application/json") {
    return NextResponse.json({ error: "Expected JSON." }, { status: 415 });
  }
  const reader = request.body?.getReader();
  let text = "";
  if (!reader) return NextResponse.json({ error: "Enter an arXiv ID." }, { status: 400 });
  const decoder = new TextDecoder();
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 256) {
        await reader.cancel();
        return NextResponse.json({ error: "Request is too large." }, { status: 413 });
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    const body: unknown = JSON.parse(text);
    const id = body && typeof body === "object" && "id" in body && typeof body.id === "string" ? body.id.trim() : "";
    if (!isArxivRequestId(id)) return NextResponse.json({ error: "Enter an arXiv ID." }, { status: 400 });
    try {
      const result = await requestArchivePaper(id);
      return NextResponse.json(result, { status: result.state === "rate_limited" ? 429 : 200 });
    } catch {
      return NextResponse.json({ error: "Paper requests are unavailable." }, { status: 502 });
    }
  } catch {
    return NextResponse.json({ error: "Enter an arXiv ID." }, { status: 400 });
  }
}
