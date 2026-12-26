import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/**
 * Also read NEXT_PUBLIC_* keys from the repo root `.env` so users who store
 * NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in `~/prrsv-atlas/.env` get it automatically
 * without duplicating env files inside `web/`.
 */
function readRootPublicEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  const rootEnv = path.resolve(process.cwd(), "..", ".env");
  if (!fs.existsSync(rootEnv)) return out;
  for (const raw of fs.readFileSync(rootEnv, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key.startsWith("NEXT_PUBLIC_")) continue;
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) {
      out[key] = val;
    }
  }
  return out;
}

const rootPublicEnv = readRootPublicEnv();

const nextConfig: NextConfig = {
  // Fully static export into web/out/ for instant filtering and zero cold start.
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  env: {
    ...rootPublicEnv,
  },
};

export default nextConfig;
