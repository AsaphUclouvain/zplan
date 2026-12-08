import type { NextConfig } from "next";

// When API_PROXY_TARGET is set (the hosted preview), the browser calls
// /api/v1 on this site and Next forwards it to the API. The auth cookies
// are then first-party: two *.onrender.com hosts are different sites, so a
// direct call would drop the SameSite=Lax cookies.
const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Compression would buffer the notification stream (SSE) behind the proxy.
  compress: !apiProxyTarget,
  async rewrites() {
    if (!apiProxyTarget) return [];
    return [{ source: "/api/v1/:path*", destination: `${apiProxyTarget}/api/v1/:path*` }];
  },
};

export default nextConfig;
