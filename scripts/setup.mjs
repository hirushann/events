// `npm run setup`: local development from a fresh clone (after `npm install`).
// Creates .env.local if missing, starts MySQL in Docker, applies migrations and seeds demo data. Safe to re-run
// (the seed recreates the demo event).
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const run = (cmd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
};

if (!existsSync(".env.local")) {
  const env = readFileSync(".env.example", "utf8").replace(/^AUTH_SECRET=$/m, `AUTH_SECRET=${randomBytes(32).toString("base64")}`);
  writeFileSync(".env.local", env);
  console.log("Created .env.local from .env.example (with a new AUTH_SECRET). Add your email to PLATFORM_ADMIN_EMAILS.");
}

// Compose only reads .env by default; MYSQL_PORT lives in .env.local.
run("docker compose --env-file .env.local up -d --wait");
run("npx prisma migrate deploy");
run("npx prisma generate"); // a dev server started before a schema change needs a restart after this
run("npx prisma db seed");
console.log("\nReady: npm run dev, then sign in at http://localhost:3000/login with the demo login printed above.");
