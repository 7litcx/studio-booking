import { BookingService } from '../services/booking.service'
import { StudioBooking, ServiceBooking, EquipmentBooking } from '../models/Booking'
import { ValidationMiddleware } from '../middlewares/validation.middleware'
import { RateLimitMiddleware } from '../middlewares/rateLimit.middleware'

export class BookingController {
  private service: BookingService

  constructor() {
    this.service = new BookingService()
  }

  // STUDIO BOOKINGS
  async getStudioBookings(): Promise<{ success: boolean; data: StudioBooking[] }> {
    const data = await this.service.getStudioBookings()
    return { success: true, data }
  }

  async createStudioBooking(booking: StudioBooking): Promise<{ success: boolean; id?: string; message: string }> {
    try {
      // 1. Rate Limiting Check
      const clientKey = `booking_${booking.customer_email || 'guest'}`
      const rateCheck = RateLimitMiddleware.checkRateLimit(clientKey, 10, 600000) // 10 per 10 mins
      if (!rateCheck.allowed) {
        return { success: false, message: rateCheck.error || 'Rate limit exceeded' }
      }

      // 2. Input Validation via Zod
      const validation = ValidationMiddleware.validateStudioBooking(booking)
      if (!validation.valid) {
        return { success: false, message: validation.error || 'Invalid booking data' }
      }

      // 3. Date, Time & Operating Hours Validation
      const todayStr = new Date().toISOString().split('T')[0]
      if (booking.booking_date < todayStr) {
        return { success: false, message: 'Booking date cannot be in the past' }
      }

      if (booking.start_time && booking.end_time) {
        const startMinutes = Number(booking.start_time.slice(0, 2)) * 60 + Number(booking.start_time.slice(3, 5))
        const endMinutes = Number(booking.end_time.slice(0, 2)) * 60 + Number(booking.end_time.slice(3, 5))
        const openMinutes = 9 * 60   // 09:00
        const closeMinutes = 23 * 60 // 23:00

        if (endMinutes <= startMinutes) {
          return { success: false, message: 'End time must be after start time' }
        }
        if (startMinutes < openMinutes || endMinutes > closeMinutes) {
          return { success: false, message: 'Booking time must be within operating hours (09:00 to 23:00)' }
        }
      }

      // 4. Availability Check
      const isAvailable = await this.service.checkStudioAvailability(
        booking.studio_id,
        booking.booking_date,
        booking.start_time || '',
        booking.end_time || ''
      )
      if (!isAvailable) {
        return { success: false, message: 'Studio is not available for the selected time slot' }
      }

      // 5. Create Booking
      const result = await this.service.createStudioBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined
        return { success: true, id: bookingId, message: 'Booking created successfully' }
      }
      return { success: false, message: 'Failed to create booking' }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error creating studio booking' }
    }
  }

  // SERVICE BOOKINGS
  async getServiceBookings(): Promise<{ success: boolean; data: ServiceBooking[] }> {
    const data = await this.service.getServiceBookings()
    return { success: true, data }
  }

  async createServiceBooking(booking: ServiceBooking): Promise<{ success: boolean; id?: string; message: string }> {
    try {
      // 1. Rate Limiting
      const clientKey = `srv_booking_${booking.customer_email || 'guest'}`
      const rateCheck = RateLimitMiddleware.checkRateLimit(clientKey, 10, 600000)
      if (!rateCheck.allowed) {
        return { success: false, message: rateCheck.error || 'Rate limit exceeded' }
      }

      // 2. Input Validation via Zod
      const validation = ValidationMiddleware.validateServiceBooking(booking)
      if (!validation.valid) {
        return { success: false, message: validation.error || 'Invalid service booking data' }
      }

      // 3. Date check
      const todayStr = new Date().toISOString().split('T')[0]
      if (booking.booking_date < todayStr) {
        return { success: false, message: 'Booking date cannot be in the past' }
      }

      const result = await this.service.createServiceBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined
        return { success: true, id: bookingId, message: 'Service booking created successfully' }
      }
      return { success: false, message: 'Failed to create service booking' }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error creating service booking' }
    }
  }

  // EQUIPMENT BOOKINGS
  async getEquipmentBookings(): Promise<{ success: boolean; data: EquipmentBooking[] }> {
    const data = await this.service.getEquipmentBookings()
    return { success: true, data }
  }

  async createEquipmentBooking(booking: EquipmentBooking): Promise<{ success: boolean; id?: string; message: string }> {
    try {
      // 1. Rate Limiting
      const clientKey = `eq_booking_${booking.customer_email || 'guest'}`
      const rateCheck = RateLimitMiddleware.checkRateLimit(clientKey, 10, 600000)
      if (!rateCheck.allowed) {
        return { success: false, message: rateCheck.error || 'Rate limit exceeded' }
      }

      // 2. Input Validation via Zod
      const validation = ValidationMiddleware.validateEquipmentBooking(booking)
      if (!validation.valid) {
        return { success: false, message: validation.error || 'Invalid equipment booking data' }
      }

      // 3. Date check
      const todayStr = new Date().toISOString().split('T')[0]
      if (booking.booking_date < todayStr) {
        return { success: false, message: 'Booking date cannot be in the past' }
      }

      const result = await this.service.createEquipmentBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined
        return { success: true, id: bookingId, message: 'Equipment booking created successfully' }
      }
      return { success: false, message: 'Failed to create equipment booking' }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error creating equipment booking' }
    }
  }
}
