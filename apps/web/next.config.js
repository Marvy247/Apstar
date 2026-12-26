/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  transpilePackages: ['@apstar/shared', '@apstar/config'],
  // Let the Arena preview proxy load dev assets and HMR from its host.
  allowedDevOrigins: ['*.e2b.app', '*.arena.ai'],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https://*.e2b.app https://*.arena.ai" },
        ],
      },
    ]
  },
}

module.exports = nextConfig
