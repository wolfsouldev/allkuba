import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
const dir = await mkdtemp(path.join(tmpdir(), "allkuba-test-"));
const env = {
  ...process.env,
  DATABASE_URL: "file:" + dir + "/qa.db",
  UPLOAD_DIR: dir + "/uploads",
  BETTER_AUTH_SECRET: randomBytes(40).toString("hex"),
  ADMIN_PASSWORD: randomBytes(18).toString("hex"),
  ADMIN_USERNAME: "qaadmin",
  BETTER_AUTH_URL: "http://127.0.0.1:" + (process.env.E2E_PORT || "4179"),
  NEXT_TELEMETRY_DISABLED: "1",
};
try {
  for (const [cmd, args] of [
    ["node_modules/.bin/prisma", ["migrate", "deploy"]],
    [process.execPath, ["scripts/admin.mjs"]],
    ["node_modules/.bin/playwright", ["test"]],
  ]) {
    const p = spawnSync(cmd, args, { env, stdio: "inherit" });
    if (p.status !== 0) {
      process.exitCode = p.status || 1;
      break;
    }
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
