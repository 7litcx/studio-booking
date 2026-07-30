/**
 * WhatsApp Messaging Service for Meta WhatsApp Cloud API integration
 * Endpoint: https://graph.facebook.com/v20.0/{PHONE_NUMBER_ID}/messages
 */

export interface SendBookingConfirmationParams {
  phoneNumber: string
  customerName: string
  studioName: string
  bookingDate: string
  paymentPils: string // URL or document reference for the payment pils / invoice PDF
}

/**
 * Formats phone numbers into E.164 numerical format without '+' symbol for WhatsApp API
 */
export function formatPhoneNumber(phone: string): string {
  if (!phone) return ''
  let cleaned = phone.replace(/\D/g, '')

  if (cleaned.startsWith('00')) {
    cleaned = cleaned.substring(2)
  }

  // Saudi Arabia local format conversion (05XXXXXXXX -> 9665XXXXXXXX)
  if (cleaned.startsWith('05') && cleaned.length === 10) {
    cleaned = '966' + cleaned.substring(1)
  }
  // Yemen local format conversion (07XXXXXXXX -> 9677XXXXXXXX)
  else if (cleaned.startsWith('07') && cleaned.length === 10) {
    cleaned = '967' + cleaned.substring(1)
  }
  // Short 9-digit local numbers without leading country code
  else if (cleaned.length === 9 && !cleaned.startsWith('966') && !cleaned.startsWith('967')) {
    cleaned = cleaned.startsWith('7') ? '967' + cleaned : '966' + cleaned
  }

  return cleaned
}

/**
 * Sends a WhatsApp booking confirmation message with full details & PDF invoice via Meta WhatsApp Cloud API
 */
export async function sendBookingConfirmation(
  phoneNumber: string,
  customerName: string,
  studioName: string,
  bookingDate: string,
  paymentPils: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || ''
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '1239948102538277'
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v20.0'
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME || 'booking_confirmation'

  if (!accessToken || !phoneNumberId) {
    console.warn('[WhatsApp Cloud API] Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID in environment variables.')
    return { success: false, error: 'WhatsApp Cloud API credentials not configured.' }
  }

  const formattedPhone = formatPhoneNumber(phoneNumber)
  if (!formattedPhone || formattedPhone.length < 8) {
    console.error(`[WhatsApp Cloud API] Invalid phone number provided: "${phoneNumber}"`)
    return { success: false, error: `Invalid phone number: ${phoneNumber}` }
  }

  const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`

  const sendRequest = async (payload: any) => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      })
      clearTimeout(timeoutId)
      const data = await response.json()
      return { ok: response.ok, status: response.status, data }
    } catch (err: any) {
      clearTimeout(timeoutId)
      return { ok: false, status: err.name === 'AbortError' ? 408 : 500, data: { error: err.message } }
    }
  }

  try {
    console.log(`[WhatsApp Cloud API] Dispatching booking notification to ${formattedPhone}...`)
    
    // 1. Attempt custom template (e.g. booking_confirmation) across supported language codes
    const targetLangs = Array.from(new Set([
      process.env.WHATSAPP_TEMPLATE_LANG || 'en_US',
      'en',
      'ar',
      'ar_SA'
    ]))

    let result: any = null
    let templateSuccess = false

    for (const langCode of targetLangs) {
      const customTemplatePayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: langCode },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: customerName || 'Valued Customer' },
                { type: 'text', text: studioName || 'Studio' },
                { type: 'text', text: bookingDate || new Date().toISOString().split('T')[0] },
                { type: 'text', text: paymentPils || 'N/A' }
              ]
            }
          ]
        }
      }

      result = await sendRequest(customTemplatePayload)
      if (result.ok) {
        templateSuccess = true
        console.log(`[WhatsApp Cloud API] Successfully sent template '${templateName}' with language code '${langCode}'`)
        break
      }
    }

    // 2. If custom template is not registered or fails, send Sandbox template 'hello_world' to open session window
    if (!templateSuccess) {
      console.warn(`[WhatsApp Cloud API] Template '${templateName}' not accepted by Meta. Opening session via 'hello_world'...`)
      result = await sendRequest({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'template',
        template: {
          name: 'hello_world',
          language: { code: 'en_US' }
        }
      })
    }

    // 3. Send detailed text message with booking summary & invoice link
    const detailedTextMessage = `مرحباً *${customerName}* 👋\n\n` +
      `شكراً لحجزك مع *لوميير استوديوز*! 🎉\n\n` +
      `*تفاصيل الحجز:*\n` +
      `👤 *الاسم:* ${customerName}\n` +
      `🎬 *المكان / الخدمة:* ${studioName}\n` +
      `📅 *التاريخ:* ${bookingDate}\n\n` +
      `📄 *رابط تحميل فاتورة PDF الرسمية:*\n` +
      `${paymentPils}\n\n` +
      `نتطلع لاستقبالك قريباً! ✨`

    const textPayload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: formattedPhone,
      type: 'text',
      text: {
        preview_url: true,
        body: detailedTextMessage
      }
    }

    // Send the detailed booking info text message
    const detailedResult = await sendRequest(textPayload)
    if (detailedResult.ok) {
      console.log(`[WhatsApp Cloud API] Detailed text message sent successfully. ID: ${detailedResult.data?.messages?.[0]?.id}`)
    } else {
      console.warn(`[WhatsApp Cloud API] Detailed text message info:`, detailedResult.data)
    }

    // 4. Send PDF document invoice message attachment (if public URL)
    if (paymentPils && paymentPils.startsWith('http')) {
      const documentPayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'document',
        document: {
          link: paymentPils,
          filename: `invoice-${customerName.replace(/\s+/g, '_')}.pdf`,
          caption: `فاتورة PDF الرسمية - لوميير استوديوز`
        }
      }
      const docResult = await sendRequest(documentPayload)
      if (docResult.ok) {
        console.log(`[WhatsApp Cloud API] PDF Document sent successfully. ID: ${docResult.data?.messages?.[0]?.id}`)
      }
    }

    if (result.ok || detailedResult?.ok) {
      const messageId = result.data?.messages?.[0]?.id || detailedResult.data?.messages?.[0]?.id
      return { success: true, messageId }
    } else {
      return {
        success: false,
        error: result.data?.error?.message || `HTTP ${result.status} WhatsApp error`
      }
    }
  } catch (error: any) {
    console.error('[WhatsApp Cloud API] Unexpected error:', error.message || error)
    return { success: false, error: error.message || 'Unexpected WhatsApp error' }
  }
}
