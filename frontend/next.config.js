/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      'onnxruntime-node$': false,
    };
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
  async rewrites() {
    const backend = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    return [
      {
        source: '/docs',
        destination: `${backend}/docs`,
      },
      {
        source: '/openapi.json',
        destination: `${backend}/openapi.json`,
      },
      {
        source: '/redoc',
        destination: `${backend}/redoc`,
      },
      {
        source: '/health',
        destination: `${backend}/health`,
      },
      {
        source: '/storage/:path*',
        destination: `${backend}/storage/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${backend}/api/:path*`,
      },
      {
        source: '/api/evaluation/:path*',
        destination: `${backend}/api/evaluation/:path*`,
      },
      {
        source: '/api/review/:path*',
        destination: `${backend}/api/review/:path*`,
      },
      {
        source: '/api/reports/:path*',
        destination: `${backend}/api/reports/:path*`,
      },
      {
        source: '/api/knowledge/:path*',
        destination: `${backend}/api/knowledge/:path*`,
      },
      {
        source: '/backend/:path*',
        destination: `${backend}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
