import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAuth } from '@/lib/serverAuth'
import { sanitizeInput } from '@/lib/sanitize'

const reviewSchema = z.object({
  target_type: z.enum(['studio', 'service']),
  target_id: z.string().min(1).max(100),
  author_name: z.string().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(3).max(1000),
})

export async function POST(request: Request) {
  const auth = await requireAuth(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = reviewSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid review submission.' }, { status: 400 })
  }

  const { target_type, target_id, author_name, rating, comment } = parsed.data
  const cleanAuthor = sanitizeInput(author_name)
  const cleanComment = sanitizeInput(comment)

  // Verify that this user actually has a real non-cancelled booking for the target
  const bookingTable = target_type === 'studio' ? 'bookings' : 'booking_services'
  const fkCol = target_type === 'studio' ? 'studio_id' : 'service_id'

  const { data: userBookings } = await supabaseAdmin
    .from(bookingTable)
    .select('id, status, user_id, customer_email')
    .eq(fkCol, target_id)
    .neq('status', 'Cancelled')

  const hasVerifiedBooking = (userBookings || []).some(
    (b) =>
      b.user_id === auth.userId ||
      (b.customer_email && b.customer_email.toLowerCase() === auth.userEmail.toLowerCase())
  )

  if (!hasVerifiedBooking) {
    return NextResponse.json(
      {
        error: 'Only customers with a confirmed or active booking for this space/service can submit a review.',
        code: 'BOOKING_REQUIRED',
      },
      { status: 403 }
    )
  }

  if (target_type === 'studio') {
    let insertRes = await supabaseAdmin
      .from('reviews')
      .insert({
        studio_id: target_id,
        user_id: auth.userId,
        author_name: cleanAuthor,
        rating,
        comment: cleanComment,
        is_approved: false,
      })
      .select('*')
      .single()

    if (insertRes.error) {
      // Fallback if is_approved column not yet migrated
      insertRes = await supabaseAdmin
        .from('reviews')
        .insert({
          studio_id: target_id,
          user_id: auth.userId,
          author_name: cleanAuthor,
          rating,
          comment: cleanComment,
        })
        .select('*')
        .single()
    }

    if (insertRes.error) {
      return NextResponse.json({ error: 'Could not save studio review.' }, { status: 500 })
    }

    // Recalculate rating across approved reviews only
    const approvedQuery = await supabaseAdmin
      .from('reviews')
      .select('rating')
      .eq('studio_id', target_id)
      .eq('is_approved', true)

    const allReviews = approvedQuery.error
      ? (await supabaseAdmin.from('reviews').select('rating').eq('studio_id', target_id)).data
      : approvedQuery.data

    if (allReviews && allReviews.length > 0) {
      const avg = Number(
        (allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / allReviews.length).toFixed(1)
      )
      await supabaseAdmin.from('studios').update({ rating: avg }).eq('id', target_id)
    }

    return NextResponse.json({ review: insertRes.data, pendingApproval: true }, { status: 201 })
  }

  let srvInsert = await supabaseAdmin
    .from('service_reviews')
    .insert({
      service_id: target_id,
      user_id: auth.userId,
      author_name: cleanAuthor,
      rating,
      comment: cleanComment,
      is_approved: false,
    })
    .select('*')
    .single()

  if (srvInsert.error) {
    srvInsert = await supabaseAdmin
      .from('service_reviews')
      .insert({
        service_id: target_id,
        user_id: auth.userId,
        author_name: cleanAuthor,
        rating,
        comment: cleanComment,
      })
      .select('*')
      .single()
  }

  if (srvInsert.error) {
    return NextResponse.json({ error: 'Could not save service review.' }, { status: 500 })
  }

  return NextResponse.json({ review: srvInsert.data, pendingApproval: true }, { status: 201 })
}
