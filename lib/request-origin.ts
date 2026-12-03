// Trust only explicitly configured HTTPS sites; never trust arbitrary forwarded hosts.
export function isTrustedRequestOrigin(request: Request, publicOrigins = "") {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  if (origin === new URL(request.url).origin) return true;
  return publicOrigins.split(",").some((value) => {
    try {
      const site = new URL(value.trim());
      return site.protocol === "https:" && !site.username && !site.password &&
        site.origin === value.trim() && origin === site.origin &&
        request.headers.get("x-forwarded-host") === site.host &&
        request.headers.get("x-forwarded-proto") === "https";
    } catch { return false; }
  });
}
