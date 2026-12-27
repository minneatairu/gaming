/** @type {import('next').NextConfig} */
const baseConfig = {
  output: 'standalone',
  async headers() {
    return [
      {
        source: '/episode-one.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=600' },
        ],
      },
      {
        source: '/episode-one/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=600' },
        ],
      },
    ];
  },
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
  const isDev = phase === 'phase-development-server';
  return {
    ...baseConfig,
    distDir: isDev ? '.next-dev' : '.next',
    ...(isDev
      ? {
          onDemandEntries: {
            maxInactiveAge: 60 * 60 * 1000,
            pagesBufferLength: 16,
          },
        }
      : {}),
  };
}

