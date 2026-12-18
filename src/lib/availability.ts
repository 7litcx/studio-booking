import { globalApiRouter } from '../backend/routes/index.ts'
import type { Studio } from '../backend/models/Studio.ts'
import type { ServiceItem } from '../backend/models/Service.ts'
import type { EquipmentItem } from '../backend/models/Equipment.ts'
import type { StudioBooking, ServiceBooking, EquipmentBooking } from '../backend/models/Booking.ts'
import type { StudioReview, ServiceReview } from '../backend/models/Review.ts'
import type { Coupon } from '../backend/models/Coupon.ts'
import { DEFAULT_STUDIOS } from '../backend/repositories/studio.repository.ts'
import { DEFAULT_EQUIPMENT } from '../backend/repositories/equipment.repository.ts'
import { DEFAULT_SERVICES } from '../backend/repositories/service.repository.ts'
import { supabase } from './supabaseClient.ts'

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
      } catch {}
    }
  }
  return []
}

export const getCachedEquipment = (): EquipmentItem[] => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('cached_equipment')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch {}
    }
  }
  return []
}

export const safeSetLocalStorage = (key: string, data: unknown) => {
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
      } catch {}
    }
  }
  return []
}

export interface DateAvailability {
  date: string
  isAvailable: boolean
  blockedSlots?: string[]
}

import { formatDate, hasIntervalOverlap, hasDateRangeOverlap } from './dateOverlap.ts'

export { formatDate, hasIntervalOverlap, hasDateRangeOverlap }

// STUDIOS
export const getStudios = async (): Promise<Studio[]> => {
  const res = await globalApiRouter.studioController.getAllStudios()
  return res.data
}

export const getStudioById = async (id: string): Promise<Studio | null> => {
  const res = await globalApiRouter.studioController.getStudioById(id)
  return res.data
}

export const getAuthHeaders = async (): Promise<Record<string, string>> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (supabase) {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`
    }
  }
  return headers
}

export interface PublicStudioAvailabilitySlot {
  studio_id: string
  booking_date: string
  start_time: string
  end_time: string
  time_slots?: string[]
  status: string
}

export interface MaintenancePeriod {
  start_date: string
  end_date: string
  reason?: string
}

export const getPublicStudioAvailability = async (
  studioId: string,
  date?: string
): Promise<{ bookings: PublicStudioAvailabilitySlot[]; maintenance_periods: MaintenancePeriod[] }> => {
  try {
    const qs = new URLSearchParams({ studio_id: studioId })
    if (date) qs.set('date', date)
    const res = await fetch(`/api/availability/studio?${qs.toString()}`)
    if (res.ok) {
      const data = await res.json()
      return {
        bookings: Array.isArray(data.bookings) ? data.bookings : [],
        maintenance_periods: Array.isArray(data.maintenance_periods) ? data.maintenance_periods : [],
      }
    }
  } catch (e) {
    console.error('getPublicStudioAvailability error:', e)
  }
  return { bookings: [], maintenance_periods: [] }
}

export interface PublicServiceAvailabilitySlot {
  service_id: string
  booking_date: string
  time_slot: string
  status: string
}

export const getPublicServiceAvailability = async (
  serviceId: string,
  date?: string
): Promise<PublicServiceAvailabilitySlot[]> => {
  try {
    const qs = new URLSearchParams({ service_id: serviceId })
    if (date) qs.set('date', date)
    const res = await fetch(`/api/availability/service?${qs.toString()}`)
    if (res.ok) {
      const data = await res.json()
      return Array.isArray(data.bookings) ? data.bookings : []
    }
  } catch (e) {
    console.error('getPublicServiceAvailability error:', e)
  }
  return []
}

export interface PublicEquipmentAvailabilitySlot {
  equipment_ids: string[]
  booking_date: string
  end_date: string
  start_time: string
  end_time: string
  status: string
}

export const getPublicEquipmentAvailability = async (
  startDate?: string,
  endDate?: string
): Promise<PublicEquipmentAvailabilitySlot[]> => {
  try {
    const qs = new URLSearchParams()
    if (startDate) qs.set('start_date', startDate)
    if (endDate) qs.set('end_date', endDate)
    const query = qs.toString()
    const res = await fetch(`/api/availability/equipment${query ? `?${query}` : ''}`)
    if (res.ok) {
      const data = await res.json()
      return Array.isArray(data.bookings) ? data.bookings : []
    }
  } catch (e) {
    console.error('getPublicEquipmentAvailability error:', e)
  }
  return []
}

export interface CouponValidationResponse {
  valid: boolean
  error?: string
  code?: string
  discount_type?: 'percentage' | 'fixed'
  discount_value?: number
  discount_amount?: number
  final_total?: number
}

export const validateCouponCode = async (code: string, subtotal: number): Promise<CouponValidationResponse> => {
  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.valid) {
      return { valid: false, error: data.error || 'Invalid coupon code.' }
    }
    return data
  } catch {
    return { valid: false, error: 'Could not validate coupon.' }
  }
}

export const getUserFavorites = async (): Promise<string[]> => {
  try {
    const headers = await getAuthHeaders()
    if (!headers.Authorization) return []
    const res = await fetch('/api/favorites', { headers })
    if (res.ok) {
      const data = await res.json()
      return Array.isArray(data.favorites) ? data.favorites : []
    }
  } catch (e) {
    console.error('getUserFavorites error:', e)
  }
  return []
}

export const addUserFavorite = async (studioId: string): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    if (!headers.Authorization) return false
    const res = await fetch('/api/favorites', {
      method: 'POST',
      headers,
      body: JSON.stringify({ studio_id: studioId }),
    })
    return res.ok
  } catch {
    return false
  }
}

export const removeUserFavorite = async (studioId: string): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    if (!headers.Authorization) return false
    const res = await fetch(`/api/favorites?studio_id=${encodeURIComponent(studioId)}`, {
      method: 'DELETE',
      headers,
    })
    return res.ok
  } catch {
    return false
  }
}

export const submitPublicReview = async (payload: {
  target_type: 'studio' | 'service'
  target_id: string
  author_name: string
  rating: number
  comment: string
}): Promise<{ success: boolean; review?: any; error?: string }> => {
  try {
    const headers = await getAuthHeaders()
    if (!headers.Authorization) {
      return { success: false, error: 'Sign in is required to submit a review.' }
    }
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { success: false, error: data.error || 'Could not save review.' }
    }
    return { success: true, review: data.review }
  } catch {
    return { success: false, error: 'Network error submitting review.' }
  }
}

export const deleteCouponById = async (id: string): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    })
    return res.ok
  } catch {
    return false
  }
}

export const getAdminBookings = async (): Promise<{
  studio: StudioBooking[]
  service: ServiceBooking[]
  equipment: EquipmentBooking[]
}> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/bookings', { headers })
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {
    console.error('getAdminBookings error:', e)
  }
  return { studio: [], service: [], equipment: [] }
}

export const updateAdminBookingStatus = async (
  kind: 'studio' | 'service' | 'equipment',
  id: string,
  status: 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed',
  options?: { is_refund?: boolean; notes?: string }
): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/bookings', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ kind, id, status, ...options }),
    })
    return res.ok
  } catch {
    return false
  }
}

export const saveStudio = async (studio: Studio): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/studios', {
      method: 'POST',
      headers,
      body: JSON.stringify(studio)
    })
    return res.ok
  } catch (e) {
    console.error("saveStudio error:", e)
    return false
  }
}

export const saveStudios = async (studios: Studio[]): Promise<boolean> => {
  let ok = true
  for (const s of studios) {
    const res = await saveStudio(s)
    if (!res) ok = false
  }
  return ok
}

export const deleteStudioDetailed = async (
  id: string
): Promise<{ ok: boolean; conflict?: boolean; error?: string }> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch(`/api/admin/studios?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers
    })
    if (res.ok) return { ok: true }
    const data = await res.json().catch(() => ({}))
    return {
      ok: false,
      conflict: res.status === 409,
      error: data.error || 'Failed to delete studio',
    }
  } catch (e) {
    console.error("deleteStudio error:", e)
    return { ok: false, error: 'Network error' }
  }
}

export const deleteStudio = async (id: string): Promise<boolean> => {
  const res = await deleteStudioDetailed(id)
  return res.ok
}

// STUDIO CALENDAR AVAILABILITY MANAGEMENT (Returns array of unavailable dates string[])
export const getStudioAvailability = (studioId: string): string[] => {
  if (typeof window === 'undefined') return []
  const stored = localStorage.getItem(`studio_avail_${studioId}`)
  if (stored) {
    try {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) return parsed
    } catch {}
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
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/services', {
      method: 'POST',
      headers,
      body: JSON.stringify(service)
    })
    return res.ok
  } catch (e) {
    console.error("saveService error:", e)
    return false
  }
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
  try {
    const headers = await getAuthHeaders()
    const res = await fetch(`/api/admin/services?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers
    })
    return res.ok
  } catch (e) {
    console.error("deleteService error:", e)
    return false
  }
}

export const deleteServiceItem = deleteService

// EQUIPMENT
export const getEquipment = async (): Promise<EquipmentItem[]> => {
  const res = await globalApiRouter.equipmentController.getAllEquipment()
  return res.data
}

export const saveEquipmentItem = async (item: EquipmentItem): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/equipment', {
      method: 'POST',
      headers,
      body: JSON.stringify(item)
    })
    return res.ok
  } catch (e) {
    console.error("saveEquipmentItem error:", e)
    return false
  }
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
  try {
    const headers = await getAuthHeaders()
    const res = await fetch(`/api/admin/equipment?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers
    })
    return res.ok
  } catch (e) {
    console.error("deleteEquipmentItem error:", e)
    return false
  }
}

// COUPONS
export const getCoupons = async (): Promise<Coupon[]> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/coupons', { headers })
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data.coupons)) return data.coupons
    }
  } catch {}

  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem("dynamic_coupons")
    if (stored) {
      try { return JSON.parse(stored) } catch {}
    }
  }
  return []
}

export const saveCoupon = async (coupon: Coupon): Promise<boolean> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers,
      body: JSON.stringify(coupon)
    })
    if (res.ok) return true
  } catch (e) {
    console.error("saveCoupon error:", e)
  }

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

// AVAILABILITY & OVERLAP HELPERS are imported and re-exported from ./dateOverlap.ts

// BOOKINGS
export const getUserBookings = async (): Promise<{ studio: StudioBooking[]; service: ServiceBooking[]; equipment: EquipmentBooking[] }> => {
  try {
    const headers = await getAuthHeaders()
    const res = await fetch('/api/bookings/me', { headers })
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {
    console.error("getUserBookings error:", e)
  }
  return { studio: [], service: [], equipment: [] }
}

export const getBookings = async (): Promise<StudioBooking[]> => {
  const res = await globalApiRouter.bookingController.getStudioBookings()
  return res.data
}

export const createBooking = async (booking: StudioBooking): Promise<string | boolean> => {
  return createAuthenticatedBooking('studio', booking)
}

export const checkStudioAvailability = async (
  studioId: string,
  date: string,
  startTime: string,
  endTime: string
): Promise<boolean> => {
  if (typeof window !== 'undefined') {
    const { bookings } = await getPublicStudioAvailability(studioId, date)
    const conflicts = bookings.filter(b =>
      String(b.studio_id) === String(studioId) &&
      b.booking_date === date &&
      b.status !== 'Cancelled' &&
      hasIntervalOverlap(startTime, endTime, b.start_time || '', b.end_time || '')
    )
    return conflicts.length === 0
  }
  const bookings = await getBookings()
  const conflicts = bookings.filter(b =>
    String(b.studio_id) === String(studioId) &&
    b.booking_date === date &&
    b.status !== 'Cancelled' &&
    hasIntervalOverlap(startTime, endTime, b.start_time || '', b.end_time || '')
  )
  return conflicts.length === 0
}

export const getServiceBookings = async (): Promise<ServiceBooking[]> => {
  const res = await globalApiRouter.bookingController.getServiceBookings()
  return res.data
}

export const createServiceBooking = async (booking: ServiceBooking): Promise<string | boolean> => {
  return createAuthenticatedBooking('service', booking)
}

export const getEquipmentBookings = async (): Promise<EquipmentBooking[]> => {
  const res = await globalApiRouter.bookingController.getEquipmentBookings()
  return res.data
}

export const createEquipmentBooking = async (booking: EquipmentBooking): Promise<string | boolean> => {
  return createAuthenticatedBooking('equipment', booking)
}

export interface DynamicEquipmentAvailabilityResult {
  available: boolean
  totalQuantity: number
  bookedQuantity: number
  remainingQuantity: number
}

export const checkEquipmentItemAvailability = async (
  equipmentId: string,
  startDate: string,
  endDate?: string,
  requestedQuantity: number = 1
): Promise<DynamicEquipmentAvailabilityResult> => {
  const allEquipment = await getEquipment()
  const item = allEquipment.find(e => String(e.id) === String(equipmentId))
  const totalQuantity = item ? (item.quantity ?? 1) : 0
  const isMaintenance = item?.status === 'Maintenance'

  if (isMaintenance || totalQuantity <= 0) {
    return {
      available: false,
      totalQuantity: 0,
      bookedQuantity: 0,
      remainingQuantity: 0
    }
  }

  const existingBookings = typeof window !== 'undefined'
    ? await getPublicEquipmentAvailability(startDate, endDate || startDate)
    : await getEquipmentBookings()
  let bookedQuantity = 0

  for (const b of existingBookings) {
    if (b.status === 'Cancelled') continue
    const containsItem = (b.equipment_ids || []).some(id => String(id) === String(equipmentId))
    if (!containsItem) continue

    const bStart = b.booking_date
    const bEnd = b.end_date || b.booking_date
    if (hasDateRangeOverlap(startDate, endDate || startDate, bStart, bEnd)) {
      bookedQuantity += 1
    }
  }

  const remainingQuantity = Math.max(0, totalQuantity - bookedQuantity)
  return {
    available: remainingQuantity >= requestedQuantity,
    totalQuantity,
    bookedQuantity,
    remainingQuantity
  }
}

export const getAvailableEquipment = async (
  startDate?: string,
  endDate?: string
): Promise<EquipmentItem[]> => {
  const allEquipment = await getEquipment()
  if (!startDate) return allEquipment

  const existingBookings = typeof window !== 'undefined'
    ? await getPublicEquipmentAvailability(startDate, endDate || startDate)
    : await getEquipmentBookings()
  const result: EquipmentItem[] = []

  for (const item of allEquipment) {
    const totalQty = item.quantity ?? 1
    if (item.status === 'Maintenance') {
      result.push({ ...item, available_quantity: 0, status: 'Maintenance' })
      continue
    }

    let bookedQty = 0
    for (const b of existingBookings) {
      if (b.status === 'Cancelled') continue
      const hasItem = (b.equipment_ids || []).some(id => String(id) === String(item.id))
      if (!hasItem) continue

      const bStart = b.booking_date
      const bEnd = b.end_date || b.booking_date
      if (hasDateRangeOverlap(startDate, endDate || startDate, bStart, bEnd)) {
        bookedQty += 1
      }
    }

    const remainingQty = Math.max(0, totalQty - bookedQty)
    result.push({
      ...item,
      available_quantity: remainingQty,
      status: remainingQty > 0 ? 'Available' : 'Booked'
    })
  }

  return result
}

export type BookingResult = { success: true; id: string } | { success: false; error: string }

export async function createAuthenticatedBookingDetails(kind: 'studio' | 'service' | 'equipment', booking: StudioBooking | ServiceBooking | EquipmentBooking): Promise<BookingResult> {
  if (!supabase) return { success: false, error: 'Supabase client unavailable.' }
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) return { success: false, error: 'Sign in is required.' }
  
  try {
    const response = await fetch(`/api/bookings/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(booking),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      return { success: false, error: data.error || `Failed to create ${kind} booking.` }
    }
    return { success: true, id: data.id }
  } catch (e: any) {
    return { success: false, error: e?.message || 'Network error while creating booking.' }
  }
}

async function createAuthenticatedBooking(kind: 'studio' | 'service' | 'equipment', booking: StudioBooking | ServiceBooking | EquipmentBooking): Promise<string | boolean> {
  const result = await createAuthenticatedBookingDetails(kind, booking)
  return result.success ? result.id : false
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
