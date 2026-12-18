import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { encrypt, decrypt } from '../lib/encryption.ts'
import { escapeHtml, sanitizeInput, sanitizeObject } from '../lib/sanitize.ts'
import { getSecureCookieOptions, serializeSecureCookie } from '../lib/cookies.ts'
import { generateInvoicePdf, generateArabicInvoicePdf } from '../lib/pdfGenerator.ts'
import { RateLimitMiddleware } from '../backend/middlewares/rateLimit.middleware.ts'
import { hasIntervalOverlap, hasDateRangeOverlap } from '../lib/dateOverlap.ts'
import { generateZatcaTlvBase64 } from '../lib/zatcaQr.ts'
import { computeVatBreakdown, getPlanCapabilities } from '../lib/workspaceSettings.ts'
import {
  evaluateCouponStatus,
  normalizeSaudiPhone,
  computeMonthlyRevenueSummary,
  computeActualUtilization,
} from '../lib/adminAnalytics.ts'

// Pure mathematical & domain helper functions for studio booking logic
export function checkSlotOverlap(
  start1: string,
  end1: string,
  start2: string,
  end2: string
): boolean {
  return start1 < end2 && end1 > start2
}

export function calculateEquipmentRentalDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  const diffTime = end.getTime() - start.getTime()
  return Math.max(1, Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1)
}

export function applyCouponDiscount(
  subtotal: number,
  discountValue: number,
  type: 'percentage' | 'fixed'
): number {
  if (type === 'percentage') {
    const clampedDiscount = Math.min(100, Math.max(0, discountValue))
    const discounted = subtotal * (1 - clampedDiscount / 100)
    return Math.max(0, Math.round(discounted))
  }
  return Math.max(0, subtotal - discountValue)
}

export function calculateBookingCost(params: {
  type: 'studio' | 'equipment' | 'service'
  studioPricePerHour?: number
  startTime?: string
  endTime?: string
  equipmentPrices?: number[]
  rentalDays?: number
  servicePrice?: number
  coupon?: { discount: number; type: 'percentage' | 'fixed' }
}): number {
  let subtotal = 0

  if (params.type === 'studio') {
    const [sH, sM] = (params.startTime || '00:00').split(':').map(Number)
    const [eH, eM] = (params.endTime || '00:00').split(':').map(Number)
    const durationHours = Math.max(0.5, (eH * 60 + eM - (sH * 60 + sM)) / 60)
    subtotal = durationHours * (params.studioPricePerHour || 0)

    if (params.equipmentPrices && params.equipmentPrices.length > 0) {
      const equipSum = params.equipmentPrices.reduce((acc, p) => acc + p, 0)
      subtotal += equipSum
    }
  } else if (params.type === 'equipment') {
    const days = params.rentalDays || 1
    const equipSum = (params.equipmentPrices || []).reduce((acc, p) => acc + p, 0)
    subtotal = equipSum * days
  } else if (params.type === 'service') {
    subtotal = params.servicePrice || 0
  }

  if (params.coupon) {
    return applyCouponDiscount(subtotal, params.coupon.discount, params.coupon.type)
  }

  return subtotal
}

export function isSlotBooked(
  existingBookings: Array<{
    start_time?: string
    end_time?: string
    status?: string
  }>,
  reqStart: string,
  reqEnd: string
): boolean {
  return existingBookings.some((b) => {
    if (b.status === 'Cancelled') return false
    if (!b.start_time || !b.end_time) return false
    return checkSlotOverlap(b.start_time, b.end_time, reqStart, reqEnd)
  })
}

export function formatDate(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

describe('Availability & Pricing Domain Logic Unit Tests', () => {
  describe('1. Time Slot Overlap Invariant Tests (Tier 1 & Tier 2)', () => {
    it('detects standard partial overlap (start inside)', () => {
      // 10:00-12:00 vs 11:00-13:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('10:00', '12:00', '11:00', '13:00'), true)
    })

    it('detects standard partial overlap (end inside)', () => {
      // 11:00-13:00 vs 10:00-12:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('11:00', '13:00', '10:00', '12:00'), true)
    })

    it('confirms back-to-back adjacent slots do NOT overlap (immediate next)', () => {
      // 10:00-12:00 and 12:00-14:00 touch at 12:00 -> No overlap
      assert.strictEqual(checkSlotOverlap('10:00', '12:00', '12:00', '14:00'), false)
    })

    it('confirms back-to-back adjacent slots do NOT overlap (immediate prior)', () => {
      // 12:00-14:00 and 10:00-12:00 touch at 12:00 -> No overlap
      assert.strictEqual(checkSlotOverlap('12:00', '14:00', '10:00', '12:00'), false)
    })

    it('detects enclosing interval collision (outer encloses inner)', () => {
      // Existing: 11:00-13:00, Req: 09:00-15:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('11:00', '13:00', '09:00', '15:00'), true)
    })

    it('detects enclosed interval collision (inner inside outer)', () => {
      // Existing: 09:00-15:00, Req: 11:00-13:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('09:00', '15:00', '11:00', '13:00'), true)
    })

    it('detects exact identical time slot collision', () => {
      // 10:00-12:00 vs 10:00-12:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('10:00', '12:00', '10:00', '12:00'), true)
    })

    it('detects 1-minute overlap boundary at slot end', () => {
      // 10:00-12:00 vs 11:59-13:00 -> Overlap
      assert.strictEqual(checkSlotOverlap('10:00', '12:00', '11:59', '13:00'), true)
    })

    it('detects 1-minute overlap boundary at slot start', () => {
      // 10:00-12:00 vs 09:00-10:01 -> Overlap
      assert.strictEqual(checkSlotOverlap('10:00', '12:00', '09:00', '10:01'), true)
    })

    it('confirms disjoint separated slots do NOT overlap', () => {
      // 08:00-10:00 vs 14:00-16:00 -> No overlap
      assert.strictEqual(checkSlotOverlap('08:00', '10:00', '14:00', '16:00'), false)
    })
  })

  describe('2. Equipment Rental Duration Calculation (Tier 1 & Tier 2)', () => {
    it('calculates single day rental as 1 day', () => {
      assert.strictEqual(calculateEquipmentRentalDays('2026-09-01', '2026-09-01'), 1)
    })

    it('calculates multi-day rental correctly (inclusive dates)', () => {
      // Sep 1, Sep 2, Sep 3 = 3 days
      assert.strictEqual(calculateEquipmentRentalDays('2026-09-01', '2026-09-03'), 3)
      // Sep 1 to Sep 7 = 7 days
      assert.strictEqual(calculateEquipmentRentalDays('2026-09-01', '2026-09-07'), 7)
    })

    it('calculates duration spanning across month boundary', () => {
      // Aug 30, Aug 31, Sep 1, Sep 2 = 4 days
      assert.strictEqual(calculateEquipmentRentalDays('2026-08-30', '2026-09-02'), 4)
    })

    it('calculates duration spanning across leap year and year boundary', () => {
      // Dec 30, Dec 31, Jan 1, Jan 2 = 4 days
      assert.strictEqual(calculateEquipmentRentalDays('2026-12-30', '2027-01-02'), 4)
    })

    it('safely handles inverted date input by defaulting to minimum 1 day', () => {
      assert.strictEqual(calculateEquipmentRentalDays('2026-09-10', '2026-09-05'), 1)
    })
  })

  describe('3. Coupon Discount Calculation Engine (Tier 1, Tier 2 & Tier 3)', () => {
    it('applies standard percentage coupon correctly', () => {
      // 20% off 500 SAR = 400 SAR
      assert.strictEqual(applyCouponDiscount(500, 20, 'percentage'), 400)
      // 10% off 1300 SAR = 1170 SAR
      assert.strictEqual(applyCouponDiscount(1300, 10, 'percentage'), 1170)
    })

    it('applies standard fixed amount coupon correctly', () => {
      // 50 SAR off 300 SAR = 250 SAR
      assert.strictEqual(applyCouponDiscount(300, 50, 'fixed'), 250)
      // 150 SAR off 500 SAR = 350 SAR
      assert.strictEqual(applyCouponDiscount(500, 150, 'fixed'), 350)
    })

    it('applies 100% discount resulting in 0 SAR total', () => {
      assert.strictEqual(applyCouponDiscount(750, 100, 'percentage'), 0)
    })

    it('clamps fixed discount to 0 SAR when discount exceeds subtotal', () => {
      // 250 SAR off 100 SAR -> 0 SAR, never negative
      assert.strictEqual(applyCouponDiscount(100, 250, 'fixed'), 0)
    })

    it('clamps percentage discount above 100% to 100% (0 SAR)', () => {
      assert.strictEqual(applyCouponDiscount(500, 120, 'percentage'), 0)
    })

    it('handles 0% and 0 SAR discount without altering total', () => {
      assert.strictEqual(applyCouponDiscount(450, 0, 'percentage'), 450)
      assert.strictEqual(applyCouponDiscount(450, 0, 'fixed'), 450)
    })

    it('properly rounds fractional cents with percentage discounts', () => {
      // 15% off 99 SAR = 84.15 SAR -> rounded to 84 SAR
      assert.strictEqual(applyCouponDiscount(99, 15, 'percentage'), 84)
    })
  })

  describe('4. Complete Booking Cost Calculation (Tier 3)', () => {
    it('calculates studio booking cost for 4 hours with 150 SAR/hr', () => {
      const cost = calculateBookingCost({
        type: 'studio',
        studioPricePerHour: 150,
        startTime: '10:00',
        endTime: '14:00',
      })
      assert.strictEqual(cost, 600)
    })

    it('calculates studio booking with equipment addons and coupon discount', () => {
      // Studio: 4 hrs @ 150 = 600 SAR
      // Equipment Addons: 350 + 180 = 530 SAR
      // Subtotal = 1130 SAR
      // Coupon: 10% off -> 1130 * 0.9 = 1017 SAR
      const cost = calculateBookingCost({
        type: 'studio',
        studioPricePerHour: 150,
        startTime: '10:00',
        endTime: '14:00',
        equipmentPrices: [350, 180],
        coupon: { discount: 10, type: 'percentage' },
      })
      assert.strictEqual(cost, 1017)
    })

    it('calculates multi-day equipment booking with fixed coupon', () => {
      // Items: 350 + 180 = 530 SAR/day
      // Days: 3 days -> 1590 SAR
      // Coupon: 90 SAR fixed off -> 1500 SAR
      const cost = calculateBookingCost({
        type: 'equipment',
        equipmentPrices: [350, 180],
        rentalDays: 3,
        coupon: { discount: 90, type: 'fixed' },
      })
      assert.strictEqual(cost, 1500)
    })

    it('calculates service booking cost with percentage coupon', () => {
      // Service: 400 SAR
      // Coupon: 25% off -> 300 SAR
      const cost = calculateBookingCost({
        type: 'service',
        servicePrice: 400,
        coupon: { discount: 25, type: 'percentage' },
      })
      assert.strictEqual(cost, 300)
    })
  })

  describe('5. isSlotBooked Filter & Cancellation Exclusion (Tier 1 & Tier 3)', () => {
    const existingBookings = [
      { start_time: '09:00', end_time: '11:00', status: 'Confirmed' },
      { start_time: '11:00', end_time: '13:00', status: 'Cancelled' }, // Cancelled booking
      { start_time: '14:00', end_time: '16:00', status: 'Pending' },
    ]

    it('detects booked slot for overlapping confirmed booking', () => {
      assert.strictEqual(isSlotBooked(existingBookings, '10:00', '12:00'), true)
    })

    it('allows booking in time slot of a CANCELLED booking', () => {
      // 11:00-13:00 was cancelled, so requested 11:00-13:00 should NOT be booked
      assert.strictEqual(isSlotBooked(existingBookings, '11:00', '13:00'), false)
    })

    it('allows booking in completely vacant time slot', () => {
      // 16:00-18:00 is vacant
      assert.strictEqual(isSlotBooked(existingBookings, '16:00', '18:00'), false)
    })
  })

  describe('6. Date Formatting Utility (Tier 1)', () => {
    it('formats date correctly with zero padding', () => {
      const date = new Date(2026, 8, 5) // Note: Month is 0-indexed, 8 = September
      assert.strictEqual(formatDate(date), '2026-09-05')
    })

    it('formats double-digit month and day correctly', () => {
      const date = new Date(2026, 11, 25) // December 25
      assert.strictEqual(formatDate(date), '2026-12-25')
    })
  })

  describe('7. Security: AES-256-GCM Encryption & Decryption', () => {
    it('encrypts and decrypts sensitive strings with high fidelity', () => {
      const sensitivePhone = '+966501234567'
      const encrypted = encrypt(sensitivePhone)
      assert.notStrictEqual(encrypted, sensitivePhone)
      assert.ok(encrypted.includes(':'))
      
      const decrypted = decrypt(encrypted)
      assert.strictEqual(decrypted, sensitivePhone)
    })

    it('rejects tampered ciphertext with authentication tag failure', () => {
      const original = 'secret_session_token_12345'
      const encrypted = encrypt(original)
      const parts = encrypted.split(':')
      // Tamper with the ciphertext
      const tampered = `${parts[0]}:${parts[1]}:deadbeef${parts[2].slice(8)}`
      assert.throws(() => decrypt(tampered))
    })
  })

  describe('8. Security: HTML Escaping & Input Sanitization', () => {
    it('escapes XSS payloads containing script tags and HTML entities', () => {
      const xssPayload = '<script>alert("xss")</script>'
      const escaped = escapeHtml(xssPayload)
      assert.strictEqual(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;')
    })

    it('strips null bytes and control characters from untrusted user input', () => {
      const dirtyInput = 'Customer\0Name\x08With\x1FControlChars  '
      const cleaned = sanitizeInput(dirtyInput)
      assert.strictEqual(cleaned, 'CustomerNameWithControlChars')
    })

    it('recursively cleans objects and arrays', () => {
      const dirtyData = {
        name: ' User\0Name ',
        items: [' <test> ', 'item2\0'],
      }
      const cleaned = sanitizeObject(dirtyData)
      assert.strictEqual(cleaned.name, 'UserName')
      assert.strictEqual(cleaned.items[0], '<test>')
      assert.strictEqual(cleaned.items[1], 'item2')
    })
  })

  describe('9. Security: Secure Session Cookie Serialization', () => {
    it('generates secure cookie headers with HttpOnly, Secure, SameSite, and Path', () => {
      const options = getSecureCookieOptions({
        name: 'auth-token',
        value: 'mock_jwt_token',
        secure: true,
        httpOnly: true,
        sameSite: 'lax',
      })
      const serialized = serializeSecureCookie(options)
      assert.ok(serialized.includes('HttpOnly'))
      assert.ok(serialized.includes('Secure'))
      assert.ok(serialized.includes('SameSite=Lax'))
      assert.ok(serialized.includes('Path=/'))
    })
  })

  describe('10. Security: Bot Honeypot Protection', () => {
    it('detects and flags automated bot submissions containing hidden honeypot fields', () => {
      assert.strictEqual(RateLimitMiddleware.checkHoneypot({ bot_check: 'spam_value' }), true)
      assert.strictEqual(RateLimitMiddleware.checkHoneypot({ hp_trap: 'http://spam.org' }), true)
      assert.strictEqual(RateLimitMiddleware.checkHoneypot({ website_url_hp: 'seo-booster' }), true)
    })

    it('allows legitimate submissions where honeypot fields are empty or missing', () => {
      assert.strictEqual(RateLimitMiddleware.checkHoneypot({ bot_check: '' }), false)
      assert.strictEqual(RateLimitMiddleware.checkHoneypot({ customer_name: 'Ahmed', email: 'ahmed@example.com' }), false)
      assert.strictEqual(RateLimitMiddleware.checkHoneypot(null), false)
    })
  })

  describe('11. Security: PDF Generation String Escaping', () => {
    it('escapes PDF string literal delimiters in customer and item names', () => {
      const buffer = generateInvoicePdf({
        id: 'INV-1234',
        customerName: 'Ahmed (VIP) \\ Test',
        customerEmail: 'ahmed@example.com',
        bookingDate: '2026-12-20',
        items: [{ desc: 'Studio (Main \\ A)', qty: '2 Hours', unitPrice: 150, total: 300 }],
        subtotal: 300,
        totalPrice: 300,
        status: 'Confirmed',
        created_at: '2026-12-15T00:00:00Z',
      })
      const pdfText = buffer.toString('utf-8')
      assert.ok(pdfText.includes('Ahmed \\(VIP\\) \\\\ Test'))
      assert.ok(pdfText.includes('Studio \\(Main \\\\ A\\)'))
    })

    it('generates a valid Arabic PDF invoice buffer without throwing', async () => {
      const buffer = await generateArabicInvoicePdf({
        id: 'INV-AR-999',
        customerName: 'محمد العتيبي',
        customerEmail: 'mohammed@example.com',
        bookingDate: '2026-12-28',
        timeDetails: '10:00 - 12:00',
        items: [{ desc: 'استوديو لوميرا الرئيسي', qty: 'ساعتان', unitPrice: 150, total: 300 }],
        subtotal: 300,
        totalPrice: 300,
        status: 'Confirmed',
        created_at: '2026-12-16T00:00:00Z',
      })
      assert.ok(Buffer.isBuffer(buffer))
      assert.ok(buffer.length > 500)
      assert.strictEqual(buffer.subarray(0, 5).toString('utf-8'), '%PDF-')
    })
  })

  describe('12. Production Overlap Helpers (hasIntervalOverlap & hasDateRangeOverlap)', () => {
    it('normalizes single-digit hours like 9:00 vs 09:00 correctly', () => {
      assert.strictEqual(hasIntervalOverlap('9:00', '11:00', '10:00', '12:00'), true)
      assert.strictEqual(hasIntervalOverlap('9:00', '11:00', '11:00', '13:00'), false)
    })

    it('handles missing or empty intervals safely without false positives', () => {
      assert.strictEqual(hasIntervalOverlap('', '12:00', '10:00', '12:00'), false)
      assert.strictEqual(hasIntervalOverlap('10:00', '', '10:00', '12:00'), false)
    })

    it('detects closed multi-day equipment range overlaps including shared boundary day', () => {
      // [Dec 20, Dec 22] and [Dec 22, Dec 24] share Dec 22 -> Overlap
      assert.strictEqual(hasDateRangeOverlap('2026-12-20', '2026-12-22', '2026-12-22', '2026-12-24'), true)
      // [Dec 20, Dec 22] and [Dec 23, Dec 25] -> No overlap
      assert.strictEqual(hasDateRangeOverlap('2026-12-20', '2026-12-22', '2026-12-23', '2026-12-25'), false)
      // Normalizes timestamps properly
      assert.strictEqual(
        hasDateRangeOverlap('2026-12-20T09:00:00Z', '2026-12-21T17:00:00Z', '2026-12-21', '2026-12-23'),
        true
      )
    })
  })

  describe('13. Rate Limiting Enforcement', () => {
    it('allows requests up to the configured limit and blocks overflow within the window', () => {
      const key = `unit-rate-test-${Date.now()}`
      for (let i = 0; i < 3; i++) {
        const res = RateLimitMiddleware.checkRateLimit(key, 3, 60_000)
        assert.strictEqual(res.allowed, true)
      }
      const blocked = RateLimitMiddleware.checkRateLimit(key, 3, 60_000)
      assert.strictEqual(blocked.allowed, false)
      assert.ok(blocked.error && blocked.error.length > 0)
    })
  })

  describe('14. ZATCA TLV QR & Saudi VAT Breakdown', () => {
    it('encodes valid ZATCA Phase 1 Base64 TLV tags 1 through 5', () => {
      const b64 = generateZatcaTlvBase64({
        sellerName: 'لوميرا للاستوديوهات',
        vatNumber: '310122393500003',
        timestamp: '2026-12-18T10:00:00Z',
        totalWithVat: 1150,
        vatAmount: 150,
      })
      const buf = Buffer.from(b64, 'base64')
      const tags: Record<number, string> = {}
      let idx = 0
      while (idx < buf.length) {
        const tag = buf[idx++]
        const len = buf[idx++]
        tags[tag] = buf.subarray(idx, idx + len).toString('utf8')
        idx += len
      }
      assert.strictEqual(tags[1], 'لوميرا للاستوديوهات')
      assert.strictEqual(tags[2], '310122393500003')
      assert.strictEqual(tags[3], '2026-12-18T10:00:00Z')
      assert.strictEqual(tags[4], '1150.00')
      assert.strictEqual(tags[5], '150.00')
    })

    it('calculates inclusive, exclusive, and disabled VAT cleanly', () => {
      const inc = computeVatBreakdown(115, true, 0.15, 'inclusive')
      assert.strictEqual(inc.subtotalExVat, 100)
      assert.strictEqual(inc.vatAmount, 15)
      assert.strictEqual(inc.grandTotal, 115)

      const exc = computeVatBreakdown(100, true, 0.15, 'exclusive')
      assert.strictEqual(exc.subtotalExVat, 100)
      assert.strictEqual(exc.vatAmount, 15)
      assert.strictEqual(exc.grandTotal, 115)

      const off = computeVatBreakdown(100, false, 0.15, 'inclusive')
      assert.strictEqual(off.subtotalExVat, 100)
      assert.strictEqual(off.vatAmount, 0)
      assert.strictEqual(off.grandTotal, 100)
    })

    it('enforces SaaS tier capabilities accurately', () => {
      assert.strictEqual(getPlanCapabilities('basic').equipmentRental, false)
      assert.strictEqual(getPlanCapabilities('pro').equipmentRental, true)
      assert.strictEqual(getPlanCapabilities('pro').customDomain, true)
      assert.strictEqual(getPlanCapabilities('enterprise').maxBranches, Number.POSITIVE_INFINITY)
    })
  })

  describe('15. Admin Analytics, Saudi Phone Normalization & Coupon Expiry', () => {
    it('evaluates coupon expiry dates and usage limits accurately', () => {
      const now = new Date('2026-12-18T12:00:00Z')
      assert.strictEqual(evaluateCouponStatus({ status: 'Active', expiry: '2027-01-01', limit: 10, usage: 2 }, now), 'Active')
      assert.strictEqual(evaluateCouponStatus({ status: 'Active', expiry: '2026-12-01', limit: 10, usage: 2 }, now), 'Expired')
      assert.strictEqual(evaluateCouponStatus({ status: 'Active', expiry: '2027-01-01', limit: 5, usage: 5 }, now), 'Expired')
      assert.strictEqual(evaluateCouponStatus({ status: 'Active', is_active: false }, now), 'Inactive')
    })

    it('normalizes Saudi mobile formats consistently', () => {
      assert.strictEqual(normalizeSaudiPhone('0551234567'), '+966 55 123 4567')
      assert.strictEqual(normalizeSaudiPhone('966509876543'), '+966 50 987 6543')
      assert.strictEqual(normalizeSaudiPhone(''), '—')
    })

    it('aggregates revenue across studio + equipment + service bookings excluding cancelled', () => {
      const now = new Date('2026-12-18T12:00:00Z')
      const summary = computeMonthlyRevenueSummary(
        [
          { studio_id: '1', booking_date: '2026-12-10', total_price: 300, status: 'Confirmed', customer_name: 'A', customer_email: 'a@b.com' },
          { studio_id: '1', booking_date: '2026-12-11', total_price: 500, status: 'Cancelled', customer_name: 'B', customer_email: 'b@b.com' },
        ],
        [
          { equipment_ids: ['e1'], equipment_names: ['Cam'], equipment_names_ar: ['Cam'], booking_date: '2026-12-12', total_price: 200, status: 'Confirmed', customer_name: 'A', customer_email: 'a@b.com' },
        ],
        [
          { service_id: 's1', booking_date: '2026-11-15', time_slot: '10:00', total_price: 250, status: 'Completed', customer_name: 'A', customer_email: 'a@b.com' },
        ],
        'en',
        now
      )
      const decPoint = summary.points[summary.points.length - 1]
      const novPoint = summary.points[summary.points.length - 2]
      assert.strictEqual(decPoint.amount, 500)
      assert.strictEqual(novPoint.amount, 250)
      assert.strictEqual(summary.momChangePct, 100)
    })

    it('computes real utilization percentage cleanly', () => {
      const pct = computeActualUtilization(
        [{ studio_id: '1', booking_date: '2026-12-10', time_slots: ['10:00', '11:00', '12:00', '13:00'], total_price: 600, status: 'Confirmed', customer_name: 'A', customer_email: 'a@b.com' }],
        [{ id: '1', name: 'S1', nameAr: 'S1', category: 'Photography', categoryAr: 'S', desc: '', descAr: '', price: 150, capacity: 10, rating: 5, images: [], amenities: [], amenitiesAr: [], equipment: [], equipmentAr: [] }],
        new Date('2026-12-18T12:00:00Z')
      )
      assert.strictEqual(pct, 1)
    })
  })
})
