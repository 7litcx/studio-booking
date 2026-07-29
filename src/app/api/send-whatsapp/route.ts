import { NextResponse } from 'next/server'
import { sendBookingConfirmation } from '@/backend/services/whatsappService'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const {
      bookingId,
      type,
      name,
      phone,
      date,
      time,
      total,
      title
    } = body

    if (!phone) {
      return NextResponse.json({ success: false, error: 'Recipient phone number is required.' }, { status: 400 })
    }

    const host = req.headers.get('host') || 'localhost:3000'
    const protocol = req.headers.get('x-forwarded-proto') || 'http'
    const origin = `${protocol}://${host}`

    const invoiceUrl = `${origin}/api/invoice?id=${bookingId || 'BK-' + Date.now()}&type=${type || 'studio'}`

    const result = await sendBookingConfirmation(
      phone,
      name || 'Valued Customer',
      title || 'Lumiere Studio',
      date || new Date().toISOString().split('T')[0],
      invoiceUrl
    )

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: 'WhatsApp notification sent successfully via Meta Cloud API',
        messageId: result.messageId
      })
    } else {
      return NextResponse.json({
        success: false,
        error: result.error || 'Failed to send WhatsApp message via Meta Cloud API'
      }, { status: 500 })
    }
  } catch (error: any) {
    console.error('Error in send-whatsapp API route:', error)
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 })
  }
}
