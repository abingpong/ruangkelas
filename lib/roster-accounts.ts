type Student={nrp:string;name:string};
type Existing={id:string;password_hash:string|null;must_change_password:number};
type PasswordHasher=(password:string,stored?:string)=>Promise<string>;

// Provision only missing credentials. Existing personal passwords and roles stay intact.
export async function provisionRosterAccounts(db:D1Database,students:Student[],hashPassword:PasswordHasher){
  const admin=await db.prepare("SELECT id FROM members WHERE role='admin' AND password_hash IS NOT NULL LIMIT 1").first();
  if(!admin)throw new Error("Buat akun pengurus terlebih dahulu sebelum membuat akun kelas.");
  let created=0,preserved=0,temporary=0;
  for(const student of students){
    const existing=await db.prepare("SELECT id,password_hash,must_change_password FROM members WHERE nrp=? ORDER BY password_hash IS NOT NULL DESC LIMIT 1").bind(student.nrp).first<Existing>();
    if(existing?.password_hash){
      preserved++;
      if(existing.must_change_password||await hashPassword(student.nrp,existing.password_hash)===existing.password_hash){
        await db.prepare("UPDATE members SET must_change_password=1 WHERE id=?").bind(existing.id).run();
        temporary++;
      }
      continue;
    }
    const passwordHash=await hashPassword(student.nrp);
    if(existing){
      const result=await db.prepare("UPDATE members SET name=?,password_hash=?,must_change_password=1 WHERE id=? AND password_hash IS NULL").bind(student.name,passwordHash,existing.id).run();
      if(result.meta.changes){created++;temporary++;}
    }else{
      const result=await db.prepare("INSERT OR IGNORE INTO members(id,email,name,nrp,class_name,role,username,password_hash,must_change_password) VALUES (?,?,?,?,?,'student',NULL,?,1)").bind(crypto.randomUUID(),"nrp:"+student.nrp,student.name,student.nrp,"D4 Teknik Komputer C",passwordHash).run();
      if(result.meta.changes){created++;temporary++;}
    }
  }
  return {rosterCount:students.length,created,preserved,temporary};
}
