import { NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/serverAuth'
import { globalCacheService } from '@/backend/services/cache.service'

const serviceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  titleAr: z.string().optional(),
  category: z.string().min(1),
  categoryAr: z.string().optional(),
  price: z.number().nonnegative(),
  priceLabel: z.string().optional(),
  priceLabelAr: z.string().optional(),
  desc: z.string().min(1),
  descAr: z.string().optional(),
  image: z.string().min(1),
  images: z.array(z.string()).optional(),
  status: z.string().optional(),
  durationHours: z.number().optional(),
  availableSlots: z.array(z.string()).optional(),
})

function toDbRow(service: z.infer<typeof serviceSchema>) {
  return {
    id: service.id,
    title: service.title,
    title_ar: service.titleAr || service.title,
    category: service.category,
    category_ar: service.categoryAr || service.category,
    price: service.price,
    price_label: service.priceLabel,
    price_label_ar: service.priceLabelAr,
    desc: service.desc,
    desc_ar: service.descAr || service.desc,
    image: service.image,
    images: service.images ?? [],
    status: service.status ?? 'Available',
    duration_hours: service.durationHours,
    available_slots: service.availableSlots ?? [],
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const body = await request.json().catch(() => null)
  const parsed = serviceSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid service payload.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('services').upsert(toDbRow(parsed.data))
  if (error) return NextResponse.json({ error: 'Could not save service.' }, { status: 500 })

  await globalCacheService.del('services_list')
  return NextResponse.json({ success: true })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof NextResponse) return auth

  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Service id is required.' }, { status: 400 })

  const { error } = await supabaseAdmin.from('services').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Could not delete service.' }, { status: 500 })

  await globalCacheService.del('services_list')
  return NextResponse.json({ success: true })
}
