import 'server-only'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export interface ValidatedCouponResult {
  valid: boolean
  error?: string
  couponId?: string
  code?: string
  discountType?: 'percentage' | 'fixed'
  discountValue?: number
  discountAmount?: number
  finalTotal?: number
  usedCount?: number
}

export async function validateCouponForSubtotal(
  rawCode: string,
  subtotal: number
): Promise<ValidatedCouponResult> {
  const code = rawCode.trim().toUpperCase()
  if (!code) {
    return { valid: false, error: 'Coupon code is required.' }
  }

  const { data: coupon, error } = await supabaseAdmin
    .from('coupons')
    .select('id, code, discount_type, discount_value, min_amount, max_discount, usage_limit, used_count, is_active, expires_at')
    .eq('code', code)
    .maybeSingle()

  if (error || !coupon) {
    return { valid: false, error: 'Invalid coupon code.' }
  }

  if (coupon.is_active === false) {
    return { valid: false, error: 'Coupon is inactive.' }
  }

  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    return { valid: false, error: 'Coupon has expired.' }
  }

  const usedCount = Number(coupon.used_count ?? 0)
  if (coupon.usage_limit !== null && coupon.usage_limit !== undefined && usedCount >= Number(coupon.usage_limit)) {
    return { valid: false, error: 'Coupon usage limit reached.' }
  }

  const minAmount = Number(coupon.min_amount ?? 0)
  if (subtotal < minAmount) {
    return { valid: false, error: `Minimum order amount of ${minAmount} SAR is required for this coupon.` }
  }

  const discountType = (coupon.discount_type === 'fixed' ? 'fixed' : 'percentage') as 'percentage' | 'fixed'
  const discountValue = Number(coupon.discount_value ?? 0)

  let discountAmount = 0
  if (discountType === 'percentage') {
    const pct = Math.min(100, Math.max(0, discountValue))
    discountAmount = Math.round(subtotal * (pct / 100))
    if (coupon.max_discount !== null && coupon.max_discount !== undefined) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount))
    }
  } else {
    discountAmount = Math.min(subtotal, Math.max(0, discountValue))
  }

  const finalTotal = Math.max(0, Math.round(subtotal - discountAmount))

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountType,
    discountValue,
    discountAmount,
    finalTotal,
    usedCount,
  }
}

export async function incrementCouponUsage(couponId: string, expectedUsedCount: number): Promise<void> {
  await supabaseAdmin
    .from('coupons')
    .update({ used_count: expectedUsedCount + 1, usage: expectedUsedCount + 1 })
    .eq('id', couponId)
    .eq('used_count', expectedUsedCount)
}
