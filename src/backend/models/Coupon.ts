export interface Coupon {
  id?: string
  code: string
  discount: number
  type?: 'percentage' | 'fixed'
  discount_value?: number
  discount_type?: 'percentage' | 'fixed'
  usage?: number
  limit?: number
  used_count?: number
  usage_limit?: number | null
  min_amount?: number
  max_discount?: number | null
  expiry?: string
  expires_at?: string | null
  status: 'Active' | 'Expired' | 'Inactive' | string
  is_active?: boolean
  created_at?: string
}

export function toCouponDbRow(coupon: Partial<Coupon>): Record<string, unknown> {
  const discountVal = Number(coupon.discount_value ?? coupon.discount ?? 0)
  const discountType = (coupon.discount_type ?? coupon.type ?? 'percentage') as 'percentage' | 'fixed'
  const isActive = coupon.is_active !== undefined ? Boolean(coupon.is_active) : (coupon.status !== 'Inactive' && coupon.status !== 'Expired')
  const expiresAt = coupon.expires_at ?? (coupon.expiry ? (coupon.expiry.includes('T') ? coupon.expiry : `${coupon.expiry}T23:59:59Z`) : null)
  const expiryStr = coupon.expiry ?? (expiresAt ? expiresAt.split('T')[0] : '2099-12-31')
  const usageLimit = coupon.usage_limit !== undefined ? coupon.usage_limit : (coupon.limit !== undefined ? coupon.limit : null)
  const usedCount = Number(coupon.used_count ?? coupon.usage ?? 0)
  const statusStr = coupon.status ?? (isActive ? 'Active' : 'Inactive')

  return {
    ...(coupon.id ? { id: coupon.id } : {}),
    code: (coupon.code || '').trim().toUpperCase(),
    discount: discountVal,
    usage: usedCount,
    limit: usageLimit !== null && usageLimit !== undefined ? Number(usageLimit) : 100,
    expiry: expiryStr,
    status: statusStr,
    discount_type: discountType,
    discount_value: discountVal,
    min_amount: coupon.min_amount !== undefined ? Number(coupon.min_amount) : 0,
    max_discount: coupon.max_discount !== undefined && coupon.max_discount !== null ? Number(coupon.max_discount) : null,
    usage_limit: usageLimit !== null && usageLimit !== undefined ? Number(usageLimit) : null,
    used_count: usedCount,
    is_active: isActive,
    expires_at: expiresAt,
  }
}

export function fromCouponDbRow(row: Record<string, unknown>): Coupon {
  const isActive = row.is_active !== undefined ? Boolean(row.is_active) : (row.status !== 'Inactive' && row.status !== 'Expired')
  const expiresAtStr = typeof row.expires_at === 'string' ? row.expires_at : undefined
  const isExpired = expiresAtStr ? new Date(expiresAtStr) < new Date() : false
  const status: 'Active' | 'Expired' | 'Inactive' = !isActive ? 'Inactive' : (isExpired ? 'Expired' : 'Active')
  const discount = Number(row.discount_value ?? row.discount ?? 0)
  const discountType = ((row.discount_type ?? row.type ?? 'percentage') as 'percentage' | 'fixed')

  return {
    id: typeof row.id === 'string' ? row.id : undefined,
    code: String(row.code || ''),
    discount,
    discount_value: discount,
    type: discountType,
    discount_type: discountType,
    usage: Number(row.used_count ?? row.usage ?? 0),
    used_count: Number(row.used_count ?? row.usage ?? 0),
    limit: row.usage_limit !== undefined && row.usage_limit !== null ? Number(row.usage_limit) : (row.limit !== undefined ? Number(row.limit) : undefined),
    usage_limit: row.usage_limit !== undefined && row.usage_limit !== null ? Number(row.usage_limit) : null,
    min_amount: Number(row.min_amount || 0),
    max_discount: row.max_discount !== undefined && row.max_discount !== null ? Number(row.max_discount) : null,
    expiry: expiresAtStr ? expiresAtStr.split('T')[0] : (typeof row.expiry === 'string' ? row.expiry : undefined),
    expires_at: expiresAtStr || (typeof row.expiry === 'string' ? `${row.expiry}T23:59:59Z` : null),
    status,
    is_active: isActive && !isExpired,
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  }
}

