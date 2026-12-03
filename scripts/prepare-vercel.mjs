import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const read = async file => JSON.parse((await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
const deployment = await read(path.join(root, ".cloudflare/deployment.json"));
const origin = new URL(deployment.url);
if (origin.protocol !== "https:" || !origin.hostname.endsWith(".workers.dev") || origin.origin !== deployment.url) throw Error("Alamat backend Cloudflare tidak valid.");
const target = path.join(root, "deploy/vercel-gateway");
const config = await read(path.join(target, "vercel.json"));
delete config.rewrites;
// Route before filesystem matching so gateway files never replace the real app.
config.routes = [{ src: "/(.*)", dest: origin.origin + "/$1" }];
await fs.writeFile(path.join(target, "vercel.json"), JSON.stringify(config, null, 2) + "\n");
console.log("Gateway siap: " + target + "\nBackend: " + origin.origin + "\nDeploy hanya folder gateway, bukan seluruh source beserta file privat.");
