// Remove browser download copy counters, preserving years and chapter ranges.
export function cleanModuleTitle(title: string) {
  return title.replace(/(?:[\s_]*\(\d{1,3}\))+\s*$/u, "").trim();
}
