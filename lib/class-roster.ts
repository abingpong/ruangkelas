import roster from "../data/class-roster.json";

const names = new Map(roster.students.map((student) => [student.nrp, student.name]));
const rosterMarker = "class-roster-names-v2";

export function isClassStudent(nrp: string) { return names.has(nrp.trim()); }

export function studentNameForNrp(nrp: string) {
  return names.get(nrp.trim()) ?? nrp.trim();
}

// Populate existing provisioned class accounts once; public sign-up is disabled.
// This imports names only and never creates credentials or chooses passwords.
export async function ensureRosterNames(db: D1Database) {
  if (await db.prepare("SELECT id FROM records WHERE id=?").bind(rosterMarker).first()) return;
  if (!await db.prepare("SELECT id FROM semesters WHERE id='semester-3-initial'").first()) return;
  await db.batch([
    ...roster.students.map((student) => db.prepare("UPDATE members SET name=? WHERE nrp=?").bind(student.name, student.nrp)),
    db.prepare("INSERT OR IGNORE INTO records(id,semester_id,kind,payload) VALUES (?,'semester-3-initial','settings',?)").bind(rosterMarker, JSON.stringify({title:"Nama mahasiswa kelas",source:roster.source})),
  ]);
}
