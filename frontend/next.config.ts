import type { NextConfig } from 'next';

const backendUrl = (process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:5000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  experimental: {
    // Next 反代 /api 时默认只缓冲 10MB 请求体，而 backend 允许上传 50MB（PDF），
    // 不放开会在 10MB 处截断并把上传打到 500。
    proxyClientMaxBodySize: '60mb',
  },
  async headers() {
    return [
      {
        // 原先由 edge nginx 统一加的安全响应头。
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        // 3D 资源按 /v1/ 版本目录发布，可以长缓存。
        source: '/3d/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // 域归一：www 一律 301 到裸域，canonical / sitemap 只认 PUBLIC_SITE_URL。
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.handywote.top' }],
        destination: 'https://handywote.top/:path*',
        permanent: true,
      },
      { source: '/app', destination: '/', permanent: true },
      { source: '/app/articles', destination: '/articles', permanent: true },
      { source: '/app/articles/:id', destination: '/articles/:id', permanent: true },
      { source: '/app/projects', destination: '/projects', permanent: true },
      { source: '/app/admin/:path*', destination: '/admin/:path*', permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
      // 外部网关用这个路径探活，原先由 edge nginx 直连 backend 提供。
      {
        source: '/health',
        destination: `${backendUrl}/health`,
      },
    ];
  },
};

export default nextConfig;
