import semester1 from "../data/semester-1.json";
import semester2 from "../data/semester-2.json";

// Import once so later edits or deletions by the class administrator survive.
export async function ensureArchivedSchedules(db: D1Database) {
  for (const schedule of [semester1, semester2]) {
    const marker = schedule.semesterId + "-schedule-v1";
    if (await db.prepare("SELECT id FROM records WHERE id=?").bind(marker).first()) continue;
    const existing = await db.prepare("SELECT id FROM semesters WHERE id=? OR name=? ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END LIMIT 1")
      .bind(schedule.semesterId, schedule.semester, schedule.semesterId).first<{ id: string }>();
    const semesterId = existing?.id ?? schedule.semesterId;
    const statements: D1PreparedStatement[] = [
      db.prepare("INSERT OR IGNORE INTO semesters(id,name,active) VALUES (?,?,0)").bind(semesterId, schedule.semester),
    ];
    const stored = await db.prepare("SELECT id,kind,payload FROM records WHERE semester_id=?").bind(semesterId)
      .all<{ id: string; kind: string; payload: string }>();
    const rows = stored.results.map(row => ({ ...row, data: JSON.parse(row.payload) }));
    const normalize = (text: string) => text.trim().toLocaleLowerCase("id-ID");
    const lecturers = new Map<string, string>();
    function insert(id: string, kind: string, payload: Record<string, unknown>) {
      statements.push(db.prepare("INSERT OR IGNORE INTO records(id,semester_id,kind,payload) VALUES (?,?,?,?)")
        .bind(id, semesterId, kind, JSON.stringify(payload)));
    }
    for (const entry of schedule.entries) {
      let lecturerId = lecturers.get(entry.lecturer);
      if (!lecturerId) {
        lecturerId = rows.find(row => row.kind === "lecturers" && normalize(row.data.title) === normalize(entry.lecturer))?.id
          ?? schedule.semesterId + "-lecturer-" + entry.id;
        lecturers.set(entry.lecturer, lecturerId);
        insert(lecturerId, "lecturers", { title: entry.lecturer, phone: "", email: "", description: "" });
      }
      const courseId = rows.find(row => row.kind === "courses" && normalize(row.data.title) === normalize(entry.title))?.id
        ?? schedule.semesterId + "-course-" + entry.id;
      insert(courseId, "courses", { title: entry.title, lecturerId, description: "", pjNrp: "" });
      const slot = rows.find(row => row.kind === "schedule" && normalize(row.data.title) === normalize(entry.title)
        && row.data.day === entry.day && row.data.start === entry.start);
      if (!slot) insert(schedule.semesterId + "-schedule-" + entry.id, "schedule", {
        title: entry.title, day: entry.day, start: entry.start, end: entry.end,
        room: entry.room, courseId, lecturerId, description: "",
      });
    }
    insert(marker, "settings", { title: "Arsip jadwal " + schedule.semester, source: schedule.source });
    await db.batch(statements);
  }
}
