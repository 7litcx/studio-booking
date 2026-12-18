'use client'

import { useState, useEffect } from 'react'
import { Star, CheckCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { getAuthHeaders } from '@/lib/availability'
import { Button } from '@/components/ui/button'

interface ReviewRow {
  id: string
  kind: 'studio' | 'service'
  author_name: string
  rating: number
  comment: string
  is_approved?: boolean
  created_at: string
}

export default function ReviewsTab({ language }: { language: string }) {
  const isAr = language === 'ar'
  const [reviews, setReviews] = useState<ReviewRow[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/admin/reviews', { headers })
      if (res.ok) {
        const data = await res.json()
        const studioList = (data.studioReviews || []).map((r: any) => ({ ...r, kind: 'studio' as const }))
        const serviceList = (data.serviceReviews || []).map((r: any) => ({ ...r, kind: 'service' as const }))
        setReviews([...studioList, ...serviceList].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()))
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const toggleApproval = async (rev: ReviewRow) => {
    const headers = await getAuthHeaders()
    const next = !rev.is_approved
    const res = await fetch('/api/admin/reviews', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ kind: rev.kind, id: rev.id, is_approved: next }),
    })
    if (res.ok) {
      setReviews((prev) => prev.map((r) => (r.id === rev.id ? { ...r, is_approved: next } : r)))
      toast.success(next ? (isAr ? 'تمت الموافقة ونشر التقييم' : 'Review approved') : (isAr ? 'تم إخفاء التقييم' : 'Review hidden'))
    }
  }

  const removeReview = async (rev: ReviewRow) => {
    const headers = await getAuthHeaders()
    const res = await fetch(`/api/admin/reviews?kind=${rev.kind}&id=${encodeURIComponent(rev.id)}`, { method: 'DELETE', headers })
    if (res.ok) {
      setReviews((prev) => prev.filter((r) => r.id !== rev.id))
      toast.success(isAr ? 'تم حذف التقييم' : 'Review deleted')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-cinematic font-bold">{isAr ? 'إدارة واعتماد التقييمات' : 'Reviews Moderation'}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isAr ? 'تقييمات العملاء الذين أتموا حجوزات فعلية؛ يمكنك اعتمادها للنشر العام أو حذفها.' : 'Reviews from verified bookings; approve before displaying publicly.'}
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-foreground/5 animate-pulse" />)}
        </div>
      ) : reviews.length === 0 ? (
        <div className="glass-card p-10 rounded-3xl text-center text-muted-foreground text-sm">
          {isAr ? 'لا توجد تقييمات مرسلة حتى الآن.' : 'No customer reviews submitted yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div key={rev.id} className="glass-card p-5 rounded-2xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground">{rev.author_name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                    {rev.kind === 'studio' ? (isAr ? 'استوديو' : 'Studio') : (isAr ? 'خدمة' : 'Service')}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-amber-400 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400" /> {rev.rating}/5
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${rev.is_approved ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
                    {rev.is_approved ? (isAr ? 'معتمد ومنشور' : 'Approved') : (isAr ? 'بانتظار الموافقة' : 'Pending Approval')}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={() => toggleApproval(rev)} className="rounded-full flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{rev.is_approved ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'موافقة ونشر' : 'Approve')}</span>
                </Button>
                <Button size="sm" variant="ghost" onClick={() => removeReview(rev)} className="rounded-full text-rose-500 hover:bg-rose-500/10">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
