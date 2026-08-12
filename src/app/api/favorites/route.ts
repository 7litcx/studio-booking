import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAuth } from '@/lib/serverAuth'

const favoriteSchema = z.object({
  studio_id: z.string().min(1),
})

export async function GET(request: Request) {
  const auth = await requireAuth(request)
  if (auth instanceof NextResponse) return auth

  const { data, error } = await supabaseAdmin
    .from('favorites')
    .select('studio_id')
    .eq('user_id', auth.userId)

  if (error) return NextResponse.json({ error: 'Could not load favorites.' }, { status: 500 })
  return NextResponse.json({ favorites: (data ?? []).map((row) => String(row.studio_id)) })
}

export async function POST(request: Request) {
  const auth = await requireAuth(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = favoriteSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid favorite payload.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('favorites').upsert(
    { user_id: auth.userId, studio_id: parsed.data.studio_id },
    { onConflict: 'user_id,studio_id' },
  )
  if (error) {
    const { error: insertErr } = await supabaseAdmin.from('favorites').insert({
      user_id: auth.userId,
      studio_id: parsed.data.studio_id
    })
    if (insertErr && !insertErr.message?.includes('duplicate') && insertErr.code !== '23505') {
      console.error('Error saving favorite:', error, insertErr)
      return NextResponse.json({ error: 'Could not save favorite.' }, { status: 500 })
    }
  }
  return NextResponse.json({ success: true })
}

export async function DELETE(request: Request) {
  const auth = await requireAuth(request)
  if (auth instanceof NextResponse) return auth

  const studioId = new URL(request.url).searchParams.get('studio_id')
  if (!studioId) return NextResponse.json({ error: 'studio_id is required.' }, { status: 400 })

  const { error } = await supabaseAdmin
    .from('favorites')
    .delete()
    .eq('user_id', auth.userId)
    .eq('studio_id', studioId)

  if (error) return NextResponse.json({ error: 'Could not remove favorite.' }, { status: 500 })
  return NextResponse.json({ success: true })
}
