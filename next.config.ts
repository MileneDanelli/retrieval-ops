import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.DEV_ORIGIN_HOST ? [process.env.DEV_ORIGIN_HOST] : [],
  serverExternalPackages: ["bullmq"],
  reactCompiler: true,
};

export default nextConfig;
