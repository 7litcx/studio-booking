import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'

const updateStatusSchema = z.object({
  kind: z.enum(['studio', 'service', 'equipment']),
  id: z.string().min(1),
  status: z.enum(['Pending', 'Confirmed', 'Cancelled', 'Completed']),
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const [studioRes, serviceRes, equipmentRes] = await Promise.all([
    supabaseAdmin.from('bookings').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('booking_services').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('booking_equipment').select('*').order('created_at', { ascending: false }),
  ])

  if (studioRes.error || serviceRes.error || equipmentRes.error) {
    return NextResponse.json({ error: 'Could not load bookings.' }, { status: 500 })
  }

  return NextResponse.json({
    studio: studioRes.data ?? [],
    service: serviceRes.data ?? [],
    equipment: equipmentRes.data ?? [],
  })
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

  const { error } = await supabaseAdmin
    .from(table)
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.id)

  if (error) {
    return NextResponse.json({ error: 'Could not update booking status.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
