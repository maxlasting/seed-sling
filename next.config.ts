import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.8'],
  experimental: {
    agentFeedback: true,
  },
  redirects() {
    return [{ source: '/games/seed-sling', destination: '/', permanent: true }];
  },
};

export default nextConfig;
