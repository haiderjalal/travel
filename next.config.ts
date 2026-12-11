import type { NextConfig } from "next";

/**
 * Allows next/image to optimise images served from the public Supabase storage
 * bucket. The host comes from the public URL, so no domain is hard-coded.
 */
function supabaseImagePatterns(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    return [];
  }
  return [
    {
      protocol: "https",
      hostname: new URL(supabaseUrl).hostname,
      pathname: "/storage/v1/object/public/**",
    },
  ];
}

// Security headers and caching policy are added with their owning tasks (T098, T041).
const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: supabaseImagePatterns(),
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/en",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
