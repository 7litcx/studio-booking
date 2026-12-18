import PDFDocument from 'pdfkit'
import path from 'path'
import { formatArabicForPdf } from './arabicReshaper.ts'

function getAmiriFontPaths() {
  const regPath = path.join(process.cwd(), 'src', 'lib', 'fonts', 'Amiri-Regular.ttf')
  const boldPath = path.join(process.cwd(), 'src', 'lib', 'fonts', 'Amiri-Bold.ttf')
  return { regPath, boldPath }
}

export interface InvoicePdfPayload {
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
  sellerName?: string
  sellerNameAr?: string
  vatNumber?: string | null
  crNumber?: string | null
  nationalAddress?: string | null
  subtotalExVat?: number
  vatAmount?: number
  vatRate?: number
  paymentMethod?: string
  qrBuffer?: Buffer
}

export function generateArabicInvoicePdf(invoice: InvoicePdfPayload): Promise<Buffer> {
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

      const chunks: Buffer[] = []
      doc.on('data', (chunk) => chunks.push(chunk))

      const primaryColor = '#781C2E'
      const darkTextColor = '#1C1C1C'
      const softBgColor = '#F9F6EE'
      const borderColour = '#E5E5E5'

      const sellerTitle = invoice.sellerNameAr || 'لوميرا'
      const isConfirmed = invoice.status?.toLowerCase() === 'confirmed'
      const statusLabel = isConfirmed
        ? 'مؤكد ومدفوع'
        : invoice.status?.toLowerCase() === 'cancelled'
        ? 'ملغي / مسترد'
        : 'قيد الانتظار'

      const vatEnabled = Number(invoice.vatAmount ?? 0) > 0 || Boolean(invoice.vatNumber)
      const subEx = invoice.subtotalExVat ?? invoice.totalPrice
      const vatAmt = invoice.vatAmount ?? 0
      const vatPct = Math.round((invoice.vatRate ?? 0.15) * 100)

      // Header Background
      doc.rect(0, 0, 595.28, 120).fill(primaryColor)

      // Header Text (Arabic)
      doc.fillColor('#FFFFFF')
         .font('Amiri-Bold')
         .fontSize(22)
         .text(formatArabicForPdf(sellerTitle), 50, 32, { align: 'right' })

      doc.fillColor('#FFFFFF')
         .font('Amiri')
         .fontSize(10)
         .text(formatArabicForPdf('نظام حجز وإدارة الاستوديوهات — لوميرا'), 50, 66, { align: 'right' })

      doc.fillColor('#FFFFFF')
         .font('Amiri-Bold')
         .fontSize(18)
         .text(formatArabicForPdf(vatEnabled ? 'فاتورة ضريبية مبسطة' : 'إيصال تأكيد الحجز'), 50, 44, { align: 'left' })

      // Invoice Details Column
      doc.fillColor(darkTextColor)
         .font('Amiri-Bold')
         .fontSize(11)
         .text(formatArabicForPdf('تفاصيل الفاتورة:'), 300, 140, { align: 'right' })

      doc.font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`رقم الفاتورة: ${invoice.id}`), 300, 160, { align: 'right' })
         .text(formatArabicForPdf(`تاريخ الإصدار: ${new Date(invoice.created_at).toLocaleDateString('ar-SA')}`), 300, 178, { align: 'right' })
         .text(formatArabicForPdf(`حالة الحجز: ${statusLabel}`), 300, 196, { align: 'right' })

      if (invoice.vatNumber) {
        doc.text(formatArabicForPdf(`الرقم الضريبي: ${invoice.vatNumber}`), 300, 214, { align: 'right' })
      }

      // Customer Details Column
      doc.font('Amiri-Bold')
         .fontSize(11)
         .text(formatArabicForPdf('معلومات العميل:'), 50, 140, { align: 'right' })

      doc.font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`اسم العميل: ${invoice.customerName || 'عميل كريم'}`), 50, 160, { align: 'right' })
         .text(formatArabicForPdf(`البريد: ${invoice.customerEmail || '-'}`), 50, 178, { align: 'right' })
         .text(formatArabicForPdf(`الجوال: ${invoice.customerPhone || '-'}`), 50, 196, { align: 'right' })

      // Divider Line
      doc.strokeColor(borderColour)
         .lineWidth(1)
         .moveTo(50, 240)
         .lineTo(545, 240)
         .stroke()

      // Booking Schedule Box
      doc.fillColor(primaryColor)
         .font('Amiri-Bold')
         .fontSize(12)
         .text(formatArabicForPdf('تفاصيل جدول الحجز'), 50, 252, { align: 'right' })

      doc.fillColor(darkTextColor)
         .font('Amiri')
         .fontSize(9.5)
         .text(formatArabicForPdf(`التاريخ: ${invoice.bookingDate}${invoice.endDate ? ' إلى ' + invoice.endDate : ''}${invoice.timeDetails ? ' | الوقت: ' + invoice.timeDetails : ''}`), 50, 272, { align: 'right' })

      // Table Header Box
      const tableTop = 305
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

      // Totals + ZATCA QR Box
      const totalY = currentY + 22
      if (vatEnabled) {
        doc.rect(50, totalY - 5, 260, 74).fill(softBgColor)
        doc.fillColor(darkTextColor).font('Amiri').fontSize(9.5)
           .text(formatArabicForPdf(`المجموع قبل الضريبة: ${subEx.toFixed(2)} ر.س`), 60, totalY + 4, { align: 'right', width: 240 })
           .text(formatArabicForPdf(`ضريبة القيمة المضافة (${vatPct}%): ${vatAmt.toFixed(2)} ر.س`), 60, totalY + 22, { align: 'right', width: 240 })
        doc.fillColor(primaryColor).font('Amiri-Bold').fontSize(11)
           .text(formatArabicForPdf(`الإجمالي شامل الضريبة: ${invoice.totalPrice} ر.س`), 60, totalY + 44, { align: 'right', width: 240 })
      } else {
        doc.rect(50, totalY - 5, 240, 32).fill(softBgColor)
        doc.fillColor(primaryColor)
           .font('Amiri-Bold')
           .fontSize(11)
           .text(formatArabicForPdf(`المجموع الكلي المدفوع: ${invoice.totalPrice} ر.س`), 60, totalY + 3, { align: 'right', width: 220 })
      }

      if (invoice.qrBuffer) {
        try {
          doc.image(invoice.qrBuffer, 445, totalY - 5, { width: 95, height: 95 })
        } catch {
          // Ignore malformed QR image buffer
        }
      }

      // Footer
      const footerTop = 735
      doc.strokeColor(borderColour)
         .lineWidth(0.5)
         .moveTo(50, footerTop)
         .lineTo(545, footerTop)
         .stroke()

      doc.fillColor(primaryColor)
         .font('Amiri-Bold')
         .fontSize(10.5)
         .text(formatArabicForPdf(`شكراً لاختياركم ${sellerTitle} • مدعوم من منصة لوميرا`), 50, footerTop + 20, { align: 'center', width: 495 })

      doc.end()

      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', (err) => reject(err))
    } catch (err) {
      reject(err)
    }
  })
}

export function generateInvoicePdf(invoice: InvoicePdfPayload): Buffer {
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

  const sellerName = sanitize(invoice.sellerName || 'Lumira', 'Lumira')
  const vatEnabled = Number(invoice.vatAmount ?? 0) > 0 || Boolean(invoice.vatNumber)
  const subEx = invoice.subtotalExVat ?? invoice.totalPrice
  const vatAmt = invoice.vatAmount ?? 0
  const vatPct = Math.round((invoice.vatRate ?? 0.15) * 100)

  const lines: string[] = []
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

  lines.push('4 0 obj')
  lines.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  lines.push('endobj')

  lines.push('5 0 obj')
  lines.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>')
  lines.push('endobj')

  const stream: string[] = []
  stream.push('0.47 0.11 0.18 rg')
  stream.push('0 722 595 120 re f')

  stream.push('1 1 1 rg')
  stream.push('BT')
  stream.push('/F2 22 Tf')
  stream.push('50 780 Td')
  stream.push(`(${sellerName.toUpperCase()}) Tj`)
  stream.push('ET')

  stream.push('BT')
  stream.push('/F1 9 Tf')
  stream.push('50 762 Td')
  stream.push('(STUDIO MANAGEMENT & BOOKING PLATFORM) Tj')
  stream.push('ET')

  stream.push('BT')
  stream.push('/F2 17 Tf')
  stream.push('350 780 Td')
  stream.push(`(${vatEnabled ? 'SIMPLIFIED TAX INVOICE' : 'BOOKING RECEIPT'}) Tj`)
  stream.push('ET')

  stream.push('0.1 0.1 0.1 rg')
  stream.push('BT /F2 10 Tf 50 670 Td (Invoice Details:) Tj ET')
  stream.push(`BT /F1 9 Tf 50 652 Td (Invoice ID: ${sanitize(invoice.id)}) Tj ET`)
  stream.push(`BT /F1 9 Tf 50 636 Td (Issue Date: ${sanitize(new Date(invoice.created_at).toLocaleDateString())}) Tj ET`)
  stream.push(`BT /F1 9 Tf 50 620 Td (Status: ${sanitize(invoice.status)}) Tj ET`)
  if (invoice.vatNumber) {
    stream.push(`BT /F1 9 Tf 50 604 Td (VAT Reg No: ${sanitize(invoice.vatNumber)}) Tj ET`)
  }

  stream.push('BT /F2 10 Tf 320 670 Td (Billed To:) Tj ET')
  stream.push(`BT /F1 9 Tf 320 652 Td (Name: ${sanitize(invoice.customerName, 'Valued Client')}) Tj ET`)
  stream.push(`BT /F1 9 Tf 320 636 Td (Email: ${sanitize(invoice.customerEmail)}) Tj ET`)
  if (invoice.customerPhone) {
    stream.push(`BT /F1 9 Tf 320 620 Td (Phone: ${sanitize(invoice.customerPhone)}) Tj ET`)
  }

  stream.push('0.8 0.8 0.8 RG 1 w')
  stream.push('50 588 m 545 588 l S')

  stream.push('0.47 0.11 0.18 rg')
  stream.push('BT /F2 12 Tf 50 565 Td (Booking Schedule) Tj ET')

  stream.push('0.1 0.1 0.1 rg')
  const dateStr = `Date(s): ${sanitize(invoice.bookingDate)}${invoice.endDate ? ' to ' + sanitize(invoice.endDate) : ''}`
  stream.push(`BT /F1 9 Tf 50 545 Td (${dateStr}) Tj ET`)
  if (invoice.timeDetails) {
    stream.push(`BT /F1 9 Tf 50 530 Td (Time Slot: ${sanitize(invoice.timeDetails)}) Tj ET`)
  }

  stream.push('0.47 0.11 0.18 rg')
  stream.push('50 485 495 24 re f')

  stream.push('1 1 1 rg')
  stream.push('BT /F2 9 Tf 60 493 Td (Description) Tj ET')
  stream.push('BT /F2 9 Tf 300 493 Td (Qty/Duration) Tj ET')
  stream.push('BT /F2 9 Tf 400 493 Td (Unit Price) Tj ET')
  stream.push('BT /F2 9 Tf 480 493 Td (Total) Tj ET')

  let y = 461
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

  const totalY = y - 24
  stream.push('0.96 0.95 0.93 rg')
  stream.push(`320 ${totalY - 36} 225 60 re f`)

  stream.push('0.1 0.1 0.1 rg')
  stream.push(`BT /F1 9 Tf 330 ${totalY + 8} Td (Subtotal Excl. VAT:) Tj ET`)
  stream.push(`BT /F1 9 Tf 470 ${totalY + 8} Td (${subEx.toFixed(2)} SAR) Tj ET`)
  stream.push(`BT /F1 9 Tf 330 ${totalY - 8} Td (VAT (${vatPct}%):) Tj ET`)
  stream.push(`BT /F1 9 Tf 470 ${totalY - 8} Td (${vatAmt.toFixed(2)} SAR) Tj ET`)
  stream.push('0.47 0.11 0.18 rg')
  stream.push(`BT /F2 10.5 Tf 330 ${totalY - 26} Td (TOTAL INCL. VAT:) Tj ET`)
  stream.push(`BT /F2 10.5 Tf 470 ${totalY - 26} Td (${invoice.totalPrice} SAR) Tj ET`)

  stream.push('0.8 0.8 0.8 RG 0.5 w')
  stream.push('50 80 m 545 80 l S')

  stream.push('0.5 0.5 0.5 rg')
  stream.push('BT /F1 8 Tf 135 60 Td (Processed securely via Stream Pay on Lumira.) Tj ET')
  stream.push('0.47 0.11 0.18 rg')
  stream.push(`BT /F2 10 Tf 165 40 Td (Thank you for booking with ${sellerName}!) Tj ET`)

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
