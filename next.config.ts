import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Compatibility for apps that still launch the experimental entry.
  async redirects() { return [{source:'/pwa.html',destination:'/#cardapio',permanent:false}]; },
  async headers() {
    return [...["/ingredients/optimized/:path*", "/images/optimized/:path*"].map(source => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    })), { source: "/admin-notifications-sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }] },
    {source:'/brasil-pwa-sw.js',headers:[{key:'Cache-Control',value:'no-cache, no-store, must-revalidate'},{key:'Content-Type',value:'application/javascript; charset=utf-8'},{key:'Service-Worker-Allowed',value:'/'}]}];
  },
};

export default nextConfig;
