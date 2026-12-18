'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, CreditCard, FileText, Building2, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLanguage } from '@/lib/LanguageContext'
import { SarSymbol } from '@/components/SarSymbol'
import type { PlanTier } from '@/lib/workspaceSettings'

const PLAN_PRICES: Record<PlanTier, { monthly: string; annual: string; nameAr: string; nameEn: string; domainNoteAr: string; domainNoteEn: string }> = {
  basic: {
    monthly: '199',
    annual: '1,990',
    nameAr: 'الأساسية',
    nameEn: 'Basic',
    domainNoteAr: 'موقع حجز على نطاق لوميرا (مثال: mystudio.lumira.sa)',
    domainNoteEn: 'Booking website on a Lumira subdomain (e.g. mystudio.lumira.sa)',
  },
  pro: {
    monthly: '499',
    annual: '4,990',
    nameAr: 'الاحترافية',
    nameEn: 'Pro',
    domainNoteAr: 'موقع حجز بنطاقك الخاص (مثال: book.mystudio.sa)',
    domainNoteEn: 'Booking website on your own custom domain (e.g. book.mystudio.sa)',
  },
  enterprise: {
    monthly: 'من 999',
    annual: 'من 9,990',
    nameAr: 'المؤسسية',
    nameEn: 'Enterprise',
    domainNoteAr: 'نطاق خاص مع فروع متعددة وإعدادات مخصصة',
    domainNoteEn: 'Custom domain with multi-branch routing & tailored workflows',
  },
}

function SubscribeFormContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { language, isRtl } = useLanguage()
  const isAr = language === 'ar'

  const initialPlan = (searchParams.get('plan') as PlanTier) || 'pro'
  const initialBilling = (searchParams.get('billing') as 'monthly' | 'annual') || 'monthly'

  const [planTier, setPlanTier] = useState<PlanTier>(['basic', 'pro', 'enterprise'].includes(initialPlan) ? initialPlan : 'pro')
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(initialBilling === 'annual' ? 'annual' : 'monthly')

  const [studioName, setStudioName] = useState('')
  const [city, setCity] = useState('')
  const [preferredDomain, setPreferredDomain] = useState('')
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [streamStatus, setStreamStatus] = useState<'has_account' | 'needs_setup'>('needs_setup')
  const [streamMerchantRef, setStreamMerchantRef] = useState('')
  const [vatRegistered, setVatRegistered] = useState(false)
  const [vatNumber, setVatNumber] = useState('')
  const [crNumber, setCrNumber] = useState('')
  const [nationalAddress, setNationalAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedId, setSubmittedId] = useState<string | null>(null)

  useEffect(() => {
    const p = searchParams.get('plan') as PlanTier | null
    const b = searchParams.get('billing')
    if (p && ['basic', 'pro', 'enterprise'].includes(p)) setPlanTier(p)
    if (b === 'monthly' || b === 'annual') setBillingCycle(b)
  }, [searchParams])

  const selectedPlan = PLAN_PRICES[planTier]
  const displayPrice = billingCycle === 'monthly' ? selectedPlan.monthly : selectedPlan.annual

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!studioName.trim() || !city.trim() || !contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      toast.error(isAr ? 'يرجى استكمال بيانات الاستوديو والتواصل المطلوبة.' : 'Please complete all required studio and contact fields.')
      return
    }
    if (vatRegistered && vatNumber.trim() && !/^\d{15}$/.test(vatNumber.trim())) {
      toast.error(isAr ? 'الرقم الضريبي السعودي يجب أن يتكون من 15 رقماً.' : 'Saudi VAT number must be 15 digits.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_tier: planTier,
          billing_cycle: billingCycle,
          studio_name: studioName,
          studio_name_ar: studioName,
          city,
          contact_name: contactName,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          preferred_domain: preferredDomain || undefined,
          stream_account_status: streamStatus,
          stream_merchant_ref: streamMerchantRef || undefined,
          vat_registered: vatRegistered,
          vat_number: vatRegistered ? vatNumber || undefined : undefined,
          cr_number: crNumber || undefined,
          national_address: nationalAddress || undefined,
          notes: notes || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || (isAr ? 'تعذر إرسال طلب الاشتراك.' : 'Could not submit subscription request.'))
        return
      }
      setSubmittedId(data.id || 'OK')
      toast.success(isAr ? 'تم استلام طلب اشتراك الاستوديو بنجاح!' : 'Studio subscription request submitted!')
    } catch {
      toast.error(isAr ? 'حدث خطأ في الاتصال بالخادم.' : 'Network error submitting request.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submittedId) {
    return (
      <div className="min-h-screen pt-32 pb-24 px-6 bg-background flex items-center justify-center" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className="max-w-xl w-full glass-card rounded-3xl p-8 md:p-10 border border-primary/30 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
            <Check className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-cinematic font-bold text-foreground">
            {isAr ? 'تم استلام طلب تفعيل الاستوديو' : 'Onboarding Request Received'}
          </h1>
          <p className="text-muted-foreground leading-relaxed">
            {isAr
              ? `شكراً لاختيارك لوميرا! سيتواصل معك فريق التفعيل خلال 24 ساعة لإعداد حساب استوديوك الخاص (${studioName}) وربط بوابة الدفع Stream وإعداد بيانات الفاتورة الضريبية.`
              : `Thank you for choosing Lumira! Our onboarding team will reach out within 24 hours to provision your dedicated workspace for ${studioName}, connect Stream Pay, and configure your tax invoices.`}
          </p>
          <div className="text-xs font-mono bg-foreground/5 rounded-xl py-2.5 px-4 text-muted-foreground inline-block">
            {isAr ? `مرجع الطلب: ${submittedId.slice(0, 8).toUpperCase()}` : `Ref: ${submittedId.slice(0, 8).toUpperCase()}`}
          </div>
          <div className="pt-2">
            <Button onClick={() => router.push('/')} className="rounded-full bg-primary text-white hover:bg-primary-velvet px-8">
              {isAr ? 'العودة للرئيسية' : 'Back to Home'}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-32 pb-24 px-6 bg-background" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto max-w-6xl">
        <div className="mb-10">
          <Link href="/#pricing" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-4">
            {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'العودة إلى الباقات والأسعار' : 'Back to Plans & Pricing'}</span>
          </Link>
          <h1 className="text-3xl md:text-5xl font-cinematic font-bold text-foreground">
            {isAr ? 'تفعيل حساب استوديوك على لوميرا' : 'Launch Your Studio on Lumira'}
          </h1>
          <p className="text-muted-foreground text-base md:text-lg mt-3 max-w-3xl leading-relaxed">
            {isAr
              ? 'كل استوديو مشترك يحصل على حساب مستقل ومنصة حجز باسمه ونطاقه، مع ربط مباشر لبوابة الدفع (Stream) والفواتير الضريبية الخاصة به بدون أي عمولة من لوميرا على حجوزاتك.'
              : 'Every subscribing studio gets its own dedicated Lumira workspace, custom booking portal, direct Stream Pay payouts (0% Lumira commission), and compliant tax invoices.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Requirements Breakdown Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-primary text-white p-7 space-y-5 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider font-bold text-white/80">
                  {isAr ? 'الباقة المختارة' : 'Selected Plan'}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                  {billingCycle === 'monthly' ? (isAr ? 'اشتراك شهري' : 'Monthly') : (isAr ? 'اشتراك سنوي' : 'Annual')}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-2xl font-cinematic font-bold">
                  {isAr ? selectedPlan.nameAr : selectedPlan.nameEn}
                </h2>
                <div className="flex items-center gap-1.5 text-3xl font-extrabold font-cinematic">
                  <span>{displayPrice}</span>
                  <SarSymbol className="h-5 w-auto text-white" />
                </div>
              </div>
              <p className="text-xs text-white/85 leading-relaxed">
                {isAr ? selectedPlan.domainNoteAr : selectedPlan.domainNoteEn}
              </p>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {(['basic', 'pro', 'enterprise'] as PlanTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setPlanTier(tier)}
                    className={`py-2 rounded-xl text-xs font-bold transition-all ${
                      planTier === tier ? 'bg-white text-primary' : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {isAr ? PLAN_PRICES[tier].nameAr : PLAN_PRICES[tier].nameEn}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    billingCycle === 'monthly' ? 'bg-white/25 text-white border border-white/40' : 'bg-white/5 text-white/75'
                  }`}
                >
                  {isAr ? 'شهري' : 'Monthly'}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    billingCycle === 'annual' ? 'bg-white/25 text-white border border-white/40' : 'bg-white/5 text-white/75'
                  }`}
                >
                  {isAr ? 'سنوي (شهرين مجاناً)' : 'Annual (2 months free)'}
                </button>
              </div>
            </div>

            {/* Clear Requirements Checklist */}
            <div className="glass-card rounded-3xl p-6 md:p-7 border border-border space-y-5">
              <h3 className="text-lg font-cinematic font-bold text-foreground">
                {isAr ? 'ما نحتاجه لتفعيل حساب استوديوك:' : 'What we need to activate your studio:'}
              </h3>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{isAr ? '1. هوية الاستوديو والنطاق' : '1. Studio Identity & Domain'}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                      {isAr
                        ? 'اسم الاستوديو، المدينة، الشعار، واسم النطاق (نطاق فرعي على لوميرا أو نطاقك الخاص في الاحترافية والمؤسسية).'
                        : 'Studio name, city, logo, and preferred domain (Lumira subdomain or custom domain for Pro/Enterprise).'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{isAr ? '2. ربط بوابة الدفع (Stream Pay)' : '2. Stream Pay Payment Gateway'}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                      {isAr
                        ? 'يتطلب سجل تجاري أو وثيقة عمل حر + آيبان بنكي لتفعيل مدى وApple Pay والبطاقات. أموال حجوزاتك تصل لحسابك مباشرة بلا عمولة من لوميرا.'
                        : 'Requires CR or Freelance Certificate + IBAN to enable Mada, Apple Pay & cards via Stream. Funds settle directly to your account with 0% Lumira fee.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{isAr ? '3. بيانات الفاتورة الضريبية (15% VAT)' : '3. Tax Invoice Details (15% VAT)'}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                      {isAr
                        ? 'الاسم التجاري، السجل التجاري، الرقم الضريبي (15 رقماً إن وجد)، والعنوان الوطني لتوليد فواتير PDF برمز QR تلقائياً.'
                        : 'Legal business name, CR number, 15-digit VAT ID (if registered), and National Address for automated ZATCA QR PDF invoices.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Onboarding Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 glass-card rounded-3xl p-7 md:p-9 border border-border space-y-6">
            <div>
              <h3 className="text-xl font-cinematic font-bold text-foreground mb-1">
                {isAr ? 'بيانات الاشتراك والتجهيز' : 'Subscription & Onboarding Form'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isAr ? 'أكمل البيانات التالية وسيتولى فريقنا تجهيز مساحة استوديوك خلال 24 ساعة.' : 'Complete your studio details below and we will provision your workspace within 24 hours.'}
              </p>
            </div>

            {/* Studio & Contact */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{isAr ? 'اسم الاستوديو *' : 'Studio Name *'}</label>
                <Input required value={studioName} onChange={(e) => setStudioName(e.target.value)} placeholder={isAr ? 'مثال: استوديو أفق للإنتاج' : 'e.g. Ofoq Production Studio'} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{isAr ? 'المدينة والحي *' : 'City & District *'}</label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} placeholder={isAr ? 'مثال: الرياض، حي العليا' : 'e.g. Riyadh, Al Olaya'} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{isAr ? 'اسم المسؤول *' : 'Contact Person *'}</label>
                <Input required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={isAr ? 'الاسم الكامل' : 'Full Name'} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{isAr ? 'رقم الجوال *' : 'Phone Number *'}</label>
                <Input required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+966 5X XXX XXXX" dir="ltr" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{isAr ? 'البريد الإلكتروني *' : 'Email Address *'}</label>
                <Input type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="owner@studio.sa" dir="ltr" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  {planTier === 'basic'
                    ? (isAr ? 'النطاق الفرعي المطلوب على لوميرا' : 'Preferred Lumira Subdomain')
                    : (isAr ? 'النطاق الخاص المطلوب (إن وجد)' : 'Custom Domain (if ready)')}
                </label>
                <Input
                  value={preferredDomain}
                  onChange={(e) => setPreferredDomain(e.target.value)}
                  placeholder={planTier === 'basic' ? 'yourstudio.lumira.sa' : 'book.yourstudio.sa'}
                  dir="ltr"
                />
              </div>
            </div>

            {/* Stream Gateway Section */}
            <div className="pt-4 border-t border-border space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" />
                <h4 className="font-bold text-sm text-foreground">
                  {isAr ? 'ربط بوابة الدفع (Stream Pay)' : 'Stream Pay Gateway Setup'}
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStreamStatus('needs_setup')}
                  className={`p-3.5 rounded-xl border text-xs font-semibold text-start transition-all ${
                    streamStatus === 'needs_setup' ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'
                  }`}
                >
                  {isAr ? 'أحتاج فتح وتجهيز حساب Stream Pay مع لوميرا' : 'Need help opening & linking a Stream Pay account'}
                </button>
                <button
                  type="button"
                  onClick={() => setStreamStatus('has_account')}
                  className={`p-3.5 rounded-xl border text-xs font-semibold text-start transition-all ${
                    streamStatus === 'has_account' ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground'
                  }`}
                >
                  {isAr ? 'لدي حساب Stream Pay جاهز للربط' : 'Already have an active Stream Pay merchant account'}
                </button>
              </div>
              {streamStatus === 'has_account' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">{isAr ? 'معرّف التاجر في Stream (اختياري الآن)' : 'Stream Merchant ID (optional now)'}</label>
                  <Input value={streamMerchantRef} onChange={(e) => setStreamMerchantRef(e.target.value)} placeholder="str_merchant_..." dir="ltr" />
                </div>
              )}
            </div>

            {/* ZATCA Tax Invoice Requirements */}
            <div className="pt-4 border-t border-border space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <h4 className="font-bold text-sm text-foreground">
                    {isAr ? 'بيانات الفاتورة الضريبية (15% VAT)' : 'Tax Invoice Details (15% VAT)'}
                  </h4>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vatRegistered}
                    onChange={(e) => setVatRegistered(e.target.checked)}
                    className="rounded border-border text-primary"
                  />
                  <span>{isAr ? 'الاستوديو مسجل في ضريبة القيمة المضافة' : 'Studio is VAT registered (15%)'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">{isAr ? 'السجل التجاري / وثيقة العمل الحر' : 'CR / Freelance Number'}</label>
                  <Input value={crNumber} onChange={(e) => setCrNumber(e.target.value)} placeholder="1010XXXXXX" dir="ltr" />
                </div>
                {vatRegistered && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">{isAr ? 'الرقم الضريبي (15 خانة)' : 'VAT Number (15 digits)'}</label>
                    <Input value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder="300000000000003" dir="ltr" maxLength={15} />
                  </div>
                )}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-foreground">{isAr ? 'العنوان الوطني المختصر (للفاتورة)' : 'National Address (for invoices)'}</label>
                  <Input value={nationalAddress} onChange={(e) => setNationalAddress(e.target.value)} placeholder={isAr ? 'مثال: الرياض 12211، طريق الملك فهد' : 'e.g. Riyadh 12211, King Fahd Rd'} />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-foreground">{isAr ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (optional)'}</label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isAr ? 'عدد الغرف، الفروع، أو متطلبات خاصة...' : 'Number of rooms, branches, or custom needs...'} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-foreground/[0.03] p-3.5 rounded-xl">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <span>
                {isAr
                  ? 'لا يتم سحب أي مبلغ الآن؛ نراجع بيانات الاستوديو ونرسل لك رابط الدفع الآمن بعد التجهيز.'
                  : 'No charge now — we verify your studio details first and send your activation link once provisioned.'}
              </span>
            </div>

            <Button type="submit" disabled={isSubmitting} size="lg" className="w-full rounded-full bg-primary hover:bg-primary-velvet text-white font-bold">
              {isSubmitting
                ? (isAr ? 'جاري إرسال طلب التفعيل...' : 'Submitting request...')
                : (isAr ? 'إرسال طلب تفعيل حساب الاستوديو' : 'Submit Studio Onboarding Request')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function SubscribePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <SubscribeFormContent />
    </Suspense>
  )
}
