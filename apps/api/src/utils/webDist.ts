import fs from "fs";
import path from "path";
import { env } from "../config/env";

export function resolveWebDistDir() {
  if (env.WEB_DIST_DIR) {
    return path.resolve(process.cwd(), env.WEB_DIST_DIR);
  }

  const cwd = process.cwd();
  const candidates = [
    path.resolve(cwd, "apps/web/dist"),
    path.resolve(cwd, "web/dist"),
    path.resolve(cwd, "..", "web", "dist"),
    path.resolve(cwd, "..", "apps", "web", "dist")
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return candidates[0];
}

export function getWebDistInfo() {
  const dir = resolveWebDistDir();
  const exists = fs.existsSync(dir) && fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory();
  return { dir, exists };
}
