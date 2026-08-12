const PDFDocument = require('pdfkit')
const fs = require('fs')
const path = require('path')

async function testFontkit() {
  const fontPathReg = path.join(__dirname, '..', 'lib', 'fonts', 'Amiri-Regular.ttf')
  const fontPathBold = path.join(__dirname, '..', 'lib', 'fonts', 'Amiri-Bold.ttf')

  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    font: fontPathReg
  })

  doc.registerFont('Amiri', fontPathReg)
  doc.registerFont('Amiri-Bold', fontPathBold)

  const chunks = []
  doc.on('data', chunk => chunks.push(chunk))

  doc.on('end', () => {
    const pdfBuffer = Buffer.concat(chunks)
    fs.writeFileSync(path.join(__dirname, 'fontkit_output.pdf'), pdfBuffer)
    console.log("Fontkit test completed. File saved as fontkit_output.pdf")
  })

  doc.rect(0, 0, 595.28, 120).fill('#781C2E')

  doc.fillColor('#FFFFFF')
     .font('Amiri-Bold')
     .fontSize(24)
     .text('استوديوهات لوميير', 50, 40, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })

  doc.fillColor('#FFFFFF')
     .font('Amiri')
     .fontSize(12)
     .text('فاتورة ضريبية رسمية', 50, 75, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })

  doc.fillColor('#1C1C1C')
     .font('Amiri-Bold')
     .fontSize(14)
     .text('تفاصيل الحجز والخدمات:', 50, 160, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })

  doc.font('Amiri')
     .fontSize(12)
     .text('رقم الفاتورة: 648CB54E', 50, 190, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })
     .text('حالة الحجز: مؤكد ومقبول', 50, 210, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })
     .text('المبلغ الكلي المدفوع: 150 ر.س', 50, 230, { align: 'right', features: ['init', 'medi', 'fina', 'isol', 'rtlm'] })

  doc.end()
}

testFontkit().catch(err => console.error(err))
