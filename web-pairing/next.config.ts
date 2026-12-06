import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Baileys is a native-ESM package that must run un-bundled on the Node.js server.
  serverExternalPackages: ["@whiskeysockets/baileys", "pino", "libsignal", "sharp"],
  poweredByHeader: false,
  images: { formats: ["image/avif", "image/webp"] },
};

export default nextConfig;
