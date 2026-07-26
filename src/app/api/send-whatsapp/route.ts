import { NextResponse } from 'next/server'
import { formatPhoneNumberForWhatsApp } from '../../../lib/whatsapp'

export async function POST(req: Request) {
  try {
    const body = await req.json()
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
      lang = 'ar'
    } = body

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID

    if (!accessToken || !phoneId) {
      console.warn("Meta WhatsApp Cloud API credentials are not configured in environment variables.")
      return NextResponse.json({ 
        success: false, 
        error: "WhatsApp API credentials are missing on the server. Please check WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID." 
      }, { status: 500 })
    }

    if (!phone) {
      return NextResponse.json({ success: false, error: "Recipient phone number is required." }, { status: 400 })
    }

    // 1. Format phone number to clean digits
    const formattedPhone = formatPhoneNumberForWhatsApp(phone)

    console.log("DEBUG WHATSAPP SEND:", {
      originalPhone: phone,
      formattedPhoneForMeta: formattedPhone,
      recipientId: bookingId
    })

    // 2. Build the PDF Invoice URL dynamically using current host
    const host = req.headers.get('host') || 'localhost:3000'
    const protocol = req.headers.get('x-forwarded-proto') || 'http'
    const origin = `${protocol}://${host}`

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

    // 3. Compose text message
    let textMessage = ''
    if (lang === 'ar') {
      const bookingTypeAr = type === 'studio' ? 'حجز استوديو' : 'حجز معدات'
      textMessage = `مرحباً *${name}*،\n\n` +
        `شكراً لتعاملك مع *لوميير استوديوز*. تم تأكيد حجزك بنجاح! 🎉\n\n` +
        `*تفاصيل الحجز:*\n` +
        `- *نوع الحجز:* ${bookingTypeAr} (${title})\n` +
        `- *رقم الحجز:* #${bookingId}\n` +
        `- *التاريخ:* ${date}${endDate ? ` إلى ${endDate}` : ''}\n` +
        `${time ? `- *الوقت:* ${time}\n` : ''}` +
        `- *المجموع النهائي:* ${total} ر.س\n\n` +
        `تم إرفاق فاتورة PDF الرسمية الخاصة بحجزك أدناه. نتطلع لاستقبالك قريباً! ✨`
    } else {
      const bookingTypeEn = type === 'studio' ? 'Studio Booking' : 'Equipment Rental'
      textMessage = `Hello *${name}*,\n\n` +
        `Thank you for choosing *Lumiere Studios*. Your booking has been successfully confirmed! 🎉\n\n` +
        `*Booking Details:*\n` +
        `- *Type:* ${bookingTypeEn} (${title})\n` +
        `- *Booking ID:* #${bookingId}\n` +
        `- *Date:* ${date}${endDate ? ` to ${endDate}` : ''}\n` +
        `${time ? `- *Time:* ${time}\n` : ''}` +
        `- *Total Price:* ${total} SAR\n\n` +
        `We have attached your official PDF invoice below. We look forward to welcoming you! ✨`
    }

    const metaApiUrl = `https://graph.facebook.com/v19.0/${phoneId}/messages`

    // 4. Send the text notification message
    const textSendResponse = await fetch(metaApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: textMessage
        }
      })
    })

    const textResult = await textSendResponse.json()

    if (!textSendResponse.ok) {
      console.error("Meta API error sending text message:", textResult)
      return NextResponse.json({ 
        success: false, 
        error: "Failed to send text message via WhatsApp Cloud API.", 
        details: textResult 
      }, { status: textSendResponse.status })
    }

    // 5. Send the PDF document invoice message
    const docSendResponse = await fetch(metaApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'document',
        document: {
          link: invoiceUrl,
          filename: `invoice-${bookingId}.pdf`,
          caption: lang === 'ar' ? 'فاتورة لوميير استوديوز الرسمية' : 'Official Lumiere Studios Invoice'
        }
      })
    })

    const docResult = await docSendResponse.json()

    if (!docSendResponse.ok) {
      console.error("Meta API error sending document message:", docResult)
      return NextResponse.json({ 
        success: false, 
        error: "Text message sent, but failed to send PDF document via WhatsApp Cloud API.", 
        details: docResult 
      }, { status: docSendResponse.status })
    }

    return NextResponse.json({ 
      success: true, 
      message: "WhatsApp notification and PDF invoice sent successfully.",
      textMessageId: textResult.messages?.[0]?.id,
      docMessageId: docResult.messages?.[0]?.id
    })

  } catch (error: any) {
    console.error("Error in send-whatsapp API route:", error)
    return NextResponse.json({ success: false, error: error.message || "Internal server error" }, { status: 500 })
  }
}
