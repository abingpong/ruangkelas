import schedule from "../data/semester-3.json";
import {lecturerDisplayName,lecturerDirectory} from "./lecturer-directory";
import {ensureArchivedSchedules} from "./archived-schedules";

const importMarker = "initial-schedule-semester-3-v1";
const normalize = (text: string) => text.trim().toLocaleLowerCase("id-ID");
const lecturerKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// Apply the owner's supplied timetable once. The marker preserves later admin edits/deletions.
export async function ensureInitialSchedule(db: D1Database) {
  const loaded = await db.prepare("SELECT id FROM records WHERE id=?").bind(importMarker).first();
  if (loaded) return;
  await ensureArchivedSchedules(db);
  const semester = await db.prepare("SELECT id FROM semesters WHERE id=?").bind(schedule.semesterId).first();
  if (!semester) return;

  const existing = await db.prepare("SELECT id,kind,payload FROM records WHERE semester_id=?").bind(schedule.semesterId).all<{ id: string; kind: string; payload: string }>();
  const rows = existing.results.map((row) => ({ ...row, data: JSON.parse(row.payload) }));
  const statements: D1PreparedStatement[] = [];
  const lecturers = new Map<string, string>();

  function insert(id: string, kind: string, payload: Record<string, unknown>) {
    statements.push(db.prepare("INSERT OR IGNORE INTO records(id,semester_id,kind,payload) VALUES (?,?,?,?)").bind(id, schedule.semesterId, kind, JSON.stringify(payload)));
  }

  for (const entry of schedule.entries) {
    let lecturerId = lecturers.get(entry.lecturer);
    if (!lecturerId) {
      const existingLecturer = rows.find((row) => row.kind === "lecturers" && normalize(lecturerDisplayName(row.data.title)) === normalize(lecturerDisplayName(entry.lecturer)));
      lecturerId = existingLecturer?.id ?? "s3-lecturer-" + lecturerKey(entry.lecturer);
      lecturers.set(entry.lecturer, lecturerId);
      if (!existingLecturer) insert(lecturerId, "lecturers", { title: lecturerDisplayName(entry.lecturer), phone: "", email: "", description: "", nameSourceUrl: lecturerDirectory.sourceUrl, nameCheckedAt: lecturerDirectory.checkedAt });
    }
    const existingCourse = rows.find((row) => row.kind === "courses" && normalize(row.data.title) === normalize(entry.title));
    const courseId = existingCourse?.id ?? "s3-course-" + entry.id;
    if (!existingCourse) insert(courseId, "courses", { title: entry.title, description: "", lecturerId });
    const existingSlot = rows.find((row) => row.kind === "schedule" && normalize(row.data.title) === normalize(entry.title) && row.data.day === entry.day && row.data.start === entry.start);
    if (!existingSlot) insert("s3-schedule-" + entry.id, "schedule", { title: entry.title, day: entry.day, start: entry.start, end: entry.end, room: entry.room, courseId, lecturerId, description: "" });
  }
  insert(importMarker, "settings", { title: "Jadwal awal semester 3", source: schedule.source });
  await db.batch(statements);
}
