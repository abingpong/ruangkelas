import directory from "../data/lecturer-directory.json";
export const lecturerDirectory=directory;
export const lecturerTitlesMarker="lecturer-titles-pens-2026-11-01-v1";
const normalized=(name:string)=>name.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("id-ID");
export function officialLecturer(name:string){
  const key=normalized(name);
  return directory.lecturers.find(lecturer=>normalized(lecturer.name)===key||normalized(lecturer.displayName)===key);
}
export function lecturerDisplayName(name:string){return officialLecturer(name)?.displayName||name;}

// Update matching names once, retaining record IDs, contacts, and timetable links.
export async function ensureLecturerTitles(db:D1Database){
  if(await db.prepare("SELECT id FROM records WHERE id=?").bind(lecturerTitlesMarker).first())return;
  const semester=await db.prepare("SELECT id FROM semesters ORDER BY rowid LIMIT 1").first<{id:string}>();
  if(!semester)return;
  const records=await db.prepare("SELECT id,payload FROM records WHERE kind='lecturers'").all<{id:string;payload:string}>();
  const statements:D1PreparedStatement[]=[];
  for(const record of records.results){
    const payload=JSON.parse(record.payload);
    if(typeof payload.title!=="string")continue;
    const official=officialLecturer(payload.title);
    if(!official||payload.title===official.displayName)continue;
    const next={...payload,title:official.displayName,nameSourceUrl:directory.sourceUrl,nameCheckedAt:directory.checkedAt};
    statements.push(db.prepare("UPDATE records SET payload=? WHERE id=? AND payload=?").bind(JSON.stringify(next),record.id,record.payload));
  }
  statements.push(db.prepare("INSERT OR IGNORE INTO records(id,semester_id,kind,payload) VALUES (?,?,'settings',?)").bind(lecturerTitlesMarker,semester.id,JSON.stringify({title:"Gelar dosen dari direktori resmi PENS",source:directory.sourceUrl,checkedAt:directory.checkedAt})));
  await db.batch(statements);
}
