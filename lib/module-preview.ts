/** Only known Google file URLs may become embedded frames. */
export function drivePreviewUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    let id: string | null = null;
    if (url.hostname === "drive.google.com") {
      id = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1] ??
        (["/open", "/uc"].includes(url.pathname) ? url.searchParams.get("id") : null);
    } else if (url.hostname === "docs.google.com") {
      id = url.pathname.match(/^\/(?:document|presentation|spreadsheets)\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1] ?? null;
    }
    if (!id || !/^[A-Za-z0-9_-]{10,200}$/.test(id)) return null;
    const preview = new URL("https://drive.google.com/file/d/" + id + "/preview");
    const resourceKey = url.searchParams.get("resourcekey");
    if (resourceKey && /^[A-Za-z0-9_-]{1,200}$/.test(resourceKey)) preview.searchParams.set("resourcekey", resourceKey);
    return preview.toString();
  } catch {
    return null;
  }
}
