import { BookingRepository } from '../repositories/booking.repository.ts'
import { StudioRepository } from '../repositories/studio.repository.ts'
import type { StudioBooking, ServiceBooking, EquipmentBooking } from '../models/Booking.ts'

export function hasIntervalOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !endA || !startB || !endB) return false
  const sA = startA.padStart(5, '0')
  const eA = endA.padStart(5, '0')
  const sB = startB.padStart(5, '0')
  const eB = endB.padStart(5, '0')
  return sA < eB && eA > sB
}

export class BookingService {
  private repo: BookingRepository
  private studioRepo: StudioRepository

  constructor(repo?: BookingRepository, studioRepo?: StudioRepository) {
    this.repo = repo || new BookingRepository()
    this.studioRepo = studioRepo || new StudioRepository()
  }

  // STUDIO AVAILABILITY & BOOKING
  async getStudioBookings(): Promise<StudioBooking[]> {
    return this.repo.getStudioBookings()
  }

  async checkStudioAvailability(studioId: string, date: string, startTime: string, endTime: string): Promise<boolean> {
    const existing = await this.repo.getStudioBookings()
    const conflicts = existing.filter(b => 
      String(b.studio_id) === String(studioId) &&
      b.booking_date === date &&
      b.status !== 'Cancelled' &&
      hasIntervalOverlap(startTime, endTime, b.start_time || '', b.end_time || '')
    )
    return conflicts.length === 0
  }

  async createStudioBooking(booking: StudioBooking): Promise<string | boolean> {
    const guestCount = booking.guest_count !== undefined ? booking.guest_count : 1
    if (guestCount <= 0) {
      throw new Error('Guest count must be greater than zero.')
    }

    const studio = await this.studioRepo.getById(booking.studio_id)
    if (!studio) {
      throw new Error('Studio not found.')
    }

    if (studio.capacity && guestCount > studio.capacity) {
      throw new Error(`Guest count (${guestCount}) exceeds studio capacity of ${studio.capacity}.`)
    }

    if (studio.maintenance_periods && Array.isArray(studio.maintenance_periods)) {
      const inMaintenance = studio.maintenance_periods.some(
        m => booking.booking_date >= m.start_date && booking.booking_date <= m.end_date
      )
      if (inMaintenance) {
        throw new Error('Studio is under scheduled maintenance.')
      }
    }

    const isAvailable = await this.checkStudioAvailability(
      booking.studio_id,
      booking.booking_date,
      booking.start_time || '',
      booking.end_time || ''
    )
    if (!isAvailable) {
      throw new Error('Studio is not available for the selected time slot.')
    }

    return this.repo.createStudioBooking({ ...booking, guest_count: guestCount })
  }

  // SERVICE AVAILABILITY & BOOKING
  async getServiceBookings(): Promise<ServiceBooking[]> {
    return this.repo.getServiceBookings()
  }

  async checkServiceSlotAvailability(serviceId: string, date: string, timeSlot: string): Promise<boolean> {
    const existing = await this.repo.getServiceBookings()
    const isBooked = existing.some(b => 
      String(b.service_id) === String(serviceId) &&
      b.booking_date === date &&
      b.time_slot === timeSlot &&
      b.status !== 'Cancelled'
    )
    return !isBooked
  }

  async createServiceBooking(booking: ServiceBooking): Promise<string | boolean> {
    const isAvailable = await this.checkServiceSlotAvailability(booking.service_id, booking.booking_date, booking.time_slot)
    if (!isAvailable) {
      throw new Error("This slot is already booked for the selected date.")
    }
    return this.repo.createServiceBooking(booking)
  }

  // EQUIPMENT BOOKING
  async getEquipmentBookings(): Promise<EquipmentBooking[]> {
    return this.repo.getEquipmentBookings()
  }

  async createEquipmentBooking(booking: EquipmentBooking): Promise<string | boolean> {
    return this.repo.createEquipmentBooking(booking)
  }
}

