import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { RateLimitMiddleware } from '@/backend/middlewares/rateLimit.middleware'
import { sanitizeInput } from '@/lib/sanitize'

const subscribeSchema = z.object({
  plan_tier: z.enum(['basic', 'pro', 'enterprise']),
  billing_cycle: z.enum(['monthly', 'annual']),
  studio_name: z.string().trim().min(2).max(120),
  studio_name_ar: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  contact_name: z.string().trim().min(2).max(100),
  contact_email: z.string().trim().email().max(255),
  contact_phone: z.string().trim().min(8).max(30),
  preferred_domain: z.string().trim().max(150).optional(),
  stream_account_status: z.enum(['has_account', 'needs_setup']),
  stream_merchant_ref: z.string().trim().max(120).optional(),
  vat_registered: z.boolean(),
  vat_number: z.string().trim().max(30).optional(),
  cr_number: z.string().trim().max(40).optional(),
  national_address: z.string().trim().max(250).optional(),
  notes: z.string().trim().max(1000).optional(),
  bot_check: z.string().optional(),
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin
    .from('subscription_requests')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ requests: [] })
  }

  return NextResponse.json({ requests: data ?? [] })
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)

  if (RateLimitMiddleware.checkHoneypot(body)) {
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 })
  }

  const parsed = subscribeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid subscription details.' },
      { status: 400 }
    )
  }

  const d = parsed.data
  if (d.vat_registered && d.vat_number && !/^\d{15}$/.test(d.vat_number)) {
    return NextResponse.json(
      { error: 'Saudi VAT number must be exactly 15 digits.' },
      { status: 400 }
    )
  }

  const forwardedFor = request.headers.get('x-forwarded-for')
  const ip = forwardedFor?.split(',')[0]?.trim() || d.contact_email
  const rate = RateLimitMiddleware.checkRateLimit(`subscribe:${ip}`, 5, 60_000)
  if (!rate.allowed) {
    return NextResponse.json({ error: rate.error }, { status: 429 })
  }

  const row = {
    plan_tier: d.plan_tier,
    billing_cycle: d.billing_cycle,
    studio_name: sanitizeInput(d.studio_name),
    studio_name_ar: d.studio_name_ar ? sanitizeInput(d.studio_name_ar) : sanitizeInput(d.studio_name),
    city: sanitizeInput(d.city),
    contact_name: sanitizeInput(d.contact_name),
    contact_email: sanitizeInput(d.contact_email),
    contact_phone: sanitizeInput(d.contact_phone),
    preferred_domain: d.preferred_domain ? sanitizeInput(d.preferred_domain) : null,
    stream_account_status: d.stream_account_status,
    stream_merchant_ref: d.stream_merchant_ref ? sanitizeInput(d.stream_merchant_ref) : null,
    vat_registered: d.vat_registered,
    vat_number: d.vat_number ? sanitizeInput(d.vat_number) : null,
    cr_number: d.cr_number ? sanitizeInput(d.cr_number) : null,
    national_address: d.national_address ? sanitizeInput(d.national_address) : null,
    notes: d.notes ? sanitizeInput(d.notes) : null,
    status: 'Pending',
  }

  const { data, error } = await supabaseAdmin
    .from('subscription_requests')
    .insert(row)
    .select('id, status, created_at')
    .single()

  if (error) {
    return NextResponse.json(
      { error: 'Could not submit subscription request. Ensure database migration is applied.' },
      { status: 500 }
    )
  }

  return NextResponse.json({ id: data.id, status: data.status }, { status: 201 })
}
