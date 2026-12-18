'use client'

import { X, Calendar, Clock, Phone, Mail, FileText, CreditCard, Building2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SarSymbol } from '@/components/SarSymbol'

export interface BookingDetailRecord {
  id: string
  kind: 'studio' | 'equipment' | 'service'
  title: string
  customerName: string
  customerPhone?: string
  customerEmail?: string
  bookingDate: string
  endDate?: string
  timeDetails?: string
  paymentMethod?: string
  totalPrice: number
  status: string
  guests?: number
}

interface BookingDetailsModalProps {
  booking: BookingDetailRecord | null
  language: string
  onClose: () => void
}

export default function BookingDetailsModal({ booking, language, onClose }: BookingDetailsModalProps) {
  if (!booking) return null
  const isAr = language === 'ar'

  const methodLabel = (m?: string) => {
    if (m === 'apple_pay') return 'Apple Pay'
    if (m === 'card') return isAr ? 'بطاقة ائتمانية' : 'Credit Card'
    return isAr ? 'مدى (Stream Pay)' : 'Mada (Stream Pay)'
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-background border border-border p-6 md:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <span className="text-xs font-mono text-primary font-bold uppercase">{booking.id.slice(0, 8).toUpperCase()}</span>
            <h3 className="text-xl font-cinematic font-bold text-foreground mt-0.5">
              {isAr ? 'تفاصيل الحجز الكاملة' : 'Booking Details'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-foreground/5 text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between py-2 border-b border-border/50">
            <span className="text-muted-foreground flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              {isAr ? 'العنصر' : 'Item'}
            </span>
            <span className="font-bold text-foreground">{booking.title}</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-border/50">
            <span className="text-muted-foreground">{isAr ? 'العميل' : 'Customer'}</span>
            <span className="font-semibold text-foreground">{booking.customerName}</span>
          </div>

          {booking.customerPhone && (
            <div className="flex items-center justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                {isAr ? 'الجوال' : 'Phone'}
              </span>
              <span className="font-mono text-foreground" dir="ltr">{booking.customerPhone}</span>
            </div>
          )}

          {booking.customerEmail && (
            <div className="flex items-center justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                {isAr ? 'البريد' : 'Email'}
              </span>
              <span className="font-mono text-foreground text-xs">{booking.customerEmail}</span>
            </div>
          )}

          <div className="flex items-center justify-between py-2 border-b border-border/50">
            <span className="text-muted-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              {isAr ? 'التاريخ' : 'Date'}
            </span>
            <span className="font-mono text-foreground" dir="ltr">
              {booking.bookingDate}{booking.endDate && booking.endDate !== booking.bookingDate ? ` → ${booking.endDate}` : ''}
            </span>
          </div>

          {booking.timeDetails && (
            <div className="flex items-center justify-between py-2 border-b border-border/50">
              <span className="text-muted-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                {isAr ? 'الوقت / المدة' : 'Time / Duration'}
              </span>
              <span className="font-mono text-foreground" dir="ltr">{booking.timeDetails}</span>
            </div>
          )}

          <div className="flex items-center justify-between py-2 border-b border-border/50">
            <span className="text-muted-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              {isAr ? 'وسيلة الدفع' : 'Payment Method'}
            </span>
            <span className="font-semibold text-foreground">{methodLabel(booking.paymentMethod)}</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-border/50">
            <span className="text-muted-foreground">{isAr ? 'الحالة' : 'Status'}</span>
            <span className="font-bold text-primary">{booking.status}</span>
          </div>

          <div className="flex items-center justify-between pt-2 text-base font-bold">
            <span>{isAr ? 'الإجمالي' : 'Total'}</span>
            <span className="inline-flex items-center gap-1.5 text-primary text-lg">
              <span>{booking.totalPrice.toLocaleString()}</span>
              <SarSymbol className="h-4 w-auto text-primary" />
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <Link href={`/invoice/${booking.id}?type=${booking.kind}`} target="_blank">
            <Button type="button" variant="outline" className="rounded-full flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>{isAr ? 'عرض الفاتورة الضريبية' : 'View Tax Invoice'}</span>
            </Button>
          </Link>
          <Button type="button" onClick={onClose} className="rounded-full bg-primary text-white">
            {isAr ? 'إغلاق' : 'Close'}
          </Button>
        </div>
      </div>
    </div>
  )
}
