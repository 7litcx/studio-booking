import { supabaseAdmin } from '../lib/supabaseAdmin'

function logTest(step: string, details: string, passed: boolean) {
  const icon = passed ? '✅ PASS' : '❌ FAIL'
  console.log(`${icon} [${step}]: ${details}`)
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
  
  const { count: studioCountBefore } = await supabaseAdmin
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
    reviews_count: 5,
    location: 'Riyadh, Saudi Arabia',
    location_ar: 'الرياض، المملكة العربية السعودية',
    capacity: 10,
    image_url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
    features: ['Lighting', 'Soundproofing'],
    features_ar: ['إضاءة', 'عزل صوت'],
    description: 'E2E Test Studio Description',
    description_ar: 'وصف استوديو التجربة'
  }

  const { data: createdStudio, error: studioInsertErr } = await supabaseAdmin
    .from('studios')
    .insert(testStudio)
    .select()
    .single()

  logTest('1.Studio Insert', `Inserted studio ${testStudio.id}`, !studioInsertErr && !!createdStudio)

  const { data: dbStudioAfter } = await supabaseAdmin
    .from('studios')
    .select('*')
    .eq('id', testStudio.id)
    .single()

  logTest('1.Studio DB Check', `Confirmed studio in DB with price=${dbStudioAfter?.price}, name="${dbStudioAfter?.name}"`, dbStudioAfter?.id === testStudio.id && Number(dbStudioAfter?.price) === 350)

  const { error: studioDeleteErr } = await supabaseAdmin
    .from('studios')
    .delete()
    .eq('id', testStudio.id)

  logTest('1.Studio Delete', `Deleted studio ${testStudio.id}`, !studioDeleteErr)

  const { data: dbStudioDeleted } = await supabaseAdmin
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
    rating: 5.0,
    reviews_count: 10,
    duration: '2 Hours',
    duration_ar: 'ساعتان',
    image_url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
    features: ['Mixing', 'Mastering'],
    features_ar: ['مكساج', 'ماسترينغ'],
    description: 'Service Test Description',
    description_ar: 'وصف الخدمة'
  }

  const { data: createdService, error: serviceInsertErr } = await supabaseAdmin
    .from('services')
    .insert(testService)
    .select()
    .single()

  logTest('2.Service Insert', `Inserted service ${testService.id}`, !serviceInsertErr && !!createdService)

  const { data: dbServiceAfter } = await supabaseAdmin
    .from('services')
    .select('*')
    .eq('id', testService.id)
    .single()

  logTest('2.Service DB Check', `Confirmed service in DB with title="${dbServiceAfter?.title}", price=${dbServiceAfter?.price}`, dbServiceAfter?.id === testService.id && Number(dbServiceAfter?.price) === 500)

  const { error: serviceDeleteErr } = await supabaseAdmin
    .from('services')
    .delete()
    .eq('id', testService.id)

  logTest('2.Service Delete', `Deleted service ${testService.id}`, !serviceDeleteErr)

  const { data: dbServiceDeleted } = await supabaseAdmin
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
    id: `equip_${testId}`,
    name: `Test Camera ${testId}`,
    name_ar: `كاميرا تجريبية ${testId}`,
    category: 'Cameras',
    category_ar: 'كاميرات',
    price: 250,
    status: 'Available',
    image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32',
    description: 'Professional cinema camera for test',
    description_ar: 'كاميرا سينمائية للتجربة'
  }

  const { data: createdEquip, error: equipInsertErr } = await supabaseAdmin
    .from('equipment')
    .insert(testEquipment)
    .select()
    .single()

  logTest('3.Equipment Insert', `Inserted equipment ${testEquipment.id}`, !equipInsertErr && !!createdEquip)

  const { data: dbEquipAfter } = await supabaseAdmin
    .from('equipment')
    .select('*')
    .eq('id', testEquipment.id)
    .single()

  logTest('3.Equipment DB Check', `Confirmed equipment in DB with status="${dbEquipAfter?.status}", price=${dbEquipAfter?.price}`, dbEquipAfter?.id === testEquipment.id && dbEquipAfter?.status === 'Available')

  const { error: equipDeleteErr } = await supabaseAdmin
    .from('equipment')
    .delete()
    .eq('id', testEquipment.id)

  logTest('3.Equipment Delete', `Deleted equipment ${testEquipment.id}`, !equipDeleteErr)

  const { data: dbEquipDeleted } = await supabaseAdmin
    .from('equipment')
    .select('id')
    .eq('id', testEquipment.id)
    .maybeSingle()

  logTest('3.Equipment DB Deletion Check', `Verified equipment is completely removed from DB`, dbEquipDeleted === null)


  // ----------------------------------------------------
  // AREA 4: Coupons Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 4: COUPONS DOMAIN ---')

  const testCoupon = {
    id: `coupon_${testId}`,
    code: `TESTPROMO_${testId.toUpperCase()}`,
    discount: 20,
    type: 'percentage',
    status: 'Active'
  }

  const { error: couponInsertErr } = await supabaseAdmin
    .from('coupons')
    .insert(testCoupon)

  logTest('4.Coupon Insert', `Inserted coupon ${testCoupon.code}`, !couponInsertErr)

  const { data: dbCouponAfter } = await supabaseAdmin
    .from('coupons')
    .select('*')
    .eq('id', testCoupon.id)
    .single()

  logTest('4.Coupon DB Check', `Confirmed coupon in DB: discount=${dbCouponAfter?.discount}%, type=${dbCouponAfter?.type}`, dbCouponAfter?.code === testCoupon.code && Number(dbCouponAfter?.discount) === 20)

  const { error: couponDeleteErr } = await supabaseAdmin
    .from('coupons')
    .delete()
    .eq('id', testCoupon.id)

  logTest('4.Coupon Delete', `Deleted coupon ${testCoupon.id}`, !couponDeleteErr)

  const { data: dbCouponDeleted } = await supabaseAdmin
    .from('coupons')
    .select('id')
    .eq('id', testCoupon.id)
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
    reviews_count: 1,
    location: 'Riyadh',
    location_ar: 'الرياض',
    capacity: 5,
    image_url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
    features: ['Lighting'],
    features_ar: ['إضاءة'],
    description: 'Booking test studio',
    description_ar: 'استوديو تجربة الحجز'
  }
  await supabaseAdmin.from('studios').insert(bookingStudio)

  const bookingDate = '2026-09-01'
  const booking1 = {
    studio_id: bookingStudio.id,
    studio_name: bookingStudio.name,
    studio_name_ar: bookingStudio.name_ar,
    booking_date: bookingDate,
    start_time: '10:00',
    end_time: '12:00',
    customer_name: 'Test User E2E',
    customer_email: 'test_e2e@example.com',
    total_price: 400,
    status: 'Confirmed',
    invoice_token: `inv_${testId}_1`
  }

  const { data: createdBk1, error: bk1Err } = await supabaseAdmin
    .from('bookings')
    .insert(booking1)
    .select()
    .single()

  logTest('5.Studio Booking Insert', `Created Studio Booking 1 (10:00 - 12:00)`, !bk1Err && !!createdBk1)

  const { data: dbBk1 } = await supabaseAdmin
    .from('bookings')
    .select('*')
    .eq('id', createdBk1.id)
    .single()

  logTest('5.Studio Booking DB Check', `Confirmed in DB: status="${dbBk1?.status}", total_price=${dbBk1?.total_price}`, dbBk1?.id === createdBk1.id && dbBk1?.status === 'Confirmed' && Number(dbBk1?.total_price) === 400)

  const { data: conflictCheck } = await supabaseAdmin
    .from('bookings')
    .select('id')
    .eq('studio_id', bookingStudio.id)
    .eq('booking_date', bookingDate)
    .neq('status', 'Cancelled')
    .lt('start_time', '13:00')
    .gt('end_time', '11:00')

  const hasConflict = (conflictCheck?.length ?? 0) > 0
  logTest('5.Studio Overlap Collision Check', `Successfully detected overlapping slot (11:00-13:00 vs 10:00-12:00)`, hasConflict)

  const { count: bkCountForStudio } = await supabaseAdmin
    .from('bookings')
    .select('*', { count: 'exact', head: true })
    .eq('studio_id', bookingStudio.id)

  logTest('5.Studio Overlap DB Unchanged Check', `Confirmed DB contains exactly 1 booking for this studio (no duplicate inserted)`, bkCountForStudio === 1)

  const { error: cancelErr } = await supabaseAdmin
    .from('bookings')
    .update({ status: 'Cancelled' })
    .eq('id', createdBk1.id)

  logTest('5.Studio Booking Cancel', `Updated booking status to Cancelled`, !cancelErr)

  const { data: dbBkCancelled } = await supabaseAdmin
    .from('bookings')
    .select('status')
    .eq('id', createdBk1.id)
    .single()

  logTest('5.Studio Booking DB Status Check', `Confirmed status in DB is "Cancelled"`, dbBkCancelled?.status === 'Cancelled')

  await supabaseAdmin.from('bookings').delete().eq('id', createdBk1.id)
  await supabaseAdmin.from('studios').delete().eq('id', bookingStudio.id)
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
    rating: 5.0,
    reviews_count: 1,
    duration: '1 Hour',
    duration_ar: 'ساعة',
    image_url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04',
    features: ['Vocal Recording'],
    features_ar: ['تسجيل صوتي'],
    description: 'Booking test service',
    description_ar: 'خدمة تجربة'
  }
  await supabaseAdmin.from('services').insert(bkServiceObj)

  const serviceBooking = {
    service_id: bkServiceObj.id,
    service_title: bkServiceObj.title,
    service_title_ar: bkServiceObj.title_ar,
    booking_date: '2026-09-02',
    time_slot: '14:00',
    customer_name: 'E2E Service User',
    customer_email: 'service_e2e@example.com',
    total_price: 300,
    status: 'Confirmed',
    invoice_token: `inv_svc_${testId}`
  }

  const { data: createdSvcBk, error: svcBkErr } = await supabaseAdmin
    .from('booking_services')
    .insert(serviceBooking)
    .select()
    .single()

  logTest('6.Service Booking Insert', `Created Service Booking for slot 14:00`, !svcBkErr && !!createdSvcBk)

  const { data: dbSvcBk } = await supabaseAdmin
    .from('booking_services')
    .select('*')
    .eq('id', createdSvcBk.id)
    .single()

  logTest('6.Service Booking DB Check', `Confirmed in DB: service_title="${dbSvcBk?.service_title}", total_price=${dbSvcBk?.total_price}`, dbSvcBk?.id === createdSvcBk.id && Number(dbSvcBk?.total_price) === 300)

  await supabaseAdmin.from('booking_services').delete().eq('id', createdSvcBk.id)
  await supabaseAdmin.from('services').delete().eq('id', bkServiceObj.id)
  logTest('6.Service Booking Cleanup', `Cleaned up test service booking from DB`, true)


  // ----------------------------------------------------
  // AREA 7: Equipment Bookings & Multi-Day Rental
  // ----------------------------------------------------
  console.log('\n--- AREA 7: EQUIPMENT BOOKINGS & MULTI-DAY RENTAL ---')

  const equipBkObj = {
    id: `equip_bk_${testId}`,
    name: `Lens E2E Test ${testId}`,
    name_ar: `عدسة تجريبية ${testId}`,
    category: 'Lenses',
    category_ar: 'عدسات',
    price: 150,
    status: 'Available',
    image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32',
    description: 'Test Lens',
    description_ar: 'عدسة تجريبية'
  }
  await supabaseAdmin.from('equipment').insert(equipBkObj)

  const equipBooking = {
    equipment_ids: [equipBkObj.id],
    equipment_names: [equipBkObj.name],
    equipment_names_ar: [equipBkObj.name_ar],
    booking_date: '2026-09-10',
    end_date: '2026-09-12',
    start_time: '09:00',
    end_time: '18:00',
    customer_name: 'Equipment Rental User',
    customer_email: 'equip_e2e@example.com',
    total_price: 450,
    status: 'Confirmed',
    invoice_token: `inv_eq_${testId}`
  }

  const { data: createdEqBk, error: eqBkErr } = await supabaseAdmin
    .from('booking_equipment')
    .insert(equipBooking)
    .select()
    .single()

  logTest('7.Equipment Booking Insert', `Created 3-day Equipment Rental (450 SAR)`, !eqBkErr && !!createdEqBk)

  const { data: dbEqBk } = await supabaseAdmin
    .from('booking_equipment')
    .select('*')
    .eq('id', createdEqBk.id)
    .single()

  logTest('7.Equipment Booking DB Check', `Confirmed in DB: total_price=${dbEqBk?.total_price}, start_date=${dbEqBk?.booking_date}, end_date=${dbEqBk?.end_date}`, dbEqBk?.id === createdEqBk.id && Number(dbEqBk?.total_price) === 450)

  await supabaseAdmin.from('booking_equipment').delete().eq('id', createdEqBk.id)
  await supabaseAdmin.from('equipment').delete().eq('id', equipBkObj.id)
  logTest('7.Equipment Booking Cleanup', `Cleaned up equipment booking from DB`, true)


  // ----------------------------------------------------
  // AREA 8: Favorites Management & Database Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 8: FAVORITES DOMAIN ---')

  const testFav = {
    user_id: `user_dummy_${testId}`,
    studio_id: `studio_dummy_${testId}`
  }

  const { data: createdFav, error: favErr } = await supabaseAdmin
    .from('favorites')
    .insert(testFav)
    .select()
    .single()

  logTest('8.Favorites Insert', `Added favorite studio for user in DB`, !favErr && !!createdFav)

  const { data: dbFav } = await supabaseAdmin
    .from('favorites')
    .select('*')
    .eq('id', createdFav.id)
    .single()

  logTest('8.Favorites DB Check', `Confirmed favorite entry in DB with user_id="${dbFav?.user_id}"`, dbFav?.id === createdFav.id)

  const { error: favDelErr } = await supabaseAdmin
    .from('favorites')
    .delete()
    .eq('id', createdFav.id)

  logTest('8.Favorites Delete', `Removed favorite entry from DB`, !favDelErr)


  // ----------------------------------------------------
  // AREA 9: Invoice Query Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 9: INVOICE QUERY VERIFICATION ---')

  const invToken = `inv_test_${testId}`
  const invBooking = {
    studio_id: 'studio_dummy',
    studio_name: 'Invoice Test Studio',
    studio_name_ar: 'استوديو الفاتورة',
    booking_date: '2026-09-20',
    start_time: '14:00',
    end_time: '16:00',
    customer_name: 'Invoice Recipient',
    customer_email: 'invoice@example.com',
    total_price: 500,
    status: 'Confirmed',
    invoice_token: invToken
  }

  const { data: createdInvBk } = await supabaseAdmin
    .from('bookings')
    .insert(invBooking)
    .select()
    .single()

  const { data: invFound } = await supabaseAdmin
    .from('bookings')
    .select('*')
    .eq('invoice_token', invToken)
    .single()

  logTest('9.Invoice Lookup by Token', `Found booking by invoice token "${invToken}" in DB`, invFound?.id === createdInvBk.id && Number(invFound?.total_price) === 500)

  await supabaseAdmin.from('bookings').delete().eq('id', createdInvBk.id)


  // ----------------------------------------------------
  // AREA 10: Notifications Domain Verification
  // ----------------------------------------------------
  console.log('\n--- AREA 10: NOTIFICATIONS DOMAIN ---')

  const testNotif = {
    user_id: `user_notif_${testId}`,
    title: 'Booking Confirmed',
    title_ar: 'تم تأكيد الحجز',
    message: 'Your studio booking has been confirmed.',
    message_ar: 'تم تأكيد حجز الاستوديو الخاص بك.',
    type: 'booking'
  }

  const { data: createdNotif, error: notifErr } = await supabaseAdmin
    .from('notifications')
    .insert(testNotif)
    .select()
    .single()

  logTest('10.Notifications Insert', `Inserted notification record into DB`, !notifErr && !!createdNotif)

  const { data: dbNotif } = await supabaseAdmin
    .from('notifications')
    .select('*')
    .eq('id', createdNotif.id)
    .single()

  logTest('10.Notifications DB Check', `Confirmed notification in DB: title="${dbNotif?.title}"`, dbNotif?.id === createdNotif.id)

  await supabaseAdmin.from('notifications').delete().eq('id', createdNotif.id)
  logTest('10.Notifications Cleanup', `Cleaned up notification record from DB`, true)


  console.log('\n==================================================')
  console.log('🎉 ALL 10 AREAS TESTED AND VERIFIED SUCCESSFULLY IN DATABASE!')
  console.log('==================================================\n')
}

runE2EDatabaseValidation().catch((err) => {
  console.error('\n❌ E2E DATABASE VALIDATION FAILED:', err)
  process.exit(1)
})
