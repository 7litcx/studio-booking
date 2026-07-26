import { toast } from 'sonner'

/**
 * Formats a phone number into clean digits for WhatsApp API (e.g. 9665xxxxxxxx)
 */
export function formatPhoneNumberForWhatsApp(phone: string): string {
  // Strip all non-numeric characters
  let cleaned = phone.replace(/\D/g, '')

  // If it starts with 00, strip the leading 00
  if (cleaned.startsWith('00')) {
    cleaned = cleaned.substring(2)
  }

  // If it starts with 05 and has 10 digits (KSA format: 0501234567), replace leading 0 with 966
  if (cleaned.startsWith('05') && cleaned.length === 10) {
    cleaned = '966' + cleaned.substring(1)
  }
  // If it starts with 07 and has 10 digits (Yemen format: 0735704134), replace leading 0 with 967
  else if (cleaned.startsWith('07') && cleaned.length === 10) {
    cleaned = '967' + cleaned.substring(1)
  }
  // If it starts with 5 and has 9 digits, prepend 966
  else if (cleaned.startsWith('5') && cleaned.length === 9) {
    cleaned = '966' + cleaned
  }
  // If it starts with 7 and has 9 digits, prepend 967
  else if (cleaned.startsWith('7') && cleaned.length === 9) {
    cleaned = '967' + cleaned
  }

  // Fallback: if it's a short 9-digit number without country code
  if (cleaned.length === 9 && !cleaned.startsWith('966') && !cleaned.startsWith('967')) {
    if (cleaned.startsWith('7')) {
      cleaned = '967' + cleaned
    } else {
      cleaned = '966' + cleaned
    }
  }

  return cleaned
}

interface SendWhatsAppInvoiceParams {
  bookingId: string
  type: 'studio' | 'equipment' | 'service'
  name: string
  email: string
  phone: string
  date: string
  endDate?: string
  time?: string
  total: number
  title: string
  duration: number | string
  discount?: number
  lang: 'ar' | 'en'
}

/**
 * Fallback function to redirect the user to WhatsApp Web/App client-side if API keys are missing/fail
 */
function triggerClientRedirectFallback(params: SendWhatsAppInvoiceParams) {
  const {
    bookingId,
    type,
    name,
    email,
    phone,
    date,
    endDate,
    time,
    total,
    title,
    duration,
    discount = 0,
    lang
  } = params

  const formattedPhone = formatPhoneNumberForWhatsApp(phone || '')
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lumiere-studios.com'
  
  const queryParams = new URLSearchParams({
    id: bookingId,
    type,
    name,
    email,
    phone,
    total: String(total),
    title,
    duration: String(duration),
    discount: String(discount)
  })

  if (endDate) queryParams.set('endDate', endDate)
  if (time) queryParams.set('time', time)

  const invoiceUrl = `${origin}/api/invoice?${queryParams.toString()}`

  let message = ''
  if (lang === 'ar') {
    const bookingTypeAr = type === 'studio' ? 'حجز استوديو' : (type === 'service' ? 'حجز خدمة' : 'حجز معدات')
    message = `مرحباً *${name}*،\n\n` +
      `شكراً لتعاملك مع *لوميير استوديوز*. تم تأكيد حجزك بنجاح! 🎉\n\n` +
      `*تفاصيل الحجز:*\n` +
      `- *نوع الحجز:* ${bookingTypeAr} (${title})\n` +
      `- *رقم الحجز:* #${bookingId}\n` +
      `- *التاريخ:* ${date}${endDate ? ` إلى ${endDate}` : ''}\n` +
      `${time ? `- *الوقت:* ${time}\n` : ''}` +
      `- *المجموع النهائي:* ${total} ر.س\n\n` +
      `*يمكنك تحميل فاتورة PDF الرسمية عبر الرابط التالي:*\n` +
      `${invoiceUrl}\n\n` +
      `نتطلع لاستقبالك قريباً! ✨`
  } else {
    const bookingTypeEn = type === 'studio' ? 'Studio Booking' : (type === 'service' ? 'Service Booking' : 'Equipment Rental')
    message = `Hello *${name}*,\n\n` +
      `Thank you for choosing *Lumiere Studios*. Your booking has been successfully confirmed! 🎉\n\n` +
      `*Booking Details:*\n` +
      `- *Type:* ${bookingTypeEn} (${title})\n` +
      `- *Booking ID:* #${bookingId}\n` +
      `- *Date:* ${date}${endDate ? ` to ${endDate}` : ''}\n` +
      `${time ? `- *Time:* ${time}\n` : ''}` +
      `- *Total Price:* ${total} SAR\n\n` +
      `*You can download your official PDF invoice here:*\n` +
      `${invoiceUrl}\n\n` +
      `We look forward to welcoming you! ✨`
  }

  const whatsappUrl = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(message)}`

  if (typeof window !== 'undefined') {
    window.open(whatsappUrl, '_blank')
  }

  return whatsappUrl
}

/**
 * Sends booking details and PDF invoice via WhatsApp.
 * First attempts to send programmatically using Meta WhatsApp Cloud API (server-side).
 * Falls back to client-side redirection if server credentials are not configured or request fails.
 */
export async function sendWhatsAppInvoice(params: SendWhatsAppInvoiceParams) {
  try {
    const response = await fetch('/api/send-whatsapp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params)
    })

    const result = await response.json()
    if (response.ok && result.success) {
      toast.success(
        params.lang === 'ar' 
          ? 'تم إرسال الفاتورة وتفاصيل الحجز للعميل عبر الواتساب!' 
          : 'Booking details and invoice sent successfully to client via WhatsApp!'
      )
      return { method: 'api', success: true }
    } else {
      console.warn("Meta Cloud API failed, falling back to redirect link:", result.error)
      toast.info(
        params.lang === 'ar' 
          ? 'جاري توجيهك إلى واتساب لإرسال الفاتورة...' 
          : 'Redirecting to WhatsApp to send invoice...'
      )
      triggerClientRedirectFallback(params)
      return { method: 'fallback', success: true }
    }
  } catch (err) {
    console.error("Error calling send-whatsapp API, falling back to redirect:", err)
    triggerClientRedirectFallback(params)
    return { method: 'fallback', success: true }
  }
}
