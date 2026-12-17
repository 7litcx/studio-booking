import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const startDate = searchParams.get('start_date')
  const endDate = searchParams.get('end_date')

  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return NextResponse.json({ error: 'start_date must be YYYY-MM-DD.' }, { status: 400 })
  }
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return NextResponse.json({ error: 'end_date must be YYYY-MM-DD.' }, { status: 400 })
  }

  let query = supabaseAdmin
    .from('booking_equipment')
    .select('equipment_ids, booking_date, end_date, start_time, end_time, status')
    .neq('status', 'Cancelled')

  if (startDate) {
    const effectiveEnd = endDate || startDate
    query = query.lte('booking_date', effectiveEnd).gte('end_date', startDate)
  } else {
    const todayStr = new Date().toISOString().split('T')[0]
    query = query.gte('end_date', todayStr)
  }

  const { data, error } = await query
  if (error) {
    return NextResponse.json({ error: 'Could not load equipment availability.' }, { status: 500 })
  }

  return NextResponse.json({ bookings: data ?? [] })
}
