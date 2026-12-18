"use client"

import { useState } from 'react'
import { Plus, Trash2, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import type { Coupon } from '@/lib/availability'
import { saveCoupon, deleteCouponById } from '@/lib/availability'
import { evaluateCouponStatus } from '@/lib/adminAnalytics'
import ConfirmActionModal from './ConfirmActionModal'

interface CouponsTabProps {
  coupons: Coupon[]
  setCoupons: React.Dispatch<React.SetStateAction<Coupon[]>>
  language: string
}

export default function CouponsTab({ coupons, setCoupons, language }: CouponsTabProps) {
  const isAr = language === 'ar'
  const [code, setCode] = useState('')
  const [discount, setDiscount] = useState('')
  const [type, setType] = useState<'percentage' | 'fixed'>('percentage')
  const [expiry, setExpiry] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 3)
    return d.toISOString().slice(0, 10)
  })
  const [limit, setLimit] = useState('100')
  const [isAdding, setIsAdding] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    const numDiscount = Number(discount)
    const numLimit = Number(limit) || 100
    if (!code.trim() || !discount || isNaN(numDiscount) || numDiscount <= 0) {
      toast.error(isAr ? 'يرجى إدخال رمز الكوبون وقيمة خصم صحيحة' : 'Please enter a valid coupon code and positive discount')
      return
    }
    if (type === 'percentage' && numDiscount > 100) {
      toast.error(isAr ? 'نسبة الخصم لا تتجاوز 100%' : 'Percentage discount cannot exceed 100%')
      return
    }

    const newCoupon: Coupon = {
      code: code.trim().toUpperCase(),
      discount: numDiscount,
      type,
      expiry,
      limit: numLimit,
      usage: 0,
      status: 'Active',
      is_active: true,
    }

    const success = await saveCoupon(newCoupon)
    if (success) {
      setCoupons(prev => [{ ...newCoupon, id: newCoupon.code }, ...prev])
      setCode('')
      setDiscount('')
      setIsAdding(false)
      toast.success(isAr ? 'تم إنشاء كود الخصم بنجاح!' : 'Coupon created successfully!')
    } else {
      toast.error(isAr ? 'تعذر إنشاء كود الخصم' : 'Failed to create coupon')
    }
  }

  const handleToggleStatus = async (coupon: Coupon) => {
    const effective = evaluateCouponStatus(coupon)
    if (effective === 'Expired') {
      toast.error(isAr ? 'هذا الكوبون منتهي الصلاحية أو استنفد الحد الأقصى' : 'This coupon is expired or reached its usage limit')
      return
    }
    const nextActive = coupon.status !== 'Active'
    const updated: Coupon = {
      ...coupon,
      status: nextActive ? 'Active' : 'Inactive',
      is_active: nextActive,
    }
    const ok = await saveCoupon(updated)
    if (ok) {
      setCoupons(prev => prev.map(c => (c.id === coupon.id || c.code === coupon.code) ? updated : c))
      toast.success(isAr ? 'تم تحديث حالة الكوبون' : 'Coupon status updated')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const idOrCode = deleteTarget.id || deleteTarget.code
    const ok = await deleteCouponById(idOrCode)
    setDeleting(false)
    if (ok) {
      setCoupons(prev => prev.filter(c => c.id !== deleteTarget.id && c.code !== deleteTarget.code))
      toast.success(isAr ? 'تم حذف الكوبون بنجاح' : 'Coupon deleted successfully')
      setDeleteTarget(null)
    } else {
      toast.error(isAr ? 'تعذر حذف الكوبون من قاعدة البيانات' : 'Failed to delete coupon')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-cinematic font-bold text-foreground flex items-center gap-2">
            <Ticket className="w-6 h-6 text-primary" />
            {isAr ? 'إدارة أكواد الخصم والبرومو كود' : 'Discount Coupons Management'}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {isAr ? 'إضافة وتعديل أكواد الخصم ومراقبة تواريخ الانتهاء' : 'Manage promotional codes, usage limits, and expiry dates'}
          </p>
        </div>
        <Button onClick={() => setIsAdding(!isAdding)} className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 cursor-pointer">
          <Plus className="w-4 h-4 me-2" />
          {isAr ? 'إضافة كود جديد' : 'Add New Coupon'}
        </Button>
      </div>

      {isAdding && (
        <form onSubmit={handleCreateCoupon} className="glass-card p-6 rounded-2xl space-y-4">
          <h3 className="font-semibold text-foreground">{isAr ? 'بيانات الكوبون الجديد' : 'New Coupon Details'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">{isAr ? 'رمز الكوبون' : 'Coupon Code'}</label>
              <input
                type="text"
                required
                placeholder="LUMIRA20"
                value={code}
                onChange={e => setCode(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-xl bg-foreground/[0.03] text-foreground uppercase font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">{isAr ? 'قيمة الخصم' : 'Discount Value'}</label>
              <input
                type="number"
                required
                min={1}
                placeholder="15"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-xl bg-foreground/[0.03] text-foreground text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">{isAr ? 'نوع الخصم' : 'Type'}</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as 'percentage' | 'fixed')}
                className="w-full px-3 py-2 border border-border rounded-xl bg-foreground/[0.03] text-foreground text-sm"
              >
                <option value="percentage">{isAr ? 'نسبة مئوية (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{isAr ? 'مبلغ ثابت (ر.س)' : 'Fixed (SAR)'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">{isAr ? 'تاريخ الانتهاء' : 'Expiry Date'}</label>
              <input
                type="date"
                required
                value={expiry}
                onChange={e => setExpiry(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-xl bg-foreground/[0.03] text-foreground text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">{isAr ? 'الحد الأقصى للاستخدام' : 'Usage Limit'}</label>
              <input
                type="number"
                required
                min={1}
                value={limit}
                onChange={e => setLimit(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-xl bg-foreground/[0.03] text-foreground text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" className="bg-primary text-white hover:bg-primary-velvet">
              {isAr ? 'حفظ الكوبون' : 'Save Coupon'}
            </Button>
          </div>
        </form>
      )}

      {coupons.length === 0 ? (
        <div className="glass-card p-10 rounded-2xl text-center text-sm text-muted-foreground">
          {isAr ? 'لا توجد كوبونات خصم مسجلة حالياً.' : 'No promotional coupons created yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coupons.map(coupon => {
            const effectiveStatus = evaluateCouponStatus(coupon)
            const expStr = (coupon.expires_at || coupon.expiry || '').slice(0, 10)
            const used = coupon.used_count ?? coupon.usage ?? 0
            const max = coupon.usage_limit ?? coupon.limit ?? 100
            return (
              <div key={coupon.id || coupon.code} className="glass-card p-5 rounded-2xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-lg text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-lg">
                      {coupon.code}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        effectiveStatus === 'Active'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : effectiveStatus === 'Expired'
                          ? 'bg-rose-500/15 text-rose-500'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {effectiveStatus === 'Active'
                        ? (isAr ? 'نشط' : 'Active')
                        : effectiveStatus === 'Expired'
                        ? (isAr ? 'منتهي' : 'Expired')
                        : (isAr ? 'معطل' : 'Inactive')}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                    <p className="flex justify-between">
                      <span>{isAr ? 'قيمة الخصم' : 'Discount'}</span>
                      <span className="font-bold text-foreground">
                        {coupon.discount}{coupon.type === 'fixed' || coupon.discount_type === 'fixed' ? (isAr ? ' ر.س' : ' SAR') : '%'}
                      </span>
                    </p>
                    <p className="flex justify-between">
                      <span>{isAr ? 'الاستخدام' : 'Usage'}</span>
                      <span className="font-semibold text-foreground">{used} / {max}</span>
                    </p>
                    {expStr && (
                      <p className="flex justify-between">
                        <span>{isAr ? 'تاريخ الانتهاء' : 'Expiry'}</span>
                        <span>{expStr}</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={effectiveStatus === 'Expired'}
                    onClick={() => handleToggleStatus(coupon)}
                    className="text-xs cursor-pointer"
                  >
                    {effectiveStatus === 'Active' ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تفعيل' : 'Enable')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    onClick={() => setDeleteTarget(coupon)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title={isAr ? `حذف الكوبون ${deleteTarget?.code || ''}` : `Delete Coupon ${deleteTarget?.code || ''}`}
        description={
          isAr
            ? 'سيتم إزالة رمز الخصم نهائياً ولن يتمكن العملاء من استخدامه في الحجوزات الجديدة.'
            : 'This coupon code will be permanently deleted and can no longer be redeemed.'
        }
        confirmLabel={isAr ? 'نعم، احذف الكوبون' : 'Delete Coupon'}
        cancelLabel={isAr ? 'إلغاء' : 'Cancel'}
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
