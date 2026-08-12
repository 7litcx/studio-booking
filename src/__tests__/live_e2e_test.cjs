const http = require('http');

async function runLiveTests() {
  console.log('--- STARTING LIVE E2E INTEGRATION TEST ---');
  let failures = 0;

  async function postJson(path, payload, headers = {}) {
    const res = await fetch(`http://localhost:3000${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload)
    });
    const status = res.status;
    const body = await res.json().catch(() => ({}));
    return { status, body };
  }

  // 1. WhatsApp endpoint must return 404
  console.log('\nTest 1: WhatsApp Purge Audit');
  const wa = await postJson('/api/send-whatsapp', { text: 'test' });
  if (wa.status === 404) {
    console.log('  ✅ PASSED: /api/send-whatsapp returned 404 Not Found as expected.');
  } else {
    console.error(`  ❌ FAILED: Expected 404, got ${wa.status}`);
    failures++;
  }

  // 2. Unauthenticated studio booking
  console.log('\nTest 2: Unauthenticated Booking Guard');
  const unauth = await postJson('/api/bookings/studio', {
    studio_id: '1784004025029',
    booking_date: '2026-08-20',
    start_time: '10:00',
    end_time: '12:00',
    guest_count: 2,
    customer_name: 'Test Client'
  });
  if (unauth.status === 401) {
    console.log('  ✅ PASSED: Unauthenticated booking rejected with 401.');
  } else {
    console.error(`  ❌ FAILED: Expected 401, got ${unauth.status}`);
    failures++;
  }

  // 3. Page availability tests
  console.log('\nTest 3: Web Page Routes');
  const routes = ['/', '/dashboard', '/book-equipment'];
  for (const r of routes) {
    const res = await fetch(`http://localhost:3000${r}`);
    if (res.status === 200) {
      console.log(`  ✅ PASSED: Route ${r} returned 200 OK.`);
    } else {
      console.error(`  ❌ FAILED: Route ${r} returned ${res.status}`);
      failures++;
    }
  }

  console.log('\n--- LIVE TEST SUMMARY ---');
  if (failures === 0) {
    console.log('🎉 ALL LIVE TESTS PASSED SUCCESSFULLY!');
    process.exit(0);
  } else {
    console.error(`❌ ${failures} TEST(S) FAILED.`);
    process.exit(1);
  }
}

runLiveTests().catch(err => {
  console.error('Fatal live test error:', err);
  process.exit(1);
});
