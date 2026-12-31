import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const backupDir = path.join(root, ".firebase-export-backup");
const targets = [
  { from: path.join(root, "app", "api"), to: path.join(backupDir, "api") },
  { from: path.join(root, "middleware.ts"), to: path.join(backupDir, "middleware.ts") },
];

fs.rmSync(backupDir, { recursive: true, force: true });
fs.mkdirSync(backupDir, { recursive: true });

try {
  for (const t of targets) {
    if (fs.existsSync(t.from)) {
      fs.cpSync(t.from, t.to, { recursive: true });
      fs.rmSync(t.from, { recursive: true, force: true });
    }
  }

  console.log("Building static export for Firebase Hosting into out/...");
  execSync("npx next build", {
    stdio: "inherit",
    env: { ...process.env, FIREBASE_EXPORT: "1" },
  });
} finally {
  for (const t of targets) {
    if (fs.existsSync(t.to)) {
      fs.rmSync(t.from, { recursive: true, force: true });
      fs.cpSync(t.to, t.from, { recursive: true });
    }
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
}
