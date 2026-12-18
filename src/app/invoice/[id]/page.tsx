"use client"

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import QRCode from 'qrcode'
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient'
import { getAuthHeaders } from '../../../lib/availability'
import { fetchWorkspaceSettings, computeVatBreakdown, DEFAULT_WORKSPACE_SETTINGS, type WorkspaceSettings } from '../../../lib/workspaceSettings'
import { generateZatcaTlvBase64 } from '../../../lib/zatcaQr'
import { Printer, ArrowRight, ShieldCheck } from 'lucide-react'
import Link from 'next/link'

export default function InvoicePage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const id = (params?.id as string) || searchParams.get('id') || ''
  const type = searchParams.get('type') || 'studio'

  const [loading, setLoading] = useState(true)
  const [invoice, setInvoice] = useState<any>(null)
  const [workspace, setWorkspace] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE_SETTINGS)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadInvoiceData() {
      if (!id) {
        setError('رقم الفاتورة غير صحيح')
        setLoading(false)
        return
      }

      try {
        const ws = await fetchWorkspaceSettings()
        setWorkspace(ws)

        let tableName = 'bookings'
        if (type === 'service') tableName = 'booking_services'
        if (type === 'equipment') tableName = 'booking_equipment'

        let data: any = null
        if (isSupabaseConfigured && supabase) {
          const { data: dbData } = await supabase.from(tableName).select('*').eq('id', id).single()
          data = dbData
        }

        if (!data) {
          const headers = await getAuthHeaders()
          if (headers.Authorization) {
            const res = await fetch('/api/bookings/me', { headers })
            if (res.ok) {
              const userBookings = await res.json()
              const list = type === 'service' ? userBookings.service : (type === 'equipment' ? userBookings.equipment : userBookings.studio)
              data = list.find((item: any) => String(item.id) === String(id))
            }
          }
        }

        if (data) {
          const parts = (data.customer_name || '').split('|')
          const rawName = parts[0]?.trim() || 'عميل كريم'
          const rawPhone = parts[1]?.trim() || ''

          const items: Array<{ desc: string; qty: string; unitPrice: number; total: number }> = []

          if (type === 'studio') {
            const title = data.studio_name_ar || data.studio_name || 'حجز غرفة استوديو'
            items.push({
              desc: `حجز استوديو: ${title}`,
              qty: data.time_slots ? `${data.time_slots.length * 0.5} ساعة` : 'جلسة حجز',
              unitPrice: Number(data.total_price) || 0,
              total: Number(data.total_price) || 0
            })
          } else if (type === 'service') {
            const title = data.service_title_ar || data.service_title || 'خدمة إنتاج'
            items.push({
              desc: `حجز خدمة: ${title}`,
              qty: 'جلسة كاملة',
              unitPrice: Number(data.total_price) || 0,
              total: Number(data.total_price) || 0
            })
          } else if (type === 'equipment') {
            const eqNames = data.equipment_names_ar || data.equipment_names || ['معدات تصوير']
            const subtotal = Number(data.total_price) || 0
            eqNames.forEach((name: string) => {
              items.push({
                desc: `تأجير معدة: ${name}`,
                qty: 'فترة التأجير',
                unitPrice: Math.round(subtotal / (eqNames.length || 1)),
                total: Math.round(subtotal / (eqNames.length || 1))
              })
            })
          }

          const totalPrice = Number(data.total_price) || 0
          const vatCalc = computeVatBreakdown(totalPrice, ws.vat_enabled, ws.vat_rate ?? 0.15, 'inclusive')

          const invObj = {
            id: String(data.id).substring(0, 8).toUpperCase(),
            rawId: data.id,
            customerName: rawName,
            customerEmail: data.customer_email || '',
            customerPhone: rawPhone,
            bookingDate: data.booking_date || '',
            endDate: data.end_date || '',
            timeDetails: data.time_slot || (data.start_time && data.end_time ? `${data.start_time} - ${data.end_time}` : ''),
            paymentMethod: data.payment_method || '',
            items,
            totalPrice,
            subtotalExVat: vatCalc.subtotalExVat,
            vatAmount: vatCalc.vatAmount,
            status: data.status || 'Pending',
            created_at: data.created_at || new Date().toISOString()
          }

          setInvoice(invObj)

          try {
            const tlv = generateZatcaTlvBase64({
              sellerName: ws.business_name_ar || ws.business_name || 'Lumira',
              vatNumber: ws.vat_number || '300000000000003',
              timestamp: invObj.created_at,
              totalWithVat: invObj.totalPrice,
              vatAmount: vatCalc.vatAmount,
            })
            const qrUrl = await QRCode.toDataURL(tlv, { width: 160, margin: 1 })
            setQrDataUrl(qrUrl)
          } catch {
            // Non-fatal
          }
        } else {
          setError('لم يتم العثور على الفاتورة المطلوبة')
        }
      } catch (err: any) {
        console.error("Error loading invoice:", err)
        setError('حدث خطأ أثناء تحميل الفاتورة')
      } finally {
        setLoading(false)
      }
    }

    loadInvoiceData()
  }, [id, type])

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center font-sans">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold">جاري تحضير الفاتورة الضريبية...</p>
        </div>
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-slate-800 border border-slate-700 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <h2 className="text-xl font-bold text-rose-400">عذراً، تعذر فتح الفاتورة</h2>
          <p className="text-sm text-slate-400">{error || 'الفاتورة غير موجودة'}</p>
          <Link href="/dashboard" className="inline-block bg-primary text-white font-bold text-xs px-6 py-3 rounded-full hover:bg-primary-velvet transition-all">
            العودة للوحة التحكم
          </Link>
        </div>
      </div>
    )
  }

  const isConfirmed = invoice.status?.toLowerCase() === 'confirmed' || invoice.status?.toLowerCase() === 'completed'
  const isCancelled = invoice.status?.toLowerCase() === 'cancelled'
  const sellerNameAr = workspace.business_name_ar || 'لوميرا'
  const sellerNameEn = (workspace.business_name || 'LUMIRA').toUpperCase()
  const vatRatePct = Math.round((workspace.vat_rate ?? 0.15) * 100)

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-4 sm:p-8 font-sans print:p-0 print:bg-white" dir="rtl">
      <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center print:hidden">
        <Link 
          href="/dashboard"
          className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 font-bold text-xs bg-white border border-slate-200 px-4 py-2.5 rounded-full shadow-sm transition-all"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للوحة التحكم</span>
        </Link>

        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-[#781C2E] to-[#4A0E1A] text-white font-bold text-sm px-6 py-2.5 rounded-full shadow-lg shadow-rose-900/20 hover:opacity-95 transition-all cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>طباعة الفاتورة / حفظ كـ PDF</span>
        </button>
      </div>

      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-3xl shadow-xl overflow-hidden print:shadow-none print:border-none print:rounded-none">
        
        {/* Invoice Header */}
        <div className="bg-gradient-to-r from-[#781C2E] to-[#4A0E1A] text-white p-8 sm:p-10 flex flex-wrap justify-between items-center gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-extrabold tracking-wide">{sellerNameAr}</h1>
            <p className="text-xs text-rose-200 font-medium">{sellerNameEn} • نظام الحجز وإدارة الاستوديوهات</p>
            {workspace.vat_number && (
              <p className="text-xs text-rose-100 font-mono">الرقم الضريبي: {workspace.vat_number}</p>
            )}
            {workspace.cr_number && (
              <p className="text-xs text-rose-100 font-mono">السجل التجاري: {workspace.cr_number}</p>
            )}
          </div>
          <div className="bg-white/10 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-white/20 text-center">
            <span className="text-xs font-bold text-rose-200 block uppercase tracking-wider">نوع المستند</span>
            <span className="text-xl font-extrabold text-white">
              {workspace.vat_enabled ? 'فاتورة ضريبية مبسطة' : 'إيصال حجز إلكتروني'}
            </span>
          </div>
        </div>

        <div className="p-8 sm:p-10 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 border-b border-slate-100 pb-8">
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">تفاصيل الفاتورة</h3>
              <div className="space-y-1 text-sm font-semibold text-slate-700">
                <p><span className="text-slate-400">رقم الفاتورة:</span> <span className="font-mono text-slate-900 font-bold">{invoice.id}</span></p>
                <p><span className="text-slate-400">تاريخ الإصدار:</span> {new Date(invoice.created_at).toLocaleDateString('ar-SA')}</p>
                <p className="flex items-center gap-2 pt-1">
                  <span className="text-slate-400">حالة الحجز:</span>
                  <span className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                    isConfirmed
                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      : isCancelled
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-amber-100 text-amber-700 border border-amber-200'
                  }`}>
                    {isConfirmed ? 'مؤكد ومدفوع' : isCancelled ? 'ملغي / مسترد' : 'قيد الانتظار'}
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">معلومات العميل</h3>
              <div className="space-y-1 text-sm font-semibold text-slate-700">
                <p><span className="text-slate-400">اسم العميل:</span> {invoice.customerName || 'عميل كريم'}</p>
                <p><span className="text-slate-400">البريد الإلكتروني:</span> {invoice.customerEmail || '-'}</p>
                <p><span className="text-slate-400">رقم الجوال:</span> <span dir="ltr">{invoice.customerPhone || '-'}</span></p>
                <p className="flex items-center gap-1.5 text-xs text-emerald-700 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>بوابة الدفع: {invoice.paymentMethod ? invoice.paymentMethod.toUpperCase() : 'Stream Pay'}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="bg-rose-50/60 border-r-4 border-[#781C2E] p-4 rounded-xl space-y-1">
            <h4 className="text-xs font-bold text-[#781C2E] uppercase tracking-wider">تفاصيل موعد الحجز والجلسة</h4>
            <p className="text-sm font-semibold text-slate-800">
              تاريخ الحجز: <span className="font-bold text-[#781C2E]">{invoice.bookingDate}</span>
              {invoice.endDate ? ` إلى ${invoice.endDate}` : ''}
              {invoice.timeDetails ? ` (${invoice.timeDetails})` : ''}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#781C2E] text-white text-xs font-bold uppercase">
                  <th className="p-3.5 rounded-r-xl">الوصف والخدمات المحجوزة</th>
                  <th className="p-3.5 text-center">المدة / الكمية</th>
                  <th className="p-3.5 text-left">سعر الوحدة</th>
                  <th className="p-3.5 text-left rounded-l-xl">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-slate-100">
                {invoice.items.map((item: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-4 font-bold text-slate-800">{item.desc}</td>
                    <td className="p-4 text-center font-semibold text-slate-600">{item.qty}</td>
                    <td className="p-4 text-left font-semibold text-slate-600">{item.unitPrice} ر.س</td>
                    <td className="p-4 text-left font-bold text-[#781C2E]">{item.total} ر.س</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Scannable ZATCA QR */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-4">
            <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
              {qrDataUrl && (
                <img src={qrDataUrl} alt="ZATCA TLV QR Code" className="w-28 h-28 rounded-lg bg-white p-1 border border-slate-200" />
              )}
              <div className="text-xs space-y-1 text-slate-600">
                <p className="font-bold text-slate-800">رمز الفوترة الإلكترونية (ZATCA QR)</p>
                <p>متوافق مع هيئة الزكاة والضريبة والجمارك</p>
                {workspace.national_address && <p className="text-[11px] text-slate-400">{workspace.national_address}</p>}
              </div>
            </div>

            <div className="w-full sm:w-80 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
              {workspace.vat_enabled ? (
                <>
                  <div className="flex justify-between text-xs text-slate-500 font-semibold">
                    <span>المجموع قبل الضريبة:</span>
                    <span>{invoice.subtotalExVat.toFixed(2)} ر.س</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 font-semibold">
                    <span>ضريبة القيمة المضافة ({vatRatePct}%):</span>
                    <span>{invoice.vatAmount.toFixed(2)} ر.س</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-xs text-slate-500 font-semibold">
                  <span>المجموع الفرعي:</span>
                  <span>{invoice.totalPrice} ر.س</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-3 flex justify-between items-center text-sm font-extrabold text-[#781C2E]">
                <span>الإجمالي شامل الضريبة:</span>
                <span className="text-lg">{invoice.totalPrice} ر.س</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border-t border-slate-100 p-6 text-center text-xs text-slate-400 font-semibold">
          شكراً لاختياركم {sellerNameAr} • نظام مدفوعات وفوترة عبر Stream Pay ومنصة لوميرا © {new Date().getFullYear()}
        </div>
      </div>
    </div>
  )
}
