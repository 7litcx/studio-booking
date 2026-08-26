import type { StudioBooking, ServiceBooking, EquipmentBooking } from '../models/Booking.ts'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient.ts'

export class BookingRepository {
  // STUDIO BOOKINGS
  async getStudioBookings(): Promise<StudioBooking[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false })
        if (data && !error) {
          return data.map((b: Record<string, any>) => ({
            id: b.id,
            studio_id: String(b.studio_id),
            studio_name: b.studio_name || '',
            studio_name_ar: b.studio_name_ar || '',
            booking_date: b.booking_date,
            end_date: b.end_date,
            start_time: b.start_time || '',
            end_time: b.end_time || '',
            guest_count: b.guest_count !== undefined ? Number(b.guest_count) : 1,
            customer_name: b.customer_name,
            customer_email: b.customer_email,
            total_price: Number(b.total_price),
            status: b.status,
            created_at: b.created_at
          }))
        }
      } catch (e) {
        console.error("BookingRepository.getStudioBookings error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_bookings")
      if (stored) {
        try { return JSON.parse(stored) } catch {}
      }
    }
    return []
  }

  async createStudioBooking(booking: StudioBooking): Promise<string | boolean> {
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          studio_id: booking.studio_id,
          studio_name: booking.studio_name,
          studio_name_ar: booking.studio_name_ar,
          booking_date: booking.booking_date,
          end_date: booking.end_date,
          start_time: booking.start_time,
          end_time: booking.end_time,
          guest_count: booking.guest_count || 1,
          customer_name: booking.customer_name,
          customer_email: booking.customer_email,
          total_price: booking.total_price,
          status: booking.status || 'Confirmed'
        }
        const { data, error } = await supabase.from('bookings').insert(payload).select('id')
        if (!error && data && data.length > 0) return data[0].id
      } catch (e) {
        console.error("BookingRepository.createStudioBooking error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const list = await this.getStudioBookings()
      const generatedId = `BK-${Math.floor(1000 + Math.random() * 9000)}`
      const newBooking = { ...booking, id: generatedId, created_at: new Date().toISOString() }
      localStorage.setItem("dynamic_bookings", JSON.stringify([newBooking, ...list]))
      return generatedId
    }
    return false
  }

  // SERVICE BOOKINGS
  async getServiceBookings(): Promise<ServiceBooking[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('booking_services').select('*').order('created_at', { ascending: false })
        if (data && !error) {
          return data.map((b: Record<string, any>) => ({
            id: b.id,
            service_id: String(b.service_id),
            service_title: b.service_title || '',
            service_title_ar: b.service_title_ar || '',
            booking_date: b.booking_date,
            time_slot: b.time_slot,
            customer_name: b.customer_name,
            customer_email: b.customer_email,
            total_price: Number(b.total_price),
            status: b.status,
            created_at: b.created_at
          }))
        }
      } catch (e) {
        console.error("BookingRepository.getServiceBookings error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_service_bookings")
      if (stored) {
        try { return JSON.parse(stored) } catch {}
      }
    }
    return []
  }

  async createServiceBooking(booking: ServiceBooking): Promise<string | boolean> {
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          service_id: booking.service_id,
          service_title: booking.service_title,
          service_title_ar: booking.service_title_ar,
          booking_date: booking.booking_date,
          time_slot: booking.time_slot,
          customer_name: booking.customer_name,
          customer_email: booking.customer_email,
          total_price: booking.total_price,
          status: booking.status || 'Confirmed'
        }
        const { data, error } = await supabase.from('booking_services').insert(payload).select('id')
        if (!error && data && data.length > 0) return data[0].id
      } catch (e) {
        console.error("BookingRepository.createServiceBooking error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const list = await this.getServiceBookings()
      const generatedId = `SRV-${Math.floor(1000 + Math.random() * 9000)}`
      const newBooking = { ...booking, id: generatedId, created_at: new Date().toISOString() }
      localStorage.setItem("dynamic_service_bookings", JSON.stringify([newBooking, ...list]))
      return generatedId
    }
    return false
  }

  // EQUIPMENT BOOKINGS
  async getEquipmentBookings(): Promise<EquipmentBooking[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.from('booking_equipment').select('*').order('created_at', { ascending: false })
        if (data && !error) {
          return data.map((b: Record<string, any>) => ({
            id: b.id,
            equipment_ids: b.equipment_ids || [],
            equipment_names: b.equipment_names || [],
            equipment_names_ar: b.equipment_names_ar || [],
            booking_date: b.booking_date,
            end_date: b.end_date,
            start_time: b.start_time || '',
            end_time: b.end_time || '',
            customer_name: b.customer_name,
            customer_email: b.customer_email,
            total_price: Number(b.total_price),
            status: b.status,
            created_at: b.created_at
          }))
        }
      } catch (e) {
        console.error("BookingRepository.getEquipmentBookings error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem("dynamic_equipment_bookings")
      if (stored) {
        try { return JSON.parse(stored) } catch {}
      }
    }
    return []
  }

  async createEquipmentBooking(booking: EquipmentBooking): Promise<string | boolean> {
    if (isSupabaseConfigured && supabase) {
      try {
        const payload = {
          equipment_ids: booking.equipment_ids,
          equipment_names: booking.equipment_names,
          equipment_names_ar: booking.equipment_names_ar,
          booking_date: booking.booking_date,
          end_date: booking.end_date,
          start_time: booking.start_time,
          end_time: booking.end_time,
          customer_name: booking.customer_name,
          customer_email: booking.customer_email,
          total_price: booking.total_price,
          status: booking.status || 'Confirmed'
        }
        const { data, error } = await supabase.from('booking_equipment').insert(payload).select('id')
        if (!error && data && data.length > 0) return data[0].id
      } catch (e) {
        console.error("BookingRepository.createEquipmentBooking error:", e)
      }
    }

    if (typeof window !== 'undefined') {
      const list = await this.getEquipmentBookings()
      const generatedId = `EQB-${Math.floor(1000 + Math.random() * 9000)}`
      const newBooking = { ...booking, id: generatedId, created_at: new Date().toISOString() }
      localStorage.setItem("dynamic_equipment_bookings", JSON.stringify([newBooking, ...list]))
      return generatedId
    }
    return false
  }
}
