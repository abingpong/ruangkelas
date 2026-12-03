import fs from "node:fs/promises";
import path from "node:path";
import { Miniflare } from "miniflare";
import { hashPassword } from "../lib/passwords.ts";
import { provisionRosterAccounts } from "../lib/roster-accounts.ts";
const config=JSON.parse(await fs.readFile("scripts/local-db.json","utf8"));
const roster=JSON.parse((await fs.readFile("data/class-roster.json","utf8")).replace(/^\uFEFF/,""));
const binding=config.d1_databases[0];
const miniflare=new Miniflare({
  modules:true,
  script:"export default {fetch(){return new Response('local account setup')}}",
  d1Databases:{DB:binding.database_id},
  d1Persist:path.resolve(".wrangler/state/v3/d1"),
  cf:false,
});
try{
  const db=await miniflare.getD1Database("DB");
  const result=await provisionRosterAccounts(db,roster.students,hashPassword);
  console.log(JSON.stringify(result));
}finally{await miniflare.dispose();}
