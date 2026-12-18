import type { Coupon } from '../backend/models/Coupon.ts'
import type { Studio } from '../backend/models/Studio.ts'
import type { StudioBooking, EquipmentBooking, ServiceBooking } from '../backend/models/Booking.ts'

export function normalizeSaudiPhone(raw?: string | null): string {
  if (!raw) return '—'
  const trimmed = raw.trim()
  if (!trimmed) return '—'
  const digits = trimmed.replace(/\D/g, '')
  if (digits.startsWith('966') && digits.length === 12) {
    const rest = digits.slice(3)
    return `+966 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5)}`
  }
  if (digits.startsWith('05') && digits.length === 10) {
    const rest = digits.slice(1)
    return `+966 ${rest.slice(0, 2)} ${rest.slice(2, 5)} ${rest.slice(5)}`
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return `+966 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`
  }
  return trimmed
}

export function splitCustomerNameAndPhone(rawName?: string | null, rawPhone?: string | null): { name: string; phone: string } {
  const safeName = (rawName || '').trim() || 'Guest User'
  if (safeName.includes(' | ')) {
    const [n, p] = safeName.split(' | ')
    return {
      name: (n || 'Guest User').trim(),
      phone: normalizeSaudiPhone(p || rawPhone),
    }
  }
  return {
    name: safeName,
    phone: normalizeSaudiPhone(rawPhone),
  }
}

export function evaluateCouponStatus(coupon: Pick<Coupon, 'status' | 'expiry' | 'expires_at' | 'limit' | 'usage' | 'usage_limit' | 'used_count' | 'is_active'>, now = new Date()): 'Active' | 'Expired' | 'Inactive' {
  if (coupon.is_active === false || coupon.status === 'Inactive') return 'Inactive'
  if (coupon.status === 'Expired') return 'Expired'

  const expiryStr = coupon.expires_at || coupon.expiry
  if (expiryStr) {
    const expDate = new Date(expiryStr.includes('T') ? expiryStr : `${expiryStr}T23:59:59Z`)
    if (!Number.isNaN(expDate.getTime()) && expDate.getTime() < now.getTime()) {
      return 'Expired'
    }
  }

  const limit = coupon.usage_limit ?? coupon.limit
  const used = coupon.used_count ?? coupon.usage ?? 0
  if (limit !== null && limit !== undefined && limit > 0 && used >= limit) {
    return 'Expired'
  }

  return 'Active'
}

export function resolvePaymentMethodLabel(rawMethod: unknown, language: 'ar' | 'en'): string {
  const m = String(rawMethod || '').toLowerCase().trim()
  if (m === 'mada') return language === 'ar' ? 'مدى (Mada)' : 'Mada'
  if (m === 'apple_pay' || m === 'apple pay') return 'Apple Pay'
  if (m === 'card' || m === 'credit card' || m === 'credit_card') return language === 'ar' ? 'بطاقة ائتمانية' : 'Credit Card'
  if (m === 'bank_transfer' || m === 'bank') return language === 'ar' ? 'تحويل بنكي' : 'Bank Transfer'
  if (m === 'cash') return language === 'ar' ? 'نقدي / يدوي' : 'Cash / Manual'
  return language === 'ar' ? 'عبر Stream Pay' : 'Stream Pay'
}

export function resolveStudioDisplayName(
  studioId: string | undefined,
  fallbackEn: string | undefined,
  fallbackAr: string | undefined,
  studiosMap: Map<string, Studio>,
  language: 'ar' | 'en'
): string {
  const s = studioId ? studiosMap.get(String(studioId)) : undefined
  if (s) {
    return language === 'ar' ? (s.nameAr || s.name) : s.name
  }
  if (language === 'ar') {
    return fallbackAr || fallbackEn || 'استوديو'
  }
  return fallbackEn || fallbackAr || 'Studio'
}

export interface MonthlyRevenuePoint {
  month: string
  amount: number
  pct: number
}

export interface MonthlyRevenueSummary {
  points: MonthlyRevenuePoint[]
  yMax: number
  yMid: number
  yLow: number
  momChangePct: number | null
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export function computeMonthlyRevenueSummary(
  studioBookings: StudioBooking[],
  equipmentBookings: EquipmentBooking[],
  serviceBookings: ServiceBooking[],
  language: 'ar' | 'en',
  now = new Date()
): MonthlyRevenueSummary {
  const all = [...studioBookings, ...equipmentBookings, ...serviceBookings]
  const keyMap = new Map<string, number>()

  for (const b of all) {
    if ((b.status || '').toLowerCase() === 'cancelled' || !b.booking_date) continue
    const ym = b.booking_date.slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(ym)) continue
    keyMap.set(ym, (keyMap.get(ym) || 0) + Number(b.total_price || 0))
  }

  const rawPoints: { month: string; amount: number }[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const monthLabel = language === 'ar' ? AR_MONTHS[d.getMonth()] : EN_MONTHS[d.getMonth()]
    rawPoints.push({
      month: monthLabel,
      amount: Math.round(keyMap.get(ym) || 0),
    })
  }

  const maxObserved = Math.max(...rawPoints.map(p => p.amount), 0)
  const yMax = maxObserved > 0 ? Math.ceil(maxObserved / 500) * 500 : 1000
  const points: MonthlyRevenuePoint[] = rawPoints.map(p => ({
    month: p.month,
    amount: p.amount,
    pct: maxObserved > 0 ? Math.max(p.amount > 0 ? 6 : 0, Math.round((p.amount / yMax) * 100)) : 0,
  }))

  const currMonthAmt = rawPoints[rawPoints.length - 1]?.amount || 0
  const prevMonthAmt = rawPoints[rawPoints.length - 2]?.amount || 0
  const momChangePct =
    prevMonthAmt > 0 ? Math.round(((currMonthAmt - prevMonthAmt) / prevMonthAmt) * 100) : null

  return {
    points,
    yMax,
    yMid: Math.round((yMax * 2) / 3),
    yLow: Math.round(yMax / 3),
    momChangePct,
  }
}

export function computeActualUtilization(
  studioBookings: StudioBooking[],
  studios: Studio[],
  now = new Date()
): number {
  const activeStudios = studios.length
  if (activeStudios === 0) return 0
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const bookedSlotsInMonth = studioBookings
    .filter(b => (b.status || '').toLowerCase() !== 'cancelled' && (b.booking_date || '').startsWith(yearMonth))
    .reduce((sum, b) => sum + (Array.isArray(b.time_slots) && b.time_slots.length > 0 ? b.time_slots.length : 1), 0)

  // Assume 13 hours/day across remaining/total 30 days per studio (1 slot = 1 hour)
  const monthlyCapacitySlots = activeStudios * 30 * 13
  if (monthlyCapacitySlots <= 0) return 0
  return Math.min(100, Math.round((bookedSlotsInMonth / monthlyCapacitySlots) * 100))
}
