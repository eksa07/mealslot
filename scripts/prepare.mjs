import { mkdir, writeFile, cp, copyFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";

const dir = path.resolve("..","MealSlot-Deploy-"+Date.now());
await mkdir(dir);
for (const f of ["package.json","package-lock.json","next.config.mjs","jsconfig.json"])
  await copyFile(f,path.join(dir,f));
for (const folder of ["src","public"]) await cp(folder,path.join(dir,folder),{recursive:true,
  filter: file=> !path.basename(file).startsWith(".") && !/\.(pem|key|bak|zip|sql|log)$/i.test(file)});
await mkdir(path.join(dir,"scripts"));
for (const f of ["initialize.mjs","demo-schema.sql"]) await copyFile("scripts/"+f,path.join(dir,"scripts",f));
await writeFile(path.join(dir,".gitignore"),".env*\nnode_modules/\n.next/\n.mealslot-media/\n*.log\n");
await writeFile(path.join(dir,".nvmrc"),"24\n");
await writeFile(path.join(dir,"railway.json"),JSON.stringify({
  build:{buildCommand:"npm run build"},
  deploy:{startCommand:"npm run demo:start",healthcheckPath:"/api/health",healthcheckTimeout:180,restartPolicyType:"ON_FAILURE",restartPolicyMaxRetries:3}
},null,2));
console.log("Folder khusus GitHub:",dir);
console.log("Periksa src dan public sebelum unggah. Rahasiakan nilai berikut dan simpan di pengelola sandi.");
console.log("JWT_SECRET="+randomBytes(40).toString("hex"));
console.log("DEMO_OWNER_PASSWORD="+randomBytes(18).toString("hex"));
