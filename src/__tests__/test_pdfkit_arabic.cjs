const PDFDocument = require('pdfkit')
const fs = require('fs')
const path = require('path')

// Arabic character shaping mapping table
const arabicMap = {
  0x0621: [0xfe80, 0xfe80, 0xfe80, 0xfe80],
  0x0622: [0xfe81, 0xfe82, 0xfe82, 0xfe81],
  0x0623: [0xfe83, 0xfe84, 0xfe84, 0xfe83],
  0x0624: [0xfe85, 0xfe86, 0xfe86, 0xfe85],
  0x0625: [0xfe87, 0xfe88, 0xfe88, 0xfe87],
  0x0626: [0xfe89, 0xfe8a, 0xfe8c, 0xfe8b],
  0x0627: [0xfe8d, 0xfe8e, 0xfe8e, 0xfe8d],
  0x0628: [0xfe8f, 0xfe90, 0xfe92, 0xfe91],
  0x0629: [0xfe93, 0xfe94, 0xfe94, 0xfe93],
  0x062a: [0xfe95, 0xfe96, 0xfe98, 0xfe97],
  0x062b: [0xfe99, 0xfe9a, 0xfe9c, 0xfe9b],
  0x062c: [0xfe9d, 0xfe9e, 0xfea0, 0xfe9f],
  0x062d: [0xfea1, 0xfea2, 0xfea4, 0xfea3],
  0x062e: [0xfea5, 0xfea6, 0xfea8, 0xfea7],
  0x062f: [0xfea9, 0xfeaa, 0xfeaa, 0xfea9],
  0x0630: [0xfeab, 0xfeac, 0xfeac, 0xfeab],
  0x0631: [0xfead, 0xfeae, 0xfeae, 0xfead],
  0x0632: [0xfeaf, 0xfeb0, 0xfeb0, 0xfeaf],
  0x0633: [0xfeb1, 0xfeb2, 0xfeb4, 0xfeb3],
  0x0634: [0xfeb5, 0xfeb6, 0xfeb8, 0xfeb7],
  0x0635: [0xfeb9, 0xfeba, 0xfebc, 0xfebb],
  0x0636: [0xfebd, 0xfebe, 0xfec0, 0xfebf],
  0x0637: [0xfec1, 0xfec2, 0xfec4, 0xfec3],
  0x0638: [0xfec5, 0xfec6, 0xfec8, 0xfec7],
  0x0639: [0xfec9, 0xfeca, 0xfecc, 0xfecb],
  0x063a: [0xfecd, 0xfece, 0xfed0, 0xfecf],
  0x0641: [0xfed1, 0xfed2, 0xfed4, 0xfed3],
  0x0642: [0xfed5, 0xfed6, 0xfed8, 0xfed7],
  0x0643: [0xfed9, 0xfeda, 0xfedc, 0xfedb],
  0x0644: [0xfedd, 0xfede, 0xfee0, 0xfedf],
  0x0645: [0xfee1, 0xfee2, 0xfee4, 0xfee3],
  0x0646: [0xfee5, 0xfee6, 0xfee8, 0xfee7],
  0x0647: [0xfee9, 0xfeea, 0xfeec, 0xfeeb],
  0x0648: [0xfeed, 0xfeee, 0xfeee, 0xfeed],
  0x0649: [0xfeef, 0xfef0, 0xfef2, 0xfef1],
  0x064a: [0xfef3, 0xfef4, 0xfef6, 0xfef5]
}

const nonConnecting = new Set([
  0x0621, 0x0622, 0x0623, 0x0624, 0x0625, 0x0627, 0x0629, 0x062f, 0x0630, 0x0631, 0x0632, 0x0648, 0x0649
])

function reshapeArabic(text) {
  if (!text) return ''
  const codes = []
  for (let i = 0; i < text.length; i++) {
    codes.push(text.charCodeAt(i))
  }

  const result = []
  for (let i = 0; i < codes.length; i++) {
    const curr = codes[i]
    if (!(curr in arabicMap)) {
      result.push(curr)
      continue
    }

    const prev = i > 0 ? codes[i - 1] : 0
    const next = i < codes.length - 1 ? codes[i + 1] : 0

    const prevConnects = (prev in arabicMap) && !nonConnecting.has(prev)
    const nextConnects = next in arabicMap

    const map = arabicMap[curr]
    if (prevConnects && nextConnects && !nonConnecting.has(curr)) {
      result.push(map[2])
    } else if (prevConnects) {
      result.push(map[1])
    } else if (nextConnects && !nonConnecting.has(curr)) {
      result.push(map[3])
    } else {
      result.push(map[0])
    }
  }

  // Handle Lam-Alef
  const finalChars = []
  for (let i = 0; i < result.length; i++) {
    const c = result[i]
    if ((c === 0xfedf || c === 0xfee0) && i < result.length - 1) {
      const n = result[i + 1]
      if (n === 0xfe8d || n === 0xfe8e) {
        finalChars.push(String.fromCharCode(0xfefb))
        i++
        continue
      }
    }
    finalChars.push(String.fromCharCode(c))
  }

  return finalChars.reverse().join('')
}

async function testPdfKitArabic() {
  const fontPathReg = path.join(__dirname, '..', 'lib', 'fonts', 'Amiri-Regular.ttf')
  const fontPathBold = path.join(__dirname, '..', 'lib', 'fonts', 'Amiri-Bold.ttf')

  console.log("Loading font paths:", fontPathReg, fontPathBold)

  // Pass font directly in PDFDocument constructor options so it never loads Helvetica.afm!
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
    console.log("PDFkit Arabic generation SUCCESS! Buffer size:", pdfBuffer.length, "bytes")
    fs.writeFileSync(path.join(__dirname, 'test_arabic_output.pdf'), pdfBuffer)
    console.log("Saved test_arabic_output.pdf to disk successfully!")
  })

  // Render Arabic Text
  doc.rect(0, 0, 595.28, 120).fill('#781C2E')

  doc.fillColor('#FFFFFF')
     .font('Amiri-Bold')
     .fontSize(24)
     .text(reshapeArabic('استوديوهات لوميير'), 50, 40, { align: 'right' })

  doc.fillColor('#FFFFFF')
     .font('Amiri')
     .fontSize(12)
     .text(reshapeArabic('فاتورة ضريبية رسمية'), 50, 75, { align: 'right' })

  doc.fillColor('#1C1C1C')
     .font('Amiri-Bold')
     .fontSize(14)
     .text(reshapeArabic('تفاصيل الحجز والخدمات:'), 50, 160, { align: 'right' })

  doc.font('Amiri')
     .fontSize(12)
     .text(reshapeArabic('رقم الفاتورة: 648CB54E'), 50, 190, { align: 'right' })
     .text(reshapeArabic('حالة الحجز: مؤكد ومقبول'), 50, 210, { align: 'right' })
     .text(reshapeArabic('المبلغ الكلي المدفوع: 150 ر.س'), 50, 230, { align: 'right' })

  doc.end()
}

testPdfKitArabic().catch(err => {
  console.error("PDFkit test failed:", err)
})
