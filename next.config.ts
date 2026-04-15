import { loadEnvConfig } from "@next/env";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

/** Directory that contains this file, `package.json`, and the App Router `app/` folder. */
const packageRoot = path.dirname(fileURLToPath(import.meta.url));

const monorepoRoot = path.resolve(packageRoot, "..");
const dev = process.env.NODE_ENV !== "production";
// Parent repo `.env.local`, then package `.env.local` (later overrides).
loadEnvConfig(monorepoRoot, dev);
loadEnvConfig(packageRoot, dev);

const nextConfig: NextConfig = {
  // Turbopack was inferring `app` as root incorrectly (e.g. with Yarn PnP); pin to package root.
  turbopack: {
    root: packageRoot,
  },
};

export default nextConfig;
