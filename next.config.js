'use strict';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const dns = require('dns');
const path = require('path');

dns.setDefaultResultOrder('ipv4first');

// eslint-disable-next-line @typescript-eslint/no-var-requires
require('./src/lib/plugins/index.js');

const isDev = process.env.NODE_ENV === 'development';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const withMDX = require('@next/mdx')({
  extension: /\.(md|mdx)$/,
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
});

const termsApiRewrites = [
  { source: '/terms-api/status', destination: '/api/terms/status' },
  { source: '/terms-api/accept', destination: '/api/terms/accept' },
];

const basePath = process.env.BASE_PATH || '';

// Next configuration with support for rewrting API to existing common services
const nextConfig = {
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  output: 'standalone',
  reactStrictMode: true,
  productionBrowserSourceMaps: true,
  pageExtensions: ['mdx', 'md', 'jsx', 'js', 'tsx', 'ts'],
  basePath,
  // Gen3 services register some routes with a trailing slash (for example
  // /analysis/v0/survival/). Without this, next dev strips the slash with a
  // 308 before the rewrites below proxy the request.
  skipTrailingSlashRedirect: isDev,
  experimental: {
    esmExternals: true,
  },
  // support npm-linked modules like protenpaint-client that are tracked under the parent directory
  // of the mmrf-data-commons repo, not within it
  outputFileTracingRoot: process.env.PROTEINPAINT_API ? path.join(__dirname, '../') : undefined,
  transpilePackages: ['@gen3/core', '@gen3/frontend'],
  webpack: (config) => {
    config.infrastructureLogging = {
      level: 'error',
    };
    return config;
  },
  async rewrites() {
    if (isDev) {
      const GEN3_TARGET =
        process.env.NEXT_PUBLIC_GEN3_API_TARGET || 'https://localhost';
      const gen3Rewrites = [
        { source: '/_status', destination: `${GEN3_TARGET}/_status` },
        { source: '/user/:path*', destination: `${GEN3_TARGET}/user/:path*` },
        {
          source: '/guppy/:path*',
          destination: `${GEN3_TARGET}/guppy/:path*`,
        },
        { source: '/index/index', destination: `${GEN3_TARGET}/index/index` },
        { source: '/mds/:path*', destination: `${GEN3_TARGET}/mds/:path*` },
        {
          source: '/ai-search/:path*',
          destination: `${GEN3_TARGET}/ai-search/:path*`,
        },
        {
          source: '/authz/:path*',
          destination: `${GEN3_TARGET}/authz/:path*`,
        },
        {
          source: '/lw-workspace/:path*',
          destination: `${GEN3_TARGET}/lw-workspace/:path*`,
        },
        {
          source: '/api/v0/submission/:path*',
          destination: `${GEN3_TARGET}/api/v0/submission/:path*`,
        },
        { source: '/wts/:path*', destination: `${GEN3_TARGET}/wts/:path*` },
        {
          source: '/library/lists/:path*',
          destination: `${GEN3_TARGET}/library/lists/:path*`,
        },
        { source: '/jobs/:path*', destination: `${GEN3_TARGET}/jobs/:path*` },
        {
          source: '/manifests/:path*',
          destination: `${GEN3_TARGET}/manifests/:path*`,
        },
        {
          source: '/requestor/:path*',
          destination: `${GEN3_TARGET}/requestor/:path*`,
        },
        {
          source: '/analysis/v0/genomic/gene_table',
          destination: `${GEN3_TARGET}/analysis/v0/genomic/gene_table`,
        },
        {
          source: '/analysis/v0/:path*',
          destination: `${GEN3_TARGET}/analysis/v0/:path*`,
        },
      ];
      return [
        ...termsApiRewrites,
        { source: '/protein-paint/:path*', destination: '/api/protein-paint/:path*' },
        // Rewrite sources match strictly, so forward slash-terminated paths
        // with their slash, as the production gateway does.
        ...gen3Rewrites.flatMap((rewrite) => [
          { source: `${rewrite.source}/`, destination: `${rewrite.destination}/` },
          rewrite,
        ]),
      ];
    } else {
      return termsApiRewrites;
    }
  },
  async headers() {
    return [
      {
        source: '/(.*)?', // Matches all pages
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
      {
        source: '/:path*.txt',
        headers: [
          {
            key: 'Content-Disposition',
            value: 'attachment',
          },
        ],
      },
    ];
  },
};

module.exports = withMDX(nextConfig);
