import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const serviceId = searchParams.get('service_id')
  const date = searchParams.get('date')

  if (!serviceId) {
    return NextResponse.json({ error: 'service_id is required.' }, { status: 400 })
  }

  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'date must be YYYY-MM-DD.' }, { status: 400 })
  }

  let query = supabaseAdmin
    .from('booking_services')
    .select('service_id, booking_date, time_slot, status')
    .eq('service_id', serviceId)
    .neq('status', 'Cancelled')

  if (date) {
    query = query.eq('booking_date', date)
  } else {
    const todayStr = new Date().toISOString().split('T')[0]
    query = query.gte('booking_date', todayStr)
  }

  const { data, error } = await query
  if (error) {
    return NextResponse.json({ error: 'Could not load service availability.' }, { status: 500 })
  }

  return NextResponse.json({ bookings: data ?? [] })
}
