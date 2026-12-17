interface RateLimitRecord {
  count: number
  resetTime: number
}

interface LockoutRecord {
  failedAttempts: number
  lockoutUntil: number | null
}

export class RateLimitMiddleware {
  private static rateLimits: Map<string, RateLimitRecord> = new Map()
  private static lockouts: Map<string, LockoutRecord> = new Map()

  /**
   * Check rate limit for a specific key (e.g. client IP or action name)
   * @param key Unique identifier (IP or user ID)
   * @param limit Maximum allowed requests in window
   * @param windowMs Window duration in milliseconds (default 1 minute)
   */
  static checkRateLimit(key: string, limit: number = 20, windowMs: number = 60000): { allowed: boolean; remaining: number; error?: string } {
    const now = Date.now()
    const record = this.rateLimits.get(key)

    if (!record || now > record.resetTime) {
      this.rateLimits.set(key, { count: 1, resetTime: now + windowMs })
      return { allowed: true, remaining: limit - 1 }
    }

    if (record.count >= limit) {
      const resetSeconds = Math.ceil((record.resetTime - now) / 1000)
      return { 
        allowed: false, 
        remaining: 0, 
        error: `Rate limit exceeded. Too many requests. Please try again in ${resetSeconds} seconds.` 
      }
    }

    record.count += 1
    return { allowed: true, remaining: limit - record.count }
  }

  /**
   * Account Lockout Check for Authentication
   */
  static isAccountLocked(identifier: string): { locked: boolean; remainingMinutes?: number; error?: string } {
    const now = Date.now()
    const record = this.lockouts.get(identifier.toLowerCase())

    if (record && record.lockoutUntil && now < record.lockoutUntil) {
      const remainingMinutes = Math.ceil((record.lockoutUntil - now) / 60000)
      return {
        locked: true,
        remainingMinutes,
        error: `Account temporarily locked due to 5 consecutive failed login attempts. Please try again in ${remainingMinutes} minute(s).`
      }
    }

    if (record && record.lockoutUntil && now >= record.lockoutUntil) {
      // Lockout expired, reset
      this.lockouts.delete(identifier.toLowerCase())
    }

    return { locked: false }
  }

  /**
   * Record a failed login attempt. Locks out after 5 consecutive failures for 15 minutes.
   */
  static recordFailedLoginAttempt(identifier: string): { locked: boolean; remainingAttempts: number; error?: string } {
    const key = identifier.toLowerCase()
    const now = Date.now()
    const record = this.lockouts.get(key) || { failedAttempts: 0, lockoutUntil: null }

    record.failedAttempts += 1

    if (record.failedAttempts >= 5) {
      const lockoutDurationMs = 15 * 60 * 1000 // 15 minutes
      record.lockoutUntil = now + lockoutDurationMs
      this.lockouts.set(key, record)
      return {
        locked: true,
        remainingAttempts: 0,
        error: 'Account temporarily locked due to 5 consecutive failed login attempts. Please try again in 15 minutes.'
      }
    }

    this.lockouts.set(key, record)
    return {
      locked: false,
      remainingAttempts: 5 - record.failedAttempts
    }
  }

  /**
   * Reset failed attempts upon successful login
   */
  static recordSuccessfulLogin(identifier: string): void {
    this.lockouts.delete(identifier.toLowerCase())
  }

  /**
   * Bot Honeypot Protection: Checks hidden honeypot fields that legitimate users never fill.
   * If present and non-empty, the request originates from an automated bot.
   */
  static checkHoneypot(body: unknown): boolean {
    if (!body || typeof body !== 'object') return false
    const b = body as Record<string, unknown>
    const honeypotFields = ['bot_check', 'hp_trap', 'website_url_hp', 'fax_number_hp']
    for (const field of honeypotFields) {
      if (b[field] !== undefined && b[field] !== null && String(b[field]).trim() !== '') {
        return true // Bot detected
      }
    }
    return false
  }
}
