import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /**
   * Design pages of rounds that are decided (docs/belvi-designdraaiboek.md,
   * section 2): once a choice is made the page goes away with a permanent
   * redirect, so an old link never ends on a 404. The (ontwerp) route group and
   * its root layout stay for the design pages of later rounds.
   */
  async redirects() {
    return [
      { source: "/ontwerp/richtingen", destination: "/", permanent: true },
      { source: "/ontwerp/huisstijl", destination: "/", permanent: true },
      { source: "/ontwerp/bouwstenen", destination: "/", permanent: true },
      { source: "/ontwerp/navigatie", destination: "/", permanent: true },
      { source: "/ontwerp/dashboard", destination: "/", permanent: true },
    ];
  },
  images: {
    // Only local images are ever served (no third-party hosts, see hard constraint 3).
    remotePatterns: [],
  },
  env: {
    /**
     * One string that changes on every build, and the ONLY thing that makes a
     * redeploy visible to a service worker already installed on her phone.
     *
     * public/sw.js is a static file: byte-identical from one deploy to the
     * next, so the browser sees "same worker" and never re-runs install or
     * activate. The old build's hashed chunks would then sit in the cache for
     * ever (nothing prunes them) and a corrected /offline.html or a new icon —
     * neither of which is build-hashed — could never reach a device.
     *
     * So the worker is registered as `/sw.js?v=<this>`: a different script URL
     * is a different worker, the update flow runs, and sw.js derives its
     * CACHE_NAME from the same `v`, which finally gives its
     * delete-every-other-cache loop in `activate` something to delete.
     *
     * Set NEXT_PUBLIC_SW_VERSION explicitly (a git sha, a release tag) for a
     * reproducible build; the timestamp is the fallback so a plain
     * `next build` still produces a fresh worker.
     */
    NEXT_PUBLIC_SW_VERSION:
      process.env.NEXT_PUBLIC_SW_VERSION ??
      process.env.VERCEL_GIT_COMMIT_SHA ??
      String(Date.now()),
  },
};

export default withNextIntl(nextConfig);
