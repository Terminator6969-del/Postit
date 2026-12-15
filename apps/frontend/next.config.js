// @ts-check
import { withSentryConfig } from '@sentry/nextjs';

// NEXT_PUBLIC_* values are baked into the client bundle at build time. A demo
// bypass shipped to production is a public "skip sign in" button, so refuse to
// build rather than relying on runtime checks.
if (
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true'
) {
  throw new Error(
    'NEXT_PUBLIC_DEV_AUTH_BYPASS=true is not allowed in a production build.'
  );
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    proxyTimeout: 90_000,
    agentUpgrade: 'security',
  },
  // Document-Policy header for browser profiling
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Document-Policy',
            value: 'js-profiling',
          },
        ],
      },
    ];
  },
  // Keep disabled until the social OAuth callback can safely replay its
  // single-use code exchange in development.
  reactStrictMode: false,
  // Leave production browser source maps off by default. When configured,
  // Sentry manages their generation, upload and deletion.
  async redirects() {
    return [
      {
        source: '/api/uploads/:path*',
        destination:
          process.env.STORAGE_PROVIDER === 'local' ? '/uploads/:path*' : '/404',
        permanent: true,
      },
      // The legal pages live under /auth. Keep the short URLs working: Meta
      // app review and the privacy policy both advertise /privacy.
      {
        source: '/privacy',
        destination: '/auth/privacy',
        permanent: true,
      },
      {
        source: '/terms',
        destination: '/auth/terms',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination:
          process.env.STORAGE_PROVIDER === 'local'
            ? '/api/uploads/:path*'
            : '/404',
      },
    ];
  },
};

// Sentry upload needs credentials. Without them the post-compile hook waits
// on a network call that never resolves, so keep plain Next as the default
// for self-hosted builds. Set SENTRY_AUTH_TOKEN to opt in.
const sentryEnabled = !!(
  process.env.SENTRY_AUTH_TOKEN &&
  process.env.SENTRY_ORG &&
  process.env.SENTRY_PROJECT
);

export default sentryEnabled
  ? withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Sourcemap configuration optimized for monorepo
  sourcemaps: {
    disable: false,
    // More comprehensive asset patterns for monorepo
    assets: [
      '.next/static/**/*.js',
      '.next/static/**/*.js.map',
      '.next/server/**/*.js',
      '.next/server/**/*.js.map',
    ],
    ignore: [
      '**/node_modules/**',
      '**/*hot-update*',
      '**/_buildManifest.js',
      '**/_ssgManifest.js',
      '**/*.test.js',
      '**/*.spec.js',
    ],
    deleteSourcemapsAfterUpload: true,
  },

  // Release configuration
  release: {
    create: true,
    finalize: true,
    // Use git commit hash for releases in monorepo
    name:
      process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || undefined,
  },

  // NextJS specific optimizations for monorepo
  widenClientFileUpload: true,

  // Additional configuration
  telemetry: false,
  silent: process.env.NODE_ENV === 'production',
  debug: process.env.NODE_ENV === 'development',

  // Error handling for CI/CD
  errorHandler: (error) => {
    console.warn('Sentry build error occurred:', error.message);
    console.warn(
      'This might be due to missing Sentry environment variables or network issues'
    );
    // Don't fail the build if Sentry upload fails in monorepo context
    return;
  },
})
  : nextConfig;
