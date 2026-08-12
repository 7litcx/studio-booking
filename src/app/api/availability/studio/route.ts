import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const studioId = searchParams.get('studio_id')
  const date = searchParams.get('date')

  if (!studioId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'studio_id and date are required.' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('bookings')
    .select('studio_id, booking_date, start_time, end_time, status')
    .eq('studio_id', studioId)
    .eq('booking_date', date)
    .neq('status', 'Cancelled')

  if (error) return NextResponse.json({ error: 'Could not load availability.' }, { status: 500 })
  return NextResponse.json({ bookings: data ?? [] })
}
