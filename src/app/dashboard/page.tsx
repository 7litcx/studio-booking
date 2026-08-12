"use client"

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Calendar, CreditCard, Heart, Bell, User, Clock, ArrowUpRight, Camera, Sparkles, FileText, Download } from 'lucide-react'
import ProtectedRoute from '../../components/ProtectedRoute'
import { getBookings, getUserBookings, Booking, getStudios, Studio, getEquipmentBookings, EquipmentBooking, getServiceBookings, ServiceBooking } from '../../lib/availability'
import { useAuth } from '../../lib/AuthContext'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient'
import Link from 'next/link'
import { useLanguage } from '../../lib/LanguageContext'
import { toast } from 'sonner'

export default function Dashboard() {
  const { t, isRtl, language } = useLanguage()
  const [activeTab, setActiveTab] = useState('bookings')
  const [bookingsList, setBookingsList] = useState<Booking[]>([])
  const [eqBookingsList, setEqBookingsList] = useState<EquipmentBooking[]>([])
  const [serviceBookingsList, setServiceBookingsList] = useState<ServiceBooking[]>([])
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const { user } = useAuth()
  
  // Profile settings state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [company, setCompany] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')

  // Favorites state
  const [studios, setStudios] = useState<Studio[]>([])
  const [favorites, setFavorites] = useState<string[]>([])

  const getVisitorId = () => {
    if (typeof window === 'undefined') return 'server'
    let vid = localStorage.getItem('booking_visitor_id')
    if (!vid) {
      vid = 'vis_' + Math.random().toString(36).substring(2, 15)
      localStorage.setItem('booking_visitor_id', vid)
    }
    return vid
  }

  const handleRemoveFavorite = async (studioId: string) => {
    const updated = favorites.filter(fid => fid !== studioId)
    setFavorites(updated)
    localStorage.setItem('saved_studios', JSON.stringify(updated))
    window.dispatchEvent(new Event('storage'))

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase
          .from('favorites')
          .delete()
          .eq('studio_id', studioId)
          .eq('visitor_id', getVisitorId())
      } catch (err) {
        console.warn("Failed to remove favorite from database:", err)
      }
    }
  }

  const getLocalizedStudioName = (target: Booking | Studio | string) => {
    if (typeof target === 'string') {
      if (language === 'ar') {
        if (target === 'The Velvet Room') return 'غرفة المخمل (The Velvet Room)'
        if (target === 'Lumière Stage A') return 'مسرح لوميير أ (Lumière Stage A)'
        if (target === 'Echo Podcast Suite') return 'جناح بودكاست إيكو (Echo Podcast Suite)'
      }
      return target
    }
    const studioId = 'studio_id' in target ? target.studio_id : target.id
    const found = studios.find(s => String(s.id) === String(studioId))
    const nameAr = 'studio_name_ar' in target ? target.studio_name_ar : ('nameAr' in target ? target.nameAr : undefined)
    const nameEn = 'studio_name' in target ? target.studio_name : ('name' in target ? target.name : undefined)

    if (language === 'ar') {
      if (nameAr) return nameAr
      if (found?.nameAr) return found.nameAr
      if (found?.name === 'The Velvet Room' || nameEn === 'The Velvet Room') return 'غرفة المخمل (The Velvet Room)'
      if (found?.name === 'Lumière Stage A' || nameEn === 'Lumière Stage A') return 'مسرح لوميير أ (Lumière Stage A)'
      if (found?.name === 'Echo Podcast Suite' || nameEn === 'Echo Podcast Suite') return 'جناح بودكاست إيكو (Echo Podcast Suite)'
      return nameAr || found?.nameAr || nameEn || found?.name || 'استوديو لوميير'
    }
    return nameEn || found?.name || nameAr || found?.nameAr || 'Lumiere Studio'
  }

  const formatBookingTime = (booking: Booking) => {
    if (booking.time_slots && Array.isArray(booking.time_slots) && booking.time_slots.length > 0) {
      return booking.time_slots.join(', ')
    }
    const st = booking.start_time ? String(booking.start_time).trim() : ''
    const et = booking.end_time ? String(booking.end_time).trim() : ''
    if (st && et) {
      return `${st} - ${et}`
    }
    if (st) {
      return st
    }
    return language === 'ar' ? '13:00 - 15:00' : '13:00 - 15:00'
  }

  const getLocalizedCategory = (cat: string) => {
    if (language === 'ar') {
      if (cat === 'Photography') return 'التصوير الفوتوغرافي'
      if (cat === 'Video Production') return 'الإنتاج السينمائي والـ Video'
      if (cat === 'Podcast') return 'البودكاست والصوتيات'
    }
    return cat
  }

  const getLocalizedStatus = (status: string = 'Pending') => {
    const s = (status || 'pending').toLowerCase()
    if (language === 'ar') {
      if (s === 'confirmed') return 'مؤكد ومقبول'
      if (s === 'pending') return 'قيد الانتظار والمراجعة'
      if (s === 'cancelled') return 'ملغى ومسترجع'
      return status
    }
    if (s === 'confirmed') return 'Confirmed'
    if (s === 'pending') return 'Pending Approval'
    if (s === 'cancelled') return 'Cancelled'
    return status
  }

  const getStatusBadgeStyle = (status: string = 'Pending') => {
    const s = (status || 'pending').toLowerCase()
    if (s === 'confirmed') return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
    if (s === 'cancelled') return 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
    return 'bg-amber-500/10 text-amber-400 border border-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
  }

  useEffect(() => {
    async function loadRawUser() {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data: { user: rawUser } } = await supabase.auth.getUser()
          if (rawUser) {
            setFirstName(rawUser.user_metadata?.first_name || rawUser.user_metadata?.name?.split(' ')[0] || '')
            setLastName(rawUser.user_metadata?.last_name || rawUser.user_metadata?.name?.split(' ').slice(1).join(' ') || '')
            setCompany(rawUser.user_metadata?.company || '')
          }
        } catch (e) {
          console.error("Error loading user metadata from Supabase:", e)
        }
      } else if (user) {
        const names = user.name.split(' ')
        setFirstName(names[0] || '')
        setLastName(names.slice(1).join(' ') || '')
      }
    }
    loadRawUser()
  }, [user])

  const loadAllBookingsData = async () => {
    const userBookings = await getUserBookings()
    if (userBookings.studio.length > 0 || userBookings.equipment.length > 0 || userBookings.service.length > 0) {
      setBookingsList(userBookings.studio)
      setEqBookingsList(userBookings.equipment)
      setServiceBookingsList(userBookings.service)
    } else if (user) {
      const data = await getBookings()
      const eqData = await getEquipmentBookings()
      const srvData = await getServiceBookings()
      setBookingsList(data.filter(b => b.customer_email === user.email))
      setEqBookingsList(eqData.filter(b => b.customer_email === user.email || b.customer_email.includes(user.email)))
      setServiceBookingsList(srvData.filter(b => b.customer_email === user.email || b.customer_email.includes(user.email)))
    } else {
      const data = await getBookings()
      const eqData = await getEquipmentBookings()
      const srvData = await getServiceBookings()
      setBookingsList(data)
      setEqBookingsList(eqData)
      setServiceBookingsList(srvData)
    }
    const st = await getStudios()
    setStudios(st)
  }

  useEffect(() => {
    loadAllBookingsData()

    // Realtime subscriptions for status updates
    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel('realtime:user_dashboard_bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => loadAllBookingsData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_services' }, () => loadAllBookingsData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_equipment' }, () => loadAllBookingsData())
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [user])

  useEffect(() => {
    async function loadStudios() {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase.from('studios').select('*').order('id', { ascending: true })
          if (data && !error && data.length > 0) {
            const mapped: Studio[] = data.map((s: any) => ({
              id: String(s.id),
              name: s.name,
              nameAr: s.name_ar,
              category: s.category,
              categoryAr: s.category_ar,
              desc: s.desc,
              descAr: s.desc_ar,
              price: Number(s.price),
              capacity: Number(s.capacity),
              rating: Number(s.rating || 5.0),
              images: s.images || [],
              amenities: s.amenities || [],
              amenitiesAr: s.amenities_ar || [],
              equipment: s.equipment || [],
              equipmentAr: s.equipment_ar || []
            }))
            setStudios(mapped)
            return
          }
        } catch (err) {
          console.error('Error loading studios:', err)
        }
      }
      const defaultSts = await getStudios()
      setStudios(defaultSts)
    }
    loadStudios()

    async function loadFavorites() {
      const local = localStorage.getItem('saved_studios')
      let favList: string[] = []
      if (local) {
        try {
          favList = JSON.parse(local)
        } catch (e) {}
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase
            .from('favorites')
            .select('studio_id')
            .eq('visitor_id', getVisitorId())
          if (data && !error) {
            const dbFavs = data.map((f: any) => String(f.studio_id))
            favList = Array.from(new Set([...favList, ...dbFavs]))
            localStorage.setItem('saved_studios', JSON.stringify(favList))
          }
        } catch (err) {
          console.warn("Could not load favorites from database:", err)
        }
      }
      setFavorites(favList)
    }
    loadFavorites()
  }, [])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingProfile(true)
    setProfileMessage('')
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.updateUser({
          data: {
            first_name: firstName,
            last_name: lastName,
            company: company,
            full_name: `${firstName} ${lastName}`.trim()
          }
        })
        if (error) throw error
        setProfileMessage(t('dash.profileSuccess'))
      } else {
        setProfileMessage(language === 'ar' ? 'تم تحديث الملف الشخصي بنجاح!' : 'Profile updated successfully!')
      }
    } catch (err: any) {
      setProfileMessage(language === 'ar' ? `خطأ: ${err.message}` : `Error: ${err.message}`)
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleDownloadPdf = async (rawId: string, kind: 'studio' | 'service' | 'equipment') => {
    setDownloadingId(rawId)
    try {
      if (language === 'ar') {
        if (!(window as any).jspdf) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Failed to load PDF engine.'))
            document.body.appendChild(script)
          })
        }

        let tableName = 'bookings'
        if (kind === 'service') tableName = 'booking_services'
        if (kind === 'equipment') tableName = 'booking_equipment'

        let data = null
        if (isSupabaseConfigured && supabase) {
          const { data: dbData } = await supabase.from(tableName).select('*').eq('id', rawId).single()
          data = dbData
        }

        if (!data) {
          const res = await fetch(`/api/bookings/me`)
          if (res.ok) {
            const userBookings = await res.json()
            const list = kind === 'service' ? userBookings.service : (kind === 'equipment' ? userBookings.equipment : userBookings.studio)
            data = list.find((item: any) => String(item.id) === String(rawId))
          }
        }

        const parts = (data?.customer_name || '').split('|')
        const customerName = parts[0]?.trim() || 'عميل كريم'
        const customerPhone = parts[1]?.trim() || ''
        const totalPrice = Number(data?.total_price) || 150
        const isConfirmed = data?.status?.toLowerCase() === 'confirmed'
        const statusLabel = isConfirmed ? 'مؤكد ومقبول' : 'قيد الانتظار والمراجعة'
        const invoiceDisplayId = String(rawId).substring(0, 8).toUpperCase()
        const dateStr = data?.booking_date || ''
        const timeDetails = data?.time_slot || (data?.start_time && data?.end_time ? `${data.start_time} - ${data.end_time}` : '')

        const itemsList: Array<{ desc: string; qty: string; unitPrice: number; total: number }> = []

        if (kind === 'studio') {
          const title = data?.studio_name_ar || data?.studio_name || 'غرفة استوديو'
          const qty = data?.time_slots ? `${data.time_slots.length * 0.5} ساعة` : 'جلسة حجز'
          itemsList.push({
            desc: `حجز استوديو: ${title}`,
            qty: qty,
            unitPrice: totalPrice,
            total: totalPrice
          })
        } else if (kind === 'service') {
          const title = data?.service_title_ar || data?.service_title || 'خدمة إنتاج'
          itemsList.push({
            desc: `حجز خدمة: ${title}`,
            qty: 'جلسة كاملة',
            unitPrice: totalPrice,
            total: totalPrice
          })
        } else if (kind === 'equipment') {
          const eqNames = data?.equipment_names_ar || data?.equipment_names || ['معدات تصوير']
          const unitP = Math.round(totalPrice / eqNames.length)
          eqNames.forEach((name: string) => {
            itemsList.push({
              desc: `تأجير معدة: ${name}`,
              qty: 'فترة التأجير',
              unitPrice: unitP,
              total: unitP
            })
          })
        }

        // Render high-res A4 canvas in memory
        const canvas = document.createElement('canvas')
        canvas.width = 1240
        canvas.height = 1754
        const ctx = canvas.getContext('2d')!

        // Background
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, 1240, 1754)

        // Header Background
        const grad = ctx.createLinearGradient(0, 0, 1240, 0)
        grad.addColorStop(0, '#781C2E')
        grad.addColorStop(1, '#4A0E1A')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 1240, 220)

        // Header Title
        ctx.direction = 'rtl'
        ctx.font = 'bold 40px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'right'
        ctx.fillText('استوديوهات لوميير', 1140, 95)

        ctx.font = '20px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#fecdd3'
        ctx.fillText('LUMIÈRE STUDIOS • المساحات الإبداعية الفاخرة', 1140, 145)

        // Invoice Tag Box
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
        ctx.fillRect(100, 75, 240, 70)
        ctx.font = 'bold 28px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.fillText('فاتورة ضريبية', 220, 118)

        // Customer & Invoice Details
        ctx.direction = 'rtl'

        // Column 1: Invoice Details
        ctx.font = 'bold 24px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#64748b'
        ctx.textAlign = 'right'
        ctx.fillText('تفاصيل الفاتورة', 1140, 300)

        ctx.font = '22px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#0f172a'
        ctx.fillText(`رقم الفاتورة: ${invoiceDisplayId}`, 1140, 350)
        ctx.fillText(`تاريخ الإصدار: ${new Date(data?.created_at || Date.now()).toLocaleDateString('ar-SA')}`, 1140, 395)
        ctx.fillText(`حالة الحجز: ${statusLabel}`, 1140, 440)

        // Column 2: Customer Details
        ctx.font = 'bold 24px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#64748b'
        ctx.fillText('معلومات العميل', 580, 300)

        ctx.font = '22px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#0f172a'
        ctx.fillText(`اسم العميل: ${customerName}`, 580, 350)
        ctx.fillText(`البريد: ${data?.customer_email || '-'}`, 580, 395)
        ctx.fillText(`الجوال: ${customerPhone || '-'}`, 580, 440)

        // Schedule Box
        ctx.fillStyle = '#fffafb'
        ctx.fillRect(100, 490, 1040, 90)
        ctx.fillStyle = '#781C2E'
        ctx.fillRect(1130, 490, 10, 90)

        ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#781C2E'
        ctx.fillText('تفاصيل موعد الحجز والجلسة', 1100, 530)
        ctx.font = '20px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#1e293b'
        ctx.fillText(`التاريخ: ${dateStr}${timeDetails ? ' | الوقت: ' + timeDetails : ''}`, 1100, 560)

        // Table Header
        ctx.fillStyle = '#781C2E'
        ctx.fillRect(100, 620, 1040, 60)

        ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'right'
        ctx.fillText('الوصف والخدمات', 1110, 658)
        ctx.textAlign = 'center'
        ctx.fillText('المدة / الكمية', 650, 658)
        ctx.textAlign = 'left'
        ctx.fillText('سعر الوحدة', 400, 658)
        ctx.fillText('الإجمالي', 140, 658)

        // Table Items
        let y = 730
        itemsList.forEach((item) => {
          ctx.font = 'bold 21px system-ui, -apple-system, sans-serif'
          ctx.fillStyle = '#0f172a'
          ctx.textAlign = 'right'
          ctx.fillText(item.desc, 1110, y)

          ctx.font = '20px system-ui, -apple-system, sans-serif'
          ctx.fillStyle = '#475569'
          ctx.textAlign = 'center'
          ctx.fillText(item.qty, 650, y)

          ctx.textAlign = 'left'
          ctx.fillText(`${item.unitPrice} ر.س`, 400, y)

          ctx.font = 'bold 21px system-ui, -apple-system, sans-serif'
          ctx.fillStyle = '#781C2E'
          ctx.fillText(`${item.total} ر.س`, 140, y)

          ctx.strokeStyle = '#f1f5f9'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(100, y + 25)
          ctx.lineTo(1140, y + 25)
          ctx.stroke()

          y += 75
        })

        // Summary Box
        const totalY = Math.max(y + 30, 950)
        ctx.fillStyle = '#f8fafc'
        ctx.fillRect(100, totalY, 420, 120)
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 2
        ctx.strokeRect(100, totalY, 420, 120)

        ctx.direction = 'rtl'
        ctx.textAlign = 'right'
        ctx.font = '20px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#64748b'
        ctx.fillText('المجموع الفرعي:', 490, totalY + 45)
        ctx.textAlign = 'left'
        ctx.fillText(`${totalPrice} ر.س`, 130, totalY + 45)

        ctx.strokeStyle = '#cbd5e1'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(120, totalY + 65)
        ctx.lineTo(500, totalY + 65)
        ctx.stroke()

        ctx.textAlign = 'right'
        ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#781C2E'
        ctx.fillText('المجموع الكلي المدفوع:', 490, totalY + 100)
        ctx.textAlign = 'left'
        ctx.fillText(`${totalPrice} ر.س`, 130, totalY + 100)

        // Footer
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(100, 1620)
        ctx.lineTo(1140, 1620)
        ctx.stroke()

        ctx.textAlign = 'center'
        ctx.font = 'bold 18px system-ui, -apple-system, sans-serif'
        ctx.fillStyle = '#94a3b8'
        ctx.fillText(`شكراً لاختياركم استوديوهات لوميير • جميع الحقوق محفوظة © ${new Date().getFullYear()}`, 620, 1670)

        // Save directly via jsPDF
        const imgData = canvas.toDataURL('image/jpeg', 0.98)
        const { jsPDF } = (window as any).jspdf
        const pdf = new jsPDF('p', 'mm', 'a4')
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297)
        pdf.save(`lumiere-invoice-ar-${kind}-${invoiceDisplayId}.pdf`)

        toast.success('تم تحميل فاتورة PDF باللغة العربية بنجاح!')
        setDownloadingId(null)
        return
      }

      let token = ''
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession()
        if (session?.access_token) {
          token = session.access_token
        }
      }

      const res = await fetch(`/api/invoice?id=${encodeURIComponent(rawId)}&type=${kind}&lang=en`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.error || 'Failed to download PDF invoice.')
      }

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `lumiere-invoice-en-${kind}-${rawId.substring(0, 8)}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('PDF Receipt downloaded successfully!')
    } catch (err: any) {
      console.error("PDF Download error:", err)
      toast.error(err?.message || (language === 'ar' ? 'فشل تحميل فاتورة PDF' : 'Failed to download PDF receipt'))
    } finally {
      setDownloadingId(null)
    }
  }

  const savedSpaces = studios.filter(s => favorites.includes(s.id))

  // Derive automated notifications and 24-hour reminders
  const notifications: Array<{ id: string; title: string; message: string; time: string }> = []
  
  const todayDate = new Date()
  const tomorrowDate = new Date(todayDate)
  tomorrowDate.setDate(tomorrowDate.getDate() + 1)
  const todayStr = todayDate.toISOString().split('T')[0]
  const tomorrowStr = tomorrowDate.toISOString().split('T')[0]

  // 1. Studio notifications & 24hr reminders
  bookingsList.forEach(b => {
    const isPending = (b.status || 'Pending').toLowerCase() === 'pending'
    const isConfirmed = (b.status || '').toLowerCase() === 'confirmed'
    const name = getLocalizedStudioName(b)

    if (isConfirmed && (b.booking_date === todayStr || b.booking_date === tomorrowStr)) {
      notifications.push({
        id: `rem-st-${b.id}`,
        title: language === 'ar' ? '⏰ تذكير بالموعـد (خلال 24 ساعة)' : '⏰ 24-Hour Session Reminder',
        message: language === 'ar'
          ? `تذكير هام: موعد حجزك لـ "${name}" مجدول بتاريخ ${b.booking_date} (${formatBookingTime(b)}).`
          : `Reminder: Your session for "${name}" is scheduled for ${b.booking_date} (${formatBookingTime(b)}).`,
        time: language === 'ar' ? 'تذكير عاجل' : 'Upcoming Session'
      })
    }

    notifications.push({
      id: `notif-st-${b.id}`,
      title: isPending
        ? (language === 'ar' ? 'طلب الحجز قيد المراجعة' : 'Booking Request Pending')
        : (language === 'ar' ? 'تم تأكيد حجز الاستوديو' : 'Studio Booking Confirmed'),
      message: isPending
        ? (language === 'ar' ? `طلب حجزك لـ "${name}" بتاريخ ${b.booking_date} قيد الانتظار والمراجعة من الإدارة.` : `Your booking request for "${name}" on ${b.booking_date} is pending admin review.`)
        : (language === 'ar' ? `تم تأكيد حجزك لـ "${name}" بتاريخ ${b.booking_date} بنجاح.` : `Your booking for "${name}" on ${b.booking_date} is confirmed.`),
      time: b.created_at ? new Date(b.created_at).toLocaleDateString() : (language === 'ar' ? 'حديث' : 'Recent')
    })
  })

  // 2. Service notifications & 24hr reminders
  serviceBookingsList.forEach(b => {
    const isPending = (b.status || 'Pending').toLowerCase() === 'pending'
    const isConfirmed = (b.status || '').toLowerCase() === 'confirmed'
    const title = language === 'ar' ? (b.service_title_ar || b.service_title || 'خدمة إنتاج') : (b.service_title || 'Production Service')

    if (isConfirmed && (b.booking_date === todayStr || b.booking_date === tomorrowStr)) {
      notifications.push({
        id: `rem-srv-${b.id}`,
        title: language === 'ar' ? '⏰ تذكير بموعد الخدمة (خلال 24 ساعة)' : '⏰ 24-Hour Service Reminder',
        message: language === 'ar'
          ? `تذكير هام: موعد خدمتك "${title}" مجدول بتاريخ ${b.booking_date} (${b.time_slot}).`
          : `Reminder: Your service "${title}" is scheduled for ${b.booking_date} (${b.time_slot}).`,
        time: language === 'ar' ? 'تذكير عاجل' : 'Upcoming Service'
      })
    }

    notifications.push({
      id: `notif-srv-${b.id}`,
      title: isPending
        ? (language === 'ar' ? 'طلب الخدمة قيد المراجعة' : 'Service Request Pending')
        : (language === 'ar' ? 'تم تأكيد حجز الخدمة' : 'Service Booking Confirmed'),
      message: isPending
        ? (language === 'ar' ? `طلب الخدمة "${title}" بتاريخ ${b.booking_date} قيد الانتظار والمراجعة.` : `Your service request "${title}" on ${b.booking_date} is pending approval.`)
        : (language === 'ar' ? `تم تأكيد حجز الخدمة "${title}" بتاريخ ${b.booking_date} بنجاح.` : `Your service booking for "${title}" on ${b.booking_date} is confirmed.`),
      time: b.created_at ? new Date(b.created_at).toLocaleDateString() : (language === 'ar' ? 'حديث' : 'Recent')
    })
  })

  // 3. Equipment notifications & 24hr reminders
  eqBookingsList.forEach(b => {
    const isPending = (b.status || 'Pending').toLowerCase() === 'pending'
    const isConfirmed = (b.status || '').toLowerCase() === 'confirmed'
    const title = language === 'ar' ? (b.equipment_names_ar || b.equipment_names || []).join(' ، ') : (b.equipment_names || []).join(', ')

    if (isConfirmed && (b.booking_date === todayStr || b.booking_date === tomorrowStr)) {
      notifications.push({
        id: `rem-eq-${b.id}`,
        title: language === 'ar' ? '⏰ تذكير بحجز المعدات (خلال 24 ساعة)' : '⏰ 24-Hour Equipment Reminder',
        message: language === 'ar'
          ? `تذكير هام: موعد استلام المعدات (${title}) يبدأ بتاريخ ${b.booking_date}.`
          : `Reminder: Your equipment rental for (${title}) starts on ${b.booking_date}.`,
        time: language === 'ar' ? 'تذكير عاجل' : 'Upcoming Rental'
      })
    }

    notifications.push({
      id: `notif-eq-${b.id}`,
      title: isPending
        ? (language === 'ar' ? 'طلب تأجير المعدات قيد المراجعة' : 'Equipment Rental Pending')
        : (language === 'ar' ? 'تم تأكيد تأجير المعدات' : 'Equipment Rental Confirmed'),
      message: isPending
        ? (language === 'ar' ? `طلب حجز المعدات (${title}) قيد المراجعة من الإدارة.` : `Your equipment rental request (${title}) is pending admin approval.`)
        : (language === 'ar' ? `تم تأكيد حجز المعدات (${title}) بنجاح.` : `Your equipment rental for (${title}) has been confirmed.`),
      time: language === 'ar' ? 'حديث' : 'Recent'
    })
  })

  const upcomingBookings = bookingsList.filter(b => b.status !== 'Completed')
  const pastBookings = bookingsList.filter(b => b.status === 'Completed')

  const allPayments = [
    ...bookingsList.map(b => ({
      rawId: b.id || '',
      id: b.id ? `INV-ST-${b.id.substring(0, 8).toUpperCase()}` : 'INV-STUDIO',
      name: getLocalizedStudioName(b),
      date: b.booking_date,
      amount: b.total_price,
      status: b.status || 'Pending',
      type: language === 'ar' ? 'حجز استوديو' : 'Studio Booking',
      kind: 'studio' as const
    })),
    ...serviceBookingsList.map(b => ({
      rawId: b.id || '',
      id: b.id ? `INV-SRV-${b.id.substring(0, 8).toUpperCase()}` : 'INV-SERVICE',
      name: language === 'ar' ? (b.service_title_ar || b.service_title || 'خدمة لوميير') : (b.service_title || 'Lumiere Service'),
      date: b.booking_date,
      amount: b.total_price,
      status: b.status || 'Pending',
      type: language === 'ar' ? 'حجز خدمة' : 'Service Booking',
      kind: 'service' as const
    })),
    ...eqBookingsList.map(b => ({
      rawId: b.id || '',
      id: b.id ? `INV-EQ-${b.id.substring(0, 8).toUpperCase()}` : 'INV-EQUIPMENT',
      name: language === 'ar' 
        ? (b.equipment_names_ar || b.equipment_names || []).join(' ، ') || 'تأجير معدات'
        : (b.equipment_names || []).join(', ') || 'Equipment Rental',
      date: b.booking_date,
      amount: b.total_price,
      status: b.status || 'Pending',
      type: language === 'ar' ? 'حجز معدات' : 'Equipment Rental',
      kind: 'equipment' as const
    }))
  ]

  return (
    <ProtectedRoute>
      <div className="pt-28 pb-32 min-h-screen bg-background">
      <div className="container mx-auto px-6">
        <div className="flex flex-col lg:flex-row gap-12">
          {/* Sidebar */}
          <div className="w-full lg:w-64 space-y-2">
            {[
              { id: 'bookings', label: t('dash.myBookings'), icon: Calendar },
              { id: 'service_bookings', label: language === 'ar' ? 'حجوزات الخدمات' : 'Service Bookings', icon: Sparkles },
              { id: 'equipment_bookings', label: language === 'ar' ? 'حجوزات المعدات' : 'Equipment Bookings', icon: Camera },
              { id: 'payments', label: t('dash.paymentsInvoices'), icon: CreditCard },
              { id: 'favorites', label: t('dash.savedStudios'), icon: Heart },
              { id: 'notifications', label: t('dash.notifications'), icon: Bell },
              { id: 'profile', label: t('dash.profileSettings'), icon: User }
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-5 py-4 rounded-xl text-start font-medium transition-all cursor-pointer ${
                    activeTab === tab.id 
                      ? 'bg-primary text-white shadow-[0_0_30px_rgba(177,18,38,0.2)]' 
                      : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Main Area */}
          <div className="flex-grow space-y-8">
            {activeTab === 'bookings' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">{t('dash.upcomingBookings')}</h2>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {upcomingBookings.map((booking) => (
                    <div key={booking.id} className="glass-card p-8 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden group">
                      <div className={`absolute top-0 ${isRtl ? 'left-0' : 'right-0'} w-2 h-full bg-primary`} />
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeStyle(booking.status)}`}>
                            {getLocalizedStatus(booking.status)}
                          </span>
                          <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            {t('dash.sessionScheduled')}
                          </span>
                        </div>
                        <h3 className="text-2xl font-cinematic font-bold">{getLocalizedStudioName(booking)}</h3>
                        <div className="flex gap-6 text-sm text-muted-foreground">
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{t('dash.date')}</span>
                            <span className="text-foreground font-medium">{booking.booking_date}</span>
                          </div>
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{t('dash.time')}</span>
                            <span className="text-foreground font-medium">{formatBookingTime(booking)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">{t('dash.estimatedFee')}</span>
                        <span className="text-3xl font-cinematic font-bold text-foreground">
                          {language === 'ar' ? `${booking.total_price} ر.س` : `${booking.total_price} SAR`}
                        </span>
                      </div>
                    </div>
                  ))}
                  {upcomingBookings.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">{t('dash.noUpcoming')}</div>
                  )}
                </div>

                <div>
                  <h3 className="text-2xl font-cinematic font-bold mb-6">{t('dash.pastSessions')}</h3>
                  <div className="grid grid-cols-1 gap-4">
                    {pastBookings.map((booking) => (
                      <div key={booking.id} className="glass p-6 rounded-2xl flex justify-between items-center text-sm">
                        <div>
                          <h4 className="font-bold text-foreground mb-1">{getLocalizedStudioName(booking)}</h4>
                          <p className="text-muted-foreground">{booking.booking_date} {language === 'ar' ? 'في' : 'at'} {formatBookingTime(booking)}</p>
                        </div>
                        <span className="text-foreground font-bold">
                          {language === 'ar' ? `${booking.total_price} ر.س` : `${booking.total_price} SAR`}
                        </span>
                      </div>
                    ))}
                    {pastBookings.length === 0 && (
                      <div className="text-muted-foreground text-sm">{t('dash.noPast')}</div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'service_bookings' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">
                    {language === 'ar' ? 'حجوزات الخدمات الخاصة بي' : 'My Service Bookings'}
                  </h2>
                  <Link 
                    href="/#services"
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 py-2.5 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-primary/10"
                  >
                    {language === 'ar' ? 'استكشاف وحجز خدمة جديدة' : 'Explore & Book Services'}
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {serviceBookingsList.map((booking) => (
                    <div key={booking.id || Math.random()} className="glass-card p-8 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden group">
                      <div className={`absolute top-0 ${isRtl ? 'left-0' : 'right-0'} w-2 h-full bg-amber-500`} />
                      <div className="space-y-4 flex-1">
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeStyle(booking.status)}`}>
                            {getLocalizedStatus(booking.status)}
                          </span>
                        </div>
                        
                        <div className="space-y-1">
                          <span className="block text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                            {language === 'ar' ? 'الخدمة المحجوزة' : 'Booked Service'}
                          </span>
                          <h3 className="text-2xl font-cinematic font-bold text-foreground">
                            {language === 'ar' 
                              ? (booking.service_title_ar || booking.service_title || 'خدمة إنتاج احترافية')
                              : (booking.service_title || 'Professional Service')}
                          </h3>
                        </div>

                        <div className="flex gap-6 text-sm text-muted-foreground">
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{language === 'ar' ? 'التاريخ' : 'Date'}</span>
                            <span className="text-foreground font-medium">{booking.booking_date}</span>
                          </div>
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{language === 'ar' ? 'الوقت' : 'Time Slot'}</span>
                            <span className="text-foreground font-medium">{booking.time_slot}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end gap-2 text-right">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">{language === 'ar' ? 'المبلغ الإجمالي' : 'Total Amount'}</span>
                        <span className="text-3xl font-cinematic font-bold text-foreground">
                          {language === 'ar' ? `${booking.total_price} ر.س` : `${booking.total_price} SAR`}
                        </span>
                      </div>
                    </div>
                  ))}
                  {serviceBookingsList.length === 0 && (
                    <div className="glass-card p-12 text-center text-muted-foreground rounded-3xl border border-border">
                      <Sparkles className="w-8 h-8 mx-auto mb-3 opacity-50 text-amber-500" />
                      <p>{language === 'ar' ? 'ليس لديك أي حجوزات خدمات حالياً.' : 'You have no service bookings at the moment.'}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'equipment_bookings' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">
                    {language === 'ar' ? 'حجوزات المعدات الخاصة بي' : 'My Equipment Bookings'}
                  </h2>
                  <Link 
                    href="/book-equipment"
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 py-2.5 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-primary/10"
                  >
                    {language === 'ar' ? 'حجز معدات جديدة' : 'Book New Equipment'}
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {eqBookingsList.map((booking) => (
                    <div key={booking.id || Math.random()} className="glass-card p-8 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden group">
                      <div className={`absolute top-0 ${isRtl ? 'left-0' : 'right-0'} w-2 h-full bg-emerald-500`} />
                      <div className="space-y-4 flex-1">
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeStyle(booking.status)}`}>
                            {getLocalizedStatus(booking.status)}
                          </span>
                        </div>
                        
                        <div className="space-y-1">
                          <span className="block text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                            {language === 'ar' ? 'المعدات المحجوزة' : 'Rented Equipment'}
                          </span>
                          <p className="text-lg font-bold text-foreground">
                            {language === 'ar' 
                              ? (booking.equipment_names_ar || booking.equipment_names || []).join(' ، ')
                              : (booking.equipment_names || []).join(', ')}
                          </p>
                        </div>

                        <div className="flex gap-6 text-sm text-muted-foreground">
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{language === 'ar' ? 'تاريخ البدء' : 'Start Date'}</span>
                            <span className="text-foreground font-medium">
                              {booking.booking_date} {booking.start_time ? `(${booking.start_time})` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="block text-xs uppercase tracking-wider mb-1">{language === 'ar' ? 'تاريخ الانتهاء' : 'End Date'}</span>
                            <span className="text-foreground font-medium">
                              {booking.end_date} {booking.end_time ? `(${booking.end_time})` : ''}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end gap-2 text-right">
                        <span className="text-xs text-muted-foreground uppercase tracking-wider">{language === 'ar' ? 'التكلفة الإجمالية' : 'Total Price'}</span>
                        <span className="text-3xl font-cinematic font-bold text-foreground">
                          {language === 'ar' ? `${booking.total_price} ر.س` : `${booking.total_price} SAR`}
                        </span>
                      </div>
                    </div>
                  ))}
                  {eqBookingsList.length === 0 && (
                    <div className="glass-card p-12 text-center text-muted-foreground rounded-3xl border border-border">
                      <Camera className="w-8 h-8 mx-auto mb-3 opacity-50" />
                      <p>{language === 'ar' ? 'ليس لديك أي حجوزات معدات حالياً.' : 'You have no equipment bookings at the moment.'}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'payments' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <h2 className="text-3xl font-cinematic font-bold">{t('dash.paymentsReceipts')}</h2>
                <div className="glass-card p-6 rounded-2xl overflow-x-auto">
                  <table className="w-full text-start">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                        <th className="pb-4 text-start">{t('dash.invoiceId')}</th>
                        <th className="pb-4 text-start">{t('dash.studio')}</th>
                        <th className="pb-4 text-start">{t('dash.date')}</th>
                        <th className="pb-4 text-start">{t('dash.amount')}</th>
                        <th className="pb-4 text-start">{t('dash.status')}</th>
                        <th className="pb-4 text-end">{language === 'ar' ? 'الفاتورة PDF' : 'PDF Receipt'}</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-border">
                      {allPayments.map((item, idx) => (
                        <tr key={item.id + idx} className="hover:bg-white/5 transition-colors">
                          <td className="py-4 font-mono">{item.id}</td>
                          <td className="py-4 font-semibold">
                            {item.name}
                            <span className="block text-xs text-muted-foreground font-normal">{item.type}</span>
                          </td>
                          <td className="py-4">{item.date}</td>
                          <td className="py-4 text-foreground font-semibold">
                            {language === 'ar' ? `${item.amount} ر.س` : `${item.amount} SAR`}
                          </td>
                          <td className="py-4">
                            <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${getStatusBadgeStyle(item.status)}`}>
                              {getLocalizedStatus(item.status)}
                            </span>
                          </td>
                          <td className="py-4 text-end">
                            <button
                              onClick={() => handleDownloadPdf(item.rawId, item.kind)}
                              disabled={downloadingId === item.rawId}
                              className="inline-flex items-center gap-1.5 bg-primary/10 hover:bg-primary text-primary hover:text-white border border-primary/20 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {downloadingId === item.rawId 
                                ? (language === 'ar' ? 'جاري التحميل...' : 'Downloading...') 
                                : (language === 'ar' ? 'تحميل PDF' : 'PDF Receipt')}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {allPayments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-muted-foreground">{t('dash.noInvoices')}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {activeTab === 'favorites' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <h2 className="text-3xl font-cinematic font-bold">{t('dash.savedSpaces')}</h2>
                {savedSpaces.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {savedSpaces.map(studio => (
                      <div key={studio.id} className="glass p-6 rounded-2xl flex gap-4 items-center justify-between">
                        <Link href={`/studio/${studio.id}`} className="flex gap-4 items-center hover:opacity-80 transition-opacity">
                          <img src={studio.images[0] || "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=256"} alt="" className="w-20 h-20 object-cover rounded-xl" />
                          <div>
                            <h3 className="font-bold">{getLocalizedStudioName(studio.name)}</h3>
                            <p className="text-sm text-muted-foreground">
                              {getLocalizedCategory(studio.category)} • {language === 'ar' ? 'السعة' : 'Capacity'} {studio.capacity}
                            </p>
                          </div>
                        </Link>
                        <button
                          onClick={() => handleRemoveFavorite(studio.id)}
                          className="text-xs text-primary hover:underline font-semibold"
                        >
                          {t('dash.remove')}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">{t('dash.noSaved')}</div>
                )}
              </motion.div>
            )}

            {activeTab === 'notifications' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <h2 className="text-3xl font-cinematic font-bold">{t('dash.notifications')}</h2>
                {notifications.length > 0 ? (
                  <div className="space-y-4">
                    {notifications.map((notif) => (
                      <div key={notif.id} className="glass p-5 rounded-2xl flex justify-between items-start gap-4 border border-border">
                        <div>
                          <h4 className="font-bold text-foreground flex items-center gap-2">
                            <span>{notif.title}</span>
                          </h4>
                          <p className="text-sm text-muted-foreground mt-1">{notif.message}</p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0">{notif.time}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">{t('dash.noNotifications')}</div>
                )}
              </motion.div>
            )}

            {activeTab === 'profile' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <h2 className="text-3xl font-cinematic font-bold">{t('dash.profileSettings')}</h2>
                <form onSubmit={handleSaveProfile} className="glass-card p-8 rounded-3xl space-y-6 max-w-xl">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xl font-bold">
                      {(firstName.substring(0,1) || user?.email?.substring(0,1) || 'U').toUpperCase()}
                      {(lastName.substring(0,1) || user?.email?.substring(1,2) || '').toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">
                        {firstName || lastName ? `${firstName} ${lastName}` : (user?.name || (language === 'ar' ? 'مستخدم' : 'User'))}
                      </h3>
                      <p className="text-sm text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>
                  
                  <div className="border-t border-border pt-6 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">{t('dash.firstName')}</label>
                        <input
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full bg-foreground/5 border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary text-foreground"
                          placeholder={t('dash.firstName')}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">{t('dash.lastName')}</label>
                        <input
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full bg-foreground/5 border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary text-foreground"
                          placeholder={t('dash.lastName')}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1">{t('dash.company')}</label>
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        className="w-full bg-foreground/5 border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary text-foreground"
                        placeholder={t('dash.company')}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-4">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="bg-primary hover:bg-primary/95 text-white font-semibold text-sm px-6 py-2.5 rounded-full transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingProfile ? t('dash.saving') : t('dash.saveSettings')}
                    </button>
                    {profileMessage && (
                      <span className={`text-sm ${profileMessage.startsWith('Error') || profileMessage.startsWith('خطأ') ? 'text-red-400' : 'text-green-400'}`}>
                        {profileMessage}
                      </span>
                    )}
                  </div>
                </form>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  </ProtectedRoute>
  )
}
