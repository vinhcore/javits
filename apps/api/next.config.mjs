/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  // API only — no UI, disable image optimization
  images: { unoptimized: true },
  // Lint runs separately via turbo
  eslint: { ignoreDuringBuilds: true },
  // Type-check runs separately via turbo
  typescript: { ignoreBuildErrors: false },
  experimental: {
    // Server-only deps (Prisma, argon2, etc.) — keep them out of edge bundles
    serverComponentsExternalPackages: ['@prisma/client', '@node-rs/argon2'],
  },
};

export default nextConfig;
