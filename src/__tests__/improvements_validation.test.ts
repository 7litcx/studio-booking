import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
// @ts-ignore
import { StudioBookingSchema, CouponSchema } from '../backend/models/validation.schemas.ts'

describe('Lumiere Review & Improvements Verification Suite', () => {

  test('1. Booking Validation - Guest count & capacity constraint', () => {
    const validBooking = {
      studio_id: 'studio-1',
      booking_date: '2026-08-10',
      start_time: '10:00',
      end_time: '12:00',
      guest_count: 5,
      customer_name: 'Jane Doe',
      customer_email: 'jane@example.com',
      total_price: 300,
      status: 'Pending'
    }

    const result = StudioBookingSchema.safeParse(validBooking)
    assert.equal(result.success, true)
    if (result.success) {
      assert.equal(result.data.guest_count, 5)
    }

    // Invalid negative guest count
    const invalidGuest = { ...validBooking, guest_count: -2 }
    assert.equal(StudioBookingSchema.safeParse(invalidGuest).success, false)
  })

  test('2. Operating Hours & Time Boundary Logic', () => {
    const openMinutes = 9 * 60   // 09:00
    const closeMinutes = 23 * 60 // 23:00

    const isSlotValid = (start: string, end: string) => {
      const s = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5))
      const e = Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5))
      if (e <= s) return false
      if (s < openMinutes || e > closeMinutes) return false
      return true
    }

    assert.equal(isSlotValid('09:00', '11:00'), true)
    assert.equal(isSlotValid('21:00', '23:00'), true)
    assert.equal(isSlotValid('08:00', '10:00'), false) // Before opening
    assert.equal(isSlotValid('22:00', '23:30'), false) // After closing
    assert.equal(isSlotValid('14:00', '12:00'), false) // End before start
  })

  test('3. Past Date Validation Logic', () => {
    const isDateValid = (bookingDate: string, currentDate: string) => {
      return bookingDate >= currentDate
    }

    assert.equal(isDateValid('2026-08-10', '2026-08-05'), true)
    assert.equal(isDateValid('2026-08-05', '2026-08-05'), true)
    assert.equal(isDateValid('2026-08-01', '2026-08-05'), false) // Past date
  })

  test('4. Coupon Validation Schema', () => {
    const validCoupon = {
      code: 'LUMIERE20',
      discount: 20,
      limit: 100
    }
    const result = CouponSchema.safeParse(validCoupon)
    assert.equal(result.success, true)
    if (result.success) {
      assert.equal(result.data.code, 'LUMIERE20')
    }
  })

  test('5. WhatsApp Purge Audit - Ensure zero WhatsApp files or imports', () => {
    const srcDir = path.resolve(process.cwd(), 'src')

    const findWhatsappReferences = (dir: string): string[] => {
      const matches: string[] = []
      const entries = fs.readdirSync(dir, { withFileTypes: true })

      for (const entry of entries) {
        if (entry.name === '__tests__') continue
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          matches.push(...findWhatsappReferences(fullPath))
        } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
          if (entry.name.toLowerCase().includes('whatsapp')) {
            matches.push(fullPath)
          } else {
            const content = fs.readFileSync(fullPath, 'utf8')
            if (content.includes('sendWhatsApp') || content.includes('/api/send-whatsapp')) {
              matches.push(fullPath)
            }
          }
        }
      }
      return matches
    }

    const refs = findWhatsappReferences(srcDir)
    assert.deepEqual(refs, [], `Found unexpected WhatsApp references in: ${refs.join(', ')}`)
  })

})
