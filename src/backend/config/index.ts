import { createClient } from '@supabase/supabase-js'

export const CONFIG = {
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://stivzchwujxlyyygvsqt.supabase.co',
  SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  WHATSAPP_PHONE_NUMBER: '966500000000', // Default studio whatsapp number
  DEFAULT_LANGUAGE: 'ar',
  APP_NAME: 'Lumière Studios'
}

export const isSupabaseConfigured = Boolean(
  CONFIG.SUPABASE_URL && 
  CONFIG.SUPABASE_ANON_KEY && 
  CONFIG.SUPABASE_URL !== 'https://stivzchwujxlyyygvsqt.supabase.co'
)

export const supabaseServerClient = createClient(
  CONFIG.SUPABASE_URL,
  CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY
)
