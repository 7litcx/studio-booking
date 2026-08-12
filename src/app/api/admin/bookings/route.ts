import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'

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
