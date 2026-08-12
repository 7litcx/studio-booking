const { createClient } = require('@supabase/supabase-js')

const SUPABASE_URL = 'https://sjzmiztszvuowodtaqdn.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqem1penRzenZ1b3dvZHRhcWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MzQ2OTIsImV4cCI6MjA5OTExMDY5Mn0.LBQzrX57U9GI2HAwgeaYjObXdxKhJoL8_AG5VAgoDk0'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function testArabicAndEnglishPdf() {
  const timestamp = Date.now()
  const testEmail = `ar_pdf_user_${timestamp}@example.com`
  const testPass = 'Password123!'

  await supabase.rpc('register_user_direct', { p_name: 'Arabic User', p_email: testEmail, p_password: testPass })
  const { data: authData } = await supabase.auth.signInWithPassword({ email: testEmail, password: testPass })
  const token = authData.session.access_token

  const { data: srvBooking } = await supabase.from('booking_services').select('id').limit(1).single()

  if (srvBooking) {
    // Arabic PDF
    const resAr = await fetch(`http://localhost:3000/api/invoice?id=${srvBooking.id}&type=service&lang=ar`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    console.log(`Arabic PDF Status: ${resAr.status}, Content-Type: ${resAr.headers.get('content-type')}`)
    const bufAr = Buffer.from(await resAr.arrayBuffer())
    console.log(`Arabic PDF Header: ${bufAr.toString('utf8', 0, 8)}, Size: ${bufAr.length} bytes`)

    // English PDF
    const resEn = await fetch(`http://localhost:3000/api/invoice?id=${srvBooking.id}&type=service&lang=en`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    console.log(`English PDF Status: ${resEn.status}, Content-Type: ${resEn.headers.get('content-type')}`)
    const bufEn = Buffer.from(await resEn.arrayBuffer())
    console.log(`English PDF Header: ${bufEn.toString('utf8', 0, 8)}, Size: ${bufEn.length} bytes`)
  }
}

testArabicAndEnglishPdf()
