const arxivId = /^(?:\d{4}\.\d{4,5}|[a-z][a-z.-]*\/\d{7})$/;

export function isArxivId(value: string): boolean {
  return arxivId.test(value);
}

export function decodePaperId(segment: string): string {
  return segment.replace("~", "/");
}

export function isArxivRequestId(value: string): boolean {
  return value.length <= 55 && (isArxivId(value) || isArxivId(value.replace(/v[1-9]\d{0,8}$/, "")));
}
