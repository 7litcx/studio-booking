'use client'

import { useState } from 'react'
import { X, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getAuthHeaders, type Studio } from '@/lib/availability'

interface ManualBookingModalProps {
  open: boolean
  studios: Studio[]
  language: string
  onClose: () => void
  onCreated: () => void
}

export default function ManualBookingModal({
  open,
  studios,
  language,
  onClose,
  onCreated,
}: ManualBookingModalProps) {
  const isAr = language === 'ar'
  const [studioId, setStudioId] = useState(studios[0]?.id || '1')
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().split('T')[0])
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('12:00')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [totalPrice, setTotalPrice] = useState('300')
  const [paymentMethod, setPaymentMethod] = useState<'mada' | 'apple_pay' | 'card'>('mada')
  const [submitting, setSubmitting] = useState(false)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customerName.trim()) {
      toast.error(isAr ? 'يرجى إدخال اسم العميل.' : 'Customer name is required.')
      return
    }
    setSubmitting(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/admin/bookings', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          kind: 'studio',
          studio_id: studioId || studios[0]?.id || '1',
          booking_date: bookingDate,
          start_time: startTime,
          end_time: endTime,
          customer_name: customerName,
          customer_phone: customerPhone || undefined,
          customer_email: customerEmail || undefined,
          total_price: Math.max(0, Number(totalPrice) || 0),
          status: 'Confirmed',
          payment_method: paymentMethod,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || (isAr ? 'تعذر تسجيل الحجز اليدوي.' : 'Could not create manual booking.'))
        return
      }
      toast.success(isAr ? 'تم تسجيل الحجز اليدوي بنجاح!' : 'Manual booking recorded!')
      setCustomerName('')
      setCustomerPhone('')
      setCustomerEmail('')
      onCreated()
      onClose()
    } catch {
      toast.error(isAr ? 'خطأ في الاتصال.' : 'Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-background border border-border p-6 md:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h3 className="text-xl font-cinematic font-bold text-foreground">
            {isAr ? 'تسجيل حجز يدوي (هاتف / واتساب)' : 'New Manual Booking (Phone / WhatsApp)'}
          </h3>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-foreground/5 text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'الاستوديو' : 'Studio'}</label>
            <select
              value={studioId}
              onChange={(e) => setStudioId(e.target.value)}
              className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2.5 text-foreground"
            >
              {studios.map((s) => (
                <option key={s.id} value={s.id} className="bg-background">
                  {isAr ? (s.nameAr || s.name) : s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'التاريخ' : 'Date'}</label>
              <input type="date" required value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'من' : 'Start'}</label>
              <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'إلى' : 'End'}</label>
              <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'اسم العميل *' : 'Customer Name *'}</label>
              <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'رقم الجوال' : 'Phone'}</label>
              <input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+966 5X XXX XXXX" dir="ltr" className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
              <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="client@example.com" dir="ltr" className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'المبلغ (ر.س)' : 'Amount (SAR)'}</label>
              <input type="number" min="0" required value={totalPrice} onChange={(e) => setTotalPrice(e.target.value)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'وسيلة الدفع' : 'Payment'}</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as any)} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2 text-foreground">
                <option value="mada" className="bg-background">{isAr ? 'مدى' : 'Mada'}</option>
                <option value="apple_pay" className="bg-background">Apple Pay</option>
                <option value="card" className="bg-background">{isAr ? 'بطاقة ائتمان' : 'Credit Card'}</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} className="rounded-full">
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" disabled={submitting} className="rounded-full bg-primary text-white font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>{submitting ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ وتأكيد الحجز' : 'Save Booking')}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
