/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: '4mb' },
    // Keep recently visited pages in the browser so switching tabs is instant.
    staleTimes: { dynamic: 30, static: 300 },
    optimizePackageImports: ['lucide-react'],
  },
  poweredByHeader: false,
};
export default nextConfig;
