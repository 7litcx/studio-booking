import { z } from 'zod'

const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required on the server'),
  INTERNAL_API_SECRET: z.string().optional(),
})

let envParsed: z.infer<typeof serverEnvSchema> | null = null

export function validateEnv() {
  if (typeof window !== 'undefined') return
  if (envParsed) return envParsed

  const result = serverEnvSchema.safeParse(process.env)
  if (!result.success) {
    console.error('❌ Environment validation failed:', result.error.flatten().fieldErrors)
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Invalid environment variables configuration.')
    }
    return null
  }

  envParsed = result.data
  return envParsed
}

if (process.env.NODE_ENV === 'production') {
  validateEnv()
}
