import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep development chunks separate from production builds so either can run safely.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  // the sandbox preview is proxied from a *.e2b.app host
  allowedDevOrigins: ["*.e2b.app", "*.arena.ai", "127.0.0.1", "localhost"],
};

export default nextConfig;
