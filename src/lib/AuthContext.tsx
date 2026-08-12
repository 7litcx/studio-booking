'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabaseClient'

export interface User {
  email: string
  name: string
  role: 'admin' | 'user'
}

interface AuthContextProps {
  user: User | null
  login: (email: string, password: string) => Promise<boolean>
  signup: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>
  loginWithSocial: (provider: 'google' | 'apple') => Promise<void>
  logout: () => Promise<void>
  loading: boolean
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined)

function toUser(authUser: { email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> }): User {
  const email = authUser.email || ''
  // Only app_metadata is suitable for authorization. user_metadata is editable by users.
  const role = authUser.app_metadata?.role === 'admin' ? 'admin' : 'user'
  const displayName = authUser.user_metadata?.full_name || authUser.user_metadata?.name

  return {
    email,
    name: typeof displayName === 'string' && displayName.trim() ? displayName : email.split('@')[0],
    role,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) setUser(session?.user ? toUser(session.user) : null)
    }).catch((error) => {
      console.error('Supabase auth session fetch error:', error)
      if (active) setUser(null)
    }).finally(() => {
      if (active) setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ? toUser(session.user) : null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string): Promise<boolean> => {
    if (!isSupabaseConfigured || !supabase) return false
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || !data.user) {
      if (error) console.error('Supabase login error:', error.message)
      return false
    }
    setUser(toUser(data.user))
    return true
  }

  const signup = async (name: string, email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: 'Authentication is not configured.' }
    }

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Failed to create account.' }
      }

      const loggedIn = await login(email, password)
      if (!loggedIn) {
        return { success: true }
      }

      return { success: true }
    } catch (err: any) {
      // Client RPC fallback if fetch fails
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('register_user_direct', {
        p_name: name,
        p_email: email,
        p_password: password
      })

      if (!rpcErr && rpcRes) {
        if (!rpcRes.success) {
          return { success: false, error: rpcRes.error || 'Registration failed.' }
        }
        await login(email, password)
        return { success: true }
      }

      return { success: false, error: err?.message || 'Network error during registration.' }
    }
  }

  const getRedirectUrl = () => {
    if (typeof window !== 'undefined' && window.location.origin) {
      return window.location.origin
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_VERCEL_URL
    if (siteUrl) {
      return siteUrl.startsWith('http') ? siteUrl : `https://${siteUrl}`
    }
    return 'http://localhost:3000'
  }

  const loginWithSocial = async (provider: 'google' | 'apple'): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Authentication is not configured')
    }
    const redirectUrl = getRedirectUrl()
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { 
        redirectTo: redirectUrl,
      },
    })
    if (error) throw error
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, signup, loginWithSocial, logout, loading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
