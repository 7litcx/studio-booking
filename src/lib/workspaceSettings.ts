export type PlanTier = 'basic' | 'pro' | 'enterprise'
export type PaymentMethod = 'mada' | 'apple_pay' | 'card'
export type VatMode = 'inclusive' | 'exclusive'

export interface WorkspaceSettings {
  id: string
  plan_tier: PlanTier
  billing_cycle: 'monthly' | 'annual'
  business_name: string
  business_name_ar: string
  tagline: string
  tagline_ar: string
  logo_url?: string | null
  subdomain: string
  custom_domain?: string | null
  city: string
  city_ar: string
  currency: 'SAR'
  default_language: 'ar' | 'en'
  payment_provider: 'stream'
  stream_merchant_id?: string | null
  stream_enabled: boolean
  enabled_payment_methods: PaymentMethod[]
  vat_enabled: boolean
  vat_number?: string | null
  vat_rate: number
  vat_mode: VatMode
  cr_number?: string | null
  national_address?: string | null
  onboarding_completed: boolean
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  id: 'default',
  plan_tier: 'pro',
  billing_cycle: 'monthly',
  business_name: 'Lumira',
  business_name_ar: 'لوميرا',
  tagline: 'Studio Management & Booking Platform',
  tagline_ar: 'منصة إدارة وتشغيل الاستوديوهات',
  logo_url: null,
  subdomain: 'lumira',
  custom_domain: null,
  city: 'Riyadh',
  city_ar: 'الرياض',
  currency: 'SAR',
  default_language: 'ar',
  payment_provider: 'stream',
  stream_merchant_id: null,
  stream_enabled: false,
  enabled_payment_methods: ['mada', 'apple_pay', 'card'],
  vat_enabled: true,
  vat_number: null,
  vat_rate: 0.15,
  vat_mode: 'inclusive',
  cr_number: null,
  national_address: null,
  onboarding_completed: false,
}

export interface PlanCapabilities {
  maxUsers: number
  maxBranches: number
  customDomain: boolean
  equipmentRental: boolean
  couponsAndVip: boolean
  aiAssistant: boolean
  advancedExport: boolean
}

export function getPlanCapabilities(tier: PlanTier): PlanCapabilities {
  if (tier === 'basic') {
    return {
      maxUsers: 3,
      maxBranches: 1,
      customDomain: false,
      equipmentRental: false,
      couponsAndVip: false,
      aiAssistant: false,
      advancedExport: false,
    }
  }
  if (tier === 'enterprise') {
    return {
      maxUsers: Number.POSITIVE_INFINITY,
      maxBranches: Number.POSITIVE_INFINITY,
      customDomain: true,
      equipmentRental: true,
      couponsAndVip: true,
      aiAssistant: true,
      advancedExport: true,
    }
  }
  return {
    maxUsers: 10,
    maxBranches: 1,
    customDomain: true,
    equipmentRental: true,
    couponsAndVip: true,
    aiAssistant: true,
    advancedExport: true,
  }
}

export function computeVatBreakdown(
  totalOrSubtotal: number,
  vatEnabled = true,
  vatRate = 0.15,
  vatMode: VatMode = 'inclusive'
): { subtotalExVat: number; vatAmount: number; grandTotal: number } {
  const safeAmount = Math.max(0, Number(totalOrSubtotal) || 0)
  if (!vatEnabled || vatRate <= 0) {
    return { subtotalExVat: safeAmount, vatAmount: 0, grandTotal: safeAmount }
  }
  if (vatMode === 'exclusive') {
    const vatAmount = Number((safeAmount * vatRate).toFixed(2))
    return {
      subtotalExVat: Number(safeAmount.toFixed(2)),
      vatAmount,
      grandTotal: Number((safeAmount + vatAmount).toFixed(2)),
    }
  }
  const subtotalExVat = Number((safeAmount / (1 + vatRate)).toFixed(2))
  const vatAmount = Number((safeAmount - subtotalExVat).toFixed(2))
  return {
    subtotalExVat,
    vatAmount,
    grandTotal: Number(safeAmount.toFixed(2)),
  }
}

export async function fetchWorkspaceSettings(): Promise<WorkspaceSettings> {
  try {
    const res = await fetch('/api/workspace', { cache: 'no-store' })
    if (res.ok) {
      const data = await res.json()
      if (data?.settings) {
        return { ...DEFAULT_WORKSPACE_SETTINGS, ...data.settings }
      }
    }
  } catch {
    // Fallback cleanly to defaults
  }
  return DEFAULT_WORKSPACE_SETTINGS
}
