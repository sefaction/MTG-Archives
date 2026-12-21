/** Direct installs keep their public Host and port. A reverse proxy may also
 * serve the explicitly configured origin. Forwarded headers alone are not
 * evidence of proxy trust. */
export function hasBrowserOrigin(request: Request, baseUrl = process.env.APP_BASE_URL) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const protocol = new URL(request.url).protocol;
    if (protocol !== "http:" && protocol !== "https:") return false;
    const expected = new URL(`${protocol}//${host}`);
    if (origin === expected.origin) return true;
    if (!baseUrl) return false;
    const external = new URL(baseUrl);
    return (external.protocol === "http:" || external.protocol === "https:") &&
      !external.username && !external.password && external.pathname === "/" &&
      !external.search && !external.hash && origin === external.origin;
  } catch {
    return false;
  }
}

export function browserWriteError(request: Request, json = false) {
  if (!hasBrowserOrigin(request)) {
    return Response.json({ error: "Request origin unavailable" }, { status: 403 });
  }
  if (json && request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "Use application/json for this request." }, { status: 415 });
  }
  return null;
}
