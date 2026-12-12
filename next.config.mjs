/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      ...["collectionapi.metmuseum.org", "www.clevelandart.org", "api.artsmia.org", "media.britishmuseum.org", "i.ebayimg.com"].map(hostname => ({ protocol: "https", hostname })),
      {
        protocol: 'https',
        hostname: 'www.dropbox.com',
        pathname: '/scl/fi/**',
      },
    ],
  },
};

export default nextConfig;
