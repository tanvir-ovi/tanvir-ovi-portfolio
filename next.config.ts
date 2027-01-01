import type { NextConfig } from "next";
import site from "./src/content/site.json";

const nextConfig: NextConfig = {
  images: {
    // Allow the higher quality used for the portrait and thesis photos;
    // without this Next.js silently falls back to quality 75.
    qualities: [75, 92],
  },
  async headers() {
    // Lets the service worker tell this site from a parking page (src/lib/site-url.ts).
    return [
      { source: "/:path*", headers: [{ key: "x-site", value: "tanvir-hossain-ovi" }] },
      // The 3D brain never changes, so a returning visitor keeps it for a month.
      { source: "/brain-surface.bin", headers: [{ key: "cache-control", value: "public, max-age=2592000" }] },
    ];
  },
  async redirects() {
    return [
      // Short addresses people type or guess.
      { source: "/cv", destination: site.profile.cvPath, permanent: false },
      { source: "/resume", destination: site.profile.cvPath, permanent: false },
      { source: "/publications", destination: "/research", permanent: true },
      { source: "/papers", destination: "/research", permanent: true },
      { source: "/projects", destination: "/#projects", permanent: false },
      // Files that moved.
      { source: "/favicon.ico", destination: "/icon.png", permanent: true },
      { source: "/images/experiment-vr.png", destination: "/images/experiment-vr.webp", permanent: true },
      { source: "/images/experiment-laptop.png", destination: "/images/experiment-laptop.webp", permanent: true },
      { source: "/opengraph-image.png", destination: "/opengraph-image.jpg", permanent: true },
      { source: "/twitter-image.png", destination: "/twitter-image.jpg", permanent: true },
    ];
  },
};

export default nextConfig;
