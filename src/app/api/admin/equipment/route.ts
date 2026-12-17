import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { globalCacheService } from '@/backend/services/cache.service'

const equipmentSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  nameAr: z.string().optional(),
  category: z.string().min(1),
  categoryAr: z.string().optional(),
  desc: z.string().min(1),
  descAr: z.string().optional(),
  price: z.number().nonnegative(),
  image: z.string().min(1),
  status: z.string().optional(),
  quantity: z.number().int().nonnegative().optional(),
  available_quantity: z.number().int().nonnegative().optional(),
})

function toDbRow(item: z.infer<typeof equipmentSchema>, resolvedId: string) {
  return {
    id: resolvedId,
    name: item.name,
    name_ar: item.nameAr || item.name,
    category: item.category,
    category_ar: item.categoryAr || item.category,
    description: item.desc,
    description_ar: item.descAr || item.desc,
    price: item.price,
    rate_per_session: item.price,
    image_url: item.image,
    status: item.status ?? 'Available',
    quantity: item.quantity ?? 1,
    available_quantity: item.available_quantity ?? item.quantity ?? 1,
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = equipmentSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid equipment payload.' }, { status: 400 })

  const resolvedId = parsed.data.id ?? randomUUID()
  const { error } = await supabaseAdmin.from('equipment').upsert(toDbRow(parsed.data, resolvedId))
  if (error) return NextResponse.json({ error: 'Could not save equipment.' }, { status: 500 })

  await globalCacheService.del('equipment_list')
  return NextResponse.json({ success: true, id: resolvedId })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Equipment id is required.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('equipment').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not delete equipment.' }, { status: 500 })

  await globalCacheService.del('equipment_list')
  return NextResponse.json({ success: true })
}
