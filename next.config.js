/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  // Enable instrumentation hook for engine initialization
  experimental: {
    instrumentationHook: true,
    serverComponentsExternalPackages: ['whatsapp-web.js', 'puppeteer-core', 'puppeteer', 'pino', 'pino-pretty'],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push('whatsapp-web.js', 'puppeteer-core', 'puppeteer', 'pino', 'pino-pretty');
    }
    // Prevent Webpack from trying to bundle Node built-ins for Edge/Client
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      child_process: false,
    };
    return config;
  },
};

module.exports = nextConfig;
