'use client'

import { CreditCard, ShieldCheck, Smartphone, Wallet } from 'lucide-react'
import { computeVatBreakdown, type PaymentMethod, type WorkspaceSettings } from '@/lib/workspaceSettings'
import { SarSymbol } from './SarSymbol'

interface PaymentMethodSelectorProps {
  value: PaymentMethod
  onChange: (method: PaymentMethod) => void
  amountBeforeVatOrInclusive: number
  workspace: WorkspaceSettings
  language: string
}

export default function PaymentMethodSelector({
  value,
  onChange,
  amountBeforeVatOrInclusive,
  workspace,
  language,
}: PaymentMethodSelectorProps) {
  const isAr = language === 'ar'
  const enabled = workspace.enabled_payment_methods?.length
    ? workspace.enabled_payment_methods
    : (['mada', 'apple_pay', 'card'] as PaymentMethod[])

  const vatBreakdown = computeVatBreakdown(
    amountBeforeVatOrInclusive,
    workspace.vat_enabled,
    workspace.vat_rate ?? 0.15,
    workspace.vat_mode ?? 'inclusive'
  )

  const methodOptions: Array<{
    id: PaymentMethod
    labelAr: string
    labelEn: string
    subAr: string
    subEn: string
    icon: typeof CreditCard
  }> = [
    {
      id: 'mada',
      labelAr: 'بطاقة مدى',
      labelEn: 'Mada Card',
      subAr: 'دفع فوري عبر مدى',
      subEn: 'Instant Mada debit',
      icon: Wallet,
    },
    {
      id: 'apple_pay',
      labelAr: 'Apple Pay',
      labelEn: 'Apple Pay',
      subAr: 'دفع سريع بلمسة واحدة',
      subEn: 'Express checkout',
      icon: Smartphone,
    },
    {
      id: 'card',
      labelAr: 'بطاقة ائتمانية',
      labelEn: 'Credit / Debit Card',
      subAr: 'فيزا / ماستركارد',
      subEn: 'Visa / Mastercard',
      icon: CreditCard,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-foreground/[0.02] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {isAr ? 'وسيلة الدفع المفضلة' : 'Payment Method'}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isAr ? 'بوابة Stream Pay المعتمدة' : 'Powered by Stream Pay'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {methodOptions
            .filter((opt) => enabled.includes(opt.id))
            .map((opt) => {
              const Icon = opt.icon
              const selected = value === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange(opt.id)}
                  className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-2.5 ${
                    selected
                      ? 'border-primary bg-primary/10 text-primary shadow-sm'
                      : 'border-border bg-background hover:border-primary/40 text-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{isAr ? opt.labelAr : opt.labelEn}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{isAr ? opt.subAr : opt.subEn}</p>
                  </div>
                </button>
              )
            })}
        </div>
      </div>

      {workspace.vat_enabled && (
        <div className="rounded-2xl border border-border/70 bg-foreground/[0.02] p-4 space-y-2 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>{isAr ? 'المبلغ قبل الضريبة' : 'Subtotal (Excl. VAT)'}</span>
            <span className="font-semibold text-foreground inline-flex items-center gap-1">
              {vatBreakdown.subtotalExVat.toLocaleString()} <SarSymbol className="w-3.5 h-3.5 shrink-0" />
            </span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>
              {isAr
                ? `ضريبة القيمة المضافة (${Math.round((workspace.vat_rate ?? 0.15) * 100)}%)`
                : `VAT (${Math.round((workspace.vat_rate ?? 0.15) * 100)}%)`}
            </span>
            <span className="font-semibold text-foreground inline-flex items-center gap-1">
              {vatBreakdown.vatAmount.toLocaleString()} <SarSymbol className="w-3.5 h-3.5 shrink-0" />
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-border font-bold text-sm text-foreground">
            <span>{isAr ? 'الإجمالي المستحق شامل الضريبة' : 'Total Incl. VAT'}</span>
            <span className="text-primary inline-flex items-center gap-1">
              {vatBreakdown.grandTotal.toLocaleString()} <SarSymbol className="w-4 h-4 shrink-0 text-primary" />
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
