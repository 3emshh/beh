import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Only local images are ever served (no third-party hosts, see hard constraint 3).
    remotePatterns: [],
  },
};

export default withNextIntl(nextConfig);
