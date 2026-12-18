import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { DEFAULT_WORKSPACE_SETTINGS } from '@/lib/workspaceSettings'

const updateWorkspaceSchema = z.object({
  plan_tier: z.enum(['basic', 'pro', 'enterprise']).optional(),
  billing_cycle: z.enum(['monthly', 'annual']).optional(),
  business_name: z.string().trim().min(1).max(120).optional(),
  business_name_ar: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  tagline_ar: z.string().trim().max(240).optional(),
  logo_url: z.string().max(500).nullable().optional(),
  subdomain: z.string().trim().max(80).optional(),
  custom_domain: z.string().trim().max(150).nullable().optional(),
  city: z.string().trim().max(80).optional(),
  city_ar: z.string().trim().max(80).optional(),
  default_language: z.enum(['ar', 'en']).optional(),
  stream_merchant_id: z.string().trim().max(120).nullable().optional(),
  stream_enabled: z.boolean().optional(),
  enabled_payment_methods: z.array(z.enum(['mada', 'apple_pay', 'card'])).min(1).optional(),
  vat_enabled: z.boolean().optional(),
  vat_number: z.string().trim().max(30).nullable().optional(),
  vat_mode: z.enum(['inclusive', 'exclusive']).optional(),
  cr_number: z.string().trim().max(40).nullable().optional(),
  national_address: z.string().trim().max(250).nullable().optional(),
  onboarding_completed: z.boolean().optional(),
})

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('workspace_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle()

    if (error || !data) {
      return NextResponse.json({ settings: DEFAULT_WORKSPACE_SETTINGS })
    }

    return NextResponse.json({
      settings: {
        ...DEFAULT_WORKSPACE_SETTINGS,
        ...data,
        vat_rate: Number(data.vat_rate ?? 0.15),
      },
    })
  } catch {
    return NextResponse.json({ settings: DEFAULT_WORKSPACE_SETTINGS })
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = updateWorkspaceSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid workspace settings.' },
      { status: 400 }
    )
  }

  const payload = {
    id: 'default',
    ...parsed.data,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabaseAdmin
    .from('workspace_settings')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single()

  if (error) {
    return NextResponse.json(
      { error: 'Could not save workspace settings. Ensure database migration is applied.' },
      { status: 500 }
    )
  }

  await supabaseAdmin
    .from('audit_logs')
    .insert({
      actor_id: auth.userId,
      actor_email: auth.userEmail,
      action: 'workspace_settings_updated',
      target_type: 'workspace_settings',
      target_id: 'default',
      details: parsed.data,
    })
    .then(() => null, () => null)

  return NextResponse.json({ settings: data })
}
