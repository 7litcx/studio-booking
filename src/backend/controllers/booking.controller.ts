import { BookingService } from '../services/booking.service'
import { StudioBooking, ServiceBooking, EquipmentBooking } from '../models/Booking'
import { ValidationMiddleware } from '../middlewares/validation.middleware'
import { RateLimitMiddleware } from '../middlewares/rateLimit.middleware'
import { sendBookingConfirmation } from '../services/whatsappService'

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

      // 3. Availability Check
      const isAvailable = await this.service.checkStudioAvailability(
        booking.studio_id,
        booking.booking_date,
        booking.start_time || '',
        booking.end_time || ''
      )
      if (!isAvailable) {
        return { success: false, message: 'Studio is not available for the selected time slot' }
      }

      // 4. Create Booking
      const result = await this.service.createStudioBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined
        
        // 5. Trigger WhatsApp Cloud API Confirmation (Non-blocking)
        const parts = (booking.customer_name || '').split('|')
        const cleanName = parts[0]?.trim() || 'Valued Customer'
        const phone = parts[1]?.trim() || (booking as any).customer_phone || ''
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
        const paymentPilsUrl = `${baseUrl}/api/invoice?id=${bookingId || 'BK-' + Date.now()}&type=studio`
        const studioTitle = booking.studio_name || 'Studio Space'

        if (phone) {
          sendBookingConfirmation(
            phone,
            cleanName,
            studioTitle,
            booking.booking_date,
            paymentPilsUrl
          ).catch((err) => {
            console.error('[WhatsApp Cloud API] Asynchronous dispatch failed:', err)
          })
        }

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

      const result = await this.service.createServiceBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined
        
        // WhatsApp Notification
        const parts = (booking.customer_name || '').split('|')
        const cleanName = parts[0]?.trim() || 'Valued Customer'
        const phone = parts[1]?.trim() || (booking as any).customer_phone || ''
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
        const paymentPilsUrl = `${baseUrl}/api/invoice?id=${bookingId || 'SBK-' + Date.now()}&type=service`

        if (phone) {
          sendBookingConfirmation(
            phone,
            cleanName,
            booking.service_title || 'Service Booking',
            booking.booking_date,
            paymentPilsUrl
          ).catch((err) => {
            console.error('[WhatsApp Cloud API] Service booking notification failed:', err)
          })
        }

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

      const result = await this.service.createEquipmentBooking(booking)
      if (result) {
        const bookingId = typeof result === 'string' ? result : undefined

        // WhatsApp Notification
        const parts = (booking.customer_name || '').split('|')
        const cleanName = parts[0]?.trim() || 'Valued Customer'
        const phone = parts[1]?.trim() || (booking as any).customer_phone || ''
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
        const paymentPilsUrl = `${baseUrl}/api/invoice?id=${bookingId || 'EQB-' + Date.now()}&type=equipment`

        if (phone) {
          sendBookingConfirmation(
            phone,
            cleanName,
            booking.equipment_names?.join(', ') || 'Equipment Rental',
            booking.booking_date,
            paymentPilsUrl
          ).catch((err) => {
            console.error('[WhatsApp Cloud API] Equipment booking notification failed:', err)
          })
        }

        return { success: true, id: bookingId, message: 'Equipment booking created successfully' }
      }
      return { success: false, message: 'Failed to create equipment booking' }
    } catch (e: any) {
      return { success: false, message: e.message || 'Error creating equipment booking' }
    }
  }
}
