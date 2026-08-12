import 'server-only'
import { verifySession, type AuthContext } from '@/lib/serverAuth'

export type { AuthContext }

export class AuthMiddleware {
  static async verifySession(authHeader?: string): Promise<AuthContext | { isAdmin: false }> {
    if (!authHeader) return { isAdmin: false }
    const token = authHeader.replace(/^Bearer\s+/i, '')
    const ctx = await verifySession(token)
    return ctx ?? { isAdmin: false }
  }

  static async enforceAdmin(authHeader?: string): Promise<AuthContext> {
    const result = await this.verifySession(authHeader)
    if (!('userId' in result) || !result.isAdmin) {
      throw new Error('Access denied: Admin privileges required')
    }
    return result
  }
}
