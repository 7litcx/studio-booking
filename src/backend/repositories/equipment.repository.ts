import type { EquipmentItem } from '../models/Equipment.ts'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient.ts'
import { globalCacheService } from '../services/cache.service.ts'

export const DEFAULT_EQUIPMENT: EquipmentItem[] = [
  {
    id: "e80a0a01-0000-0000-0000-000000000101",
    name: "RED V-Raptor 8K VV",
    nameAr: "كاميرا RED V-Raptor 8K VV",
    category: "Cameras & Lenses",
    categoryAr: "الكاميرات والعدسات",
    desc: "Flagship multi-format 8K sensor camera system for cinema production.",
    descAr: "كاميرا سينمائية فئة أولى بحساس multi-format 8K للإنتاج السينمائي الاحترافي.",
    price: 350,
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=600&auto=format&fit=crop",
    status: "Available",
    quantity: 2,
    available_quantity: 2
  },
  {
    id: "e80a0a02-0000-0000-0000-000000000102",
    name: "Aputure 1200d Pro LED",
    nameAr: "إضاءة Aputure 1200d Pro LED",
    category: "Lighting & Modifiers",
    categoryAr: "الإضاءات والمعدات",
    desc: "Ultra-powerful daylight point-source LED light fixture.",
    descAr: "وحدة إضاءة LED نقطية فائقة القوة تحاكي ضوء النهار الطبيعي.",
    price: 180,
    image: "https://images.unsplash.com/photo-1520390138845-fd2d229dd553?q=80&w=600&auto=format&fit=crop",
    status: "Available",
    quantity: 3,
    available_quantity: 3
  }
]

export class EquipmentRepository {
  async getAll(): Promise<EquipmentItem[]> {
    const cached = await globalCacheService.get<EquipmentItem[]>('equipment_list')
    if (cached && cached.length > 0) {
      return cached
    }

    let result: EquipmentItem[] = DEFAULT_EQUIPMENT

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('equipment').select('*').order('name', { ascending: true })
        if (data && !error && data.length > 0) {
          result = data.map((item: Record<string, any>) => ({
            id: String(item.id),
            name: item.name,
            nameAr: item.name_ar || item.nameAr || item.name,
            category: item.category,
            categoryAr: item.category_ar || item.categoryAr || item.category,
            desc: item.desc || item.description || '',
            descAr: item.desc_ar || item.descAr || item.description_ar || '',
            price: Number(item.rate_per_session || item.price || 0),
            image: item.image || item.image_url || '',
            status: item.status || 'Available',
            quantity: item.quantity !== undefined ? Number(item.quantity) : 1,
            available_quantity: item.available_quantity !== undefined ? Number(item.available_quantity) : Number(item.quantity ?? 1)
          }))
        }
      } catch (e) {
        console.error("EquipmentRepository.getAll error:", e)
      }
    } else if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_equipment")
      if (stored) {
        try { result = JSON.parse(stored) } catch {}
      }
    }

    await globalCacheService.set('equipment_list', result, 600)
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('cached_equipment', JSON.stringify(result)) } catch {}
    }
    return result
  }

  async save(item: EquipmentItem): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          id: item.id,
          name: item.name,
          name_ar: item.nameAr,
          category: item.category,
          category_ar: item.categoryAr,
          description: item.desc,
          description_ar: item.descAr,
          price: item.price,
          rate_per_session: item.price,
          image_url: item.image,
          status: item.status,
          quantity: item.quantity ?? 1,
          available_quantity: item.available_quantity ?? item.quantity ?? 1
        }
        const { error } = await supabase.from('equipment').upsert(payload)
        if (!error) success = true
      } catch (e) {
        console.error("EquipmentRepository.save error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.some(i => i.id === item.id)
        ? list.map(i => i.id === item.id ? item : i)
        : [...list, item]
      localStorage.setItem("dynamic_equipment", JSON.stringify(updated))
      success = true
    }

    await globalCacheService.del('equipment_list')
    return success
  }

  async delete(id: string): Promise<boolean> {
    let success = false
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('equipment').delete().eq('id', id)
        if (!error) success = true
      } catch (e) {
        console.error("EquipmentRepository.delete error:", e)
      }
    }

    if (!success && typeof window !== 'undefined') {
      const list = await this.getAll()
      const updated = list.filter(i => i.id !== id)
      localStorage.setItem("dynamic_equipment", JSON.stringify(updated))
      success = true
    }

    await globalCacheService.del('equipment_list')
    return success
  }
}
