import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    globalNotFound: true,
  },
  cacheComponents: true,
  // Guest page card (src/app/e/[slug]/card): the hash is in the path, so no query strings are allowed.
  images: { localPatterns: [{ pathname: "/e/*/card/*", search: "" }, { pathname: "/home/**", search: "" }] },
  partialPrefetching: true,
  // Security headers on every response. frame-ancestors 'self': no other site can frame the dashboard to trick a
  // click (the Guest page tab frames our own guest page, which is same-origin). The referrer policy keeps personal
  // links (?t=) and preview keys out of the Referer sent to other sites (maps, fonts, WhatsApp).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" }, // ignored over plain http (local dev)
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }, // camera: a future check-in scanner
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
