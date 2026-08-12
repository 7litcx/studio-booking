const { createClient } = require('@supabase/supabase-js')

const SUPABASE_URL = 'https://sjzmiztszvuowodtaqdn.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqem1penRzenZ1b3dvZHRhcWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MzQ2OTIsImV4cCI6MjA5OTExMDY5Mn0.LBQzrX57U9GI2HAwgeaYjObXdxKhJoL8_AG5VAgoDk0'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

async function testSignupFlow() {
  const testEmail = `testuser_${Date.now()}@example.com`
  const testPass = 'Password123!'

  console.log(`Testing client signUp with: ${testEmail}`)
  const res = await supabase.auth.signUp({
    email: testEmail,
    password: testPass,
    options: { data: { full_name: 'Test User' } }
  })

  console.log('SignUp Result:', JSON.stringify(res, null, 2))
}

testSignupFlow()
