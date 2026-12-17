import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { RateLimitMiddleware } from '@/backend/middlewares/rateLimit.middleware'
import { sanitizeInput } from '@/lib/sanitize'
import { validateCouponForSubtotal, incrementCouponUsage } from '@/lib/couponServer'

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const studioSchema = z.object({
  studio_id: z.string().min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: timeSchema,
  end_time: timeSchema,
  guest_count: z.number().int().positive().optional(),
  time_slots: z.array(z.string()).optional(),
  equipment_ids: z.array(z.string().min(1)).optional(),
  coupon_code: z.string().max(50).optional(),
  customer_name: z.string().min(2).max(100),
})

const serviceSchema = z.object({
  service_id: z.string().min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time_slot: z.string().min(1).max(100),
  coupon_code: z.string().max(50).optional(),
  customer_name: z.string().min(2).max(100),
})

const equipmentSchema = z.object({
  equipment_ids: z.array(z.string().min(1)).min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: timeSchema,
  end_time: timeSchema,
  coupon_code: z.string().max(50).optional(),
  customer_name: z.string().min(2).max(100),
}).refine(({ equipment_ids }) => new Set(equipment_ids).size === equipment_ids.length, {
  message: 'Each equipment item can only be selected once.',
  path: ['equipment_ids'],
})

function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')
  return header?.startsWith('Bearer ') ? header.slice(7) : null
}

function rentalDays(start: string, end: string): number {
  const startDate = new Date(`${start}T00:00:00Z`)
  const endDate = new Date(`${end}T00:00:00Z`)
  return Math.max(1, Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1)
}

export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const token = getBearerToken(request)
  if (!token) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })

  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)
  if (authError || !user?.email) return NextResponse.json({ error: 'Invalid session.' }, { status: 401 })

  const forwardedFor = request.headers.get('x-forwarded-for')
  const clientAddress = forwardedFor?.split(',')[0]?.trim() || user.id
  const rateCheck = RateLimitMiddleware.checkRateLimit(`booking:${clientAddress}`, 10, 60_000)
  if (!rateCheck.allowed) {
    return NextResponse.json({ error: rateCheck.error }, { status: 429 })
  }

  const { kind } = await params
  const body = await request.json().catch(() => null)

  // Bot honeypot protection
  if (RateLimitMiddleware.checkHoneypot(body)) {
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 })
  }

  if (kind === 'studio') {
    const parsed = studioSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid studio booking.' }, { status: 400 })
    const booking = parsed.data

    const todayStr = new Date().toISOString().split('T')[0]
    if (booking.booking_date < todayStr) {
      return NextResponse.json({ error: 'Booking date cannot be in the past.' }, { status: 400 })
    }

    const startMinutes = Number(booking.start_time.slice(0, 2)) * 60 + Number(booking.start_time.slice(3, 5))
    const endMinutes = Number(booking.end_time.slice(0, 2)) * 60 + Number(booking.end_time.slice(3, 5))
    const openMinutes = 9 * 60   // 09:00
    const closeMinutes = 23 * 60 // 23:00

    if (endMinutes <= startMinutes) {
      return NextResponse.json({ error: 'End time must be after start time.' }, { status: 400 })
    }
    if (startMinutes < openMinutes || endMinutes > closeMinutes) {
      return NextResponse.json({ error: 'Booking time must be within operating hours (09:00 to 23:00).' }, { status: 400 })
    }

    const { data: studio } = await supabaseAdmin.from('studios').select('id,name,name_ar,price,capacity,maintenance_periods').eq('id', booking.studio_id).single()
    if (!studio) return NextResponse.json({ error: 'Studio not found.' }, { status: 404 })

    const guestCount = booking.guest_count || 1
    if (guestCount <= 0) {
      return NextResponse.json({ error: 'Guest count must be at least 1.' }, { status: 400 })
    }
    if (studio.capacity && guestCount > studio.capacity) {
      return NextResponse.json({ error: `Guest count (${guestCount}) exceeds studio capacity of ${studio.capacity}.` }, { status: 400 })
    }

    if (studio.maintenance_periods && Array.isArray(studio.maintenance_periods)) {
      const inMaintenance = studio.maintenance_periods.some((m: { start_date: string; end_date: string }) =>
        booking.booking_date >= m.start_date && booking.booking_date <= m.end_date
      )
      if (inMaintenance) {
        return NextResponse.json({ error: 'Studio is under scheduled maintenance.' }, { status: 409 })
      }
    }

    let subtotal = Math.max(0.5, (endMinutes - startMinutes) / 60) * Number(studio.price)

    if (booking.equipment_ids && booking.equipment_ids.length > 0) {
      const uniqueAddonIds = Array.from(new Set(booking.equipment_ids))
      const { data: addonEquipment } = await supabaseAdmin
        .from('equipment')
        .select('id, price, status')
        .in('id', uniqueAddonIds)
        .neq('status', 'Maintenance')
      if (!addonEquipment || addonEquipment.length !== uniqueAddonIds.length) {
        return NextResponse.json({ error: 'One or more selected add-on equipment items are unavailable.' }, { status: 409 })
      }
      subtotal += addonEquipment.reduce((sum, item) => sum + Number(item.price || 0), 0)
    }

    let total = Math.round(subtotal)
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      total = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const slots = (booking.time_slots && booking.time_slots.length > 0)
      ? booking.time_slots
      : [booking.start_time]

    const { data, error } = await supabaseAdmin.rpc('create_studio_booking_atomic', {
      p_studio_id: booking.studio_id,
      p_studio_name: studio.name,
      p_studio_name_ar: studio.name_ar,
      p_booking_date: booking.booking_date,
      p_start_time: booking.start_time,
      p_end_time: booking.end_time,
      p_guest_count: guestCount,
      p_time_slots: slots,
      p_customer_name: sanitizeInput(booking.customer_name),
      p_customer_email: user.email,
      p_total_price: total,
      p_user_id: user.id,
    })
    if (error) {
      const unavailable = error.message.includes('STUDIO_UNAVAILABLE')
      return NextResponse.json(
        { error: unavailable ? 'Studio is no longer available.' : 'Could not create booking.' },
        { status: unavailable ? 409 : 500 }
      )
    }
    if (appliedCoupon) {
      await incrementCouponUsage(appliedCoupon.couponId, appliedCoupon.usedCount)
    }
    return NextResponse.json({ id: data }, { status: 201 })
  }

  if (kind === 'service') {
    const parsed = serviceSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid service booking.' }, { status: 400 })
    const booking = parsed.data
    const todayStr = new Date().toISOString().split('T')[0]
    if (booking.booking_date < todayStr) {
      return NextResponse.json({ error: 'Booking date cannot be in the past.' }, { status: 400 })
    }
    const { data: service } = await supabaseAdmin.from('services').select('id,title,title_ar,price').eq('id', booking.service_id).single()
    if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 })

    const subtotal = Number(service.price)
    let total = subtotal
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      total = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const { data, error } = await supabaseAdmin.rpc('create_service_booking_atomic', {
      p_service_id: booking.service_id,
      p_service_title: service.title,
      p_service_title_ar: service.title_ar,
      p_booking_date: booking.booking_date,
      p_time_slot: booking.time_slot,
      p_customer_name: sanitizeInput(booking.customer_name),
      p_customer_email: user.email,
      p_total_price: total,
      p_user_id: user.id,
    })
    if (error) {
      const unavailable = error.message.includes('SERVICE_UNAVAILABLE')
      return NextResponse.json(
        { error: unavailable ? 'Service is no longer available.' : 'Could not create booking.' },
        { status: unavailable ? 409 : 500 }
      )
    }
    if (appliedCoupon) {
      await incrementCouponUsage(appliedCoupon.couponId, appliedCoupon.usedCount)
    }
    return NextResponse.json({ id: data }, { status: 201 })
  }

  if (kind === 'equipment') {
    const parsed = equipmentSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid equipment booking.' }, { status: 400 })
    const booking = parsed.data

    const todayStr = new Date().toISOString().split('T')[0]
    if (booking.booking_date < todayStr) {
      return NextResponse.json({ error: 'Booking date cannot be in the past.' }, { status: 400 })
    }
    if (booking.end_date < booking.booking_date) {
      return NextResponse.json({ error: 'End date must be on or after booking date.' }, { status: 400 })
    }
    if (booking.booking_date === booking.end_date && booking.end_time <= booking.start_time) {
      return NextResponse.json({ error: 'End time must be after start time for a same-day rental.' }, { status: 400 })
    }

    const { data: equipment } = await supabaseAdmin.from('equipment').select('id,name,name_ar,price,status').in('id', booking.equipment_ids).neq('status', 'Maintenance')
    if (!equipment || equipment.length !== booking.equipment_ids.length) return NextResponse.json({ error: 'One or more items are unavailable.' }, { status: 409 })

    const days = rentalDays(booking.booking_date, booking.end_date)
    const subtotal = equipment.reduce((sum, item) => sum + Number(item.price), 0) * days
    let total = subtotal
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      total = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const { data, error } = await supabaseAdmin.rpc('create_equipment_booking_atomic', {
      p_equipment_ids: booking.equipment_ids,
      p_equipment_names: equipment.map((item) => item.name),
      p_equipment_names_ar: equipment.map((item) => item.name_ar),
      p_booking_date: booking.booking_date,
      p_end_date: booking.end_date,
      p_start_time: booking.start_time,
      p_end_time: booking.end_time,
      p_customer_name: sanitizeInput(booking.customer_name),
      p_customer_email: user.email,
      p_total_price: total,
      p_user_id: user.id,
    })
    if (error) {
      const unavailable = error.message.includes('EQUIPMENT_UNAVAILABLE')
      return NextResponse.json(
        { error: unavailable ? 'One or more items are unavailable.' : 'Could not create booking.' },
        { status: unavailable ? 409 : 500 }
      )
    }
    if (appliedCoupon) {
      await incrementCouponUsage(appliedCoupon.couponId, appliedCoupon.usedCount)
    }
    return NextResponse.json({ id: data }, { status: 201 })
  }

  return NextResponse.json({ error: 'Unknown booking type.' }, { status: 404 })
}
