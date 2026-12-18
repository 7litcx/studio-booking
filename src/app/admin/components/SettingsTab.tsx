'use client'

import { useState, useEffect } from 'react'
import { Building2, CreditCard, FileText, CheckCircle, Save, Inbox } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getAuthHeaders } from '@/lib/availability'
import { DEFAULT_WORKSPACE_SETTINGS, type WorkspaceSettings, type PlanTier, type PaymentMethod } from '@/lib/workspaceSettings'

interface SubscriptionRequest {
  id: string
  plan_tier: string
  billing_cycle: string
  studio_name: string
  city?: string
  contact_name: string
  contact_email: string
  contact_phone: string
  preferred_domain?: string
  stream_account_status: string
  stream_merchant_ref?: string
  vat_registered: boolean
  vat_number?: string
  status: string
  created_at: string
}

export default function SettingsTab({ language }: { language: string }) {
  const isAr = language === 'ar'
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE_SETTINGS)
  const [requests, setRequests] = useState<SubscriptionRequest[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const headers = await getAuthHeaders()
        const [wsRes, subRes] = await Promise.all([
          fetch('/api/workspace', { cache: 'no-store' }),
          fetch('/api/subscribe', { headers }),
        ])
        if (wsRes.ok) {
          const wsData = await wsRes.json()
          if (wsData?.settings) setSettings({ ...DEFAULT_WORKSPACE_SETTINGS, ...wsData.settings })
        }
        if (subRes.ok) {
          const subData = await subRes.json()
          if (Array.isArray(subData?.requests)) setRequests(subData.requests)
        }
      } catch {
        // Ignore network errors on load
      }
    }
    load()
  }, [])

  const toggleMethod = (m: PaymentMethod) => {
    setSettings((prev) => {
      const exists = prev.enabled_payment_methods.includes(m)
      const next = exists
        ? prev.enabled_payment_methods.filter((item) => item !== m)
        : [...prev.enabled_payment_methods, m]
      return { ...prev, enabled_payment_methods: next.length > 0 ? next : ['mada'] }
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/workspace', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          plan_tier: settings.plan_tier,
          billing_cycle: settings.billing_cycle,
          business_name: settings.business_name,
          business_name_ar: settings.business_name_ar,
          city: settings.city,
          city_ar: settings.city_ar,
          subdomain: settings.subdomain,
          custom_domain: settings.custom_domain || null,
          stream_merchant_id: settings.stream_merchant_id || null,
          stream_enabled: settings.stream_enabled,
          enabled_payment_methods: settings.enabled_payment_methods,
          vat_enabled: settings.vat_enabled,
          vat_number: settings.vat_number || null,
          vat_mode: settings.vat_mode,
          cr_number: settings.cr_number || null,
          national_address: settings.national_address || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || (isAr ? 'تعذر حفظ الإعدادات.' : 'Failed to save settings.'))
        return
      }
      toast.success(isAr ? 'تم حفظ إعدادات المنشأة والضريبة وبوابة الدفع!' : 'Workspace, VAT, and Stream Pay settings saved!')
    } catch {
      toast.error(isAr ? 'خطأ في الاتصال.' : 'Network error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-cinematic font-bold text-foreground">
          {isAr ? 'إعدادات المنشأة والاشتراك (SaaS)' : 'Workspace, Stream Pay & Tax Settings'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isAr
            ? 'تحكم في هوية الاستوديو، الباقة الحالية، ربط بوابة Stream، وبيانات الفاتورة الضريبية المبسطة (15%).'
            : 'Manage studio branding, subscription tier, Stream payment gateway, and ZATCA tax invoice details.'}
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Identity & Plan */}
          <div className="glass-card p-6 rounded-3xl border border-border space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Building2 className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-lg">{isAr ? 'هوية الاستوديو والباقة' : 'Studio Identity & Plan'}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'اسم المنشأة (عربي)' : 'Business Name (AR)'}</label>
                <input value={settings.business_name_ar} onChange={(e) => setSettings({ ...settings, business_name_ar: e.target.value })} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'اسم المنشأة (إنجليزي)' : 'Business Name (EN)'}</label>
                <input value={settings.business_name} onChange={(e) => setSettings({ ...settings, business_name: e.target.value })} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'الباقة' : 'Plan Tier'}</label>
                <select value={settings.plan_tier} onChange={(e) => setSettings({ ...settings, plan_tier: e.target.value as PlanTier })} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2">
                  <option value="basic" className="bg-background">{isAr ? 'الأساسية (199 ر.س)' : 'Basic'}</option>
                  <option value="pro" className="bg-background">{isAr ? 'الاحترافية (499 ر.س)' : 'Pro'}</option>
                  <option value="enterprise" className="bg-background">{isAr ? 'المؤسسية (من 999 ر.س)' : 'Enterprise'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'النطاق الخاص / الفرعي' : 'Subdomain / Domain'}</label>
                <input value={settings.custom_domain || settings.subdomain} onChange={(e) => setSettings({ ...settings, custom_domain: e.target.value })} placeholder="book.mystudio.sa" dir="ltr" className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
            </div>
          </div>

          {/* Stream Pay Gateway */}
          <div className="glass-card p-6 rounded-3xl border border-border space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">{isAr ? 'بوابة الدفع (Stream Pay)' : 'Stream Pay Gateway'}</h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={settings.stream_enabled} onChange={(e) => setSettings({ ...settings, stream_enabled: e.target.checked })} />
                <span>{settings.stream_enabled ? (isAr ? 'مفعل' : 'Active') : (isAr ? 'قيد الربط' : 'Pending Setup')}</span>
              </label>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'معرّف التاجر في Stream' : 'Stream Merchant ID'}</label>
                <input value={settings.stream_merchant_id || ''} onChange={(e) => setSettings({ ...settings, stream_merchant_id: e.target.value })} placeholder="str_merchant_..." dir="ltr" className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-2">{isAr ? 'طرق الدفع المفعّلة للعملاء' : 'Enabled Checkout Methods'}</label>
                <div className="flex flex-wrap gap-2">
                  {([
                    { id: 'mada', label: isAr ? 'مدى (Mada)' : 'Mada' },
                    { id: 'apple_pay', label: 'Apple Pay' },
                    { id: 'card', label: isAr ? 'بطاقة ائتمان' : 'Credit Card' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMethod(m.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        settings.enabled_payment_methods.includes(m.id)
                          ? 'bg-primary text-white border-primary'
                          : 'border-border text-muted-foreground'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ZATCA Tax Invoice */}
          <div className="glass-card p-6 rounded-3xl border border-border space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">{isAr ? 'بيانات الفاتورة الضريبية (15% VAT + QR)' : 'Tax Invoice Configuration (15% VAT + QR)'}</h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={settings.vat_enabled} onChange={(e) => setSettings({ ...settings, vat_enabled: e.target.checked })} />
                <span>{isAr ? 'إظهار ضريبة 15% في الفواتير' : 'Include 15% VAT on invoices'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'الرقم الضريبي (15 خانة)' : 'VAT Number'}</label>
                <input value={settings.vat_number || ''} onChange={(e) => setSettings({ ...settings, vat_number: e.target.value })} placeholder="300000000000003" dir="ltr" maxLength={15} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'السجل التجاري' : 'CR Number'}</label>
                <input value={settings.cr_number || ''} onChange={(e) => setSettings({ ...settings, cr_number: e.target.value })} placeholder="1010XXXXXX" dir="ltr" className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'احتساب الضريبة' : 'VAT Mode'}</label>
                <select value={settings.vat_mode} onChange={(e) => setSettings({ ...settings, vat_mode: e.target.value as any })} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2">
                  <option value="inclusive" className="bg-background">{isAr ? 'شاملة للسعر المعروض' : 'Inclusive in price'}</option>
                  <option value="exclusive" className="bg-background">{isAr ? 'مضافة فوق السعر' : 'Added on top of price'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">{isAr ? 'العنوان الوطني' : 'National Address'}</label>
                <input value={settings.national_address || ''} onChange={(e) => setSettings({ ...settings, national_address: e.target.value })} placeholder={isAr ? 'الرياض، حي العليا' : 'Riyadh, Al Olaya'} className="w-full bg-foreground/[0.03] border border-border rounded-xl px-3 py-2" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving} className="rounded-full bg-primary hover:bg-primary-velvet text-white font-bold px-8 flex items-center gap-2">
            <Save className="w-4 h-4" />
            <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ الإعدادات' : 'Save Settings')}</span>
          </Button>
        </div>
      </form>

      {/* Incoming Studio Subscription Applications */}
      <div className="glass-card p-6 rounded-3xl border border-border space-y-4">
        <div className="flex items-center gap-2">
          <Inbox className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-cinematic font-bold">{isAr ? 'طلبات اشتراك الاستوديوهات (/subscribe)' : 'Studio Subscription Requests'}</h3>
        </div>
        {requests.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {isAr ? 'لا توجد طلبات اشتراك جديدة بعد.' : 'No subscription applications yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className={`w-full text-sm min-w-[600px] ${isAr ? 'text-right' : 'text-left'}`}>
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase">
                  <th className="pb-3">{isAr ? 'الاستوديو' : 'Studio'}</th>
                  <th className="pb-3">{isAr ? 'الباقة' : 'Plan'}</th>
                  <th className="pb-3">{isAr ? 'المسؤول والتواصل' : 'Contact'}</th>
                  <th className="pb-3">Stream Pay</th>
                  <th className="pb-3">{isAr ? 'الرقم الضريبي' : 'VAT'}</th>
                  <th className="pb-3">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 font-bold">
                      {r.studio_name}
                      {r.city && <span className="block text-xs font-normal text-muted-foreground">{r.city}</span>}
                    </td>
                    <td className="py-3 uppercase text-xs font-semibold">{r.plan_tier} ({r.billing_cycle})</td>
                    <td className="py-3 text-xs">
                      <span className="font-semibold block">{r.contact_name}</span>
                      <span className="text-muted-foreground">{r.contact_phone} · {r.contact_email}</span>
                    </td>
                    <td className="py-3 text-xs">
                      {r.stream_account_status === 'has_account' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-500 font-semibold"><CheckCircle className="w-3.5 h-3.5" /> {r.stream_merchant_ref || 'Ready'}</span>
                      ) : (
                        <span className="text-amber-500">{isAr ? 'يحتاج تجهيز' : 'Needs Setup'}</span>
                      )}
                    </td>
                    <td className="py-3 text-xs font-mono">{r.vat_registered ? (r.vat_number || 'VAT') : (isAr ? 'غير مسجل' : 'No VAT')}</td>
                    <td className="py-3 text-xs font-bold text-primary">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
