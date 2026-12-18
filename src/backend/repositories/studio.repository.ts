import type { Studio } from '../models/Studio.ts'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient.ts'
import { globalCacheService } from '../services/cache.service.ts'

export const DEFAULT_STUDIOS: Studio[] = [
  {
    id: "1",
    name: "The Velvet Room",
    nameAr: "غرفة المخمل",
    category: "Photography",
    categoryAr: "التصوير الفوتوغرافي",
    desc: "A luxurious photographic space equipped with premium velvet backdrops, vintage furniture, and state-of-the-art strobe lighting.",
    descAr: "مساحة تصوير فوتوغرافي فاخرة مجهزة بخلفيات مخملية راقية، وأثاث كلاسيكي، وإضاءة فلاش حديثة للغاية.",
    price: 150,
    capacity: 15,
    rating: 4.9,
    images: [
      "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1603993097397-89c963e325c7?q=80&w=2070&auto=format&fit=crop"
    ],
    amenities: ["Vintage Velvet Backdrops", "Dedicated Makeup Station", "Private Dressing Room"],
    amenitiesAr: ["خلفيات مخملية كلاسيكية", "محطة مكياج مخصصة", "غرفة تبديل ملابس خاصة"],
    equipment: ["3x Profoto D2 1000Ws Strobes", "V-Flats & Reflector Panels"],
    equipmentAr: ["3 أجهزة فلاش Profoto D2 1000Ws", "ألواح عاكسة V-Flats"],
    location: "Downtown",
    locationAr: "وسط البلد",
    maintenance_periods: []
  },
  {
    id: "2",
    name: "Lumière Stage A",
    nameAr: "مسرح لوميير أ",
    category: "Video Production",
    categoryAr: "الإنتاج السينمائي والـ Video",
    desc: "A massive soundstage designed for professional cinema production, music videos, and commercial shoots.",
    descAr: "مسرح صوتي ضخم مصمم لإنتاج السينما الاحترافية، والفيديو كليب، والإعلانات التجارية.",
    price: 250,
    capacity: 40,
    rating: 5.0,
    images: [
      "https://images.unsplash.com/photo-1603993097397-89c963e325c7?q=80&w=2070&auto=format&fit=crop"
    ],
    amenities: ["Huge Cyclorama (Green/White)", "High-Clearance Ceiling Grid"],
    amenitiesAr: ["سيكلوراما ضخمة (خضراء/بيضاء)", "شبكة أسقف بارتفاع عالٍ"],
    equipment: ["ARRI Alexa Mini LF Cinema Package", "Full Nanlite Forza LED Light Kit"],
    equipmentAr: ["كاميرا ARRI Alexa Mini LF السينمائية", "طقم إضاءات Nanlite Forza كامل"],
    location: "Media District",
    locationAr: "حي الإعلام",
    maintenance_periods: []
  },
  {
    id: "3",
    name: "The Podcast Lounge",
    nameAr: "صالة البودكاست",
    category: "Audio & Podcast",
    categoryAr: "الصوت والبودكاست",
    desc: "A sound-proofed broadcast suite featuring Shure SM7B microphones, Rodecaster Pro II, and cinematic multi-cam angles.",
    descAr: "استوديو بودكاست مجهز بأعلى مستويات العزل الصوتي ومصمم لتسجيل البرامج الصوتية والحوارية بأحدث الكاميرات والميكروفونات.",
    price: 100,
    capacity: 6,
    rating: 4.8,
    images: [
      "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?q=80&w=2070&auto=format&fit=crop"
    ],
    amenities: ["Acoustic Soundproofing", "Multi-Cam 4K Switching", "Dynamic RGB Mood Lighting"],
    amenitiesAr: ["عزل صوتي احترافي", "نظام تصوير متعدد الكاميرات 4K", "إضاءات RGB تفاعلية"],
    equipment: ["4x Shure SM7B Microphones", "Rodecaster Pro II Audio Console"],
    equipmentAr: ["4 ميكروفونات Shure SM7B", "مكسر صوت Rodecaster Pro II"],
    location: "Business Bay",
    locationAr: "خليج الأعمال",
    maintenance_periods: []
  }
]

export class StudioRepository {
  async getAll(): Promise<Studio[]> {
    // 1. Try Redis/Memory Cache
    const cached = await globalCacheService.get<Studio[]>('studios_list')
    if (cached && cached.length > 0) {
      return cached
    }

    let result: Studio[] = []

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('studios').select('*').order('id', { ascending: true })
        if (data && !error) {
          result = data.map((item: Record<string, any>) => ({
            id: String(item.id),
            name: item.name,
            nameAr: item.name_ar || item.name,
            category: item.category,
            categoryAr: item.category_ar || item.category,
            desc: item.desc,
            descAr: item.desc_ar || item.desc,
            price: Number(item.price),
            capacity: Number(item.capacity),
            rating: Number(item.rating || 5.0),
            images: item.images || [],
            amenities: item.amenities || [],
            amenitiesAr: item.amenities_ar || [],
            equipment: item.equipment || [],
            equipmentAr: item.equipment_ar || [],
            location: item.location || '',
            locationAr: item.location_ar || '',
            maintenance_periods: item.maintenance_periods || [],
            openTime: item.open_time || '09:00',
            closeTime: item.close_time || '22:00',
            closedWeekdays: Array.isArray(item.closed_weekdays) ? item.closed_weekdays : [],
            halfDayPrice: item.half_day_price !== null && item.half_day_price !== undefined ? Number(item.half_day_price) : null,
            fullDayPrice: item.full_day_price !== null && item.full_day_price !== undefined ? Number(item.full_day_price) : null,
            isActive: item.is_active !== false,
          }))
        }
      } catch (e) {
        console.error("StudioRepository.getAll error:", e)
      }
    } else if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_studios")
      if (stored) {
        try { result = JSON.parse(stored) } catch {}
      }
    }

    // Cache the result for 10 minutes
    await globalCacheService.set('studios_list', result, 600)
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('cached_studios', JSON.stringify(result)) } catch {}
    }
    return result
  }

  async getById(id: string): Promise<Studio | null> {
    const list = await this.getAll()
    return list.find(s => String(s.id) === String(id)) || null
  }

  async save(studio: Studio): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          id: studio.id,
          name: studio.name,
          name_ar: studio.nameAr,
          category: studio.category,
          category_ar: studio.categoryAr,
          desc: studio.desc,
          desc_ar: studio.descAr,
          price: studio.price,
          capacity: studio.capacity,
          rating: studio.rating,
          images: studio.images,
          amenities: studio.amenities,
          amenities_ar: studio.amenitiesAr,
          equipment: studio.equipment,
          equipment_ar: studio.equipmentAr,
          location: studio.location,
          location_ar: studio.locationAr,
          maintenance_periods: studio.maintenance_periods || []
        }
        const { error } = await supabase.from('studios').upsert(payload)
        if (!error) success = true
      } catch (e) {
        console.error("StudioRepository.save error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.some(s => s.id === studio.id)
        ? list.map(s => s.id === studio.id ? studio : s)
        : [...list, studio]
      localStorage.setItem("dynamic_studios", JSON.stringify(updated))
      success = true
    }

    // Invalidate Redis cache
    await globalCacheService.del('studios_list')
    return success
  }

  async delete(id: string): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('studios').delete().eq('id', id)
        if (!error) success = true
      } catch (e) {
        console.error("StudioRepository.delete error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.filter(s => s.id !== id)
      localStorage.setItem("dynamic_studios", JSON.stringify(updated))
      success = true
    }

    // Invalidate Redis cache
    await globalCacheService.del('studios_list')
    return success
  }
}
