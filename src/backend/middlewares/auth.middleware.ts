import { supabaseServerClient, isSupabaseConfigured } from '../config'

export interface AuthContext {
  userId?: string
  userEmail?: string
  isAdmin: boolean
}

export class AuthMiddleware {
  static async verifySession(authHeader?: string): Promise<AuthContext> {
    if (!authHeader || !isSupabaseConfigured) {
      return { isAdmin: false }
    }

    try {
      const token = authHeader.replace('Bearer ', '')
      const { data: { user }, error } = await supabaseServerClient.auth.getUser(token)
      if (error || !user) {
        return { isAdmin: false }
      }

      const isAdmin = user.user_metadata?.role === 'admin' || user.email === 'admin@lumiere.com'
      return {
        userId: user.id,
        userEmail: user.email,
        isAdmin
      }
    } catch (e) {
      console.error("AuthMiddleware error:", e)
      return { isAdmin: false }
    }
  }

  /**
   * Enforces Admin privilege check. Throws error if non-admin user attempts access.
   */
  static async enforceAdmin(authHeader?: string): Promise<AuthContext> {
    const context = await this.verifySession(authHeader)
    if (!context.isAdmin) {
      throw new Error('Access denied: Admin privileges required')
    }
    return context
  }
}
