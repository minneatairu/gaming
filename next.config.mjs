/** @type {import('next').NextConfig} */
const baseConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'www.dropbox.com',
        pathname: '/scl/fi/**',
      },
    ],
  },
};

export default function nextConfig(phase) {
  return {
    ...baseConfig,
    distDir: phase === 'phase-development-server' ? '.next-dev' : '.next',
  };
}

