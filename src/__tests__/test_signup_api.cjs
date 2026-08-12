const { createClient } = require('@supabase/supabase-js')

const SUPABASE_URL = 'https://sjzmiztszvuowodtaqdn.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqem1penRzenZ1b3dvZHRhcWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MzQ2OTIsImV4cCI6MjA5OTExMDY5Mn0.LBQzrX57U9GI2HAwgeaYjObXdxKhJoL8_AG5VAgoDk0'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function testDirectRegistrationAndLogin() {
  const timestamp = Date.now()
  const testEmail = `studio_user_${timestamp}@example.com`
  const testPass = 'Password123!'
  const testName = 'Direct Registration User'

  console.log(`\n1. Registering user via register_user_direct RPC: ${testEmail}`)

  const { data, error } = await supabase.rpc('register_user_direct', {
    p_name: testName,
    p_email: testEmail,
    p_password: testPass
  })

  if (error) {
    console.error('RPC Error:', error)
    return
  }

  console.log('RPC Response:', JSON.stringify(data, null, 2))

  if (!data.success) {
    console.error('Registration failed:', data.error)
    return
  }

  console.log(`\n2. Signing in with created user credentials: ${testEmail}`)
  const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
    email: testEmail,
    password: testPass,
  })

  if (loginErr) {
    console.error('❌ Login Error:', loginErr.message)
  } else {
    console.log('🎉 SUCCESS! SIGNUP & SIGNIN WORKED PERFECTLY! Active user:', loginData.user.email, 'ID:', loginData.user.id)
  }
}

testDirectRegistrationAndLogin()
