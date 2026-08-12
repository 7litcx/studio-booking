export const CONFIG = {
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  DEFAULT_LANGUAGE: 'ar',
  APP_NAME: 'Lumière Studios'
}

export const isSupabaseConfigured = Boolean(
  CONFIG.SUPABASE_URL && 
  CONFIG.SUPABASE_ANON_KEY
)

