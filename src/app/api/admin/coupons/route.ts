import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { toCouponDbRow, fromCouponDbRow } from '@/backend/models/Coupon'

const couponSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(1).max(50),
  discount: z.number().positive().optional(),
  discount_value: z.number().positive().optional(),
  type: z.enum(['percentage', 'fixed']).optional(),
  discount_type: z.enum(['percentage', 'fixed']).optional(),
  min_amount: z.number().nonnegative().optional(),
  max_discount: z.number().nonnegative().nullable().optional(),
  usage_limit: z.number().int().nonnegative().nullable().optional(),
  limit: z.number().int().nonnegative().optional(),
  used_count: z.number().int().nonnegative().optional(),
  usage: z.number().int().nonnegative().optional(),
  status: z.enum(['Active', 'Inactive', 'Expired']).optional().default('Active'),
  is_active: z.boolean().optional(),
  expiry: z.string().optional(),
  expires_at: z.string().nullable().optional(),
}).refine(data => data.discount !== undefined || data.discount_value !== undefined, {
  message: 'Discount value is required'
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin.from('coupons').select('*').order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: 'Could not fetch coupons.' }, { status: 500 })

  const coupons = (data ?? []).map(row => fromCouponDbRow(row))
  return NextResponse.json({ coupons })
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = couponSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid coupon payload.' }, { status: 400 })

  const dbRow = toCouponDbRow(parsed.data)
  const { error } = await supabaseAdmin.from('coupons').upsert(dbRow, { onConflict: 'code' })
  if (error) return NextResponse.json({ error: 'Could not save coupon.' }, { status: 500 })

  return NextResponse.json({ success: true })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Coupon id is required.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('coupons').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not delete coupon.' }, { status: 500 })

  return NextResponse.json({ success: true })
}
