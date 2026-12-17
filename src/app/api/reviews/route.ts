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

  if (target_type === 'studio') {
    const { data: inserted, error } = await supabaseAdmin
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

    if (error) {
      return NextResponse.json({ error: 'Could not save studio review.' }, { status: 500 })
    }

    const { data: allReviews } = await supabaseAdmin
      .from('reviews')
      .select('rating')
      .eq('studio_id', target_id)

    if (allReviews && allReviews.length > 0) {
      const avg = Number(
        (allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / allReviews.length).toFixed(1)
      )
      await supabaseAdmin.from('studios').update({ rating: avg }).eq('id', target_id)
    }

    return NextResponse.json({ review: inserted }, { status: 201 })
  }

  const { data: inserted, error } = await supabaseAdmin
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

  if (error) {
    return NextResponse.json({ error: 'Could not save service review.' }, { status: 500 })
  }

  return NextResponse.json({ review: inserted }, { status: 201 })
}
