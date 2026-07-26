import { NotificationService, InvoiceDetails } from '../services/notification.service'
import { RateLimitMiddleware } from '../middlewares/rateLimit.middleware'

export class WhatsAppController {
  private notificationService: NotificationService

  constructor() {
    this.notificationService = new NotificationService()
  }

  async sendInvoice(bookingData: InvoiceDetails): Promise<{ success: boolean; whatsappUrl?: string; message: string }> {
    try {
      const clientKey = `wa_invoice_${bookingData.email || 'guest'}`
      const rateCheck = RateLimitMiddleware.checkRateLimit(clientKey, 5, 300000) // max 5 per 5 mins
      if (!rateCheck.allowed) {
        return { success: false, message: rateCheck.error || 'Too many invoice requests. Please wait.' }
      }

      const text = this.notificationService.generateWhatsAppInvoiceMessage(bookingData)
      const phone = bookingData.phone ? bookingData.phone.replace(/[^0-9]/g, '') : '966500000000'
      const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`

      return { success: true, whatsappUrl, message: 'WhatsApp invoice link generated' }
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to send WhatsApp invoice' }
    }
  }
}
