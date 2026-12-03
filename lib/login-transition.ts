import { safeReturnTo } from "./class-routes";

const entryKey = "tkc_class_entry";
const entryMaxAge = 60_000;

export function enterClass(next: string) {
  const path = safeReturnTo(next);
  try {
    sessionStorage.setItem(entryKey, JSON.stringify({ path, at: Date.now() }));
  } catch {}
  window.location.assign(path);
}

export function consumeClassEntry() {
  try {
    const raw = sessionStorage.getItem(entryKey);
    if (!raw) return false;
    sessionStorage.removeItem(entryKey);
    const entry = JSON.parse(raw);
    const age = Date.now() - entry.at;
    return entry.path === safeReturnTo(window.location.pathname) && age >= 0 && age < entryMaxAge;
  } catch {
    return false;
  }
}
