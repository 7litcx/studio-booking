import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { RateLimitMiddleware } from '@/backend/middlewares/rateLimit.middleware'
import { sanitizeInput } from '@/lib/sanitize'
import { validateCouponForSubtotal, incrementCouponUsage } from '@/lib/couponServer'
import { computeVatBreakdown, DEFAULT_WORKSPACE_SETTINGS } from '@/lib/workspaceSettings'

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const paymentMethodSchema = z.enum(['mada', 'apple_pay', 'card']).optional().default('mada')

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
  payment_method: paymentMethodSchema,
})

const serviceSchema = z.object({
  service_id: z.string().min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time_slot: z.string().min(1).max(100),
  coupon_code: z.string().max(50).optional(),
  customer_name: z.string().min(2).max(100),
  payment_method: paymentMethodSchema,
})

const equipmentSchema = z.object({
  equipment_ids: z.array(z.string().min(1)).min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: timeSchema,
  end_time: timeSchema,
  coupon_code: z.string().max(50).optional(),
  customer_name: z.string().min(2).max(100),
  payment_method: paymentMethodSchema,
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

function parseMinutes(hhmm: string | null | undefined, fallbackMin: number): number {
  if (!hhmm || !/^\d{2}:\d{2}/.test(hhmm)) return fallbackMin
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
}

async function getWorkspaceVatConfig() {
  try {
    const { data, error } = await supabaseAdmin
      .from('workspace_settings')
      .select('vat_enabled, vat_rate, vat_mode')
      .eq('id', 'default')
      .single()
    if (!error && data) {
      return {
        vat_enabled: data.vat_enabled !== false,
        vat_rate: Number(data.vat_rate ?? 0.15),
        vat_mode: (data.vat_mode === 'exclusive' ? 'exclusive' : 'inclusive') as 'inclusive' | 'exclusive',
      }
    }
  } catch {
    // Table may not exist yet before migration
  }
  return {
    vat_enabled: DEFAULT_WORKSPACE_SETTINGS.vat_enabled,
    vat_rate: DEFAULT_WORKSPACE_SETTINGS.vat_rate,
    vat_mode: DEFAULT_WORKSPACE_SETTINGS.vat_mode,
  }
}

async function persistBookingMetadata(
  table: 'bookings' | 'booking_services' | 'booking_equipment',
  id: string,
  paymentMethod: string,
  subtotalAmount: number,
  vatAmount: number
) {
  try {
    await supabaseAdmin
      .from(table)
      .update({
        payment_method: paymentMethod,
        subtotal_amount: subtotalAmount,
        vat_amount: vatAmount,
      })
      .eq('id', id)
  } catch {
    // Non-fatal if metadata columns haven't been migrated yet
  }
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

  if (RateLimitMiddleware.checkHoneypot(body)) {
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 })
  }

  const vatCfg = await getWorkspaceVatConfig()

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
    if (endMinutes <= startMinutes) {
      return NextResponse.json({ error: 'End time must be after start time.' }, { status: 400 })
    }

    let studioRes = await supabaseAdmin
      .from('studios')
      .select('id,name,name_ar,price,capacity,maintenance_periods,open_time,close_time,closed_weekdays,half_day_price,full_day_price,is_active')
      .eq('id', booking.studio_id)
      .single()

    if (studioRes.error) {
      studioRes = await supabaseAdmin
        .from('studios')
        .select('id,name,name_ar,price,capacity,maintenance_periods')
        .eq('id', booking.studio_id)
        .single() as any
    }

    const studio = studioRes.data as Record<string, any> | null
    if (!studio) return NextResponse.json({ error: 'Studio not found.' }, { status: 404 })
    if (studio.is_active === false) {
      return NextResponse.json({ error: 'This studio is currently archived and unavailable.' }, { status: 409 })
    }

    const openMinutes = parseMinutes(studio.open_time, 9 * 60)
    const closeMinutes = parseMinutes(studio.close_time, 23 * 60)
    if (startMinutes < openMinutes || endMinutes > closeMinutes) {
      return NextResponse.json(
        { error: `Booking time must be within studio operating hours (${studio.open_time || '09:00'} to ${studio.close_time || '23:00'}).` },
        { status: 400 }
      )
    }

    if (Array.isArray(studio.closed_weekdays) && studio.closed_weekdays.length > 0) {
      const weekday = new Date(`${booking.booking_date}T00:00:00Z`).getUTCDay()
      if (studio.closed_weekdays.includes(weekday)) {
        return NextResponse.json({ error: 'Studio is closed on this day of the week.' }, { status: 409 })
      }
    }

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

    const durationHours = Math.max(0.5, (endMinutes - startMinutes) / 60)
    let studioRentalCost = durationHours * Number(studio.price)
    if (durationHours === 4 && studio.half_day_price) {
      studioRentalCost = Number(studio.half_day_price)
    } else if (durationHours === 8 && studio.full_day_price) {
      studioRentalCost = Number(studio.full_day_price)
    }

    let subtotal = studioRentalCost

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

    let afterDiscount = Math.round(subtotal)
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      afterDiscount = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const vatBreakdown = computeVatBreakdown(afterDiscount, vatCfg.vat_enabled, vatCfg.vat_rate, vatCfg.vat_mode)
    const total = Math.round(vatBreakdown.grandTotal)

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
    if (typeof data === 'string') {
      await persistBookingMetadata('bookings', data, booking.payment_method, vatBreakdown.subtotalExVat, vatBreakdown.vatAmount)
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

    let srvRes = await supabaseAdmin
      .from('services')
      .select('id,title,title_ar,price,studio_id')
      .eq('id', booking.service_id)
      .single()

    if (srvRes.error) {
      srvRes = await supabaseAdmin
        .from('services')
        .select('id,title,title_ar,price')
        .eq('id', booking.service_id)
        .single() as any
    }

    const service = srvRes.data as Record<string, any> | null
    if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 })

    // If linked to a studio, check maintenance window on that date
    if (service.studio_id) {
      const { data: linkedStudio } = await supabaseAdmin
        .from('studios')
        .select('maintenance_periods')
        .eq('id', String(service.studio_id))
        .single()
      if (linkedStudio?.maintenance_periods && Array.isArray(linkedStudio.maintenance_periods)) {
        const closed = linkedStudio.maintenance_periods.some((m: { start_date: string; end_date: string }) =>
          booking.booking_date >= m.start_date && booking.booking_date <= m.end_date
        )
        if (closed) {
          return NextResponse.json({ error: 'Linked studio is closed on this date.' }, { status: 409 })
        }
      }
    }

    const subtotal = Number(service.price)
    let afterDiscount = subtotal
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      afterDiscount = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const vatBreakdown = computeVatBreakdown(afterDiscount, vatCfg.vat_enabled, vatCfg.vat_rate, vatCfg.vat_mode)
    const total = Math.round(vatBreakdown.grandTotal)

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
    if (typeof data === 'string') {
      await persistBookingMetadata('booking_services', data, booking.payment_method, vatBreakdown.subtotalExVat, vatBreakdown.vatAmount)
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
    let afterDiscount = subtotal
    let appliedCoupon: { couponId: string; usedCount: number } | null = null
    if (booking.coupon_code && booking.coupon_code.trim()) {
      const couponRes = await validateCouponForSubtotal(booking.coupon_code, subtotal)
      if (!couponRes.valid || couponRes.finalTotal === undefined) {
        return NextResponse.json({ error: couponRes.error || 'Invalid coupon code.' }, { status: 400 })
      }
      afterDiscount = couponRes.finalTotal
      if (couponRes.couponId) {
        appliedCoupon = { couponId: couponRes.couponId, usedCount: couponRes.usedCount ?? 0 }
      }
    }

    const vatBreakdown = computeVatBreakdown(afterDiscount, vatCfg.vat_enabled, vatCfg.vat_rate, vatCfg.vat_mode)
    const total = Math.round(vatBreakdown.grandTotal)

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
    if (typeof data === 'string') {
      await persistBookingMetadata('booking_equipment', data, booking.payment_method, vatBreakdown.subtotalExVat, vatBreakdown.vatAmount)
    }
    return NextResponse.json({ id: data }, { status: 201 })
  }

  return NextResponse.json({ error: 'Unknown booking type.' }, { status: 404 })
}
