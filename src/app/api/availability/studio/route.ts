import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const studioId = searchParams.get('studio_id')
  const date = searchParams.get('date')

  if (!studioId) {
    return NextResponse.json({ error: 'studio_id is required.' }, { status: 400 })
  }

  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'date must be in YYYY-MM-DD format.' }, { status: 400 })
  }

  let query = supabaseAdmin
    .from('bookings')
    .select('studio_id, booking_date, start_time, end_time, time_slots, status')
    .eq('studio_id', studioId)
    .neq('status', 'Cancelled')

  if (date) {
    query = query.eq('booking_date', date)
  } else {
    const todayStr = new Date().toISOString().split('T')[0]
    query = query.gte('booking_date', todayStr)
  }

  const [bookingsRes, studioRes] = await Promise.all([
    query,
    supabaseAdmin.from('studios').select('maintenance_periods').eq('id', studioId).maybeSingle(),
  ])

  if (bookingsRes.error) {
    return NextResponse.json({ error: 'Could not load availability.' }, { status: 500 })
  }

  return NextResponse.json({
    bookings: bookingsRes.data ?? [],
    maintenance_periods: Array.isArray(studioRes.data?.maintenance_periods)
      ? studioRes.data.maintenance_periods
      : [],
  })
}
