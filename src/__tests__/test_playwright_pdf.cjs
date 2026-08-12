const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const sampleArabicHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>فاتورة ضريبية - استوديوهات لوميير</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      background-color: #ffffff;
      color: #0f172a;
      margin: 0;
      padding: 40px;
    }
    .invoice-card {
      max-width: 800px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px;
      border: 1px solid #e2e8f0;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #781C2E 0%, #4A0E1A 100%);
      color: #ffffff;
      padding: 36px 40px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .header h1 {
      margin: 0;
      font-size: 26px;
      font-weight: 800;
    }
    .header p {
      margin: 4px 0 0 0;
      font-size: 13px;
      opacity: 0.85;
    }
    .invoice-tag {
      background: rgba(255, 255, 255, 0.15);
      padding: 8px 20px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      font-size: 18px;
      font-weight: 800;
    }
    .body-content { padding: 40px; }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-bottom: 32px;
    }
    .info-section h3 {
      font-size: 13px;
      color: #64748b;
      margin: 0 0 10px 0;
    }
    .info-section p {
      margin: 6px 0;
      font-size: 14px;
      color: #334155;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      background-color: #d1fae5;
      color: #047857;
    }
    .schedule-banner {
      background-color: #fffafb;
      border-right: 4px solid #781C2E;
      padding: 16px 20px;
      border-radius: 12px;
      margin-bottom: 32px;
    }
    .schedule-banner h4 {
      margin: 0 0 6px 0;
      font-size: 14px;
      color: #781C2E;
    }
    .schedule-banner p {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
    }
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 32px;
    }
    .table th {
      background-color: #781C2E;
      color: #ffffff;
      text-align: right;
      padding: 14px 18px;
      font-size: 13px;
    }
    .table td {
      padding: 16px 18px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 14px;
    }
    .totals-area {
      display: flex;
      justify-content: flex-end;
    }
    .totals-card {
      width: 300px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 20px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 10px;
      font-size: 13px;
      color: #64748b;
    }
    .totals-row.grand {
      font-size: 16px;
      font-weight: 800;
      color: #781C2E;
      border-top: 2px dashed #cbd5e1;
      padding-top: 12px;
      margin-bottom: 0;
    }
    .footer {
      text-align: center;
      padding: 24px;
      border-top: 1px solid #f1f5f9;
      font-size: 12px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="header">
      <div>
        <h1>استوديوهات لوميير</h1>
        <p>LUMIÈRE STUDIOS • المساحات الإبداعية الفاخرة</p>
      </div>
      <div class="invoice-tag">
        فاتورة ضريبية
      </div>
    </div>

    <div class="body-content">
      <div class="info-grid">
        <div class="info-section">
          <h3>تفاصيل الفاتورة</h3>
          <p><strong>رقم الفاتورة:</strong> 648CB54E</p>
          <p><strong>تاريخ الإصدار:</strong> 2026/08/01</p>
          <p><strong>حالة الحجز:</strong> <span class="status-badge">مؤكد ومقبول</span></p>
        </div>

        <div class="info-section">
          <h3>معلومات العميل</h3>
          <p><strong>اسم العميل:</strong> محمد أحمد</p>
          <p><strong>البريد الإلكتروني:</strong> mo@gmail.com</p>
          <p><strong>رقم الجوال:</strong> +966 50 000 0000</p>
        </div>
      </div>

      <div class="schedule-banner">
        <h4>تفاصيل جدول الحجز</h4>
        <p>التاريخ: 2026-08-01 | الوقت: 08:00 - 08:30 (ساعة)</p>
      </div>

      <table class="table">
        <thead>
          <tr>
            <th>الوصف والخدمات</th>
            <th>المدة / الكمية</th>
            <th>سعر الوحدة</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>حجز استوديو: غرفة المخمل</strong></td>
            <td>ساعة واحدة</td>
            <td>150 ر.س</td>
            <td><strong>150 ر.س</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="totals-area">
        <div class="totals-card">
          <div class="totals-row">
            <span>المجموع الفرعي:</span>
            <span>150 ر.س</span>
          </div>
          <div class="totals-row grand">
            <span>المجموع الكلي المدفوع:</span>
            <span>150 ر.س</span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer">
      شكراً لاختياركم استوديوهات لوميير • جميع الحقوق محفوظة © 2026
    </div>
  </div>
</body>
</html>`

async function generateArabicPdfWithPlaywright() {
  console.log('Launching Playwright Chromium browser...')
  const browser = await chromium.launch()
  const page = await browser.newPage()

  await page.setContent(sampleArabicHtml, { waitUntil: 'networkidle' })

  const pdfBuffer = await page.pdf({
    format: 'A4',
    printBackground: true,
    margin: { top: '20px', bottom: '20px', left: '20px', right: '20px' }
  })

  await browser.close()

  const outputPath = path.join(__dirname, 'perfect_arabic_invoice.pdf')
  fs.writeFileSync(outputPath, pdfBuffer)
  console.log(`Playwright Arabic PDF created successfully! Buffer size: ${pdfBuffer.length} bytes`)
  console.log(`File saved to: ${outputPath}`)
}

generateArabicPdfWithPlaywright().catch(err => {
  console.error("Playwright PDF generation error:", err)
})
