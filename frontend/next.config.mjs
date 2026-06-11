/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone", // Recommended for Docker deployments
  images: {
    unoptimized: true, // For exporting static pages easily without vercel logic blocking
  },
  experimental: {
    optimizePackageImports: ["recharts", "lucide-react"], // Reduces bundle sizes instantly
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  webpack: (config) => {
    config.ignoreWarnings = [
      { module: /node_modules\/require-in-the-middle/ },
      { module: /node_modules\/@opentelemetry\/instrumentation/ },
    ];
    return config;
  },
};

export default nextConfig;
