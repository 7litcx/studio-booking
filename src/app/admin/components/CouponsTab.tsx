"use client"

import { useState } from 'react'
import { Plus, Trash2, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import type { Coupon } from '@/lib/availability'
import { saveCoupon } from '@/lib/availability'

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
  const [isAdding, setIsAdding] = useState(false)

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim() || !discount || isNaN(Number(discount))) {
      toast.error(isAr ? 'يرجى إدخال رمز الكوبون وقيمة الخصم بشكل صحيح' : 'Please enter a valid coupon code and discount value')
      return
    }

    const newCoupon: Coupon = {
      id: 'c_' + Date.now(),
      code: code.trim().toUpperCase(),
      discount: Number(discount),
      type,
      status: 'Active'
    }

    const success = await saveCoupon(newCoupon)
    if (success) {
      setCoupons(prev => [newCoupon, ...prev])
      setCode('')
      setDiscount('')
      setIsAdding(false)
      toast.success(isAr ? 'تم إنشاء كود الخصم بنجاح!' : 'Coupon created successfully!')
    } else {
      toast.error(isAr ? 'تعذر إنشاء كود الخصم' : 'Failed to create coupon')
    }
  }

  const handleToggleStatus = async (coupon: Coupon) => {
    const updated: Coupon = {
      ...coupon,
      status: coupon.status === 'Active' ? 'Expired' : 'Active'
    }
    const ok = await saveCoupon(updated)
    if (ok) {
      setCoupons(prev => prev.map(c => c.id === coupon.id ? updated : c))
      toast.success(isAr ? 'تم تحديث حالة الكوبون' : 'Coupon status updated')
    }
  }

  const handleDeleteCoupon = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (res.ok) {
        setCoupons(prev => prev.filter(c => c.id !== id))
        toast.success(isAr ? 'تم حذف الكوبون' : 'Coupon deleted')
        return
      }
    } catch (e) {}
    setCoupons(prev => prev.filter(c => c.id !== id))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Ticket className="w-5 h-5 text-burgundy-600" />
            {isAr ? 'إدارة أكواد الخصم والبرومو كود' : 'Discount Coupons Management'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? 'إضافة وتعديل أكواد الخصم لتطبيقها في عملية الحجز' : 'Manage active promotional codes for client checkout'}
          </p>
        </div>
        <Button onClick={() => setIsAdding(!isAdding)} className="bg-burgundy-600 hover:bg-burgundy-700 text-white">
          <Plus className="w-4 h-4 mr-2" />
          {isAr ? 'إضافة كود جديد' : 'Add New Coupon'}
        </Button>
      </div>

      {isAdding && (
        <form onSubmit={handleCreateCoupon} className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4">
          <h3 className="font-semibold text-slate-900 dark:text-white">{isAr ? 'بيانات الكوبون الجديد' : 'New Coupon Details'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{isAr ? 'رمز الكوبون' : 'Coupon Code'}</label>
              <input
                type="text"
                placeholder="LUMIERE20"
                value={code}
                onChange={e => setCode(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 text-slate-900 dark:text-white uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{isAr ? 'قيمة الخصم' : 'Discount Amount'}</label>
              <input
                type="number"
                placeholder="10"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{isAr ? 'نوع الخصم' : 'Discount Type'}</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as any)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="percentage">{isAr ? 'نسبة مئوية (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{isAr ? 'مبلغ ثابت (SAR)' : 'Fixed Amount (SAR)'}</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAdding(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" className="bg-burgundy-600 text-white hover:bg-burgundy-700">
              {isAr ? 'حفظ الكوبون' : 'Save Coupon'}
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {coupons.map(coupon => (
          <div key={coupon.id} className="p-4 border rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-lg text-burgundy-600 dark:text-burgundy-400">{coupon.code}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${coupon.status === 'Active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>
                  {coupon.status === 'Active' ? (isAr ? 'نشط' : 'Active') : (isAr ? 'منتهي' : 'Expired')}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {isAr ? 'الخصم:' : 'Discount:'} {coupon.discount}{coupon.type === 'percentage' ? '%' : ' SAR'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => handleToggleStatus(coupon)}>
                {coupon.status === 'Active' ? (isAr ? 'إيقاف' : 'Disable') : (isAr ? 'تفعيل' : 'Enable')}
              </Button>
              <Button size="sm" variant="ghost" className="text-rose-600 hover:text-rose-700" onClick={() => handleDeleteCoupon(coupon.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
