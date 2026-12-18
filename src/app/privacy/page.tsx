'use client'

import Link from 'next/link'
import { ArrowRight, ArrowLeft, Shield } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'

export default function PrivacyPage() {
  const { language, isRtl } = useLanguage()
  const isAr = language === 'ar'

  return (
    <div className="min-h-screen bg-background pt-28 pb-20 px-4 md:px-6" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="max-w-3xl mx-auto glass-card rounded-3xl p-8 md:p-10 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-cinematic font-bold text-foreground">
                {isAr ? 'سياسة الخصوصية وحماية البيانات — لوميرا' : 'Privacy Policy — Lumira'}
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {isAr ? 'آخر تحديث: ديسمبر 2026' : 'Last updated: December 2026'}
              </p>
            </div>
          </div>
          <Link href="/" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
            {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{isAr ? 'الرئيسية' : 'Home'}</span>
          </Link>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="font-bold text-foreground text-base">
              {isAr ? '1. البيانات التي نجمعها' : '1. Information We Collect'}
            </h2>
            <p>
              {isAr
                ? 'تجمع منصة لوميرا البيانات اللازمة لتشغيل حساب الاستوديو وإتمام الحجوزات وإصدار الفواتير الضريبية (الاسم، البريد الإلكتروني، رقم الجوال، والبيانات الضريبية والتجارية لأصحاب الاستوديوهات المشتركين).'
                : 'Lumira collects only the information needed to operate studio accounts, confirm bookings, and issue tax invoices (name, email address, phone number, and merchant VAT/CR details).'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-bold text-foreground text-base">
              {isAr ? '2. معالجة المدفوعات عبر Stream Pay' : '2. Payment Processing via Stream Pay'}
            </h2>
            <p>
              {isAr
                ? 'تتم جميع عمليات الدفع الإلكتروني عبر بوابة Stream Pay المعتمدة باستخدام مدى أو Apple Pay أو البطاقات الائتمانية مباشرة لصالح الاستوديو، ولا تخزن منصة لوميرا أرقام البطاقات البنكية نهائياً.'
                : 'All online payments (Mada, Apple Pay, and cards) are processed through Stream Pay directly to the studio merchant account. Lumira never stores raw card credentials.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-bold text-foreground text-base">
              {isAr ? '3. حقوقك في البيانات' : '3. Your Data Rights'}
            </h2>
            <p>
              {isAr
                ? 'يحق لك مراجعة بيانات حجوزاتك وفواتيرك أو طلب تعديلها أو حذف حسابك وفقاً لنظام حماية البيانات الشخصية في المملكة العربية السعودية.'
                : 'You may review your booking records and tax invoices or request updates and deletion in accordance with Saudi Personal Data Protection regulations.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
