import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { RateLimitMiddleware } from '@/backend/middlewares/rateLimit.middleware'

const studioSchema = z.object({
  studio_id: z.string().min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  guest_count: z.number().int().positive().optional(),
  time_slots: z.array(z.string()).optional(),
  customer_name: z.string().min(2).max(100),
})

const serviceSchema = z.object({
  service_id: z.string().min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time_slot: z.string().min(1).max(100),
  customer_name: z.string().min(2).max(100),
})

const equipmentSchema = z.object({
  equipment_ids: z.array(z.string().min(1)).min(1),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  customer_name: z.string().min(2).max(100),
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

    const { data: conflict } = await supabaseAdmin.from('bookings').select('id').eq('studio_id', booking.studio_id).eq('booking_date', booking.booking_date).neq('status', 'Cancelled').lt('start_time', booking.end_time).gt('end_time', booking.start_time).limit(1)
    if (conflict?.length) return NextResponse.json({ error: 'Studio is no longer available.' }, { status: 409 })

    const total = Math.max(0.5, (endMinutes - startMinutes) / 60) * Number(studio.price)

    const slots = (booking.time_slots && booking.time_slots.length > 0)
      ? booking.time_slots
      : [booking.start_time]

    const { data, error } = await supabaseAdmin.from('bookings').insert({ 
      studio_id: booking.studio_id,
      studio_name: studio.name, 
      studio_name_ar: studio.name_ar, 
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      guest_count: guestCount,
      time_slots: slots,
      customer_name: booking.customer_name,
      customer_email: user.email, 
      total_price: total, 
      status: 'Pending', 
      user_id: user.id, 
      invoice_token: crypto.randomUUID() 
    }).select('id').single()

    if (error) {
      console.error('Studio booking insert error:', error)
      return NextResponse.json({ error: error.message || 'Could not create booking.' }, { status: 500 })
    }
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (kind === 'service') {
    const parsed = serviceSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid service booking.' }, { status: 400 })
    const booking = parsed.data
    const { data: service } = await supabaseAdmin.from('services').select('id,title,title_ar,price').eq('id', booking.service_id).single()
    if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 })
    const { data: conflict } = await supabaseAdmin.from('booking_services').select('id').eq('service_id', booking.service_id).eq('booking_date', booking.booking_date).eq('time_slot', booking.time_slot).neq('status', 'Cancelled').limit(1)
    if (conflict?.length) return NextResponse.json({ error: 'Service is no longer available.' }, { status: 409 })
    const { data, error } = await supabaseAdmin.from('booking_services').insert({ ...booking, service_title: service.title, service_title_ar: service.title_ar, customer_email: user.email, total_price: Number(service.price), status: 'Pending', user_id: user.id, invoice_token: crypto.randomUUID() }).select('id').single()
    if (error) return NextResponse.json({ error: 'Could not create booking.' }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  if (kind === 'equipment') {
    const parsed = equipmentSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Invalid equipment booking.' }, { status: 400 })
    const booking = parsed.data

    if (booking.end_date < booking.booking_date) {
      return NextResponse.json({ error: 'End date must be on or after booking date.' }, { status: 400 })
    }

    const { data: equipment } = await supabaseAdmin.from('equipment').select('id,name,name_ar,price,status').in('id', booking.equipment_ids).neq('status', 'Maintenance')
    if (!equipment || equipment.length !== booking.equipment_ids.length) return NextResponse.json({ error: 'One or more items are unavailable.' }, { status: 409 })

    const { data: activeBookings } = await supabaseAdmin
      .from('booking_equipment')
      .select('equipment_ids')
      .neq('status', 'Cancelled')
      .lte('booking_date', booking.end_date)
      .gte('end_date', booking.booking_date)

    const bookedIds = new Set(activeBookings?.flatMap((b: { equipment_ids?: string[] }) => b.equipment_ids || []) || [])
    const hasConflict = booking.equipment_ids.some((id: string) => bookedIds.has(id))
    if (hasConflict) {
      return NextResponse.json({ error: 'One or more items are unavailable.' }, { status: 409 })
    }

    const days = rentalDays(booking.booking_date, booking.end_date)
    const total = equipment.reduce((sum, item) => sum + Number(item.price), 0) * days
    const { data, error } = await supabaseAdmin.from('booking_equipment').insert({ ...booking, equipment_names: equipment.map((item) => item.name), equipment_names_ar: equipment.map((item) => item.name_ar), customer_email: user.email, total_price: total, status: 'Pending', user_id: user.id, invoice_token: crypto.randomUUID() }).select('id').single()
    if (error) return NextResponse.json({ error: 'Could not create booking.' }, { status: 500 })
    return NextResponse.json({ id: data.id }, { status: 201 })
  }

  return NextResponse.json({ error: 'Unknown booking type.' }, { status: 404 })
}
