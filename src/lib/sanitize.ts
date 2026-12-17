/**
 * String and HTML Sanitization utilities to protect against XSS and Injection.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
}

/**
 * Escapes HTML characters to prevent Cross-Site Scripting (XSS).
 */
export function escapeHtml(str: string): string {
  if (typeof str !== 'string') return ''
  return str.replace(/[&<>"'/]/g, (char) => HTML_ESCAPE_MAP[char] || char)
}

/**
 * Sanitizes input by removing null bytes, control characters, and normalizing whitespace.
 */
export function sanitizeInput(str: string): string {
  if (typeof str !== 'string') return ''
  let result = ''
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    // Exclude null (0) and ASCII control characters (1-8, 11, 12, 14-31, 127)
    if (code === 0 || (code >= 1 && code <= 8) || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) {
      continue
    }
    result += str[i]
  }
  return result.trim()
}

/**
 * Recursively sanitizes all string properties within an object or array.
 */
export function sanitizeObject<T>(data: T): T {
  if (data === null || data === undefined) return data

  if (typeof data === 'string') {
    return sanitizeInput(data) as unknown as T
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeObject(item)) as unknown as T
  }

  if (typeof data === 'object') {
    const sanitized: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      sanitized[key] = sanitizeObject(value)
    }
    return sanitized as T
  }

  return data
}
