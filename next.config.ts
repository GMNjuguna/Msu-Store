import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Locally this project shares node_modules with the parent workspace.
// On GitHub/Vercel the repo is standalone, so only set the parent root when it exists.
const parentModules = path.join(__dirname, "..", "node_modules");
const localWorkspace = existsSync(parentModules);

const nextConfig: NextConfig = {
  ...(localWorkspace ? { turbopack: { root: path.join(__dirname, "..") } } : {}),
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
