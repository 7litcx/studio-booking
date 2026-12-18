import { NextResponse } from 'next/server'
import QRCode from 'qrcode'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { getBearerToken, verifySession } from '@/lib/serverAuth'
import { generateInvoicePdf, generateArabicInvoicePdf } from '@/lib/pdfGenerator'
import { sanitizeInput } from '@/lib/sanitize'
import { generateZatcaTlvBase64 } from '@/lib/zatcaQr'
import { computeVatBreakdown, DEFAULT_WORKSPACE_SETTINGS } from '@/lib/workspaceSettings'

async function getWorkspaceTaxInfo() {
  try {
    const { data, error } = await supabaseAdmin
      .from('workspace_settings')
      .select('business_name, business_name_ar, vat_enabled, vat_number, vat_rate, vat_mode, cr_number, national_address')
      .eq('id', 'default')
      .single()
    if (!error && data) {
      return {
        business_name: data.business_name || DEFAULT_WORKSPACE_SETTINGS.business_name,
        business_name_ar: data.business_name_ar || DEFAULT_WORKSPACE_SETTINGS.business_name_ar,
        vat_enabled: data.vat_enabled !== false,
        vat_number: data.vat_number || null,
        vat_rate: Number(data.vat_rate ?? 0.15),
        vat_mode: (data.vat_mode === 'exclusive' ? 'exclusive' : 'inclusive') as 'inclusive' | 'exclusive',
        cr_number: data.cr_number || null,
        national_address: data.national_address || null,
      }
    }
  } catch {
    // Fallback cleanly if workspace_settings table hasn't been created yet
  }
  return {
    business_name: DEFAULT_WORKSPACE_SETTINGS.business_name,
    business_name_ar: DEFAULT_WORKSPACE_SETTINGS.business_name_ar,
    vat_enabled: DEFAULT_WORKSPACE_SETTINGS.vat_enabled,
    vat_number: null,
    vat_rate: DEFAULT_WORKSPACE_SETTINGS.vat_rate,
    vat_mode: DEFAULT_WORKSPACE_SETTINGS.vat_mode,
    cr_number: null,
    national_address: null,
  }
}

function calculateDurationHours(startTime?: string, endTime?: string, timeSlots?: string[]): number {
  if (timeSlots && Array.isArray(timeSlots) && timeSlots.length > 0) {
    return timeSlots.length * 0.5
  }
  if (startTime && endTime) {
    const [startH, startM] = startTime.split(':').map(Number)
    const [endH, endM] = endTime.split(':').map(Number)
    if (!isNaN(startH) && !isNaN(endH)) {
      const minutes = (endH * 60 + endM) - (startH * 60 + startM)
      return Math.max(0.5, minutes / 60)
    }
  }
  return 2.0
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id') || ''
    const tokenParam = searchParams.get('token') || ''
    const type = searchParams.get('type') || 'studio' // 'studio', 'equipment', 'service'

    if (!id || !/^[A-Za-z0-9-]{8,100}$/.test(id) || !['studio', 'equipment', 'service'].includes(type)) {
      return NextResponse.json({ error: 'Invalid invoice request.' }, { status: 400 })
    }

    const bearerToken = getBearerToken(req)
    const session = await verifySession(bearerToken)

    let invoiceData: any = null
    let dbFound = false
    let dbInvoiceToken: string | undefined = undefined
    let dbUserId: string | undefined = undefined

    try {
      if (type === 'studio') {
        const { data, error } = await supabaseAdmin
          .from('bookings')
          .select('*')
          .eq('id', id)
          .single()

        if (data && !error) {
          dbFound = true
          dbInvoiceToken = data.invoice_token
          dbUserId = data.user_id

          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'Valued Customer'
          const rawPhone = parts[1]?.trim() || ''

          let studioPrice = 150
          let studioName = data.studio_name || 'Studio Room'

          if (data.studio_id) {
            const { data: stData } = await supabaseAdmin.from('studios').select('name,price').eq('id', data.studio_id).single()
            if (stData) {
              studioName = stData.name || studioName
              studioPrice = Number(stData.price) || 150
            }
          }

          const durationHours = calculateDurationHours(data.start_time, data.end_time, data.time_slots)
          const subtotal = Number(data.total_price) || (studioPrice * durationHours)
          const timeStr = data.start_time && data.end_time 
            ? `${data.start_time} - ${data.end_time}`
            : (data.time_slots && data.time_slots.length > 0 ? `${data.time_slots[0]} - ${data.time_slots[data.time_slots.length - 1]}` : '')

          invoiceData = {
            id: String(data.id).substring(0, 8).toUpperCase(),
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: '',
            timeDetails: timeStr,
            items: [
              {
                desc: `Studio Rental: ${studioName}`,
                qty: `${durationHours} Hour(s)`,
                unitPrice: studioPrice,
                total: subtotal
              }
            ],
            subtotal: subtotal,
            discountPercent: 0,
            totalPrice: Number(data.total_price) || subtotal,
            status: data.status || 'Pending',
            created_at: data.created_at || new Date().toISOString()
          }
        }
      } else if (type === 'service') {
        const { data, error } = await supabaseAdmin
          .from('booking_services')
          .select('*')
          .eq('id', id)
          .single()

        if (data && !error) {
          dbFound = true
          dbInvoiceToken = data.invoice_token
          dbUserId = data.user_id

          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'Valued Customer'
          const rawPhone = parts[1]?.trim() || ''
          const subtotal = Number(data.total_price) || 500

          invoiceData = {
            id: String(data.id).substring(0, 8).toUpperCase(),
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: '',
            timeDetails: data.time_slot || '',
            items: [
              {
                desc: `Service: ${data.service_title || 'Production Service'}`,
                qty: 'Session',
                unitPrice: subtotal,
                total: subtotal
              }
            ],
            subtotal: subtotal,
            discountPercent: 0,
            totalPrice: subtotal,
            status: data.status || 'Pending',
            created_at: data.created_at || new Date().toISOString()
          }
        }
      } else if (type === 'equipment') {
        const { data, error } = await supabaseAdmin
          .from('booking_equipment')
          .select('*')
          .eq('id', id)
          .single()

        if (data && !error) {
          dbFound = true
          dbInvoiceToken = data.invoice_token
          dbUserId = data.user_id

          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'Valued Customer'
          const rawPhone = parts[1]?.trim() || ''
          const equipmentNames = data.equipment_names || ['Gear Item']
          const subtotal = Number(data.total_price) || 300

          invoiceData = {
            id: String(data.id).substring(0, 8).toUpperCase(),
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: data.end_date || '',
            timeDetails: data.start_time && data.end_time ? `${data.start_time} - ${data.end_time}` : '',
            items: equipmentNames.map((name: string) => ({
              desc: `Equipment Rental: ${name}`,
              qty: 'Rental Period',
              unitPrice: Math.round(subtotal / (equipmentNames.length || 1)),
              total: Math.round(subtotal / (equipmentNames.length || 1))
            })),
            subtotal: subtotal,
            discountPercent: 0,
            totalPrice: subtotal,
            status: data.status || 'Pending',
            created_at: data.created_at || new Date().toISOString()
          }
        }
      }
    } catch (err) {
      console.error("Failed to retrieve booking from DB for invoice:", err)
    }

    if (!dbFound) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 })
    }

    // Authorization Check: Must match invoice_token OR be authenticated owner/admin
    const tokenMatches = Boolean(tokenParam && dbInvoiceToken && tokenParam === dbInvoiceToken)
    const isOwner = Boolean(session && (
      (dbUserId && session.userId === dbUserId) ||
      (invoiceData.customerEmail && session.userEmail?.toLowerCase() === invoiceData.customerEmail?.toLowerCase()) ||
      session.isAdmin
    ))

    if (!tokenMatches && !isOwner) {
      return NextResponse.json({ error: 'Access denied. Invalid invoice token or session.' }, { status: 403 })
    }

    // Sanitize output text fields before generating PDF
    invoiceData.customerName = sanitizeInput(invoiceData.customerName)
    invoiceData.customerEmail = sanitizeInput(invoiceData.customerEmail)
    invoiceData.customerPhone = sanitizeInput(invoiceData.customerPhone)

    const wsTax = await getWorkspaceTaxInfo()
    const vatCalc = computeVatBreakdown(invoiceData.totalPrice, wsTax.vat_enabled, wsTax.vat_rate, 'inclusive')
    invoiceData.sellerName = wsTax.business_name
    invoiceData.sellerNameAr = wsTax.business_name_ar
    invoiceData.vatNumber = wsTax.vat_number
    invoiceData.crNumber = wsTax.cr_number
    invoiceData.nationalAddress = wsTax.national_address
    invoiceData.subtotalExVat = vatCalc.subtotalExVat
    invoiceData.vatAmount = vatCalc.vatAmount
    invoiceData.vatRate = wsTax.vat_rate

    try {
      const tlvBase64 = generateZatcaTlvBase64({
        sellerName: wsTax.business_name_ar || wsTax.business_name || 'Lumira',
        vatNumber: wsTax.vat_number || '300000000000003',
        timestamp: invoiceData.created_at || new Date().toISOString(),
        totalWithVat: vatCalc.grandTotal,
        vatAmount: vatCalc.vatAmount,
      })
      invoiceData.qrBuffer = await QRCode.toBuffer(tlvBase64, { width: 140, margin: 1 })
    } catch {
      // Non-fatal if QR encoding fails
    }

    const lang = (searchParams.get('lang') || 'en').toLowerCase()

    if (lang === 'ar') {
      const pdfBuffer = await generateArabicInvoicePdf(invoiceData)
      const filename = `lumira-invoice-ar-${invoiceData.id.toLowerCase()}.pdf`
      return new NextResponse(pdfBuffer as any, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`
        }
      })
    }

    const pdfBuffer = generateInvoicePdf(invoiceData)
    const filename = `lumira-invoice-en-${invoiceData.id.toLowerCase()}.pdf`

    return new NextResponse(pdfBuffer as any, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    })
  } catch (err: any) {
    console.error("GET /api/invoice error:", err)
    return NextResponse.json({ error: err?.message || 'Failed to generate PDF.' }, { status: 500 })
  }
}
