import PDFDocument from 'pdfkit'
import path from 'path'
import { formatArabicForPdf } from './arabicReshaper.ts'

function getAmiriFontPaths() {
  const regPath = path.join(process.cwd(), 'src', 'lib', 'fonts', 'Amiri-Regular.ttf')
  const boldPath = path.join(process.cwd(), 'src', 'lib', 'fonts', 'Amiri-Bold.ttf')
  return { regPath, boldPath }
}

export function generateArabicInvoicePdf(invoice: {
  id: string
  customerName: string
  customerEmail: string
  customerPhone?: string
  bookingDate: string
  endDate?: string
  timeDetails?: string
  items: Array<{ desc: string; qty: string; unitPrice: number; total: number }>
  subtotal: number
  totalPrice: number
  status: string
  created_at: string
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const { regPath, boldPath } = getAmiriFontPaths()

      // Pass font in options so PDFDocument initializes with Amiri-Regular and NEVER checks Helvetica.afm!
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        font: regPath
      })

      doc.registerFont('Amiri', regPath)
      doc.registerFont('Amiri-Bold', boldPath)

      const chunks: any[] = []
      doc.on('data', (chunk) => chunks.push(chunk))

      const primaryColor = '#781C2E'
      const darkTextColor = '#1C1C1C'
      const softBgColor = '#F9F6EE'
      const borderColour = '#E5E5E5'

      const isConfirmed = invoice.status?.toLowerCase() === 'confirmed'
      const statusLabel = isConfirmed ? 'مؤكد ومقبول' : 'قيد الانتظار والمراجعة'

      // Header Background
      doc.rect(0, 0, 595.28, 120).fill(primaryColor)

      // Header Text (Arabic)
      doc.fillColor('#FFFFFF')
         .font('Amiri-Bold')
         .fontSize(22)
         .text(formatArabicForPdf('استوديوهات لوميير'), 50, 35, { align: 'right' })

      doc.fillColor('#FFFFFF')
         .font('Amiri')
         .fontSize(10)
         .text(formatArabicForPdf('المساحات الإبداعية الفاخرة'), 50, 68, { align: 'right' })

      doc.fillColor('#FFFFFF')
         .font('Amiri-Bold')
         .fontSize(20)
         .text(formatArabicForPdf('تأكيد الحجز'), 50, 45, { align: 'left' })

      // Invoice Details Column
      doc.fillColor(darkTextColor)
         .font('Amiri-Bold')
         .fontSize(11)
         .text(formatArabicForPdf('تفاصيل تأكيد الحجز:'), 300, 145, { align: 'right' })

      doc.font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`رقم الحجز: ${invoice.id}`), 300, 165, { align: 'right' })
         .text(formatArabicForPdf(`تاريخ الإصدار: ${new Date(invoice.created_at).toLocaleDateString('ar-SA')}`), 300, 183, { align: 'right' })
         .text(formatArabicForPdf(`حالة الحجز: ${statusLabel}`), 300, 201, { align: 'right' })

      // Customer Details Column
      doc.font('Amiri-Bold')
         .fontSize(11)
         .text(formatArabicForPdf('معلومات العميل:'), 50, 145, { align: 'right' })

      doc.font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`اسم العميل: ${invoice.customerName || 'عميل كريم'}`), 50, 165, { align: 'right' })
         .text(formatArabicForPdf(`البريد: ${invoice.customerEmail || '-'}`), 50, 183, { align: 'right' })
         .text(formatArabicForPdf(`الجوال: ${invoice.customerPhone || '-'}`), 50, 201, { align: 'right' })

      // Divider Line
      doc.strokeColor(borderColour)
         .lineWidth(1)
         .moveTo(50, 230)
         .lineTo(545, 230)
         .stroke()

      // Booking Schedule Box
      doc.fillColor(primaryColor)
         .font('Amiri-Bold')
         .fontSize(12)
         .text(formatArabicForPdf('تفاصيل جدول الحجز'), 50, 245, { align: 'right' })

      doc.fillColor(darkTextColor)
         .font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`التاريخ: ${invoice.bookingDate}${invoice.endDate ? ' إلى ' + invoice.endDate : ''}${invoice.timeDetails ? ' | الوقت: ' + invoice.timeDetails : ''}`), 50, 265, { align: 'right' })

      // Table Header Box
      const tableTop = 300
      doc.rect(50, tableTop, 495, 24).fill(primaryColor)

      doc.fillColor('#FFFFFF')
         .font('Amiri-Bold')
         .fontSize(9.5)
         .text(formatArabicForPdf('الوصف والخدمات'), 380, tableTop + 6, { align: 'right', width: 150 })
         .text(formatArabicForPdf('الكمية / المدة'), 260, tableTop + 6, { align: 'center', width: 90 })
         .text(formatArabicForPdf('سعر الوحدة'), 160, tableTop + 6, { align: 'right', width: 80 })
         .text(formatArabicForPdf('الإجمالي'), 60, tableTop + 6, { align: 'right', width: 80 })

      let currentY = tableTop + 24
      doc.fillColor(darkTextColor).font('Amiri').fontSize(9)

      invoice.items.forEach((item, index) => {
        if (index % 2 === 1) {
          doc.rect(50, currentY, 495, 24).fill('#FDFDFD')
          doc.fillColor(darkTextColor)
        }

        doc.text(formatArabicForPdf(item.desc), 380, currentY + 6, { align: 'right', width: 150 })
           .text(formatArabicForPdf(item.qty), 260, currentY + 6, { align: 'center', width: 90 })
           .text(formatArabicForPdf(`${item.unitPrice} ر.س`), 160, currentY + 6, { align: 'right', width: 80 })
           .text(formatArabicForPdf(`${item.total} ر.س`), 60, currentY + 6, { align: 'right', width: 80 })

        doc.strokeColor(borderColour)
           .lineWidth(0.5)
           .moveTo(50, currentY + 24)
           .lineTo(545, currentY + 24)
           .stroke()

        currentY += 24
      })

      // Total Box
      const totalY = currentY + 20
      doc.rect(50, totalY - 5, 240, 30).fill(softBgColor)

      doc.fillColor(primaryColor)
         .font('Amiri-Bold')
         .fontSize(11)
         .text(formatArabicForPdf(`المجموع الكلي المدفوع: ${invoice.totalPrice} ر.س`), 60, totalY + 3, { align: 'right', width: 220 })

      // Footer
      const footerTop = 730
      doc.strokeColor(borderColour)
         .lineWidth(0.5)
         .moveTo(50, footerTop)
         .lineTo(545, footerTop)
         .stroke()

      doc.fillColor(primaryColor)
         .font('Amiri-Bold')
         .fontSize(10.5)
         .text(formatArabicForPdf('شكراً لاختياركم استوديوهات لوميير!'), 50, footerTop + 20, { align: 'center', width: 495 })

      doc.end()

      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', (err) => reject(err))
    } catch (err) {
      reject(err)
    }
  })
}

export function generateInvoicePdf(invoice: {
  id: string
  customerName: string
  customerEmail: string
  customerPhone?: string
  bookingDate: string
  endDate?: string
  timeDetails?: string
  items: Array<{ desc: string; qty: string; unitPrice: number; total: number }>
  subtotal: number
  totalPrice: number
  status: string
  created_at: string
}): Buffer {
  const sanitize = (str: string, fallback = 'N/A') => {
    if (!str) return fallback
    const clean = str
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .trim()
    return clean || fallback
  }

  const lines: string[] = []
  
  // PDF Header
  lines.push('%PDF-1.4')
  lines.push('1 0 obj')
  lines.push('<< /Type /Catalog /Pages 2 0 R >>')
  lines.push('endobj')
  
  lines.push('2 0 obj')
  lines.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  lines.push('endobj')

  lines.push('3 0 obj')
  lines.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>')
  lines.push('endobj')

  // Font 1: Helvetica (Regular)
  lines.push('4 0 obj')
  lines.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  lines.push('endobj')

  // Font 2: Helvetica-Bold
  lines.push('5 0 obj')
  lines.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  lines.push('endobj')

  // Page Content Stream
  const stream: string[] = []
  
  // Header background rectangle (Burgundy: 0.47, 0.11, 0.18)
  stream.push('0.47 0.11 0.18 rg')
  stream.push('0 722 595 120 re f')

  // Header Title Text (White)
  stream.push('1 1 1 rg')
  stream.push('BT')
  stream.push('/F2 22 Tf')
  stream.push('50 780 Td')
  stream.push('(LUMIERE STUDIOS) Tj')
  stream.push('ET')

  stream.push('BT')
  stream.push('/F1 9 Tf')
  stream.push('50 762 Td')
  stream.push('(PREMIUM CREATIVE SPACES) Tj')
  stream.push('ET')

  stream.push('BT')
  stream.push('/F2 18 Tf')
  stream.push('360 780 Td')
  stream.push('(BOOKING CONFIRMATION) Tj')
  stream.push('ET')

  // Dark text color for body
  stream.push('0.1 0.1 0.1 rg')

  // Invoice Details Column 1
  stream.push('BT /F2 10 Tf 50 670 Td (Booking Details:) Tj ET')
  stream.push(`BT /F1 9 Tf 50 652 Td (Booking ID: ${sanitize(invoice.id)}) Tj ET`)
  stream.push(`BT /F1 9 Tf 50 636 Td (Issue Date: ${sanitize(new Date(invoice.created_at).toLocaleDateString())}) Tj ET`)
  stream.push(`BT /F1 9 Tf 50 620 Td (Status: ${sanitize(invoice.status)}) Tj ET`)

  // Billed To Column 2
  stream.push('BT /F2 10 Tf 320 670 Td (Billed To:) Tj ET')
  stream.push(`BT /F1 9 Tf 320 652 Td (Name: ${sanitize(invoice.customerName, 'Valued Client')}) Tj ET`)
  stream.push(`BT /F1 9 Tf 320 636 Td (Email: ${sanitize(invoice.customerEmail)}) Tj ET`)
  if (invoice.customerPhone) {
    stream.push(`BT /F1 9 Tf 320 620 Td (Phone: ${sanitize(invoice.customerPhone)}) Tj ET`)
  }

  // Divider Line
  stream.push('0.8 0.8 0.8 RG 1 w')
  stream.push('50 595 m 545 595 l S')

  // Schedule
  stream.push('0.47 0.11 0.18 rg')
  stream.push('BT /F2 12 Tf 50 570 Td (Booking Schedule) Tj ET')

  stream.push('0.1 0.1 0.1 rg')
  const dateStr = `Date(s): ${sanitize(invoice.bookingDate)}${invoice.endDate ? ' to ' + sanitize(invoice.endDate) : ''}`
  stream.push(`BT /F1 9 Tf 50 550 Td (${dateStr}) Tj ET`)
  if (invoice.timeDetails) {
    stream.push(`BT /F1 9 Tf 50 535 Td (Time Slot: ${sanitize(invoice.timeDetails)}) Tj ET`)
  }

  // Table Header Box
  stream.push('0.47 0.11 0.18 rg')
  stream.push('50 490 495 24 re f')

  // Table Header Text
  stream.push('1 1 1 rg')
  stream.push('BT /F2 9 Tf 60 498 Td (Description) Tj ET')
  stream.push('BT /F2 9 Tf 300 498 Td (Qty/Duration) Tj ET')
  stream.push('BT /F2 9 Tf 400 498 Td (Unit Price) Tj ET')
  stream.push('BT /F2 9 Tf 480 498 Td (Total) Tj ET')

  // Table Items
  let y = 466
  invoice.items.forEach((item) => {
    stream.push('0.1 0.1 0.1 rg')
    stream.push(`BT /F1 9 Tf 60 ${y} Td (${sanitize(item.desc)}) Tj ET`)
    stream.push(`BT /F1 9 Tf 300 ${y} Td (${sanitize(item.qty)}) Tj ET`)
    stream.push(`BT /F1 9 Tf 400 ${y} Td (${item.unitPrice} SAR) Tj ET`)
    stream.push(`BT /F1 9 Tf 480 ${y} Td (${item.total} SAR) Tj ET`)

    stream.push('0.85 0.85 0.85 RG 0.5 w')
    stream.push(`50 ${y - 6} m 545 ${y - 6} l S`)
    y -= 24
  })

  // Summary Totals
  const totalY = y - 20
  stream.push('0.96 0.95 0.93 rg')
  stream.push(`340 ${totalY - 10} 205 30 re f`)

  stream.push('0.47 0.11 0.18 rg')
  stream.push(`BT /F2 11 Tf 350 ${totalY} Td (TOTAL PAID:) Tj ET`)
  stream.push(`BT /F2 11 Tf 470 ${totalY} Td (${invoice.totalPrice} SAR) Tj ET`)

  // Footer
  stream.push('0.8 0.8 0.8 RG 0.5 w')
  stream.push('50 80 m 545 80 l S')

  stream.push('0.5 0.5 0.5 rg')
  stream.push('BT /F1 8 Tf 120 60 Td (Payments are processed securely online by Lumiere Studios.) Tj ET')
  stream.push('0.47 0.11 0.18 rg')
  stream.push('BT /F2 10 Tf 165 40 Td (Thank you for choosing Lumiere Studios!) Tj ET')

  const contentStream = stream.join('\n')
  
  lines.push('6 0 obj')
  lines.push(`<< /Length ${Buffer.byteLength(contentStream)} >>`)
  lines.push('stream')
  lines.push(contentStream)
  lines.push('endstream')
  lines.push('endobj')

  const body = lines.join('\n') + '\n'
  const xrefPositions: number[] = [0]
  
  const lineArray = body.split('\n')
  let offset = 0
  for (let i = 0; i < lineArray.length - 1; i++) {
    const line = lineArray[i]
    if (line.match(/^\d+ 0 obj/)) {
      const objNum = parseInt(line.split(' ')[0], 10)
      xrefPositions[objNum] = offset
    }
    offset += Buffer.byteLength(line, 'utf-8') + 1
  }

  const xrefStart = offset
  let xref = `xref\n0 ${xrefPositions.length}\n`
  xref += '0000000000 65535 f \n'
  for (let i = 1; i < xrefPositions.length; i++) {
    const posStr = String(xrefPositions[i]).padStart(10, '0')
    xref += `${posStr} 00000 n \n`
  }

  xref += `trailer\n<< /Size ${xrefPositions.length} /Root 1 0 R >>\n`
  xref += `startxref\n${xrefStart}\n%%EOF`

  return Buffer.from(body + xref, 'utf-8')
}
