import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { globalCacheService } from '@/backend/services/cache.service'

const studioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameAr: z.string().optional(),
  category: z.string().min(1),
  categoryAr: z.string().optional(),
  desc: z.string().min(1),
  descAr: z.string().optional(),
  price: z.number().nonnegative(),
  capacity: z.number().int().positive(),
  rating: z.number().min(0).max(5).optional(),
  images: z.array(z.string()).optional(),
  amenities: z.array(z.string()).optional(),
  amenitiesAr: z.array(z.string()).optional(),
  equipment: z.array(z.string()).optional(),
  equipmentAr: z.array(z.string()).optional(),
  location: z.string().optional(),
  locationAr: z.string().optional(),
  maintenance_periods: z.array(
    z.object({
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reason: z.string().optional(),
    })
  ).optional(),
})

function toDbRow(studio: z.infer<typeof studioSchema>) {
  return {
    id: studio.id,
    name: studio.name,
    name_ar: studio.nameAr || studio.name,
    category: studio.category,
    category_ar: studio.categoryAr || studio.category,
    desc: studio.desc,
    desc_ar: studio.descAr || studio.desc,
    price: studio.price,
    capacity: studio.capacity,
    rating: studio.rating ?? 5,
    images: studio.images ?? [],
    amenities: studio.amenities ?? [],
    amenities_ar: studio.amenitiesAr ?? [],
    equipment: studio.equipment ?? [],
    equipment_ar: studio.equipmentAr ?? [],
    location: studio.location ?? '',
    location_ar: studio.locationAr ?? '',
    maintenance_periods: studio.maintenance_periods ?? [],
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = studioSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid studio payload.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('studios').upsert(toDbRow(parsed.data))
  if (error) return NextResponse.json({ error: 'Could not save studio.' }, { status: 500 })

  await globalCacheService.del('studios_list')
  return NextResponse.json({ success: true })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Studio id is required.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('studios').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not delete studio.' }, { status: 500 })

  await globalCacheService.del('studios_list')
  return NextResponse.json({ success: true })
}
