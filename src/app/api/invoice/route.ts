import { NextResponse } from 'next/server'
import PDFDocument from 'pdfkit'
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient'

// Helper to sanitize text for PDFKit standard fonts (Helvetica) to prevent rendering errors
function sanitizeText(str: string, fallback = 'N/A'): string {
  if (!str) return fallback
  // Strip non-ASCII characters to prevent PDFKit glyph errors
  const clean = str.replace(/[^\x00-\x7F]/g, '').trim()
  if (!clean) {
    // If it was fully non-ASCII (e.g., Arabic), try to extract numbers (like phone)
    const numbers = str.replace(/[^0-9]/g, '')
    if (numbers) return numbers
    return fallback
  }
  // Replace multiple spaces with a single space
  return clean.replace(/\s+/g, ' ')
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id') || ''
  const type = searchParams.get('type') || 'studio' // 'studio' or 'equipment'

  // Query parameters fallbacks if database is not available or item is in localStorage
  const qName = searchParams.get('name') || ''
  const qEmail = searchParams.get('email') || ''
  const qPhone = searchParams.get('phone') || ''
  const qDate = searchParams.get('date') || ''
  const qEndDate = searchParams.get('endDate') || ''
  const qTime = searchParams.get('time') || ''
  const qTotal = searchParams.get('total') || ''
  const qTitle = searchParams.get('title') || ''
  const qDuration = searchParams.get('duration') || '1'
  const qDiscount = searchParams.get('discount') || '0'

  let invoiceData = {
    id: id || `BK-${Math.floor(1000 + Math.random() * 9000)}`,
    customerName: 'Valued Customer',
    customerEmail: 'customer@example.com',
    customerPhone: '',
    bookingDate: new Date().toISOString().split('T')[0],
    endDate: '',
    timeDetails: '',
    items: [] as Array<{ desc: string; qty: string; unitPrice: number; total: number }>,
    subtotal: 0,
    discountPercent: 0,
    totalPrice: 0,
    status: 'Confirmed',
    created_at: new Date().toISOString()
  }

  let dbFound = false

  // 1. Try to load from Supabase if configured and ID looks valid
  if (isSupabaseConfigured && supabase && id && !id.startsWith('BK-') && !id.startsWith('EQB-')) {
    try {
      if (type === 'studio') {
        const { data, error } = await supabase
          .from('bookings')
          .select(`
            id,
            booking_date,
            time_slots,
            customer_name,
            customer_email,
            total_price,
            status,
            created_at,
            studios (name, price)
          `)
          .eq('id', id)
          .single()

        if (data && !error) {
          dbFound = true
          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'Valued Customer'
          const rawPhone = parts[1]?.trim() || ''

          const studioPrice = Number((data.studios as any)?.price || 150)
          const durationHours = (data.time_slots || []).length * 0.5
          const subtotal = studioPrice * durationHours

          invoiceData = {
            id: String(data.id).substring(0, 8).toUpperCase(),
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: '',
            timeDetails: data.time_slots && data.time_slots.length > 0
              ? `${data.time_slots[0]} - ${data.time_slots[data.time_slots.length - 1]}`
              : '',
            items: [
              {
                desc: `Studio Rental: ${(data.studios as any)?.name || 'Studio Space'}`,
                qty: `${durationHours} Hour(s)`,
                unitPrice: studioPrice,
                total: subtotal
              }
            ],
            subtotal: subtotal,
            discountPercent: subtotal > 0 ? Math.round(((subtotal - Number(data.total_price)) / subtotal) * 100) : 0,
            totalPrice: Number(data.total_price),
            status: data.status || 'Confirmed',
            created_at: data.created_at || new Date().toISOString()
          }
        }
      } else {
        // Equipment booking
        const { data, error } = await supabase
          .from('booking_equipment')
          .select('*')
          .eq('id', id)
          .single()

        if (data && !error) {
          dbFound = true
          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'Valued Customer'
          const rawPhone = parts[1]?.trim() || ''

          const equipmentNames = data.equipment_names || []
          const equipmentIds = data.equipment_ids || []
          const subtotal = Number(data.total_price) // If no explicit breakdown, subtotal is total

          invoiceData = {
            id: `EQ-${String(data.id).substring(0, 8).toUpperCase()}`,
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: data.end_date || '',
            timeDetails: data.start_time && data.end_time ? `${data.start_time} - ${data.end_time}` : '',
            items: equipmentNames.map((name: string, index: number) => ({
              desc: `Equipment Rental: ${name}`,
              qty: 'Rental Period',
              unitPrice: subtotal / (equipmentNames.length || 1), // simplified unit price
              total: subtotal / (equipmentNames.length || 1)
            })),
            subtotal: subtotal,
            discountPercent: 0,
            totalPrice: subtotal,
            status: data.status || 'Confirmed',
            created_at: data.created_at || new Date().toISOString()
          }
        }
      }
    } catch (err) {
      console.error("Failed to retrieve booking from DB for invoice:", err)
    }
  }

  // 2. If not found in DB, use the URL query parameter fallbacks (works offline/local storage)
  if (!dbFound) {
    const rawName = qName.split('|')[0]?.trim() || 'Valued Customer'
    const rawPhone = qPhone || qName.split('|')[1]?.trim() || ''
    const totalPriceVal = Number(qTotal) || 150
    const durationHours = parseFloat(qDuration) || 1
    const discountVal = Number(qDiscount) || 0

    if (type === 'studio') {
      const studioPrice = totalPriceVal / (1 - discountVal / 100) / durationHours || 150
      const subtotal = Math.round(studioPrice * durationHours)

      invoiceData = {
        id: id || `BK-${Math.floor(1000 + Math.random() * 9000)}`,
        customerName: rawName,
        customerEmail: qEmail || 'customer@example.com',
        customerPhone: rawPhone,
        bookingDate: qDate || new Date().toISOString().split('T')[0],
        endDate: '',
        timeDetails: qTime || '',
        items: [
          {
            desc: `Studio Rental: ${qTitle || 'Studio Space'}`,
            qty: `${durationHours} Hour(s)`,
            unitPrice: Math.round(studioPrice),
            total: subtotal
          }
        ],
        subtotal: subtotal,
        discountPercent: discountVal,
        totalPrice: totalPriceVal,
        status: 'Confirmed',
        created_at: new Date().toISOString()
      }
    } else {
      // Equipment
      const equipmentNames = qTitle ? qTitle.split(',') : ['Premium Equipment Gear']
      const subtotal = totalPriceVal / (1 - discountVal / 100) || totalPriceVal

      invoiceData = {
        id: id || `EQ-${Math.floor(1000 + Math.random() * 9000)}`,
        customerName: rawName,
        customerEmail: qEmail || 'customer@example.com',
        customerPhone: rawPhone,
        bookingDate: qDate || new Date().toISOString().split('T')[0],
        endDate: qEndDate || '',
        timeDetails: qTime || '',
        items: equipmentNames.map((name) => ({
          desc: `Equipment Rental: ${name.trim()}`,
          qty: `${durationHours} Day(s)`,
          unitPrice: Math.round(subtotal / equipmentNames.length / durationHours),
          total: Math.round(subtotal / equipmentNames.length)
        })),
        subtotal: Math.round(subtotal),
        discountPercent: discountVal,
        totalPrice: totalPriceVal,
        status: 'Confirmed',
        created_at: new Date().toISOString()
      }
    }
  }

  // Create a PDF document
  const doc = new PDFDocument({ size: 'A4', margin: 50 })

  // Stream to Buffer
  const chunks: any[] = []
  doc.on('data', (chunk) => chunks.push(chunk))

  // --- PDF Styling & Branding ---
  const primaryColor = '#781C2E' // Burgundy
  const darkTextColor = '#1C1C1C'
  const lightGrey = '#7F7F7F'
  const borderColour = '#E5E5E5'
  const softBgColor = '#F9F6EE' // Ivory tint

  // Header Background bar
  doc.rect(0, 0, 595.28, 120).fill(softBgColor)

  // Brand Name (Burgundy, cinematic)
  doc.fillColor(primaryColor)
     .font('Helvetica-Bold')
     .fontSize(22)
     .text('LUMIERE STUDIOS', 50, 45, { characterSpacing: 1.5 })

  doc.fillColor(darkTextColor)
     .font('Helvetica')
     .fontSize(9)
     .text('PREMIUM CREATIVE SPACES', 50, 72, { characterSpacing: 1 })

  // Invoice Title Right
  doc.fillColor(primaryColor)
     .font('Helvetica-Bold')
     .fontSize(24)
     .text('INVOICE', 400, 45, { align: 'right' })

  // Invoice Details Under Header
  doc.fillColor(darkTextColor)
     .font('Helvetica-Bold')
     .fontSize(10)
     .text('Invoice Details:', 50, 150)

  doc.font('Helvetica')
     .fontSize(9)
     .text(`Invoice ID: ${sanitizeText(invoiceData.id)}`, 50, 170)
     .text(`Issue Date: ${new Date(invoiceData.created_at).toLocaleDateString()}`, 50, 185)
     .text(`Status: ${sanitizeText(invoiceData.status)}`, 50, 200)

  // Customer Details Right
  doc.font('Helvetica-Bold')
     .fontSize(10)
     .text('Billed To:', 320, 150)

  doc.font('Helvetica')
     .fontSize(9)
     .text(`Name: ${sanitizeText(invoiceData.customerName)}`, 320, 170)
     .text(`Email: ${sanitizeText(invoiceData.customerEmail)}`, 320, 185)
     .text(`Phone: ${sanitizeText(invoiceData.customerPhone || 'N/A')}`, 320, 200)

  // Divider Line
  doc.strokeColor(borderColour)
     .lineWidth(1)
     .moveTo(50, 230)
     .lineTo(545, 230)
     .stroke()

  // Booking Details Section
  doc.fillColor(primaryColor)
     .font('Helvetica-Bold')
     .fontSize(12)
     .text('Booking Schedule', 50, 250)

  doc.fillColor(darkTextColor)
     .font('Helvetica')
     .fontSize(9)
     .text(`Date(s): ${sanitizeText(invoiceData.bookingDate)}${invoiceData.endDate ? ' to ' + sanitizeText(invoiceData.endDate) : ''}`, 50, 270)
     
  if (invoiceData.timeDetails) {
    doc.text(`Time slots: ${sanitizeText(invoiceData.timeDetails)}`, 50, 285)
  }

  // Items Table Header
  const tableTop = 320
  doc.rect(50, tableTop, 495, 24).fill(primaryColor)

  doc.fillColor('#FFFFFF')
     .font('Helvetica-Bold')
     .fontSize(9)
     .text('Description', 60, tableTop + 8)
     .text('Duration/Qty', 280, tableTop + 8, { width: 90, align: 'center' })
     .text('Unit Price', 380, tableTop + 8, { width: 70, align: 'right' })
     .text('Total', 460, tableTop + 8, { width: 75, align: 'right' })

  // Table Items Rows
  let currentY = tableTop + 24
  doc.fillColor(darkTextColor).font('Helvetica').fontSize(9)

  invoiceData.items.forEach((item, index) => {
    // Draw row background for zebra striping
    if (index % 2 === 1) {
      doc.rect(50, currentY, 495, 24).fill('#FDFDFD')
      doc.fillColor(darkTextColor)
    }

    doc.text(sanitizeText(item.desc), 60, currentY + 8)
       .text(sanitizeText(item.qty), 280, currentY + 8, { width: 90, align: 'center' })
       .text(`${item.unitPrice} SAR`, 380, currentY + 8, { width: 70, align: 'right' })
       .text(`${item.total} SAR`, 460, currentY + 8, { width: 75, align: 'right' })

    // Border bottom
    doc.strokeColor(borderColour)
       .lineWidth(0.5)
       .moveTo(50, currentY + 24)
       .lineTo(545, currentY + 24)
       .stroke()

    currentY += 24
  })

  // Summary Totals
  const summaryTop = currentY + 30
  
  doc.fillColor(lightGrey)
     .font('Helvetica')
     .fontSize(9)
     .text('Subtotal:', 350, summaryTop)
     .text(`${invoiceData.subtotal} SAR`, 460, summaryTop, { width: 75, align: 'right' })

  let discountY = summaryTop
  if (invoiceData.discountPercent > 0) {
    discountY = summaryTop + 15
    const discountAmount = Math.round(invoiceData.subtotal * (invoiceData.discountPercent / 100))
    doc.fillColor('#22C55E') // Green for discount
       .text(`Discount (${invoiceData.discountPercent}%):`, 350, discountY)
       .text(`-${discountAmount} SAR`, 460, discountY, { width: 75, align: 'right' })
  }

  const grandTotalY = discountY + 20
  // Total outline
  doc.rect(340, grandTotalY - 5, 205, 24).fill(softBgColor)

  doc.fillColor(primaryColor)
     .font('Helvetica-Bold')
     .fontSize(10)
     .text('GRAND TOTAL (PAID):', 350, grandTotalY + 3)
     .text(`${invoiceData.totalPrice} SAR`, 460, grandTotalY + 3, { width: 75, align: 'right' })

  // Footer / Terms
  const footerTop = 720
  doc.strokeColor(borderColour)
     .lineWidth(0.5)
     .moveTo(50, footerTop)
     .lineTo(545, footerTop)
     .stroke()

  doc.fillColor(lightGrey)
     .font('Helvetica')
     .fontSize(8)
     .text('Payments are processed securely online. Bookings can be modified or cancelled up to 24 hours prior to slot time.', 50, footerTop + 15, { align: 'center', width: 495 })
     .fillColor(primaryColor)
     .font('Helvetica-Bold')
     .fontSize(10)
     .text('Thank you for choosing Lumiere Studios!', 50, footerTop + 35, { align: 'center', width: 495 })

  // End document
  doc.end()

  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => {
      resolve(Buffer.concat(chunks))
    })
    doc.on('error', (err) => {
      reject(err)
    })
  })

  const filename = `lumiere-invoice-${invoiceData.id.toLowerCase()}.pdf`

  return new NextResponse(pdfBuffer as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`
    }
  })
}
