import type { ServiceItem } from '../models/Service.ts'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient.ts'
import { globalCacheService } from '../services/cache.service.ts'

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: "srv-product-photography",
    title: "Product Photography",
    titleAr: "تصوير المنتجات",
    category: "Photography",
    categoryAr: "التصوير الفوتوغرافي",
    price: 1200,
    priceLabel: "Per session",
    priceLabelAr: "لكل جلسة",
    desc: "High-resolution commercial product photography with professional studio lighting and retouching.",
    descAr: "تصوير منتجات تجاري فائق الدقة مع إضاءة استوديو احترافية ومعالجة صور عالية الجودة.",
    image: "/services/product-photography.png",
    status: "Available",
    durationHours: 3,
    availableSlots: ["09:00 AM - 12:00 PM", "01:00 PM - 04:00 PM", "05:00 PM - 08:00 PM"]
  },
  {
    id: "srv-fashion-shoot",
    title: "Fashion Shoot",
    titleAr: "تصوير الأزياء والفاشن",
    category: "Fashion",
    categoryAr: "تصوير الأزياء",
    price: 2500,
    priceLabel: "Per session",
    priceLabelAr: "لكل جلسة",
    desc: "Editorial and lookbook photography for fashion brands with full lighting and backdrop setup.",
    descAr: "جلسة تصوير أزياء احترافية للعلامات التجارية والمجلات مع خلفيات وإضاءة متكاملة.",
    image: "/services/fashion-shoot.png",
    status: "Available",
    durationHours: 4,
    availableSlots: ["10:00 AM - 02:00 PM", "03:00 PM - 07:00 PM"]
  },
  {
    id: "srv-profile-portrait",
    title: "Profile Portrait",
    titleAr: "صورة شخصية / بورتريه",
    category: "Portrait",
    categoryAr: "تصوير البورتريه",
    price: 800,
    priceLabel: "Per session",
    priceLabelAr: "لكل جلسة",
    desc: "Executive headshots and creative portrait photography tailored for professionals and personalities.",
    descAr: "تصوير بورتريه شخصي وتنفيذي راقٍ مصمم للمحترفين والشخصيات مع تعديل احترافي.",
    image: "/services/profile-portrait.png",
    status: "Available",
    durationHours: 2,
    availableSlots: ["09:00 AM - 11:00 AM", "11:30 AM - 01:30 PM", "02:30 PM - 04:30 PM", "05:00 PM - 07:00 PM"]
  },
  {
    id: "srv-podcast-production",
    title: "Podcast Production",
    titleAr: "إنتاج البودكاست الشامل",
    category: "Audio & Video",
    categoryAr: "الصوت والفيديو",
    price: 1800,
    priceLabel: "Per episode",
    priceLabelAr: "لكل حلقة",
    desc: "End-to-end podcast recording, multi-camera video mixing, professional audio mastering and short clips extraction.",
    descAr: "تسجيل بودكاست متكامل، إخرج فيديو متعدد الكاميرات، هندسة صوتية احترافية واستخراج مقاطع قصيرة.",
    image: "/services/podcast-booking.png",
    status: "Available",
    durationHours: 3,
    availableSlots: ["10:00 AM - 01:00 PM", "02:00 PM - 05:00 PM", "06:00 PM - 09:00 PM"]
  }
]

export class ServiceRepository {
  async getAll(): Promise<ServiceItem[]> {
    // 1. Check Redis Cache
    const cached = await globalCacheService.get<ServiceItem[]>('services_list')
    if (cached && cached.length > 0) {
      return cached
    }

    let result: ServiceItem[] = DEFAULT_SERVICES

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('services').select('*').order('title', { ascending: true })
        if (data && !error && data.length > 0) {
          result = data.map((item: any) => ({
            id: String(item.id),
            title: item.title,
            titleAr: item.title_ar || item.title,
            category: item.category,
            categoryAr: item.category_ar || item.category,
            price: Number(item.price),
            priceLabel: item.price_label || 'Per session',
            priceLabelAr: item.price_label_ar || 'لكل جلسة',
            desc: item.desc || item.description || '',
            descAr: item.desc_ar || item.description_ar || '',
            image: item.image || item.image_url || '',
            status: item.status || 'Available',
            durationHours: Number(item.duration_hours || 2),
            availableSlots: item.available_slots || ["09:00 AM - 12:00 PM", "01:00 PM - 04:00 PM", "05:00 PM - 08:00 PM"]
          }))
        }
      } catch (e) {
        console.error("ServiceRepository.getAll error:", e)
      }
    } else if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_services")
      if (stored) {
        try { result = JSON.parse(stored) } catch(e) {}
      }
    }

    await globalCacheService.set('services_list', result, 600)
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('cached_services', JSON.stringify(result)) } catch(e) {}
    }
    return result
  }

  async getById(id: string): Promise<ServiceItem | null> {
    const list = await this.getAll()
    return list.find(s => String(s.id) === String(id)) || null
  }

  async save(service: ServiceItem): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          id: service.id,
          title: service.title,
          title_ar: service.titleAr,
          category: service.category,
          category_ar: service.categoryAr,
          price: service.price,
          price_label: service.priceLabel,
          price_label_ar: service.priceLabelAr,
          desc: service.desc,
          desc_ar: service.descAr,
          image: service.image,
          status: service.status,
          duration_hours: service.durationHours,
          available_slots: service.availableSlots
        }
        const { error } = await supabase.from('services').upsert(payload)
        if (!error) success = true
      } catch (e) {
        console.error("ServiceRepository.save error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.some(s => s.id === service.id)
        ? list.map(s => s.id === service.id ? service : s)
        : [...list, service]
      localStorage.setItem("dynamic_services", JSON.stringify(updated))
      success = true
    }

    await globalCacheService.del('services_list')
    return success
  }

  async delete(id: string): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('services').delete().eq('id', id)
        if (!error) success = true
      } catch (e) {
        console.error("ServiceRepository.delete error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.filter(s => s.id !== id)
      localStorage.setItem("dynamic_services", JSON.stringify(updated))
      success = true
    }

    await globalCacheService.del('services_list')
    return success
  }
}
