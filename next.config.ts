import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Keep the service worker out of `next dev` so hot reload is not served from cache.
  disable: process.env.NODE_ENV === "development",
  // Offline expenses are synced in place; a full reload is not needed when the connection returns.
  reloadOnOnline: false,
  cacheOnNavigation: true,
});

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer", "exceljs", "mongoose"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default withSerwist(nextConfig);
