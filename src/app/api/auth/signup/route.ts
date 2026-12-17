import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { RateLimitMiddleware } from '@/backend/middlewares/rateLimit.middleware'
import { sanitizeInput } from '@/lib/sanitize'

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters'),
  email: z.string().email('Invalid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  bot_check: z.string().optional(),
})

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)

  // Bot honeypot check
  if (RateLimitMiddleware.checkHoneypot(body)) {
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 })
  }

  const parsed = signupSchema.safeParse(body)
  if (!parsed.success) {
    const errorMsg = parsed.error.issues[0]?.message || 'Invalid registration details.'
    return NextResponse.json({ error: errorMsg }, { status: 400 })
  }

  const { name, email, password } = parsed.data
  const sanitizedName = sanitizeInput(name)

  const forwardedFor = request.headers.get('x-forwarded-for')
  const clientAddress = forwardedFor?.split(',')[0]?.trim() || email
  const rateCheck = RateLimitMiddleware.checkRateLimit(`signup:${clientAddress}`, 5, 60_000)
  if (!rateCheck.allowed) {
    return NextResponse.json({ error: rateCheck.error }, { status: 429 })
  }

  // 1. Direct RPC registration (bypasses SMTP rate limits and auto-confirms email)
  const { data: rpcRes, error: rpcErr } = await supabaseAdmin.rpc('register_user_direct', {
    p_name: sanitizedName,
    p_email: email,
    p_password: password
  })

  if (!rpcErr && rpcRes) {
    if (!rpcRes.success) {
      return NextResponse.json({ error: rpcRes.error || 'Registration failed.' }, { status: 400 })
    }
    return NextResponse.json({ success: true, message: 'Account created successfully.' }, { status: 201 })
  }

  // 2. Fallback to standard signUp if RPC is missing
  const { data: clientData, error: clientError } = await supabaseAdmin.auth.signUp({
    email,
    password,
    options: { data: { full_name: sanitizedName } },
  })

  if (clientError) {
    const msg = clientError.message.includes('rate limit')
      ? 'Registration service is temporarily busy. Please try again in a moment.'
      : clientError.message
    return NextResponse.json({ error: msg }, { status: 400 })
  }

  if (clientData.user?.identities && clientData.user.identities.length === 0) {
    return NextResponse.json({ error: 'An account with this email address already exists.' }, { status: 409 })
  }

  return NextResponse.json({ success: true, message: 'Account created successfully.' }, { status: 201 })
}
