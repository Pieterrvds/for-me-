import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  // Every page is rendered per request (it shows today's date and private
  // data), and the slow sources are cached one by one with unstable_cache
  // in src/lib. Cache Components would add nothing here, so it stays off.
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    // Meal photos are shrunk in the browser first; this leaves headroom.
    serverActions: {bodySizeLimit: '6mb'},
  },
};

export default nextConfig;
