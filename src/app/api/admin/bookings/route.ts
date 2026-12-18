import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { sanitizeInput } from '@/lib/sanitize'

const updateStatusSchema = z.object({
  kind: z.enum(['studio', 'service', 'equipment']),
  id: z.string().min(1),
  status: z.enum(['Pending', 'Confirmed', 'Cancelled', 'Completed']),
  action_note: z.string().max(300).optional(),
  is_refund: z.boolean().optional(),
})

const manualBookingSchema = z.object({
  kind: z.enum(['studio', 'equipment', 'service']),
  studio_id: z.string().optional(),
  service_id: z.string().optional(),
  equipment_ids: z.array(z.string().min(1)).optional(),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  time_slot: z.string().max(100).optional(),
  guest_count: z.number().int().positive().optional(),
  customer_name: z.string().trim().min(2).max(100),
  customer_phone: z.string().trim().max(30).optional(),
  customer_email: z.string().trim().email().max(255).optional(),
  total_price: z.number().nonnegative(),
  status: z.enum(['Pending', 'Confirmed']).default('Confirmed'),
  payment_method: z.enum(['mada', 'apple_pay', 'card']).default('mada'),
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const [studioRes, serviceRes, equipmentRes, logsRes] = await Promise.all([
    supabaseAdmin.from('bookings').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('booking_services').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('booking_equipment').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
  ])

  if (studioRes.error || serviceRes.error || equipmentRes.error) {
    return NextResponse.json({ error: 'Could not load bookings.' }, { status: 500 })
  }

  return NextResponse.json({
    studio: studioRes.data ?? [],
    service: serviceRes.data ?? [],
    equipment: equipmentRes.data ?? [],
    auditLogs: logsRes.data ?? [],
  })
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = manualBookingSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid manual booking payload.' },
      { status: 400 }
    )
  }

  const d = parsed.data
  const displayCustomer = d.customer_phone
    ? `${sanitizeInput(d.customer_name)} | ${sanitizeInput(d.customer_phone)}`
    : sanitizeInput(d.customer_name)
  const customerEmail = d.customer_email || auth.userEmail || 'walkin@lumira.sa'

  if (d.kind === 'studio') {
    if (!d.studio_id || !d.start_time || !d.end_time) {
      return NextResponse.json({ error: 'studio_id, start_time, and end_time are required.' }, { status: 400 })
    }
    const { data: studio } = await supabaseAdmin
      .from('studios')
      .select('id,name,name_ar')
      .eq('id', d.studio_id)
      .single()
    if (!studio) return NextResponse.json({ error: 'Studio not found.' }, { status: 404 })

    const { data: bookingId, error } = await supabaseAdmin.rpc('create_studio_booking_atomic', {
      p_studio_id: studio.id,
      p_studio_name: studio.name,
      p_studio_name_ar: studio.name_ar || studio.name,
      p_booking_date: d.booking_date,
      p_start_time: d.start_time,
      p_end_time: d.end_time,
      p_guest_count: d.guest_count || 1,
      p_time_slots: [d.start_time],
      p_customer_name: displayCustomer,
      p_customer_email: customerEmail,
      p_total_price: d.total_price,
      p_user_id: null,
    })

    if (error) {
      const conflict = error.message.includes('STUDIO_UNAVAILABLE')
      return NextResponse.json(
        { error: conflict ? 'Selected studio slot overlaps an active booking.' : 'Could not create manual studio booking.' },
        { status: conflict ? 409 : 500 }
      )
    }

    if (d.status !== 'Pending') {
      await supabaseAdmin.from('bookings').update({ status: d.status }).eq('id', bookingId)
    }
    await supabaseAdmin
      .from('bookings')
      .update({ payment_method: d.payment_method })
      .eq('id', bookingId)
      .then(() => null, () => null)

    await supabaseAdmin.from('audit_logs').insert({
      actor_id: auth.userId,
      actor_email: auth.userEmail,
      action: 'manual_booking_created',
      target_type: 'studio',
      target_id: String(bookingId),
      details: { total_price: d.total_price, status: d.status, payment_method: d.payment_method },
    }).then(() => null, () => null)

    return NextResponse.json({ id: bookingId }, { status: 201 })
  }

  if (d.kind === 'equipment') {
    if (!d.equipment_ids?.length || !d.start_time || !d.end_time) {
      return NextResponse.json({ error: 'equipment_ids, start_time, and end_time are required.' }, { status: 400 })
    }
    const { data: eqList } = await supabaseAdmin
      .from('equipment')
      .select('id,name,name_ar')
      .in('id', d.equipment_ids)
    if (!eqList || eqList.length !== d.equipment_ids.length) {
      return NextResponse.json({ error: 'One or more equipment items not found.' }, { status: 404 })
    }

    const { data: bookingId, error } = await supabaseAdmin.rpc('create_equipment_booking_atomic', {
      p_equipment_ids: d.equipment_ids,
      p_equipment_names: eqList.map((e) => e.name),
      p_equipment_names_ar: eqList.map((e) => e.name_ar || e.name),
      p_booking_date: d.booking_date,
      p_end_date: d.end_date || d.booking_date,
      p_start_time: d.start_time,
      p_end_time: d.end_time,
      p_customer_name: displayCustomer,
      p_customer_email: customerEmail,
      p_total_price: d.total_price,
      p_user_id: null,
    })

    if (error) {
      const conflict = error.message.includes('EQUIPMENT_UNAVAILABLE')
      return NextResponse.json(
        { error: conflict ? 'Equipment unavailable for selected dates.' : 'Could not create manual equipment booking.' },
        { status: conflict ? 409 : 500 }
      )
    }

    if (d.status !== 'Pending') {
      await supabaseAdmin.from('booking_equipment').update({ status: d.status }).eq('id', bookingId)
    }
    await supabaseAdmin
      .from('booking_equipment')
      .update({ payment_method: d.payment_method })
      .eq('id', bookingId)
      .then(() => null, () => null)

    return NextResponse.json({ id: bookingId }, { status: 201 })
  }

  if (!d.service_id || !d.time_slot) {
    return NextResponse.json({ error: 'service_id and time_slot are required.' }, { status: 400 })
  }
  const { data: service } = await supabaseAdmin
    .from('services')
    .select('id,title,title_ar')
    .eq('id', d.service_id)
    .single()
  if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 })

  const { data: bookingId, error } = await supabaseAdmin.rpc('create_service_booking_atomic', {
    p_service_id: service.id,
    p_service_title: service.title,
    p_service_title_ar: service.title_ar || service.title,
    p_booking_date: d.booking_date,
    p_time_slot: d.time_slot,
    p_customer_name: displayCustomer,
    p_customer_email: customerEmail,
    p_total_price: d.total_price,
    p_user_id: null,
  })
  if (error) {
    const conflict = error.message.includes('SERVICE_UNAVAILABLE')
    return NextResponse.json(
      { error: conflict ? 'Service slot already booked.' : 'Could not create manual service booking.' },
      { status: conflict ? 409 : 500 }
    )
  }

  if (d.status !== 'Pending') {
    await supabaseAdmin.from('booking_services').update({ status: d.status }).eq('id', bookingId)
  }

  return NextResponse.json({ id: bookingId }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = updateStatusSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid booking status payload.' }, { status: 400 })
  }

  const table = parsed.data.kind === 'service'
    ? 'booking_services'
    : parsed.data.kind === 'equipment'
      ? 'booking_equipment'
      : 'bookings'

  const { data: existingRow } = await supabaseAdmin
    .from(table)
    .select('id, status, user_id, total_price, customer_email')
    .eq('id', parsed.data.id)
    .maybeSingle()

  if (!existingRow) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 })
  }

  const { error } = await supabaseAdmin
    .from(table)
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.id)

  if (error) {
    return NextResponse.json({ error: 'Could not update booking status.' }, { status: 500 })
  }

  // Record audit trail for refunds & status changes (safe if audit_logs not migrated yet)
  await supabaseAdmin
    .from('audit_logs')
    .insert({
      actor_id: auth.userId,
      actor_email: auth.userEmail,
      action: parsed.data.is_refund ? 'payment_refunded' : 'booking_status_changed',
      target_type: parsed.data.kind,
      target_id: parsed.data.id,
      details: {
        previous_status: existingRow.status,
        new_status: parsed.data.status,
        amount: existingRow.total_price,
        note: parsed.data.action_note || null,
      },
    })
    .then(() => null, () => null)

  // Notify customer if booking belongs to a registered user
  if (existingRow.user_id) {
    const title = parsed.data.is_refund
      ? 'تم استرداد المبلغ / Payment Refunded'
      : 'تحديث حالة الحجز / Booking Status Updated'
    const message = parsed.data.is_refund
      ? `تم استرداد مبلغ ${existingRow.total_price} ر.س وإلغاء الحجز.`
      : `تم تحديث حالة حجزك إلى: ${parsed.data.status}`

    await supabaseAdmin
      .from('notifications')
      .insert({
        user_id: existingRow.user_id,
        title,
        message,
        read: false,
      })
      .then(() => null, () => null)
  }

  return NextResponse.json({ success: true })
}
