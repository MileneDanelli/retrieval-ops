import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["bullmq"],
  reactCompiler: true,
};

export default nextConfig;
