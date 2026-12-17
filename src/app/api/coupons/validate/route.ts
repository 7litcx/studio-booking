import { NextResponse } from 'next/server'
import { z } from 'zod'
import { validateCouponForSubtotal } from '@/lib/couponServer'

const validateSchema = z.object({
  code: z.string().min(1).max(50),
  subtotal: z.number().nonnegative(),
})

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const parsed = validateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ valid: false, error: 'Invalid coupon validation request.' }, { status: 400 })
  }

  const result = await validateCouponForSubtotal(parsed.data.code, parsed.data.subtotal)
  if (!result.valid) {
    return NextResponse.json({ valid: false, error: result.error }, { status: 400 })
  }

  return NextResponse.json({
    valid: true,
    code: result.code,
    discount_type: result.discountType,
    discount_value: result.discountValue,
    discount_amount: result.discountAmount,
    final_total: result.finalTotal,
  })
}
