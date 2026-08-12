import { CONFIG } from '../config'

export interface InvoiceDetails {
  bookingId: string
  type: 'studio' | 'service' | 'equipment'
  name: string
  email: string
  phone?: string
  date: string
  time?: string
  total: number
  title?: string
  duration?: number
  lang?: 'ar' | 'en'
}

export class NotificationService {
  generateBookingConfirmationSummary(details: InvoiceDetails): string {
    const isAr = details.lang !== 'en'

    if (isAr) {
      return `مرحباً ${details.name} 👋
شكراً لحجزك مع ${CONFIG.APP_NAME}! 🎬

تفاصيل الحجز:
رقم الحجز: ${details.bookingId}
النوع: ${details.type === 'service' ? 'حجز خدمة' : details.type === 'equipment' ? 'حجز معدات' : 'حجز استوديو'}
العنوان: ${details.title || 'حجز خاص'}
التاريخ: ${details.date}
الوقت: ${details.time || 'حسب الاتفاق'}
الإجمالي: ${details.total} ر.س`
    } else {
      return `Hello ${details.name} 👋
Thank you for booking with ${CONFIG.APP_NAME}! 🎬

Booking Details:
Booking ID: ${details.bookingId}
Type: ${details.type.toUpperCase()}
Item: ${details.title || 'Reservation'}
Date: ${details.date}
Time: ${details.time || 'N/A'}
Total: ${details.total} SAR`
    }
  }
}
