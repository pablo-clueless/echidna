import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Where the waitlist's pages went. Emails already sent link to the first.
  redirects: async () => [
    { source: "/:locale/waitlist/leave", destination: "/:locale/account/delete", permanent: true },
    { source: "/:locale/waitlist/:rest*", destination: "/:locale/sign-in", permanent: true },
    { source: "/:locale/admin/users", destination: "/:locale/admin", permanent: true },
  ],
  transpilePackages: [
    "@echidna/core",
    "@echidna/library",
    "@echidna/rules",
    "@echidna/solver",
    "@echidna/ui-tokens",
  ],
};

export default withNextIntl(nextConfig);
