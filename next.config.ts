import type { NextConfig } from "next";

// Security headers, image domains and caching policy are added with their
// owning tasks (T098, T025, T041) rather than guessed here.
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
