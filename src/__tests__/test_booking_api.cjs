const { createClient } = require('@supabase/supabase-js')

const SUPABASE_URL = 'https://sjzmiztszvuowodtaqdn.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqem1penRzenZ1b3dvZHRhcWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MzQ2OTIsImV4cCI6MjA5OTExMDY5Mn0.LBQzrX57U9GI2HAwgeaYjObXdxKhJoL8_AG5VAgoDk0'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function testBookingApiEndpoint() {
  const timestamp = Date.now()
  const testEmail = `bk_api_user_${timestamp}@example.com`
  const testPass = 'Password123!'
  const testName = 'API Booking Test User'

  console.log(`1. Registering user: ${testEmail}`)
  const { data: regData, error: regErr } = await supabase.rpc('register_user_direct', {
    p_name: testName,
    p_email: testEmail,
    p_password: testPass
  })

  if (regErr || !regData.success) {
    console.error('Registration failed:', regErr || regData.error)
    return
  }

  console.log('2. Signing in to get access token...')
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: testEmail,
    password: testPass,
  })

  if (authErr || !authData.session) {
    console.error('Auth failed:', authErr)
    return
  }

  const token = authData.session.access_token

  const bookingPayload = {
    studio_id: '1',
    booking_date: '2026-11-20',
    start_time: '14:00',
    end_time: '16:00',
    time_slots: ['14:00', '14:30', '15:00', '15:30'],
    customer_name: 'Test Customer Name'
  }

  console.log('3. Sending POST /api/bookings/studio with token...')
  const res = await fetch('http://localhost:3000/api/bookings/studio', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(bookingPayload)
  })

  const resJson = await res.json().catch(() => ({}))
  console.log(`Response Status: ${res.status}`)
  console.log('Response Body:', JSON.stringify(resJson, null, 2))

  if (res.ok) {
    console.log('\n🎉 STUDIO BOOKING API ENDPOINT SUCCESSFUL! Booking ID:', resJson.id)
    // Clean up created test booking
    await supabase.from('bookings').delete().eq('id', resJson.id)
  } else {
    console.error('❌ STUDIO BOOKING API ENDPOINT FAILED:', resJson)
  }
}

testBookingApiEndpoint()
