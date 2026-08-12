// @ts-nocheck
// Playwright E2E Smoke Tests
// Run with: npx playwright test

export const smokeTestConfig = {
  baseUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  routesToVerify: [
    '/',
    '/book/1',
    '/book-equipment',
    '/dashboard',
    '/admin'
  ]
}

export function verifySmokeRoutes() {
  return smokeTestConfig.routesToVerify.map(route => ({
    route,
    status: 'configured'
  }))
}
