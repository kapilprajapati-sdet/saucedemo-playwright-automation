import fs from "fs";
import path from "path";

/**
 * Local runs start with empty diagnostics; otherwise the shard file would keep
 * growing with the logs of every earlier run. CI prepares the folder itself.
 */
export default function globalSetup() {
  if (process.env.CI) return;
  const dir = path.resolve(process.env.PW_DIAGNOSTICS_DIR || "diagnostics");
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (/^shard-\d+\.json/.test(name)) fs.rmSync(path.join(dir, name), { force: true });
  }
}
