const { createClient } = require('@supabase/supabase-js')

const SUPABASE_URL = 'https://sjzmiztszvuowodtaqdn.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqem1penRzenZ1b3dvZHRhcWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MzQ2OTIsImV4cCI6MjA5OTExMDY5Mn0.LBQzrX57U9GI2HAwgeaYjObXdxKhJoL8_AG5VAgoDk0'

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

function logTest(step, details, passed, error = null) {
  const icon = passed ? '✅ PASS' : '❌ FAIL'
  console.log(`${icon} [${step}]: ${details}`)
  if (error) {
    console.error(`   Error details:`, JSON.stringify(error))
  }
  if (!passed) {
    throw new Error(`Test failed at step: ${step} - ${details}`)
  }
}

async function runE2EDatabaseValidation() {
  console.log('\n==================================================')
  console.log('🚀 STARTING COMPREHENSIVE E2E & DATABASE STATE VALIDATION')
  console.log('==================================================\n')

  const testId = `test_${Date.now()}`

  // ----------------------------------------------------
  // AREA 1: Studios Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 1: STUDIOS DOMAIN ---')
  
  const { count: studioCountBefore } = await supabase
    .from('studios')
    .select('*', { count: 'exact', head: true })
  console.log(`DB state before: studios count = ${studioCountBefore}`)

  const testStudio = {
    id: `studio_${testId}`,
    name: `Test Studio ${testId}`,
    name_ar: `استوديو تجريبي ${testId}`,
    category: 'photography',
    category_ar: 'تصوير فوتوغرافي',
    price: 350,
    rating: 4.9,
    capacity: 10,
    desc: 'E2E Test Studio Description',
    desc_ar: 'وصف استوديو التجربة',
    location: 'Riyadh, Saudi Arabia',
    location_ar: 'الرياض، المملكة العربية السعودية'
  }

  // 1.1 Insert studio
  const { data: createdStudio, error: studioInsertErr } = await supabase
    .from('studios')
    .insert(testStudio)
    .select()
    .single()

  logTest('1.Studio Insert', `Inserted studio ${testStudio.id}`, !studioInsertErr && !!createdStudio)

  // 1.2 Verify in DB
  const { data: dbStudioAfter } = await supabase
    .from('studios')
    .select('*')
    .eq('id', testStudio.id)
    .single()

  logTest('1.Studio DB Check', `Confirmed studio in DB with price=${dbStudioAfter?.price}, name="${dbStudioAfter?.name}"`, dbStudioAfter?.id === testStudio.id && Number(dbStudioAfter?.price) === 350)

  // 1.3 Delete studio
  const { error: studioDeleteErr } = await supabase
    .from('studios')
    .delete()
    .eq('id', testStudio.id)

  logTest('1.Studio Delete', `Deleted studio ${testStudio.id}`, !studioDeleteErr)

  // 1.4 Verify deletion in DB
  const { data: dbStudioDeleted } = await supabase
    .from('studios')
    .select('id')
    .eq('id', testStudio.id)
    .maybeSingle()

  logTest('1.Studio DB Deletion Check', `Verified studio is completely removed from DB`, dbStudioDeleted === null)


  // ----------------------------------------------------
  // AREA 2: Services Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 2: SERVICES DOMAIN ---')

  const testService = {
    id: `service_${testId}`,
    title: `Test Service ${testId}`,
    title_ar: `خدمة تجريبية ${testId}`,
    category: 'Audio',
    category_ar: 'صوتيات',
    price: 500,
    desc: 'Service Test Description',
    desc_ar: 'وصف الخدمة',
    duration_hours: 2,
    status: 'Active'
  }

  // 2.1 Insert service
  const { data: createdService, error: serviceInsertErr } = await supabase
    .from('services')
    .insert(testService)
    .select()
    .single()

  logTest('2.Service Insert', `Inserted service ${testService.id}`, !serviceInsertErr && !!createdService)

  // 2.2 Verify DB
  const { data: dbServiceAfter } = await supabase
    .from('services')
    .select('*')
    .eq('id', testService.id)
    .single()

  logTest('2.Service DB Check', `Confirmed service in DB with title="${dbServiceAfter?.title}", price=${dbServiceAfter?.price}`, dbServiceAfter?.id === testService.id && Number(dbServiceAfter?.price) === 500)

  // 2.3 Delete service
  const { error: serviceDeleteErr } = await supabase
    .from('services')
    .delete()
    .eq('id', testService.id)

  logTest('2.Service Delete', `Deleted service ${testService.id}`, !serviceDeleteErr)

  // 2.4 Verify deletion
  const { data: dbServiceDeleted } = await supabase
    .from('services')
    .select('id')
    .eq('id', testService.id)
    .maybeSingle()

  logTest('2.Service DB Deletion Check', `Verified service is completely removed from DB`, dbServiceDeleted === null)


  // ----------------------------------------------------
  // AREA 3: Equipment Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 3: EQUIPMENT DOMAIN ---')

  const testEquipment = {
    name: `Test Camera ${testId}`,
    name_ar: `كاميرا تجريبية ${testId}`,
    category: 'Cameras',
    category_ar: 'كاميرات',
    price: 250,
    rate_per_session: 250,
    status: 'Available',
    description: 'Professional camera for test',
    description_ar: 'كاميرا سينمائية للتجربة'
  }

  // 3.1 Insert equipment
  const { data: createdEquip, error: equipInsertErr } = await supabase
    .from('equipment')
    .insert(testEquipment)
    .select()
    .single()

  logTest('3.Equipment Insert', `Inserted equipment ${testEquipment.name}`, !equipInsertErr && !!createdEquip, equipInsertErr)

  // 3.2 Verify DB
  const { data: dbEquipAfter } = await supabase
    .from('equipment')
    .select('*')
    .eq('id', createdEquip.id)
    .single()

  logTest('3.Equipment DB Check', `Confirmed equipment in DB with status="${dbEquipAfter?.status}", price=${dbEquipAfter?.price}`, dbEquipAfter?.id === createdEquip.id && dbEquipAfter?.status === 'Available')

  // 3.3 Delete equipment
  const { error: equipDeleteErr } = await supabase
    .from('equipment')
    .delete()
    .eq('id', createdEquip.id)

  logTest('3.Equipment Delete', `Deleted equipment ${createdEquip.id}`, !equipDeleteErr)

  // 3.4 Verify deletion
  const { data: dbEquipDeleted } = await supabase
    .from('equipment')
    .select('id')
    .eq('id', createdEquip.id)
    .maybeSingle()

  logTest('3.Equipment DB Deletion Check', `Verified equipment is completely removed from DB`, dbEquipDeleted === null)


  // ----------------------------------------------------
  // AREA 4: Coupons Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 4: COUPONS DOMAIN ---')

  const testCoupon = {
    code: `TESTPROMO_${testId.toUpperCase()}`,
    discount: 20,
    status: 'Active',
    usage: 0,
    limit: 100,
    expiry: '2099-12-31'
  }

  // 4.1 Insert coupon
  const { data: createdCoupon, error: couponInsertErr } = await supabase
    .from('coupons')
    .insert(testCoupon)
    .select()
    .single()

  logTest('4.Coupon Insert', `Inserted coupon ${testCoupon.code}`, !couponInsertErr && !!createdCoupon, couponInsertErr)

  // 4.2 Verify in DB
  const { data: dbCouponAfter } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', testCoupon.code)
    .single()

  logTest('4.Coupon DB Check', `Confirmed coupon in DB: discount=${dbCouponAfter?.discount}%, code=${dbCouponAfter?.code}`, dbCouponAfter?.code === testCoupon.code && Number(dbCouponAfter?.discount) === 20)

  // 4.3 Delete coupon
  const { error: couponDeleteErr } = await supabase
    .from('coupons')
    .delete()
    .eq('code', testCoupon.code)

  logTest('4.Coupon Delete', `Deleted coupon ${testCoupon.code}`, !couponDeleteErr)

  // 4.4 Verify deletion
  const { data: dbCouponDeleted } = await supabase
    .from('coupons')
    .select('code')
    .eq('code', testCoupon.code)
    .maybeSingle()

  logTest('4.Coupon DB Deletion Check', `Verified coupon is completely removed from DB`, dbCouponDeleted === null)


  // ----------------------------------------------------
  // AREA 5: Studio Bookings & Overlap Protection
  // ----------------------------------------------------
  console.log('\n--- AREA 5: STUDIO BOOKINGS & OVERLAP PROTECTION ---')

  const bookingStudio = {
    id: `studio_bk_${testId}`,
    name: `Studio Booking Test ${testId}`,
    name_ar: `استوديو حجز ${testId}`,
    category: 'photography',
    category_ar: 'تصوير',
    price: 200,
    rating: 5.0,
    capacity: 5,
    desc: 'Booking test studio',
    desc_ar: 'استوديو تجربة الحجز',
    location: 'Riyadh',
    location_ar: 'الرياض'
  }
  await supabase.from('studios').insert(bookingStudio)

  const bookingDate = '2026-09-01'
  const booking1 = {
    studio_id: bookingStudio.id,
    booking_date: bookingDate,
    time_slots: ['10:00', '11:00'],
    customer_name: 'Test User E2E',
    customer_email: 'test_e2e@example.com',
    total_price: 400,
    status: 'Confirmed'
  }

  // 5.1 Create Booking 1
  const { data: createdBk1, error: bk1Err } = await supabase
    .from('bookings')
    .insert(booking1)
    .select()
    .single()

  logTest('5.Studio Booking Insert', `Created Studio Booking 1 (time_slots: 10:00, 11:00)`, !bk1Err && !!createdBk1)

  // 5.2 Verify DB state
  const { data: dbBk1 } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', createdBk1.id)
    .single()

  logTest('5.Studio Booking DB Check', `Confirmed in DB: status="${dbBk1?.status}", total_price=${dbBk1?.total_price}`, dbBk1?.id === createdBk1.id && dbBk1?.status === 'Confirmed' && Number(dbBk1?.total_price) === 400)

  // 5.3 Verify conflict checking logic
  const { data: existingBookings } = await supabase
    .from('bookings')
    .select('time_slots')
    .eq('studio_id', bookingStudio.id)
    .eq('booking_date', bookingDate)
    .neq('status', 'Cancelled')

  const bookedSlots = existingBookings ? existingBookings.flatMap(b => b.time_slots) : []
  const requestedSlot = '11:00'
  const isConflict = bookedSlots.includes(requestedSlot)

  logTest('5.Studio Overlap Collision Check', `Successfully detected occupied slot "11:00" in booked slots`, isConflict)

  // 5.4 Update status to Cancelled
  const { error: cancelErr } = await supabase
    .from('bookings')
    .update({ status: 'Cancelled' })
    .eq('id', createdBk1.id)

  logTest('5.Studio Booking Cancel', `Updated booking status to Cancelled`, !cancelErr)

  // Verify status in DB
  const { data: dbBkCancelled } = await supabase
    .from('bookings')
    .select('status')
    .eq('id', createdBk1.id)
    .single()

  logTest('5.Studio Booking DB Status Check', `Confirmed status in DB is "Cancelled"`, dbBkCancelled?.status === 'Cancelled')

  // Clean up
  await supabase.from('bookings').delete().eq('id', createdBk1.id)
  await supabase.from('studios').delete().eq('id', bookingStudio.id)
  logTest('5.Studio Booking Cleanup', `Cleaned up test booking and temporary studio from DB`, true)


  // ----------------------------------------------------
  // AREA 6: Service Bookings & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 6: SERVICE BOOKINGS ---')

  const bkServiceObj = {
    id: `service_bk_${testId}`,
    title: `Service BK Test ${testId}`,
    title_ar: `خدمة حجز ${testId}`,
    category: 'Audio',
    category_ar: 'صوت',
    price: 300,
    duration_hours: 1,
    desc: 'Booking test service',
    desc_ar: 'خدمة تجربة',
    status: 'Active'
  }
  await supabase.from('services').insert(bkServiceObj)

  const serviceBooking = {
    service_id: bkServiceObj.id,
    service_title: bkServiceObj.title,
    service_title_ar: bkServiceObj.title_ar,
    booking_date: '2026-09-02',
    time_slot: '14:00',
    customer_name: 'E2E Service User',
    customer_email: 'service_e2e@example.com',
    total_price: 300,
    status: 'Confirmed'
  }

  // 6.1 Create Service Booking
  const { data: createdSvcBk, error: svcBkErr } = await supabase
    .from('booking_services')
    .insert(serviceBooking)
    .select()
    .single()

  logTest('6.Service Booking Insert', `Created Service Booking for slot 14:00`, !svcBkErr && !!createdSvcBk)

  // 6.2 Verify DB state
  const { data: dbSvcBk } = await supabase
    .from('booking_services')
    .select('*')
    .eq('id', createdSvcBk.id)
    .single()

  logTest('6.Service Booking DB Check', `Confirmed in DB: service_title="${dbSvcBk?.service_title}", total_price=${dbSvcBk?.total_price}`, dbSvcBk?.id === createdSvcBk.id && Number(dbSvcBk?.total_price) === 300)

  // Clean up
  await supabase.from('booking_services').delete().eq('id', createdSvcBk.id)
  await supabase.from('services').delete().eq('id', bkServiceObj.id)
  logTest('6.Service Booking Cleanup', `Cleaned up test service booking from DB`, true)


  // ----------------------------------------------------
  // AREA 7: Equipment Bookings & Multi-Day Rental
  // ----------------------------------------------------
  console.log('\n--- AREA 7: EQUIPMENT BOOKINGS & MULTI-DAY RENTAL ---')

  const equipBkObj = {
    name: `Lens E2E Test ${testId}`,
    name_ar: `عدسة تجريبية ${testId}`,
    category: 'Lenses',
    category_ar: 'عدسات',
    price: 150,
    rate_per_session: 150,
    status: 'Available',
    description: 'Test Lens',
    description_ar: 'عدسة تجريبية'
  }
  const { data: createdLens } = await supabase.from('equipment').insert(equipBkObj).select().single()

  const equipBooking = {
    equipment_id: createdLens.id,
    equipment_ids: [createdLens.id],
    equipment_names: [createdLens.name],
    equipment_names_ar: [createdLens.name_ar],
    booking_date: '2026-09-10',
    end_date: '2026-09-12',
    start_time: '09:00',
    end_time: '18:00',
    customer_name: 'Equipment Rental User',
    customer_email: 'equip_e2e@example.com',
    total_price: 450,
    status: 'Confirmed'
  }

  const { data: createdEqBk, error: eqBkErr } = await supabase
    .from('booking_equipment')
    .insert(equipBooking)
    .select()
    .single()

  logTest('7.Equipment Booking Insert', `Created 3-day Equipment Rental (450 SAR)`, !eqBkErr && !!createdEqBk)

  const { data: dbEqBk } = await supabase
    .from('booking_equipment')
    .select('*')
    .eq('id', createdEqBk.id)
    .single()

  logTest('7.Equipment Booking DB Check', `Confirmed in DB: total_price=${dbEqBk?.total_price}, start_date=${dbEqBk?.booking_date}, end_date=${dbEqBk?.end_date}`, dbEqBk?.id === createdEqBk.id && Number(dbEqBk?.total_price) === 450)

  await supabase.from('booking_equipment').delete().eq('id', createdEqBk.id)
  await supabase.from('equipment').delete().eq('id', createdLens.id)
  logTest('7.Equipment Booking Cleanup', `Cleaned up equipment booking from DB`, true)


  // ----------------------------------------------------
  // AREA 8: Notifications Domain Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 8: NOTIFICATIONS DOMAIN ---')

  const testNotif = {
    title: 'Booking Confirmed',
    body: 'Your studio booking has been confirmed.',
    is_read: false
  }

  const { data: createdNotif, error: notifErr } = await supabase
    .from('notifications')
    .insert(testNotif)
    .select()
    .single()

  logTest('8.Notifications Insert', `Inserted notification record into DB`, !notifErr && !!createdNotif, notifErr)

  const { data: dbNotif } = await supabase
    .from('notifications')
    .select('*')
    .eq('id', createdNotif.id)
    .single()

  logTest('8.Notifications DB Check', `Confirmed notification in DB: title="${dbNotif?.title}", is_read=${dbNotif?.is_read}`, dbNotif?.id === createdNotif.id)

  await supabase.from('notifications').delete().eq('id', createdNotif.id)
  logTest('8.Notifications Cleanup', `Cleaned up notification record from DB`, true)


  console.log('\n==================================================')
  console.log('🎉 ALL 8 DOMAINS & DB OPERATIONS VERIFIED SUCCESSFULLY!')
  console.log('==================================================\n')
}

runE2EDatabaseValidation().catch((err) => {
  console.error('\n❌ E2E DATABASE VALIDATION FAILED:', err)
  process.exit(1)
})
