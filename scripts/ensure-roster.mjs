// The real class roster (names + NRP) is private and not committed. A fresh clone gets the dummy example
// so it can build; production builds run where the real data/class-roster.json exists.
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const roster = fileURLToPath(new URL("../data/class-roster.json", import.meta.url));
if (!existsSync(roster)) {
  copyFileSync(fileURLToPath(new URL("../data/class-roster.example.json", import.meta.url)), roster);
  console.warn("data/class-roster.json belum ada; memakai data contoh dari data/class-roster.example.json.");
}
