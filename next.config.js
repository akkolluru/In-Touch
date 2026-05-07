/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable instrumentation hook for engine initialization
  experimental: {
    instrumentationHook: true,
  },
};

module.exports = nextConfig;
