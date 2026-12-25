import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const backendProxyUrl = process.env.BACKEND_PROXY_URL?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.cloudfront.net" },
    ],
  },
  async rewrites() {
    if (!backendProxyUrl) return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendProxyUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
