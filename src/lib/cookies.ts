export interface SecureCookieOptions {
  name: string
  value: string
  maxAge?: number
  path?: string
  domain?: string
  sameSite?: 'lax' | 'strict' | 'none'
  httpOnly?: boolean
  secure?: boolean
}

const IS_PROD = process.env.NODE_ENV === 'production'

/**
 * Returns standard secure cookie options for session and authentication tokens.
 */
export function getSecureCookieOptions(overrides: Partial<SecureCookieOptions> = {}): SecureCookieOptions {
  return {
    name: overrides.name || 'sb-session-token',
    value: overrides.value || '',
    path: overrides.path || '/',
    httpOnly: overrides.httpOnly !== undefined ? overrides.httpOnly : true,
    secure: overrides.secure !== undefined ? overrides.secure : IS_PROD,
    sameSite: overrides.sameSite || 'lax',
    maxAge: overrides.maxAge !== undefined ? overrides.maxAge : 60 * 60 * 24 * 7, // 7 days default
    ...overrides,
  }
}

/**
 * Serializes cookie options to a standard Set-Cookie header string.
 */
export function serializeSecureCookie(options: SecureCookieOptions): string {
  const parts = [`${encodeURIComponent(options.name)}=${encodeURIComponent(options.value)}`]

  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${options.maxAge}`)
  }
  if (options.domain) {
    parts.push(`Domain=${options.domain}`)
  }
  if (options.path) {
    parts.push(`Path=${options.path}`)
  }
  if (options.httpOnly) {
    parts.push('HttpOnly')
  }
  if (options.secure) {
    parts.push('Secure')
  }
  if (options.sameSite) {
    parts.push(`SameSite=${options.sameSite.charAt(0).toUpperCase() + options.sameSite.slice(1)}`)
  }

  return parts.join('; ')
}
