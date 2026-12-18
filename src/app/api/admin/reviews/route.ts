import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'

const patchReviewSchema = z.object({
  kind: z.enum(['studio', 'service']),
  id: z.string().min(1),
  is_approved: z.boolean(),
})

export async function GET(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const [studioRes, serviceRes] = await Promise.all([
    supabaseAdmin.from('reviews').select('*').order('created_at', { ascending: false }),
    supabaseAdmin.from('service_reviews').select('*').order('created_at', { ascending: false }),
  ])

  return NextResponse.json({
    studioReviews: studioRes.data ?? [],
    serviceReviews: serviceRes.data ?? [],
  })
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = patchReviewSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid review update payload.' }, { status: 400 })
  }

  const table = parsed.data.kind === 'studio' ? 'reviews' : 'service_reviews'
  const { error } = await supabaseAdmin
    .from(table)
    .update({ is_approved: parsed.data.is_approved })
    .eq('id', parsed.data.id)

  if (error) {
    return NextResponse.json({ error: 'Could not update review status.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const url = new URL(request.url)
  const kind = url.searchParams.get('kind')
  const id = url.searchParams.get('id')
  if (!id || (kind !== 'studio' && kind !== 'service')) {
    return NextResponse.json({ error: 'kind and id are required.' }, { status: 400 })
  }

  const table = kind === 'studio' ? 'reviews' : 'service_reviews'
  const { error } = await supabaseAdmin.from(table).delete().eq('id', id)
  if (error) {
    return NextResponse.json({ error: 'Could not delete review.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
