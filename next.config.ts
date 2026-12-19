import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image on ttp_old (deploy/Dockerfile).
  output: "standalone",
  // Team devices on the local network may open the dev server (next dev -H 0.0.0.0). Dev server only.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],
  // Pages depend on the student session, so they render per request (no Cache Components).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
