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
  generateWhatsAppInvoiceMessage(details: InvoiceDetails): string {
    const isAr = details.lang !== 'en'

    if (isAr) {
      return `مرحباً ${details.name} 👋
شكراً لحجزك مع *${CONFIG.APP_NAME}*! 🎬

تفاصيل فاتورة الحجز:
📋 *رقم الحجز:* ${details.bookingId}
📌 *النوع:* ${details.type === 'service' ? 'حجز خدمة' : details.type === 'equipment' ? 'حجز معدات' : 'حجز استوديو'}
✨ *العنوان:* ${details.title || 'حجز خاص'}
📅 *التاريخ:* ${details.date}
⏰ *الوقت/الفترة:* ${details.time || 'حسب الاتفاق'}
💰 *الإجمالي:* ${details.total} ر.س

يسعدنا تواصلك معنا لجميع الاستفسارات!`
    } else {
      return `Hello ${details.name} 👋
Thank you for booking with *${CONFIG.APP_NAME}*! 🎬

Invoice Details:
📋 *Booking ID:* ${details.bookingId}
📌 *Type:* ${details.type.toUpperCase()}
✨ *Item:* ${details.title || 'Reservation'}
📅 *Date:* ${details.date}
⏰ *Time:* ${details.time || 'N/A'}
💰 *Total:* ${details.total} SAR

We look forward to hosting you!`
    }
  }

  sendWhatsAppInvoice(details: InvoiceDetails): void {
    const message = this.generateWhatsAppInvoiceMessage(details)
    const phone = details.phone ? details.phone.replace(/[^0-9]/g, '') : CONFIG.WHATSAPP_PHONE_NUMBER
    const encoded = encodeURIComponent(message)
    const url = `https://wa.me/${phone}?text=${encoded}`

    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }
}
