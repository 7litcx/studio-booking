import 'server-only'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export interface AuthContext {
  userId: string
  userEmail: string
  isAdmin: boolean
}

export function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')
  return header?.startsWith('Bearer ') ? header.slice(7) : null
}

export async function verifySession(token: string | null): Promise<AuthContext | null> {
  if (!token) return null
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !user?.email) return null
  return {
    userId: user.id,
    userEmail: user.email,
    isAdmin: user.app_metadata?.role === 'admin',
  }
}

export async function requireAuth(request: Request): Promise<AuthContext | NextResponse> {
  const token = getBearerToken(request)
  const ctx = await verifySession(token)
  if (!ctx) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })
  return ctx
}

export async function requireAdmin(request: Request): Promise<AuthContext | NextResponse> {
  const result = await requireAuth(request)
  if (result instanceof NextResponse) return result
  if (!result.isAdmin) return NextResponse.json({ error: 'Admin privileges required.' }, { status: 403 })
  return result
}
