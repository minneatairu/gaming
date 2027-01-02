/** @type {import('next').NextConfig} */
const baseConfig = {
  output: 'standalone',
  // Keep the dev server from adding AGENTS.md to the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
  // Nothing uses next/image. This also closes the public /_next/image endpoint.
  images: { unoptimized: true },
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

