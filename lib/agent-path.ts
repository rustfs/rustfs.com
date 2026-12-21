export function sitePath(path: string | null, origin: string): string | null {
  if (!path || !path.startsWith("/") || path.includes("//") || /[^a-zA-Z0-9/._~-]/.test(path)) {
    return null;
  }
  const url = new URL(path, origin);
  return url.origin === origin && url.pathname === path ? path : null;
}

export function humanRoute(path: string | null, origin: string): string {
  const route = sitePath(path, origin);
  if (!route || route === "/agent" || route === "/agent/") return "/";
  return route.endsWith("/") ? route : `${route}/`;
}

export function curlForDocument(origin: string, path: string): string {
  const doc = sitePath(path, origin);
  if (!doc) throw new TypeError("Invalid document path");
  return doc.endsWith("/index.md")
    ? `curl -H "Accept: text/markdown" '${origin}${doc.slice(0, -"index.md".length)}'`
    : `curl -s '${origin}${doc}'`;
}
