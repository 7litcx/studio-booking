import { BookingRepository } from '../repositories/booking.repository'
import { StudioBooking, ServiceBooking, EquipmentBooking } from '../models/Booking'

export class BookingService {
  private repo: BookingRepository

  constructor() {
    this.repo = new BookingRepository()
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
      ((startTime >= (b.start_time || '') && startTime < (b.end_time || '')) ||
       (endTime > (b.start_time || '') && endTime <= (b.end_time || '')))
    )
    return conflicts.length === 0
  }

  async createStudioBooking(booking: StudioBooking): Promise<string | boolean> {
    return this.repo.createStudioBooking(booking)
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
