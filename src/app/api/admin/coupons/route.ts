import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'

const couponSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1).max(50),
  discount: z.number().positive(),
  type: z.enum(['percentage', 'fixed']),
  status: z.enum(['Active', 'Inactive']).optional().default('Active'),
  expiry: z.string().optional().default('2099-12-31'),
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin.from('coupons').select('*').order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: 'Could not fetch coupons.' }, { status: 500 })

  return NextResponse.json({ coupons: data ?? [] })
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = couponSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid coupon payload.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('coupons').upsert(parsed.data)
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
