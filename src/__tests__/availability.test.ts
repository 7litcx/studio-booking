import test, { describe, it } from 'node:test'
import assert from 'node:assert'

function checkSlotOverlap(
  start1: string, end1: string,
  start2: string, end2: string
): boolean {
  return (start1 < end2) && (end1 > start2)
}

function calculateRentalDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  const diffTime = end.getTime() - start.getTime()
  return Math.max(1, Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1)
}

function applyCouponDiscount(subtotal: number, discountValue: number, type: 'percentage' | 'fixed'): number {
  if (type === 'percentage') {
    const discounted = subtotal * (1 - discountValue / 100)
    return Math.max(0, Math.round(discounted))
  }
  return Math.max(0, subtotal - discountValue)
}

describe('Studio Booking Conflict & Pricing Unit Tests', () => {
  it('correctly detects overlapping time slots', () => {
    // 10:00 - 12:00 vs 11:00 - 13:00 -> OVERLAP
    assert.strictEqual(checkSlotOverlap('10:00', '12:00', '11:00', '13:00'), true)

    // 10:00 - 12:00 vs 12:00 - 14:00 -> NO OVERLAP (back to back)
    assert.strictEqual(checkSlotOverlap('10:00', '12:00', '12:00', '14:00'), false)

    // 14:00 - 16:00 vs 09:00 - 11:00 -> NO OVERLAP
    assert.strictEqual(checkSlotOverlap('14:00', '16:00', '09:00', '11:00'), false)
  })

  it('calculates equipment rental days correctly', () => {
    // Single day rental
    assert.strictEqual(calculateRentalDays('2026-08-01', '2026-08-01'), 1)

    // 3-day rental (Aug 1 to Aug 3 inclusive)
    assert.strictEqual(calculateRentalDays('2026-08-01', '2026-08-03'), 3)
  })

  it('applies percentage and fixed coupons accurately', () => {
    // 20% off 500 SAR = 400 SAR
    assert.strictEqual(applyCouponDiscount(500, 20, 'percentage'), 400)

    // 50 SAR off 300 SAR = 250 SAR
    assert.strictEqual(applyCouponDiscount(300, 50, 'fixed'), 250)

    // Discount larger than subtotal caps at 0 SAR
    assert.strictEqual(applyCouponDiscount(100, 150, 'fixed'), 0)
  })
})
