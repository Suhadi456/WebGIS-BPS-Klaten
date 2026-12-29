import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    // Pisahkan folder build dev (.next-dev) dan production (.next)
    // agar `npm run build` tidak pernah menimpa aset `npm run dev` yang sedang berjalan.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    reactStrictMode: true,
    experimental: {
      optimizePackageImports: ["lucide-react", "recharts", "framer-motion"],
    },
    images: {
      unoptimized: true,
    },
  };
}
