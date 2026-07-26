import { globalApiRouter } from '@/backend/routes'
import { Studio } from '@/backend/models/Studio'
import { ServiceItem } from '@/backend/models/Service'
import { EquipmentItem } from '@/backend/models/Equipment'
import { StudioBooking, ServiceBooking, EquipmentBooking } from '@/backend/models/Booking'
import { StudioReview, ServiceReview } from '@/backend/models/Review'
import { Coupon } from '@/backend/models/Coupon'
import { DEFAULT_STUDIOS } from '@/backend/repositories/studio.repository'
import { DEFAULT_EQUIPMENT } from '@/backend/repositories/equipment.repository'
import { DEFAULT_SERVICES } from '@/backend/repositories/service.repository'

export type { Studio, ServiceItem, EquipmentItem, StudioBooking, ServiceBooking, EquipmentBooking, StudioReview, ServiceReview, Coupon }
export type Booking = StudioBooking

export { DEFAULT_STUDIOS, DEFAULT_EQUIPMENT, DEFAULT_SERVICES }

export const getCachedStudios = (): Studio[] => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('cached_studios')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch (e) {}
    }
  }
  return DEFAULT_STUDIOS
}

export const getCachedEquipment = (): EquipmentItem[] => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('cached_equipment')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch (e) {}
    }
  }
  return DEFAULT_EQUIPMENT
}

export const safeSetLocalStorage = (key: string, data: any) => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch (e) {
    // If quota exceeded or disabled, silently log or ignore
    console.warn(`[safeSetLocalStorage] Could not store key "${key}":`, e)
  }
}

export const getCachedServices = (): ServiceItem[] => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('cached_services')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch (e) {}
    }
  }
  return DEFAULT_SERVICES
}

export interface DateAvailability {
  date: string
  isAvailable: boolean
  blockedSlots?: string[]
}

export const formatDate = (d: Date): string => {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// STUDIOS
export const getStudios = async (): Promise<Studio[]> => {
  const res = await globalApiRouter.studioController.getAllStudios()
  return res.data
}

export const getStudioById = async (id: string): Promise<Studio | null> => {
  const res = await globalApiRouter.studioController.getStudioById(id)
  return res.data
}

export const saveStudio = async (studio: Studio): Promise<boolean> => {
  const res = await globalApiRouter.studioController.createOrUpdateStudio(studio)
  return res.success
}

export const saveStudios = async (studios: Studio[]): Promise<boolean> => {
  let ok = true
  for (const s of studios) {
    const res = await saveStudio(s)
    if (!res) ok = false
  }
  return ok
}

export const deleteStudio = async (id: string): Promise<boolean> => {
  const res = await globalApiRouter.studioController.deleteStudio(id)
  return res.success
}

// STUDIO CALENDAR AVAILABILITY MANAGEMENT (Returns array of unavailable dates string[])
export const getStudioAvailability = (studioId: string): string[] => {
  if (typeof window === 'undefined') return []
  const stored = localStorage.getItem(`studio_avail_${studioId}`)
  if (stored) {
    try {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) return parsed
    } catch (e) {}
  }
  return []
}

export const setStudioAvailability = (studioId: string, dates: string[]): boolean => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(`studio_avail_${studioId}`, JSON.stringify(dates))
    return true
  }
  return false
}

export const toggleDateAvailability = (studioId: string, date: string): string[] => {
  const current = getStudioAvailability(studioId)
  let updated: string[] = []
  if (current.includes(date)) {
    updated = current.filter(d => d !== date)
  } else {
    updated = [...current, date]
  }
  setStudioAvailability(studioId, updated)
  return updated
}

// SERVICES
export const getServices = async (): Promise<ServiceItem[]> => {
  const res = await globalApiRouter.serviceController.getAllServices()
  return res.data
}

export const getServiceById = async (id: string): Promise<ServiceItem | null> => {
  const res = await globalApiRouter.serviceController.getServiceById(id)
  return res.data
}

export const saveService = async (service: ServiceItem): Promise<boolean> => {
  const res = await globalApiRouter.serviceController.createOrUpdateService(service)
  return res.success
}

export const saveServices = async (services: ServiceItem[]): Promise<boolean> => {
  let ok = true
  for (const s of services) {
    const res = await saveService(s)
    if (!res) ok = false
  }
  return ok
}

export const saveServiceItem = saveService

export const deleteService = async (id: string): Promise<boolean> => {
  const res = await globalApiRouter.serviceController.deleteService(id)
  return res.success
}

export const deleteServiceItem = deleteService

// EQUIPMENT
export const getEquipment = async (): Promise<EquipmentItem[]> => {
  const res = await globalApiRouter.equipmentController.getAllEquipment()
  return res.data
}

export const saveEquipmentItem = async (item: EquipmentItem): Promise<boolean> => {
  const res = await globalApiRouter.equipmentController.createOrUpdateEquipment(item)
  return res.success
}

export const saveEquipment = async (items: EquipmentItem[]): Promise<boolean> => {
  let ok = true
  for (const item of items) {
    const res = await saveEquipmentItem(item)
    if (!res) ok = false
  }
  return ok
}

export const deleteEquipmentItem = async (id: string): Promise<boolean> => {
  const res = await globalApiRouter.equipmentController.deleteEquipment(id)
  return res.success
}

// COUPONS
export const getCoupons = async (): Promise<Coupon[]> => {
  if (typeof window === 'undefined') return []
  const stored = localStorage.getItem("dynamic_coupons")
  if (stored) {
    try { return JSON.parse(stored) } catch(e) {}
  }
  return [
    { id: "c1", code: "LUMIERE10", discount: 10, type: "percentage", status: "Active" },
    { id: "c2", code: "PROMO50", discount: 50, type: "fixed", status: "Active" }
  ]
}

export const saveCoupon = async (coupon: Coupon): Promise<boolean> => {
  if (typeof window !== 'undefined') {
    const list = await getCoupons()
    const updated = list.some(c => c.id === coupon.id)
      ? list.map(c => c.id === coupon.id ? coupon : c)
      : [...list, coupon]
    localStorage.setItem("dynamic_coupons", JSON.stringify(updated))
    return true
  }
  return false
}

// BOOKINGS
export const getBookings = async (): Promise<StudioBooking[]> => {
  const res = await globalApiRouter.bookingController.getStudioBookings()
  return res.data
}

export const createBooking = async (booking: StudioBooking): Promise<string | boolean> => {
  const res = await globalApiRouter.bookingController.createStudioBooking(booking)
  return res.id || res.success
}

export const checkStudioAvailability = async (studioId: string, date: string, startTime: string, endTime: string): Promise<boolean> => {
  const bookings = await getBookings()
  const conflicts = bookings.filter(b => 
    String(b.studio_id) === String(studioId) &&
    b.booking_date === date &&
    b.status !== 'Cancelled' &&
    ((startTime >= (b.start_time || '') && startTime < (b.end_time || '')) ||
     (endTime > (b.start_time || '') && endTime <= (b.end_time || '')))
  )
  return conflicts.length === 0
}

export const getServiceBookings = async (): Promise<ServiceBooking[]> => {
  const res = await globalApiRouter.bookingController.getServiceBookings()
  return res.data
}

export const createServiceBooking = async (booking: ServiceBooking): Promise<string | boolean> => {
  const res = await globalApiRouter.bookingController.createServiceBooking(booking)
  return res.id || res.success
}

export const getEquipmentBookings = async (): Promise<EquipmentBooking[]> => {
  const res = await globalApiRouter.bookingController.getEquipmentBookings()
  return res.data
}

export const createEquipmentBooking = async (booking: EquipmentBooking): Promise<string | boolean> => {
  const res = await globalApiRouter.bookingController.createEquipmentBooking(booking)
  return res.id || res.success
}

// REVIEWS
export const getReviewsForStudio = async (studioId: string): Promise<StudioReview[]> => {
  const res = await globalApiRouter.reviewController.getStudioReviews(studioId)
  return res.data
}

export const addReviewForStudio = async (review: Omit<StudioReview, 'id' | 'created_at'>): Promise<StudioReview | null> => {
  const res = await globalApiRouter.reviewController.addStudioReview(review)
  return res.data
}

export const getReviewsForService = async (serviceId: string): Promise<ServiceReview[]> => {
  const res = await globalApiRouter.reviewController.getServiceReviews(serviceId)
  return res.data
}

export const addReviewForService = async (review: Omit<ServiceReview, 'id' | 'created_at'>): Promise<ServiceReview | null> => {
  const res = await globalApiRouter.reviewController.addServiceReview(review)
  return res.data
}
