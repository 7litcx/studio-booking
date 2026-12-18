"use client"
// Updated Admin Dashboard with Service Time and Availability Management

import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import { 
  LayoutDashboard, 
  Video, 
  Users, 
  CreditCard, 
  Ticket, 
  Calendar as CalendarIcon, 
  Search, 
  Plus, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle,
  AlertCircle,
  Trash2,
  Edit3,
  Camera,
  BarChart2,
  Download,
  Clock,
  Sparkles,
  Languages,
  Settings,
  Star,
  Eye,
  Home,
  LogOut,
  Moon,
  Sun,
  Globe,
  AlertTriangle
} from 'lucide-react'
import { translateArabicToEnglish } from '../../lib/translate'
import { useLanguage } from '@/lib/LanguageContext'
import { useAuth } from '@/lib/AuthContext'
import { SarSymbol } from '@/components/SarSymbol'
import * as XLSX from 'xlsx'
import CouponsTab from './components/CouponsTab'
import SettingsTab from './components/SettingsTab'
import ReviewsTab from './components/ReviewsTab'
import ConfirmActionModal from './components/ConfirmActionModal'
import BookingDetailsModal, { type BookingDetailRecord } from './components/BookingDetailsModal'
import ManualBookingModal from './components/ManualBookingModal'
import {
  splitCustomerNameAndPhone,
  resolvePaymentMethodLabel,
  resolveStudioDisplayName,
  computeMonthlyRevenueSummary,
  computeActualUtilization,
} from '@/lib/adminAnalytics'
import { 
  getStudioAvailability, 
  setStudioAvailability, 
  toggleDateAvailability, 
  formatDate,
  getStudios,
  saveStudio,
  deleteStudioDetailed,
  getBookings,
  getAdminBookings,
  updateAdminBookingStatus,
  getCoupons,
  getEquipment,
  saveEquipmentItem,
  deleteEquipmentItem,
  getEquipmentBookings,
  getServices,
  saveServiceItem,
  deleteServiceItem,
  getServiceBookings
} from '../../lib/availability'
import type { Studio, Booking, Coupon, EquipmentItem, EquipmentBooking, ServiceItem, ServiceBooking } from '../../lib/availability'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient'
import { Button } from '../../components/ui/button'
import ProtectedRoute from '../../components/ProtectedRoute'
import { toast } from 'sonner'

const MONTH_NAMES = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ar: ['يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
}

const WEEKDAY_NAMES = {
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  ar: ['أح', 'اث', 'ثل', 'أر', 'خم', 'جم', 'سب']
}

const getSlotEndTime = (slot: string): string => {
  if (!slot) return ''
  const [hourStr, minStr] = slot.split(':')
  let hour = parseInt(hourStr, 10)
  let min = parseInt(minStr, 10) + 30
  if (min >= 60) {
    min -= 60
    hour += 1
  }
  return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

const generateUUID = (): string => {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

export default function Admin() {
  const { t, language, setLanguage } = useLanguage()
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState('overview')
  const [isDataLoading, setIsDataLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMonth, setFilterMonth] = useState('all')
  const [filterYear, setFilterYear] = useState('all')
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null)
  const [detailBooking, setDetailBooking] = useState<BookingDetailRecord | null>(null)
  const [isManualBookingOpen, setIsManualBookingOpen] = useState(false)
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState<string | null>(null)
  const [confirmState, setConfirmState] = useState<{
    open: boolean
    title: string
    description: string
    confirmLabel: string
    danger?: boolean
    loading?: boolean
    onConfirm: () => Promise<void> | void
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: '',
    onConfirm: () => {},
  })

  // Availability Modal states
  const [selectedStudioForAvailability, setSelectedStudioForAvailability] = useState<{ id: string; name: string; kind: 'studio' | 'service' } | null>(null)
  const [selectedStudioAvailability, setSelectedStudioAvailability] = useState<string[]>([])
  const [blockedMaintenanceDates, setBlockedMaintenanceDates] = useState<string[]>([])
  const [isSavingAvailability, setIsSavingAvailability] = useState(false)
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date())

  // Studios dynamic state loaded from localStorage/Supabase
  const [studios, setStudios] = useState<Studio[]>([])
  const studiosMap = useMemo(() => new Map(studios.map(s => [String(s.id), s])), [studios])
  
  // Bookings state
  const [bookings, setBookings] = useState<Booking[]>([])

  // Studio Add/Edit Modal states
  const [isStudioModalOpen, setIsStudioModalOpen] = useState(false)
  const [editingStudio, setEditingStudio] = useState<Studio | null>(null)
  
  // Advanced form states
  const [studioName, setStudioName] = useState('')
  const [studioNameAr, setStudioNameAr] = useState('')
  const [studioCategory, setStudioCategory] = useState('Photography')
  const [studioCategoryAr, setStudioCategoryAr] = useState('التصوير الفوتوغرافي')
  const [studioDesc, setStudioDesc] = useState('')
  const [studioDescAr, setStudioDescAr] = useState('')
  const [studioPrice, setStudioPrice] = useState(100)
  const [studioCapacity, setStudioCapacity] = useState(15)
  const [studioLocation, setStudioLocation] = useState('')
  const [studioLocationAr, setStudioLocationAr] = useState('')
  const [studioOpenTime, setStudioOpenTime] = useState('09:00')
  const [studioCloseTime, setStudioCloseTime] = useState('22:00')
  const [studioHalfDayPrice, setStudioHalfDayPrice] = useState('')
  const [studioFullDayPrice, setStudioFullDayPrice] = useState('')
  const [amenitiesText, setAmenitiesText] = useState('')
  const [amenitiesArText, setAmenitiesArText] = useState('')
  const [equipmentText, setEquipmentText] = useState('')
  const [equipmentArText, setEquipmentArText] = useState('')
  
  const [modalSubTab, setModalSubTab] = useState<'basic' | 'media' | 'details'>('basic')
  const [uploadedImages, setUploadedImages] = useState<string[]>([])

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    Array.from(files).forEach(file => {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        toast.error(language === 'ar' ? 'نوع الملف غير مدعوم. يرجى اختيار صورة JPG أو PNG أو WebP' : 'Unsupported file type. Please select a JPG, PNG, or WebP image.')
        return
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error(language === 'ar' ? 'حجم الصورة كبير جداً (الحد الأقصى 5 ميجابايت)' : 'Image is too large (maximum 5MB allowed).')
        return
      }

      const reader = new FileReader()
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setUploadedImages(prev => [...prev, reader.result as string])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  const handleRemoveImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index))
  }

  const handleEquipmentImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error(language === 'ar' ? 'نوع الملف غير مدعوم. يرجى اختيار صورة JPG أو PNG أو WebP' : 'Unsupported file type. Please select a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error(language === 'ar' ? 'حجم الصورة كبير جداً (الحد الأقصى 5 ميجابايت)' : 'Image is too large (maximum 5MB allowed).')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setEqImage(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveEquipmentImage = () => {
    setEqImage('')
  }

  // Customers state
  const [suspendedEmails, setSuspendedEmails] = useState<string[]>([])

  useEffect(() => {
    try {
      const stored = localStorage.getItem('admin_suspended_emails')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) setSuspendedEmails(parsed)
      }
    } catch {
      // Ignore malformed storage
    }
  }, [])
  const [customers, setCustomers] = useState<{
    id: string
    name: string
    email: string
    phone: string
    bookings: number
    joined: string
    status: string
    isVip?: boolean
  }[]>([])

  // Payments state
  const [payments, setPayments] = useState<{
    id: string
    rawId: string
    kind: 'studio' | 'equipment' | 'service'
    invoice: string
    customer: string
    amount: number
    date: string
    dateRaw: string
    method: string
    status: string
  }[]>([])

  // Coupons state with persistence
  const [coupons, setCoupons] = useState<Coupon[]>([])

  // Equipment bookings state
  const [equipmentBookings, setEquipmentBookings] = useState<EquipmentBooking[]>([])
  const [serviceBookings, setServiceBookings] = useState<ServiceBooking[]>([])
  const [bookingSubTab, setBookingSubTab] = useState<'studio' | 'equipment' | 'service'>('studio')

  // Equipment states
  const [equipment, setEquipment] = useState<EquipmentItem[]>([])
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false)
  const [editingEquipment, setEditingEquipment] = useState<EquipmentItem | null>(null)
  const [eqId, setEqId] = useState('')
  const [eqName, setEqName] = useState('')
  const [eqNameAr, setEqNameAr] = useState('')
  const [eqCategory, setEqCategory] = useState('Cameras & Lenses')
  const [eqCategoryAr, setEqCategoryAr] = useState('الكاميرات والعدسات')
  const [eqDesc, setEqDesc] = useState('')
  const [eqDescAr, setEqDescAr] = useState('')
  const [eqPrice, setEqPrice] = useState(50)
  const [eqImage, setEqImage] = useState('')
  const [eqStatus, setEqStatus] = useState('Available')

  // Services states
  const [services, setServices] = useState<ServiceItem[]>([])
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<ServiceItem | null>(null)

  const [serviceId, setServiceId] = useState('')
  const [serviceTitle, setServiceTitle] = useState('')
  const [serviceTitleAr, setServiceTitleAr] = useState('')
  const [serviceCategory, setServiceCategory] = useState('Photography')
  const [serviceCategoryAr, setServiceCategoryAr] = useState('التصوير الفوتوغرافي')
  const [servicePrice, setServicePrice] = useState(500)
  const [servicePriceLabel, setServicePriceLabel] = useState('Per session')
  const [servicePriceLabelAr, setServicePriceLabelAr] = useState('لكل جلسة')
  const [serviceDesc, setServiceDesc] = useState('')
  const [serviceDescAr, setServiceDescAr] = useState('')
  const [serviceImage, setServiceImage] = useState('/services/product-photography.png')
  const [serviceStatus, setServiceStatus] = useState('Available')
  const [serviceDuration, setServiceDuration] = useState<number>(2)
  const [serviceSlots, setServiceSlots] = useState<string[]>([
    "09:00 AM - 12:00 PM",
    "01:00 PM - 04:00 PM",
    "05:00 PM - 08:00 PM"
  ])
  const [newServiceSlotInput, setNewServiceSlotInput] = useState('')

  const loadAllData = useCallback(async () => {
    const fetchStudios = async (): Promise<Studio[]> => {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase.from('studios').select('*').order('id', { ascending: true })
          if (data && !error) {
            return data.map((s: any) => ({
              id: String(s.id),
              name: s.name,
              nameAr: s.name_ar || s.name,
              category: s.category,
              categoryAr: s.category_ar || s.category,
              desc: s.desc || '',
              descAr: s.desc_ar || s.desc || '',
              price: Number(s.price),
              capacity: Number(s.capacity),
              rating: Number(s.rating || 5.0),
              images: s.images || [],
              amenities: s.amenities || [],
              amenitiesAr: s.amenities_ar || [],
              equipment: s.equipment || [],
              equipmentAr: s.equipment_ar || [],
              location: s.location || '',
              locationAr: s.location_ar || '',
              maintenance_periods: s.maintenance_periods || [],
              openTime: s.open_time || '09:00',
              closeTime: s.close_time || '22:00',
              closedWeekdays: Array.isArray(s.closed_weekdays) ? s.closed_weekdays : [],
              halfDayPrice: s.half_day_price !== null && s.half_day_price !== undefined ? Number(s.half_day_price) : null,
              fullDayPrice: s.full_day_price !== null && s.full_day_price !== undefined ? Number(s.full_day_price) : null,
              isActive: s.is_active !== false,
            }))
          }
        } catch (e) {
          console.error("Error loading studios in admin:", e)
        }
      }
      return await getStudios()
    }

    try {
      const [adminRes, cList, eqList, sList, stList] = await Promise.all([
        getAdminBookings(),
        getCoupons(),
        getEquipment(),
        getServices(),
        fetchStudios()
      ])

      const bList = adminRes.studio.length > 0 ? adminRes.studio : await getBookings()
      const eqBList = adminRes.equipment.length > 0 ? adminRes.equipment : await getEquipmentBookings()
      const sBList = adminRes.service.length > 0 ? adminRes.service : await getServiceBookings()

      setBookings(bList)
      setCoupons(cList)
      setEquipment(eqList)
      setEquipmentBookings(eqBList)
      setServices(sList)
      setServiceBookings(sBList)
      setStudios(stList)
    } catch (err) {
      console.error("Error in parallel loadAllData:", err)
    } finally {
      setIsDataLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAllData()

    // Real-time synchronization across all booking types
    const sb = supabase
    if (isSupabaseConfigured && sb) {
      const studioChannel = sb
        .channel('admin_realtime_bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, async () => {
          const adminRes = await getAdminBookings()
          setBookings(adminRes.studio.length > 0 ? adminRes.studio : await getBookings())
        })
        .subscribe()

      const eqChannel = sb
        .channel('admin_realtime_eq_bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_equipment' }, async () => {
          const adminRes = await getAdminBookings()
          setEquipmentBookings(adminRes.equipment.length > 0 ? adminRes.equipment : await getEquipmentBookings())
        })
        .subscribe()

      const srvChannel = sb
        .channel('admin_realtime_srv_bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_services' }, async () => {
          const adminRes = await getAdminBookings()
          setServiceBookings(adminRes.service.length > 0 ? adminRes.service : await getServiceBookings())
        })
        .subscribe()

      return () => {
        sb.removeChannel(studioChannel)
        sb.removeChannel(eqChannel)
        sb.removeChannel(srvChannel)
      }
    }
  }, [loadAllData])

  // Calculate dynamic customers and payments strictly from real bookings
  useEffect(() => {
    const allUnified = [
      ...bookings.map(b => ({ kind: 'studio' as const, row: b })),
      ...equipmentBookings.map(b => ({ kind: 'equipment' as const, row: b })),
      ...serviceBookings.map(b => ({ kind: 'service' as const, row: b })),
    ]

    if (allUnified.length === 0) {
      setCustomers([])
      setPayments([])
      return
    }

    const customerMap = new Map<string, {
      id: string
      name: string
      email: string
      phone: string
      bookings: number
      joined: string
      status: string
      isVip?: boolean
    }>()

    allUnified.forEach(({ row }) => {
      const email = (row.customer_email || '').trim().toLowerCase()
      if (!email) return
      const dateObj = row.created_at ? new Date(row.created_at) : new Date()
      const dateStr = dateObj.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })

      const { name: parsedName, phone: parsedPhone } = splitCustomerNameAndPhone(row.customer_name, (row as any).customer_phone)
      const existing = customerMap.get(email)
      if (existing) {
        existing.bookings += 1
        if (parsedPhone !== '—') existing.phone = parsedPhone
      } else {
        let hash = 0
        for (let i = 0; i < email.length; i++) {
          hash = (hash * 31 + email.charCodeAt(i)) % 9000
        }
        const stableCode = 1000 + Math.abs(hash)
        customerMap.set(email, {
          id: `CUST-${stableCode}`,
          name: parsedName,
          email: row.customer_email || email,
          phone: parsedPhone,
          bookings: 1,
          joined: dateStr,
          status: suspendedEmails.includes(email) ? 'Suspended' : 'Active',
          isVip: false,
        })
      }
    })

    customerMap.forEach(cust => {
      cust.isVip = cust.bookings >= 2
    })
    setCustomers(Array.from(customerMap.values()))

    const derivedPayments = allUnified
      .map(({ kind, row }, idx) => {
        const dateObj = row.created_at ? new Date(row.created_at) : new Date()
        const dateStr = dateObj.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        })
        const rawId = row.id || String(idx).padStart(8, '0')
        const cleanId = rawId.length > 8 ? rawId.substring(0, 8) : rawId
        const { name: parsedName } = splitCustomerNameAndPhone(row.customer_name, (row as any).customer_phone)
        const prefix = kind === 'studio' ? 'ST' : kind === 'equipment' ? 'EQ' : 'SRV'
        const statusRaw = (row.status || '').toLowerCase()
        const payStatus =
          statusRaw === 'confirmed' || statusRaw === 'completed'
            ? 'Paid'
            : statusRaw === 'cancelled'
            ? 'Refunded'
            : 'Pending'

        return {
          id: `TXN-${prefix}-${cleanId.toUpperCase()}`,
          rawId,
          kind,
          invoice: `INV-${cleanId.toUpperCase()}`,
          customer: parsedName,
          amount: Number(row.total_price || 0),
          date: dateStr,
          dateRaw: row.booking_date || (row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)),
          method: resolvePaymentMethodLabel((row as any).payment_method, language as 'ar' | 'en'),
          status: payStatus,
        }
      })
      .sort((a, b) => (b.dateRaw || '').localeCompare(a.dateRaw || ''))

    setPayments(derivedPayments)
  }, [bookings, equipmentBookings, serviceBookings, language, suspendedEmails])

  const handleToggleCustomerStatus = (id: string) => {
    const cust = customers.find(c => c.id === id)
    if (!cust) return
    const email = cust.email.toLowerCase()
    setSuspendedEmails(prev => {
      const next = prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]
      try {
        localStorage.setItem('admin_suspended_emails', JSON.stringify(next))
      } catch {
        // Ignore storage quota issues
      }
      return next
    })
  }

  const executeRefundPayment = async (pay: { id: string; rawId: string; kind: 'studio' | 'equipment' | 'service'; customer: string; amount: number }) => {
    const ok = await updateAdminBookingStatus(pay.kind, pay.rawId, 'Cancelled', { is_refund: true })
    if (!ok) {
      toast.error(language === 'ar' ? 'فشل استرداد المبلغ وتحديث الحالة' : 'Failed to process refund')
      return
    }
    if (pay.kind === 'studio') {
      setBookings(prev => prev.map(b => b.id === pay.rawId ? { ...b, status: 'Cancelled' } : b))
    } else if (pay.kind === 'equipment') {
      setEquipmentBookings(prev => prev.map(b => b.id === pay.rawId ? { ...b, status: 'Cancelled' } : b))
    } else {
      setServiceBookings(prev => prev.map(b => b.id === pay.rawId ? { ...b, status: 'Cancelled' } : b))
    }
    toast.success(language === 'ar' ? 'تم استرداد المبلغ وإلغاء الحجز وإرسال إشعار للعميل' : 'Payment refunded, booking cancelled, and customer notified')
  }

  const handleRefundPayment = (id: string) => {
    const pay = payments.find(p => p.id === id)
    if (!pay) return
    const isAr = language === 'ar'
    setConfirmState({
      open: true,
      title: isAr ? `تأكيد استرداد ${pay.amount.toLocaleString()} ر.س` : `Confirm Refund (${pay.amount.toLocaleString()} SAR)`,
      description: isAr
        ? `سيتم إلغاء حجز العميل (${pay.customer}) وتسجيل عملية استرداد للمبلغ ${pay.amount.toLocaleString()} ر.س في سجل المراجعة.`
        : `This will cancel ${pay.customer}'s booking and record a refund of ${pay.amount.toLocaleString()} SAR in the audit log.`,
      confirmLabel: isAr ? 'نعم، استرد المبلغ' : 'Yes, Refund',
      danger: true,
      onConfirm: async () => {
        await executeRefundPayment(pay)
        setConfirmState(prev => ({ ...prev, open: false }))
      }
    })
  }

  const applyBookingStatusChange = async (kind: 'studio' | 'equipment' | 'service', bookingId: string, newStatus: string) => {
    const validStatuses = ['Pending', 'Confirmed', 'Cancelled', 'Completed'] as const
    if (!validStatuses.includes(newStatus as any)) return

    const ok = await updateAdminBookingStatus(kind, bookingId, newStatus as any)
    if (!ok) {
      toast.error(language === 'ar' ? 'فشل تحديث الحالة في قاعدة البيانات' : 'Failed to update status in database')
      return
    }

    if (kind === 'studio') {
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: newStatus } : b))
    } else if (kind === 'equipment') {
      setEquipmentBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: newStatus } : b))
    } else {
      setServiceBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: newStatus } : b))
    }
    toast.success(language === 'ar' ? 'تم تحديث حالة الحجز بنجاح!' : 'Booking status updated successfully!')
  }

  const handleUpdateBookingStatus = (bookingId: string, newStatus: string) => {
    const isAr = language === 'ar'
    if (newStatus === 'Cancelled') {
      setConfirmState({
        open: true,
        title: isAr ? 'تأكيد إلغاء الحجز' : 'Confirm Booking Cancellation',
        description: isAr
          ? 'سيتم إلغاء هذا الحجز وإشعار العميل بذلك وتحرير الأوقات المحجوزة.'
          : 'This will cancel the booking, notify the customer, and release the booked slots.',
        confirmLabel: isAr ? 'نعم، إلغاء الحجز' : 'Cancel Booking',
        danger: true,
        onConfirm: async () => {
          await applyBookingStatusChange('studio', bookingId, 'Cancelled')
          setConfirmState(prev => ({ ...prev, open: false }))
        }
      })
      return
    }
    void applyBookingStatusChange('studio', bookingId, newStatus)
  }

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!eqName || !eqNameAr || !eqPrice) {
      toast.error(language === 'ar' ? "يرجى ملء جميع الحقول المطلوبة!" : "Please fill all required fields!")
      return
    }

    const itemToSave: EquipmentItem = {
      id: editingEquipment ? editingEquipment.id : (eqId || generateUUID()),
      name: eqName,
      nameAr: eqNameAr,
      category: eqCategory,
      categoryAr: eqCategoryAr,
      desc: eqDesc,
      descAr: eqDescAr,
      price: Number(eqPrice),
      image: eqImage || "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=600",
      status: eqStatus
    }

    const success = await saveEquipmentItem(itemToSave)
    if (success) {
      toast.success(language === 'ar' ? "تم حفظ المعدة بنجاح!" : "Equipment saved successfully!")
      const updatedList = await getEquipment()
      setEquipment(updatedList)
      setIsEquipmentModalOpen(false)
      // Reset form
      setEditingEquipment(null)
      setEqId('')
      setEqName('')
      setEqNameAr('')
      setEqDesc('')
      setEqDescAr('')
      setEqPrice(50)
      setEqImage('')
      setEqStatus('Available')
    } else {
      toast.error(language === 'ar' ? "فشل حفظ المعدة في قاعدة البيانات." : "Failed to save equipment to database.")
    }
  }

  const handleDeleteEquipment = (id: string) => {
    const item = equipment.find(e => e.id === id)
    const itemName = item ? (language === 'ar' ? item.nameAr : item.name) : id
    const isAr = language === 'ar'
    setConfirmState({
      open: true,
      title: isAr ? `حذف المعدة: ${itemName}` : `Delete Equipment: ${itemName}`,
      description: isAr
        ? 'سيتم حذف هذه المعدة من كتالوج التأجير نهائياً.'
        : 'This equipment item will be permanently removed from the rental catalog.',
      confirmLabel: isAr ? 'نعم، احذف' : 'Delete',
      danger: true,
      onConfirm: async () => {
        const success = await deleteEquipmentItem(id)
        if (success) {
          toast.success(isAr ? "تم حذف المعدة بنجاح!" : "Equipment deleted successfully!")
          const updatedList = await getEquipment()
          setEquipment(updatedList)
        } else {
          toast.error(isAr ? "فشل حذف المعدة من قاعدة البيانات" : "Failed to delete equipment from database")
        }
        setConfirmState(prev => ({ ...prev, open: false }))
      }
    })
  }

  const openAddEquipmentModal = () => {
    setEditingEquipment(null)
    setEqId(generateUUID())
    setEqName('')
    setEqNameAr('')
    setEqCategory('Cameras & Lenses')
    setEqCategoryAr('الكاميرات والعدسات')
    setEqDesc('')
    setEqDescAr('')
    setEqPrice(50)
    setEqImage('')
    setEqStatus('Available')
    setIsEquipmentModalOpen(true)
  }

  const openEditEquipmentModal = (item: EquipmentItem) => {
    setEditingEquipment(item)
    setEqId(item.id)
    setEqName(item.name)
    setEqNameAr(item.nameAr)
    setEqCategory(item.category)
    setEqCategoryAr(item.categoryAr)
    setEqDesc(item.desc)
    setEqDescAr(item.descAr)
    setEqPrice(item.price)
    setEqImage(item.image)
    setEqStatus(item.status)
    setIsEquipmentModalOpen(true)
  }

  const handleAddStudioClick = () => {
    setEditingStudio(null)
    setStudioName('')
    setStudioNameAr('')
    setStudioCategory('Photography')
    setStudioCategoryAr('التصوير الفوتوغرافي')
    setStudioDesc('')
    setStudioDescAr('')
    setStudioPrice(100)
    setStudioCapacity(15)
    setStudioLocation('')
    setStudioLocationAr('')
    setStudioOpenTime('09:00')
    setStudioCloseTime('22:00')
    setStudioHalfDayPrice('')
    setStudioFullDayPrice('')
    setUploadedImages([])
    setAmenitiesText('')
    setAmenitiesArText('')
    setEquipmentText('')
    setEquipmentArText('')
    setModalSubTab('basic')
    setIsStudioModalOpen(true)
  }

  const handleEditStudioClick = (studio: Studio) => {
    setEditingStudio(studio)
    setStudioName(studio.name)
    setStudioNameAr(studio.nameAr || '')
    setStudioCategory(studio.category)
    setStudioCategoryAr(studio.categoryAr || '')
    setStudioDesc(studio.desc || '')
    setStudioDescAr(studio.descAr || '')
    setStudioPrice(studio.price)
    setStudioCapacity(studio.capacity || 15)
    setStudioLocation(studio.location || '')
    setStudioLocationAr(studio.locationAr || '')
    setStudioOpenTime(studio.openTime || '09:00')
    setStudioCloseTime(studio.closeTime || '22:00')
    setStudioHalfDayPrice(studio.halfDayPrice !== null && studio.halfDayPrice !== undefined ? String(studio.halfDayPrice) : '')
    setStudioFullDayPrice(studio.fullDayPrice !== null && studio.fullDayPrice !== undefined ? String(studio.fullDayPrice) : '')
    setUploadedImages(studio.images || [])
    setAmenitiesText((studio.amenities || []).join('\n'))
    setAmenitiesArText((studio.amenitiesAr || []).join('\n'))
    setEquipmentText((studio.equipment || []).join('\n'))
    setEquipmentArText((studio.equipmentAr || []).join('\n'))
    setModalSubTab('basic')
    setIsStudioModalOpen(true)
  }

  const handleDeleteStudio = (studioId: string) => {
    const target = studios.find(s => s.id === studioId)
    const studioDisplay = target ? (language === 'ar' ? target.nameAr || target.name : target.name) : studioId
    const isAr = language === 'ar'
    setConfirmState({
      open: true,
      title: isAr ? `حذف الاستوديو: ${studioDisplay}` : `Delete Studio: ${studioDisplay}`,
      description: isAr
        ? 'في حال وجود حجوزات سابقة لهذا الاستوديو لن يُسمح بالحذف لحماية الفواتير، ويمكنك أرشفته بدلاً من ذلك.'
        : 'Studios with historical bookings are protected from hard deletion; we will offer archiving instead.',
      confirmLabel: isAr ? 'متابعة الحذف' : 'Delete Studio',
      danger: true,
      onConfirm: async () => {
        const res = await deleteStudioDetailed(studioId)
        if (res.ok) {
          setStudios(prev => prev.filter(s => s.id !== studioId))
          toast.success(isAr ? 'تم حذف الاستوديو بنجاح!' : 'Studio deleted successfully!')
          setConfirmState(prev => ({ ...prev, open: false }))
          return
        }
        if (res.conflict && target) {
          setConfirmState({
            open: true,
            title: isAr ? 'الاستوديو مرتبط بحجوزات سابقة' : 'Studio Has Existing Bookings',
            description: isAr
              ? `الاستوديو "${studioDisplay}" مرتبط بفواتير وحجوزات مسجلة. هل ترغب في أرشفته (إخفاؤه من الحجوزات الجديدة) بدلاً من الحذف؟`
              : `"${studioDisplay}" has historical bookings. Archive it so no new bookings can be made while keeping invoice records intact?`,
            confirmLabel: isAr ? 'أرشفة الاستوديو' : 'Archive Studio',
            danger: false,
            onConfirm: async () => {
              const archived = { ...target, isActive: false }
              const saved = await saveStudio(archived)
              if (saved) {
                setStudios(prev => prev.map(s => s.id === target.id ? archived : s))
                toast.success(isAr ? 'تمت أرشفة الاستوديو بنجاح' : 'Studio archived successfully')
              } else {
                toast.error(isAr ? 'تعذر أرشفة الاستوديو' : 'Failed to archive studio')
              }
              setConfirmState(prev => ({ ...prev, open: false }))
            }
          })
          return
        }
        toast.error(isAr ? 'فشل حذف الاستوديو من قاعدة البيانات' : 'Failed to delete studio')
        setConfirmState(prev => ({ ...prev, open: false }))
      }
    })
  }

  const handleSaveStudio = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!studioName.trim()) return

    const parsedAmenities = amenitiesText.split('\n').map(l => l.trim()).filter(Boolean)
    const parsedAmenitiesAr = amenitiesArText.split('\n').map(l => l.trim()).filter(Boolean)
    const parsedEquipment = equipmentText.split('\n').map(l => l.trim()).filter(Boolean)
    const parsedEquipmentAr = equipmentArText.split('\n').map(l => l.trim()).filter(Boolean)

    const finalImages = uploadedImages.length > 0 ? uploadedImages : [
      "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop"
    ]

    const targetId = editingStudio ? editingStudio.id : String(Date.now())
    const updatedStudio: Studio = {
      id: targetId,
      name: studioName,
      nameAr: studioNameAr,
      category: studioCategory,
      categoryAr: studioCategoryAr,
      desc: studioDesc,
      descAr: studioDescAr,
      price: Number(studioPrice),
      capacity: Number(studioCapacity),
      rating: editingStudio?.rating || 5.0,
      images: finalImages,
      amenities: parsedAmenities,
      amenitiesAr: parsedAmenitiesAr,
      equipment: parsedEquipment,
      equipmentAr: parsedEquipmentAr,
      location: studioLocation,
      locationAr: studioLocationAr,
      openTime: studioOpenTime || '09:00',
      closeTime: studioCloseTime || '22:00',
      halfDayPrice: studioHalfDayPrice ? Number(studioHalfDayPrice) : null,
      fullDayPrice: studioFullDayPrice ? Number(studioFullDayPrice) : null,
      maintenance_periods: editingStudio?.maintenance_periods || [],
      isActive: editingStudio?.isActive ?? true,
    }

    const previousStudios = [...studios]
    const nextStudios = editingStudio
      ? studios.map(s => s.id === editingStudio.id ? updatedStudio : s)
      : [...studios, updatedStudio]

    setStudios(nextStudios)
    setIsStudioModalOpen(false)

    const ok = await saveStudio(updatedStudio)
    if (ok) {
      toast.success(
        language === 'ar'
          ? "تم حفظ الاستوديو بنجاح في قاعدة البيانات!"
          : "Studio saved successfully in the database!"
      )
      return
    }

    const sb = supabase
    if (isSupabaseConfigured && sb) {
      const { error } = await sb.from('studios').upsert({
        id: targetId,
        name: studioName,
        name_ar: studioNameAr,
        category: studioCategory,
        category_ar: studioCategoryAr,
        desc: studioDesc,
        desc_ar: studioDescAr,
        price: Number(studioPrice),
        capacity: Number(studioCapacity),
        rating: editingStudio?.rating || 5.0,
        images: finalImages,
        amenities: parsedAmenities,
        amenities_ar: parsedAmenitiesAr,
        equipment: parsedEquipment,
        equipment_ar: parsedEquipmentAr
      })
      if (error) {
        toast.error(
          language === 'ar'
            ? `فشل حفظ الاستوديو في قاعدة البيانات: ${error.message}`
            : `Failed to save studio in database: ${error.message}`
        )
        setStudios(previousStudios)
      } else {
        toast.success(language === 'ar' ? "تم حفظ الاستوديو بنجاح!" : "Studio saved successfully!")
      }
    } else {
      toast.error(language === 'ar' ? "فشل حفظ الاستوديو في قاعدة البيانات" : "Failed to save studio")
      setStudios(previousStudios)
    }
  }

  const getYearAndMonth = (dateStr?: string) => {
    if (!dateStr) return { year: null, month: null }
    const parts = dateStr.split('-')
    if (parts.length >= 2) {
      const y = parseInt(parts[0], 10)
      const m = parseInt(parts[1], 10)
      if (!isNaN(y) && !isNaN(m)) {
        return { year: y, month: m }
      }
    }
    const d = new Date(dateStr)
    if (!isNaN(d.getTime())) {
      return { year: d.getFullYear(), month: d.getMonth() + 1 }
    }
    return { year: null, month: null }
  }

  const chartSummary = useMemo(
    () =>
      computeMonthlyRevenueSummary(
        bookings,
        equipmentBookings,
        serviceBookings,
        language as 'ar' | 'en'
      ),
    [bookings, equipmentBookings, serviceBookings, language]
  )
  const chartData = chartSummary.points

  // Available years dynamically from bookings
  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())])
    ;[...bookings, ...equipmentBookings, ...serviceBookings].forEach(b => {
      const { year } = getYearAndMonth(b.booking_date)
      if (year) years.add(String(year))
    })
    return Array.from(years).sort((a, b) => Number(b) - Number(a))
  }, [bookings, equipmentBookings, serviceBookings])

  // Base filtered bookings list based on Month and Year
  const dateFilteredBookings = bookings.filter(b => {
    if (filterMonth !== 'all' || filterYear !== 'all') {
      const { year, month } = getYearAndMonth(b.booking_date)
      if (filterYear !== 'all' && String(year) !== filterYear) return false
      if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    }
    return true
  })

  const dateFilteredEquipmentBookings = equipmentBookings.filter(eb => {
    if (filterMonth !== 'all' || filterYear !== 'all') {
      const { year, month } = getYearAndMonth(eb.booking_date)
      if (filterYear !== 'all' && String(year) !== filterYear) return false
      if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    }
    return true
  })

  const dateFilteredServiceBookings = serviceBookings.filter(sb => {
    if (filterMonth !== 'all' || filterYear !== 'all') {
      const { year, month } = getYearAndMonth(sb.booking_date)
      if (filterYear !== 'all' && String(year) !== filterYear) return false
      if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    }
    return true
  })

  // Date-filtered payments for stats
  const dateFilteredPayments = payments.filter(p => {
    if (filterMonth !== 'all' || filterYear !== 'all') {
      const { year, month } = getYearAndMonth(p.dateRaw)
      if (filterYear !== 'all' && String(year) !== filterYear) return false
      if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    }
    return true
  })

  const nonCancelledStudio = dateFilteredBookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled')
  const nonCancelledEq = dateFilteredEquipmentBookings.filter(eb => (eb.status || '').toLowerCase() !== 'cancelled')
  const nonCancelledSrv = dateFilteredServiceBookings.filter(sb => (sb.status || '').toLowerCase() !== 'cancelled')

  const confirmedRevenue =
    nonCancelledStudio.filter(b => b.status === 'Confirmed' || b.status === 'Completed').reduce((s, b) => s + Number(b.total_price || 0), 0) +
    nonCancelledEq.filter(b => b.status === 'Confirmed' || b.status === 'Completed').reduce((s, b) => s + Number(b.total_price || 0), 0) +
    nonCancelledSrv.filter(b => b.status === 'Confirmed' || b.status === 'Completed').reduce((s, b) => s + Number(b.total_price || 0), 0)

  const pendingRevenue =
    nonCancelledStudio.filter(b => !b.status || b.status.toLowerCase().includes('pend')).reduce((s, b) => s + Number(b.total_price || 0), 0) +
    nonCancelledEq.filter(b => !b.status || b.status.toLowerCase().includes('pend')).reduce((s, b) => s + Number(b.total_price || 0), 0) +
    nonCancelledSrv.filter(b => !b.status || b.status.toLowerCase().includes('pend')).reduce((s, b) => s + Number(b.total_price || 0), 0)

  const computedRevenue = confirmedRevenue + pendingRevenue

  const uniqueCustomersCount = new Set(
    [...nonCancelledStudio, ...nonCancelledEq, ...nonCancelledSrv]
      .map(b => (b.customer_email || '').trim().toLowerCase())
      .filter(Boolean)
  ).size

  const actualUtilizationPct = useMemo(
    () => computeActualUtilization(bookings, studios),
    [bookings, studios]
  )

  const ANALYTICS = {
    revenue: `${computedRevenue.toLocaleString()} ر.س`,
    confirmedRevenue: `${confirmedRevenue.toLocaleString()} ر.س`,
    pendingRevenue: `${pendingRevenue.toLocaleString()} ر.س`,
    bookings: String(nonCancelledStudio.length + nonCancelledEq.length + nonCancelledSrv.length),
    utilization: `${actualUtilizationPct}%`,
    customers: String(uniqueCustomersCount)
  }

  // Calculate payment stats based on derived payments
  const totalPaid = dateFilteredPayments.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0)
  const totalPending = dateFilteredPayments.filter(p => p.status === 'Pending').reduce((sum, p) => sum + p.amount, 0)
  const totalRefunded = dateFilteredPayments.filter(p => p.status === 'Refunded').reduce((sum, p) => sum + p.amount, 0)

  const filteredBookings = bookings.filter(b => {
    const resolvedStudio = resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, language as 'ar' | 'en')
    const matchesSearch = (b.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      resolvedStudio.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.studio_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.id || '').toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false

    const { year, month } = getYearAndMonth(b.booking_date)
    if (filterYear !== 'all' && String(year) !== filterYear) return false
    if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    return true
  }).map(b => {
    const { name: parsedName, phone: parsedPhone } = splitCustomerNameAndPhone(b.customer_name, (b as any).customer_phone)
    const studioDisplay = resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, language as 'ar' | 'en')
    return {
      id: b.id || 'BK-NEW',
      customer: parsedName,
      customerPhone: parsedPhone,
      email: b.customer_email || '',
      studio: studioDisplay,
      date: b.booking_date,
      bookingDate: b.booking_date,
      timeSlots: Array.isArray(b.time_slots) ? b.time_slots : [],
      revenue: b.total_price,
      paymentMethod: (b as any).payment_method || '',
      guests: (b as any).guests,
      status: b.status
    }
  })

  const filteredEquipmentBookings = equipmentBookings.filter(b => {
    // Search query filter
    const matchesSearch = (b.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.customer_email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.id || '').toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false

    // Month/Year filter
    const { year, month } = getYearAndMonth(b.booking_date)
    if (filterYear !== 'all' && String(year) !== filterYear) return false
    if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    return true
  }).map(b => {
    return {
      id: b.id || 'EQ-NEW',
      customer: b.customer_name || 'Guest User',
      email: b.customer_email || '',
      equipment: language === 'ar' ? (b.equipment_names_ar || b.equipment_names || []).join(' ، ') : (b.equipment_names || []).join(', '),
      equipmentNames: b.equipment_names || [],
      equipmentNamesAr: b.equipment_names_ar || [],
      date: b.start_time && b.end_time
        ? `${b.booking_date} (${b.start_time}) to ${b.end_date} (${b.end_time})`
        : `${b.booking_date} to ${b.end_date}`,
      bookingDate: b.booking_date,
      endDate: b.end_date,
      startTime: b.start_time || '',
      endTime: b.end_time || '',
      revenue: b.total_price,
      status: b.status || 'Confirmed'
    }
  })

  const filteredServiceBookings = serviceBookings.filter(b => {
    const matchesSearch = (b.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.customer_email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.service_title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.service_title_ar || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.id || '').toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false

    const { year, month } = getYearAndMonth(b.booking_date)
    if (filterYear !== 'all' && String(year) !== filterYear) return false
    if (filterMonth !== 'all' && String(month) !== filterMonth) return false
    return true
  }).map(b => {
    return {
      id: b.id || 'SRV-NEW',
      customer: b.customer_name || 'Guest User',
      email: b.customer_email || '',
      serviceTitle: language === 'ar' ? (b.service_title_ar || b.service_title) : b.service_title,
      bookingDate: b.booking_date,
      timeSlot: b.time_slot || '',
      revenue: b.total_price,
      status: b.status || 'Confirmed'
    }
  })

  const filteredServices = services.filter(s => 
    (s.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.titleAr || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.categoryAr || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleUpdateServiceBookingStatus = (bookingId: string, newStatus: string) => {
    const isAr = language === 'ar'
    if (newStatus === 'Cancelled') {
      setConfirmState({
        open: true,
        title: isAr ? 'تأكيد إلغاء حجز الخدمة' : 'Confirm Service Cancellation',
        description: isAr
          ? 'سيتم إلغاء حجز الخدمة وإشعار العميل بذلك.'
          : 'This will cancel the service booking and notify the customer.',
        confirmLabel: isAr ? 'نعم، إلغاء الحجز' : 'Cancel Booking',
        danger: true,
        onConfirm: async () => {
          await applyBookingStatusChange('service', bookingId, 'Cancelled')
          setConfirmState(prev => ({ ...prev, open: false }))
        }
      })
      return
    }
    void applyBookingStatusChange('service', bookingId, newStatus)
  }

  const openAddServiceModal = () => {
    setEditingService(null)
    setServiceId(`srv-${Date.now()}`)
    setServiceTitle('')
    setServiceTitleAr('')
    setServiceCategory('Photography')
    setServiceCategoryAr('التصوير الفوتوغرافي')
    setServicePrice(1000)
    setServicePriceLabel('Per session')
    setServicePriceLabelAr('لكل جلسة')
    setServiceDesc('')
    setServiceDescAr('')
    setServiceImage('/services/product-photography.png')
    setServiceStatus('Available')
    setServiceDuration(2)
    setServiceSlots(["09:00 AM - 12:00 PM", "01:00 PM - 04:00 PM", "05:00 PM - 08:00 PM"])
    setNewServiceSlotInput('')
    setIsServiceModalOpen(true)
  }

  const openEditServiceModal = (item: ServiceItem) => {
    setEditingService(item)
    setServiceId(item.id)
    setServiceTitle(item.title)
    setServiceTitleAr(item.titleAr || item.title)
    setServiceCategory(item.category || 'Photography')
    setServiceCategoryAr(item.categoryAr || 'التصوير الفوتوغرافي')
    setServicePrice(item.price || 0)
    setServicePriceLabel(item.priceLabel || 'Per session')
    setServicePriceLabelAr(item.priceLabelAr || 'لكل جلسة')
    setServiceDesc(item.desc || '')
    setServiceDescAr(item.descAr || item.desc || '')
    setServiceImage(item.image || '/services/product-photography.png')
    setServiceStatus(item.status || 'Available')
    setServiceDuration(item.durationHours || 2)
    setServiceSlots(item.availableSlots && item.availableSlots.length > 0 ? item.availableSlots : ["09:00 AM - 12:00 PM", "01:00 PM - 04:00 PM", "05:00 PM - 08:00 PM"])
    setNewServiceSlotInput('')
    setIsServiceModalOpen(true)
  }

  const handleAddServiceSlot = (slotToAdd?: string) => {
    const slot = (slotToAdd || newServiceSlotInput).trim()
    if (!slot) return
    if (serviceSlots.includes(slot)) {
      toast.error(language === 'ar' ? 'هذه الفترة الزمنية مضافة مسبقاً' : 'This time slot is already added')
      return
    }
    setServiceSlots([...serviceSlots, slot])
    setNewServiceSlotInput('')
  }

  const handleRemoveServiceSlot = (indexToRemove: number) => {
    setServiceSlots(serviceSlots.filter((_, idx) => idx !== indexToRemove))
  }

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!serviceTitle.trim() || !serviceTitleAr.trim()) {
      toast.error(language === 'ar' ? 'يرجى إدخال اسم الخدمة باللغتين العربية والإنجليزية' : 'Please enter service title in both English and Arabic')
      return
    }

    const item: ServiceItem = {
      id: serviceId,
      title: serviceTitle,
      titleAr: serviceTitleAr,
      category: serviceCategory,
      categoryAr: serviceCategoryAr,
      price: Number(servicePrice),
      priceLabel: servicePriceLabel,
      priceLabelAr: servicePriceLabelAr,
      desc: serviceDesc,
      descAr: serviceDescAr || serviceDesc,
      image: serviceImage || '/services/product-photography.png',
      status: serviceStatus,
      durationHours: Number(serviceDuration) || 2,
      availableSlots: serviceSlots
    }

    const success = await saveServiceItem(item)
    if (success) {
      toast.success(language === 'ar' ? 'تم حفظ بيانات الخدمة بنجاح!' : 'Service saved successfully!')
      const updatedList = await getServices()
      setServices(updatedList)
      setIsServiceModalOpen(false)
    } else {
      toast.error(language === 'ar' ? 'حدث خطأ أثناء حفظ الخدمة' : 'Failed to save service')
    }
  }

  const handleDeleteService = (id: string) => {
    const srv = services.find(s => s.id === id)
    const srvName = srv ? (language === 'ar' ? (srv.titleAr || srv.title) : srv.title) : id
    const isAr = language === 'ar'
    setConfirmState({
      open: true,
      title: isAr ? `حذف الخدمة: ${srvName}` : `Delete Service: ${srvName}`,
      description: isAr
        ? 'سيتم إزالة هذه الخدمة من باقات الحجز المتاحة للعملاء.'
        : 'This service will be permanently removed from client booking options.',
      confirmLabel: isAr ? 'نعم، احذف' : 'Delete',
      danger: true,
      onConfirm: async () => {
        const success = await deleteServiceItem(id)
        if (success) {
          toast.success(isAr ? 'تم حذف الخدمة بنجاح!' : 'Service deleted successfully!')
          const updatedList = await getServices()
          setServices(updatedList)
        } else {
          toast.error(isAr ? 'حدث خطأ أثناء حذف الخدمة' : 'Failed to delete service')
        }
        setConfirmState(prev => ({ ...prev, open: false }))
      }
    })
  }

  const [isTranslatingService, setIsTranslatingService] = useState(false)
  const [isTranslatingEquipment, setIsTranslatingEquipment] = useState(false)

  const handleTranslateService = async () => {
    setIsTranslatingService(true)
    try {
      if (serviceTitleAr) {
        const titleRes = await translateArabicToEnglish(serviceTitleAr)
        if (titleRes) setServiceTitle(titleRes)
      }
      if (serviceDescAr) {
        const descRes = await translateArabicToEnglish(serviceDescAr)
        if (descRes) setServiceDesc(descRes)
      }
      if (servicePriceLabelAr && servicePriceLabelAr !== 'لكل جلسة') {
        const priceRes = await translateArabicToEnglish(servicePriceLabelAr)
        if (priceRes) setServicePriceLabel(priceRes)
      }
      toast.success(language === 'ar' ? 'تمت الترجمة إلى الإنجليزية بنجاح! ✨' : 'Translated to English successfully! ✨')
    } catch (e) {
      console.error(e)
      toast.error(language === 'ar' ? 'فشلت الترجمة التلقائية' : 'Auto-translation failed')
    } finally {
      setIsTranslatingService(false)
    }
  }

  const handleTranslateEquipment = async () => {
    setIsTranslatingEquipment(true)
    try {
      if (eqNameAr) {
        const res = await translateArabicToEnglish(eqNameAr)
        if (res) setEqName(res)
      }
      if (eqDescAr) {
        const res = await translateArabicToEnglish(eqDescAr)
        if (res) setEqDesc(res)
      }
      toast.success(language === 'ar' ? 'تمت الترجمة إلى الإنجليزية بنجاح! ✨' : 'Translated to English successfully! ✨')
    } catch (e) {
      console.error(e)
      toast.error(language === 'ar' ? 'فشلت الترجمة التلقائية' : 'Auto-translation failed')
    } finally {
      setIsTranslatingEquipment(false)
    }
  }

  const [isTranslatingStudio, setIsTranslatingStudio] = useState(false)

  const handleTranslateStudio = async () => {
    setIsTranslatingStudio(true)
    try {
      if (studioNameAr) {
        const res = await translateArabicToEnglish(studioNameAr)
        if (res) setStudioName(res)
      }
      if (studioDescAr) {
        const res = await translateArabicToEnglish(studioDescAr)
        if (res) setStudioDesc(res)
      }
      if (studioLocationAr) {
        const res = await translateArabicToEnglish(studioLocationAr)
        if (res) setStudioLocation(res)
      }
      toast.success(language === 'ar' ? 'تمت الترجمة إلى الإنجليزية بنجاح! ✨' : 'Translated to English successfully! ✨')
    } catch (e) {
      console.error(e)
      toast.error(language === 'ar' ? 'فشلت الترجمة التلقائية' : 'Auto-translation failed')
    } finally {
      setIsTranslatingStudio(false)
    }
  }

  const handleServiceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setServiceImage(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveServiceImage = () => {
    setServiceImage('')
  }

  const filteredCustomers = customers.filter(c => {
    // Search query filter
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.id.toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false

    // Month/Year filter: Only show customers active in the selected period
    if (filterMonth !== 'all' || filterYear !== 'all') {
      const email = c.email.toLowerCase()
      const hasStudioBooking = bookings.some(b => {
        if ((b.customer_email || '').toLowerCase() !== email) return false
        const { year, month } = getYearAndMonth(b.booking_date)
        if (filterYear !== 'all' && String(year) !== filterYear) return false
        if (filterMonth !== 'all' && String(month) !== filterMonth) return false
        return true
      })
      const hasEqBooking = equipmentBookings.some(eb => {
        if ((eb.customer_email || '').toLowerCase() !== email) return false
        const { year, month } = getYearAndMonth(eb.booking_date)
        if (filterYear !== 'all' && String(year) !== filterYear) return false
        if (filterMonth !== 'all' && String(month) !== filterMonth) return false
        return true
      })
      const hasSrvBooking = serviceBookings.some(sb => {
        if ((sb.customer_email || '').toLowerCase() !== email) return false
        const { year, month } = getYearAndMonth(sb.booking_date)
        if (filterYear !== 'all' && String(year) !== filterYear) return false
        if (filterMonth !== 'all' && String(month) !== filterMonth) return false
        return true
      })
      return hasStudioBooking || hasEqBooking || hasSrvBooking
    }
    
    return true
  })

  const filteredPayments = dateFilteredPayments.filter(p => 
    p.customer.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.invoice.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.id.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleUpdateEquipmentBookingStatus = (bookingId: string, newStatus: string) => {
    const isAr = language === 'ar'
    if (newStatus === 'Cancelled') {
      setConfirmState({
        open: true,
        title: isAr ? 'تأكيد إلغاء حجز المعدات' : 'Confirm Equipment Cancellation',
        description: isAr
          ? 'سيتم إلغاء حجز المعدات وإشعار العميل وإعادة الكميات للمخزون المتاح.'
          : 'This will cancel the rental, notify the customer, and return gear to available stock.',
        confirmLabel: isAr ? 'نعم، إلغاء الحجز' : 'Cancel Booking',
        danger: true,
        onConfirm: async () => {
          await applyBookingStatusChange('equipment', bookingId, 'Cancelled')
          setConfirmState(prev => ({ ...prev, open: false }))
        }
      })
      return
    }
    void applyBookingStatusChange('equipment', bookingId, newStatus)
  }

  const handleOpenAvailability = (studioId: string, studioNameField: string, kind: 'studio' | 'service' = 'studio') => {
    setSelectedStudioForAvailability({ id: studioId, name: studioNameField, kind })
    setCurrentCalendarDate(new Date())
    if (kind === 'studio') {
      const st = studiosMap.get(String(studioId))
      const blocked: string[] = []
      ;(st?.maintenance_periods || []).forEach(p => {
        if (!p.start_date) return
        const end = p.end_date || p.start_date
        const cur = new Date(`${p.start_date}T00:00:00Z`)
        const endDt = new Date(`${end}T00:00:00Z`)
        while (!Number.isNaN(cur.getTime()) && cur <= endDt) {
          blocked.push(cur.toISOString().slice(0, 10))
          cur.setUTCDate(cur.getUTCDate() + 1)
        }
      })
      setBlockedMaintenanceDates(blocked)
    } else {
      setSelectedStudioAvailability(getStudioAvailability(studioId))
    }
  }

  const handleToggleDay = (dateStr: string) => {
    if (!selectedStudioForAvailability) return
    if (selectedStudioForAvailability.kind === 'studio') {
      setBlockedMaintenanceDates(prev =>
        prev.includes(dateStr) ? prev.filter(d => d !== dateStr) : [...prev, dateStr].sort()
      )
      return
    }
    const updated = toggleDateAvailability(selectedStudioForAvailability.id, dateStr)
    setSelectedStudioAvailability(updated)
  }

  const handleMakeAllAvailable = () => {
    if (!selectedStudioForAvailability) return
    if (selectedStudioForAvailability.kind === 'studio') {
      const monthPrefix = `${currentCalendarDate.getFullYear()}-${String(currentCalendarDate.getMonth() + 1).padStart(2, '0')}`
      setBlockedMaintenanceDates(prev => prev.filter(d => !d.startsWith(monthPrefix)))
      return
    }
    const dates: string[] = []
    const today = new Date()
    for (let i = 0; i < 30; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)
      dates.push(formatDate(d))
    }
    setStudioAvailability(selectedStudioForAvailability.id, dates)
    setSelectedStudioAvailability(dates)
  }

  const handleBlockAllDays = () => {
    if (!selectedStudioForAvailability) return
    if (selectedStudioForAvailability.kind === 'studio') {
      const year = currentCalendarDate.getFullYear()
      const month = currentCalendarDate.getMonth()
      const total = new Date(year, month + 1, 0).getDate()
      const monthDates: string[] = []
      for (let i = 1; i <= total; i++) {
        monthDates.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`)
      }
      setBlockedMaintenanceDates(prev => Array.from(new Set([...prev, ...monthDates])).sort())
      return
    }
    setStudioAvailability(selectedStudioForAvailability.id, [])
    setSelectedStudioAvailability([])
  }

  const handleSaveAvailability = async () => {
    if (!selectedStudioForAvailability) return
    if (selectedStudioForAvailability.kind !== 'studio') {
      setSelectedStudioForAvailability(null)
      return
    }
    const st = studiosMap.get(String(selectedStudioForAvailability.id))
    if (!st) {
      setSelectedStudioForAvailability(null)
      return
    }
    setIsSavingAvailability(true)
    const periods = blockedMaintenanceDates.map(d => ({
      start_date: d,
      end_date: d,
      reason: 'Closed / Maintenance',
    }))
    const updatedStudio: Studio = { ...st, maintenance_periods: periods }
    const ok = await saveStudio(updatedStudio)
    setIsSavingAvailability(false)
    if (ok) {
      setStudios(prev => prev.map(item => item.id === st.id ? updatedStudio : item))
      toast.success(language === 'ar' ? 'تم حفظ أيام الإغلاق والصيانة في قاعدة البيانات!' : 'Blocked dates saved to database!')
      setSelectedStudioForAvailability(null)
    } else {
      toast.error(language === 'ar' ? 'تعذر حفظ أيام الصيانة' : 'Failed to save blocked dates')
    }
  }

  const currentMonth = currentCalendarDate.getMonth()
  const currentYear = currentCalendarDate.getFullYear()
  
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay()
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate()
  
  const daysArray = []
  for (let i = 0; i < firstDayIndex; i++) {
    daysArray.push(null)
  }
  for (let i = 1; i <= totalDays; i++) {
    daysArray.push(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`)
  }

  const handlePrevMonth = () => {
    setCurrentCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
  }

  const handleNextMonth = () => {
    setCurrentCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
  }

  // Reports and Statistics Calculations
  const getReportsData = () => {
    const activeStudio = bookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled')
    const activeEq = equipmentBookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled')
    const activeSrv = serviceBookings.filter(b => (b.status || '').toLowerCase() !== 'cancelled')

    const studioRev = activeStudio.reduce((sum, b) => sum + Number(b.total_price || 0), 0)
    const eqRev = activeEq.reduce((sum, b) => sum + Number(b.total_price || 0), 0)
    const srvRev = activeSrv.reduce((sum, b) => sum + Number(b.total_price || 0), 0)
    const totalRev = studioRev + eqRev + srvRev
    
    const activeStudioBookings = activeStudio.filter(b => b.status === 'Confirmed' || b.status === 'Completed').length
    const activeEqBookings = activeEq.filter(b => b.status === 'Confirmed' || b.status === 'Completed').length
    const activeSrvBookings = activeSrv.filter(b => b.status === 'Confirmed' || b.status === 'Completed').length

    // Studio ranking
    const studioStats: { [id: string]: { name: string; nameAr: string; count: number; revenue: number } } = {}
    activeStudio.forEach(b => {
      const resolvedEn = resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, 'en')
      const resolvedAr = resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, 'ar')
      const key = String(b.studio_id || resolvedEn)
      if (!studioStats[key]) {
        studioStats[key] = {
          name: resolvedEn,
          nameAr: resolvedAr,
          count: 0,
          revenue: 0
        }
      }
      studioStats[key].count++
      studioStats[key].revenue += Number(b.total_price || 0)
    })
    const rankedStudios = Object.values(studioStats).sort((a, b) => b.revenue - a.revenue)

    // Equipment ranking
    const eqStats: { [name: string]: { name: string; nameAr: string; count: number; revenue: number } } = {}
    activeEq.forEach(b => {
      const names = b.equipment_names || []
      const namesAr = b.equipment_names_ar || []
      if (names.length === 0) return
      names.forEach((name, idx) => {
        const arName = namesAr[idx] || name
        if (!eqStats[name]) {
          eqStats[name] = {
            name,
            nameAr: arName,
            count: 0,
            revenue: 0
          }
        }
        eqStats[name].count++
        eqStats[name].revenue += (Number(b.total_price || 0) / names.length) || 0
      })
    })
    const rankedEquipment = Object.values(eqStats).sort((a, b) => b.revenue - a.revenue)

    // Customer spending ranking across all 3 channels
    const customerStats: { [email: string]: { name: string; email: string; count: number; spend: number } } = {}
    ;[...activeStudio, ...activeEq, ...activeSrv].forEach(b => {
      const key = (b.customer_email || 'guest').toLowerCase()
      const { name: cleanName } = splitCustomerNameAndPhone(b.customer_name)
      if (!customerStats[key]) {
        customerStats[key] = {
          name: cleanName,
          email: b.customer_email || key,
          count: 0,
          spend: 0
        }
      }
      customerStats[key].count++
      customerStats[key].spend += Number(b.total_price || 0)
    })
    const rankedCustomers = Object.values(customerStats).sort((a, b) => b.spend - a.spend).slice(0, 5)

    return {
      studioRev,
      eqRev,
      srvRev,
      totalRev,
      activeStudioBookings,
      activeEqBookings,
      activeSrvBookings,
      rankedStudios,
      rankedEquipment,
      rankedCustomers
    }
  }

  const reportsData = getReportsData()

  // Excel Exporter using SheetJS
  const downloadExcelReport = () => {
    const isAr = language === 'ar'
    const unit = isAr ? 'ر.س' : 'SAR'
    
    // 1. Summary Sheet Data
    const summaryData = [
      {
        [isAr ? 'المؤشر' : 'Metric']: isAr ? 'عائدات الاستوديوهات' : 'Studio Revenue',
        [isAr ? 'القيمة' : 'Value']: `${reportsData.studioRev.toLocaleString()} ${unit}`
      },
      {
        [isAr ? 'المؤشر' : 'Metric']: isAr ? 'عائدات المعدات' : 'Equipment Revenue',
        [isAr ? 'القيمة' : 'Value']: `${reportsData.eqRev.toLocaleString()} ${unit}`
      },
      {
        [isAr ? 'المؤشر' : 'Metric']: isAr ? 'عائدات الخدمات' : 'Services Revenue',
        [isAr ? 'القيمة' : 'Value']: `${reportsData.srvRev.toLocaleString()} ${unit}`
      },
      {
        [isAr ? 'المؤشر' : 'Metric']: isAr ? 'اجمالي العائدات' : 'Total Revenue',
        [isAr ? 'القيمة' : 'Value']: `${reportsData.totalRev.toLocaleString()} ${unit}`
      },
      {
        [isAr ? 'المؤشر' : 'Metric']: isAr ? 'الحجوزات المؤكدة والمكتملة' : 'Confirmed & Completed Bookings',
        [isAr ? 'القيمة' : 'Value']: reportsData.activeStudioBookings + reportsData.activeEqBookings + reportsData.activeSrvBookings
      }
    ]

    // 2. Studio Bookings Sheet Data
    const studioRows = bookings.map(b => ({
      [isAr ? 'رقم الحجز' : 'Booking ID']: b.id || '',
      [isAr ? 'اسم العميل' : 'Customer Name']: b.customer_name || '',
      [isAr ? 'البريد الإلكتروني' : 'Customer Email']: b.customer_email || '',
      [isAr ? 'الاستوديو' : 'Studio Name']: resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, isAr ? 'ar' : 'en'),
      [isAr ? 'التاريخ' : 'Date']: b.booking_date || '',
      [isAr ? 'الأوقات' : 'Time Slots']: (b.time_slots || []).join(', '),
      [isAr ? 'المبلغ الإجمالي' : 'Total Price']: `${b.total_price || 0} ${unit}`,
      [isAr ? 'الحالة' : 'Status']: b.status || ''
    }))

    // 3. Equipment Bookings Sheet Data
    const eqRows = equipmentBookings.map(eb => ({
      [isAr ? 'رقم الحجز' : 'Booking ID']: eb.id || '',
      [isAr ? 'اسم العميل' : 'Customer Name']: eb.customer_name || '',
      [isAr ? 'البريد الإلكتروني' : 'Customer Email']: eb.customer_email || '',
      [isAr ? 'المعدات' : 'Equipment Rented']: (isAr ? eb.equipment_names_ar || eb.equipment_names : eb.equipment_names || []).join(' | '),
      [isAr ? 'تاريخ البدء' : 'Start Date']: eb.booking_date || '',
      [isAr ? 'تاريخ الانتهاء' : 'End Date']: eb.end_date || '',
      [isAr ? 'وقت البدء' : 'Start Time']: eb.start_time || '',
      [isAr ? 'وقت الانتهاء' : 'End Time']: eb.end_time || '',
      [isAr ? 'المبلغ الإجمالي' : 'Total Price']: `${eb.total_price || 0} ${unit}`,
      [isAr ? 'الحالة' : 'Status']: eb.status || ''
    }))

    // 4. Service Bookings Sheet Data
    const srvRows = serviceBookings.map(sb => ({
      [isAr ? 'رقم الحجز' : 'Booking ID']: sb.id || '',
      [isAr ? 'اسم العميل' : 'Customer Name']: sb.customer_name || '',
      [isAr ? 'البريد الإلكتروني' : 'Customer Email']: sb.customer_email || '',
      [isAr ? 'الخدمة' : 'Service']: isAr ? (sb.service_title_ar || sb.service_title) : sb.service_title,
      [isAr ? 'التاريخ' : 'Date']: sb.booking_date || '',
      [isAr ? 'الفترة' : 'Time Slot']: sb.time_slot || '',
      [isAr ? 'المبلغ الإجمالي' : 'Total Price']: `${sb.total_price || 0} ${unit}`,
      [isAr ? 'الحالة' : 'Status']: sb.status || ''
    }))

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), isAr ? 'الملخص' : 'Summary')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studioRows), isAr ? 'حجوزات الاستوديو' : 'Studio Bookings')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(eqRows), isAr ? 'حجوزات المعدات' : 'Equipment Bookings')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(srvRows), isAr ? 'حجوزات الخدمات' : 'Service Bookings')
    XLSX.writeFile(wb, `Lumira_Report_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  // Individual export reports for Bookings, Customers, Payments
  const handleExportReport = () => {
    const isAr = language === 'ar'
    
    if (activeTab === 'customers') {
      // Export Customers Report
      const dataToExport = filteredCustomers.map(c => ({
        [isAr ? 'معرف العميل' : 'Customer ID']: c.id,
        [isAr ? 'الاسم' : 'Name']: c.name,
        [isAr ? 'البريد الإلكتروني' : 'Email']: c.email,
        [isAr ? 'الهاتف' : 'Phone']: c.phone,
        [isAr ? 'عدد الحجوزات' : 'Bookings Count']: c.bookings,
        [isAr ? 'تاريخ الانضمام' : 'Joined Date']: c.joined,
        [isAr ? 'حالة VIP' : 'VIP Status']: c.isVip ? (isAr ? 'VIP (حجوزات متكررة)' : 'VIP (Repeat bookings)') : (isAr ? 'عادي' : 'Regular'),
        [isAr ? 'الحالة' : 'Status']: c.status === 'Active' ? (isAr ? 'نشط' : 'Active') : (isAr ? 'موقوف' : 'Suspended')
      }))

      // Summary details to append
      const totalVipCount = filteredCustomers.filter(c => c.isVip).length
      const summaryRows = [
        {},
        {
          [isAr ? 'معرف العميل' : 'Customer ID']: isAr ? 'إجمالي العملاء' : 'Total Customers',
          [isAr ? 'الاسم' : 'Name']: filteredCustomers.length
        },
        {
          [isAr ? 'معرف العميل' : 'Customer ID']: isAr ? 'إجمالي عملاء VIP' : 'Total VIP Customers',
          [isAr ? 'الاسم' : 'Name']: totalVipCount
        }
      ]

      const ws = XLSX.utils.json_to_sheet([...dataToExport, ...summaryRows])
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, isAr ? 'تقرير العملاء' : 'Customers Report')
      XLSX.writeFile(wb, `Customers_Report_${filterMonth}_${filterYear}.xlsx`)

    } else if (activeTab === 'billing') {
      // Export Payments Report
      const dataToExport = filteredPayments.map(p => ({
        [isAr ? 'رقم المعاملة' : 'Transaction ID']: p.id,
        [isAr ? 'رقم الفاتورة' : 'Invoice Number']: p.invoice,
        [isAr ? 'العميل' : 'Customer']: p.customer,
        [isAr ? 'المبلغ' : 'Amount']: isAr ? `${p.amount} ر.س` : `${p.amount} SAR`,
        [isAr ? 'طريقة الدفع' : 'Payment Method']: p.method,
        [isAr ? 'التاريخ' : 'Date']: p.date,
        [isAr ? 'الحالة' : 'Status']: p.status === 'Paid' ? (isAr ? 'مدفوع' : 'Paid') : p.status === 'Pending' ? (isAr ? 'قيد الانتظار' : 'Pending') : (isAr ? 'مسترد' : 'Refunded')
      }))

      const totalAmount = filteredPayments.reduce((sum, p) => sum + p.amount, 0)
      const summaryRows = [
        {},
        {
          [isAr ? 'رقم المعاملة' : 'Transaction ID']: isAr ? 'إجمالي المبالغ' : 'Total Amount',
          [isAr ? 'رقم الفاتورة' : 'Invoice Number']: isAr ? `${totalAmount} ر.س` : `${totalAmount} SAR`
        },
        {
          [isAr ? 'رقم المعاملة' : 'Transaction ID']: isAr ? 'إجمالي عدد العمليات' : 'Total Transactions',
          [isAr ? 'رقم الفاتورة' : 'Invoice Number']: filteredPayments.length
        }
      ]

      const ws = XLSX.utils.json_to_sheet([...dataToExport, ...summaryRows])
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, isAr ? 'تقرير المدفوعات' : 'Payments Report')
      XLSX.writeFile(wb, `Payments_Report_${filterMonth}_${filterYear}.xlsx`)

    } else if (activeTab === 'bookings') {
      if (bookingSubTab === 'studio') {
        // Export Studio Bookings Report
        const dataToExport = filteredBookings.map(b => ({
          [isAr ? 'رقم الحجز' : 'Booking ID']: b.id ? (b.id.startsWith('ST-') ? b.id : `ST-${b.id.substring(0, 8).toUpperCase()}`) : '',
          [isAr ? 'العميل' : 'Customer']: b.customer,
          [isAr ? 'الاستوديو' : 'Studio Space']: b.studio,
          [isAr ? 'التاريخ' : 'Booking Date']: b.bookingDate,
          [isAr ? 'الأوقات' : 'Time Slots']: b.timeSlots.join(', '),
          [isAr ? 'العائدات' : 'Revenue']: isAr ? `${b.revenue} ر.س` : `${b.revenue} SAR`,
          [isAr ? 'الحالة' : 'Status']: b.status || ''
        }))

        const totalRevenue = filteredBookings.reduce((sum, b) => sum + (b.revenue || 0), 0)
        const summaryRows = [
          {},
          {
            [isAr ? 'رقم الحجز' : 'Booking ID']: isAr ? 'إجمالي العائدات' : 'Total Revenue',
            [isAr ? 'العميل' : 'Customer']: isAr ? `${totalRevenue} ر.س` : `${totalRevenue} SAR`
          },
          {
            [isAr ? 'رقم الحجز' : 'Booking ID']: isAr ? 'إجمالي الحجوزات' : 'Total Bookings',
            [isAr ? 'العميل' : 'Customer']: filteredBookings.length
          }
        ]

        const ws = XLSX.utils.json_to_sheet([...dataToExport, ...summaryRows])
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, isAr ? 'حجوزات الاستوديو' : 'Studio Bookings')
        XLSX.writeFile(wb, `Studio_Bookings_Report_${filterMonth}_${filterYear}.xlsx`)

      } else if (bookingSubTab === 'equipment') {
        // Export Equipment Bookings Report
        const dataToExport = filteredEquipmentBookings.map(eb => ({
          [isAr ? 'رقم الحجز' : 'Booking ID']: eb.id ? (eb.id.startsWith('EQ-') ? eb.id : `EQ-${eb.id.substring(0, 8).toUpperCase()}`) : '',
          [isAr ? 'العميل' : 'Customer']: eb.customer,
          [isAr ? 'البريد الإلكتروني' : 'Email']: eb.email,
          [isAr ? 'المعدات المحجوزة' : 'Rented Equipment']: eb.equipment,
          [isAr ? 'تاريخ الحجز' : 'Date/Time Range']: eb.date,
          [isAr ? 'التكلفة الإجمالية' : 'Total Price']: isAr ? `${eb.revenue} ر.س` : `${eb.revenue} SAR`,
          [isAr ? 'الحالة' : 'Status']: eb.status || 'Confirmed'
        }))

        const totalRevenue = filteredEquipmentBookings.reduce((sum, eb) => sum + (eb.revenue || 0), 0)
        const summaryRows = [
          {},
          {
            [isAr ? 'رقم الحجز' : 'Booking ID']: isAr ? 'إجمالي العائدات' : 'Total Revenue',
            [isAr ? 'العميل' : 'Customer']: isAr ? `${totalRevenue} ر.س` : `${totalRevenue} SAR`
          },
          {
            [isAr ? 'رقم الحجز' : 'Booking ID']: isAr ? 'إجمالي الحجوزات' : 'Total Bookings',
            [isAr ? 'العميل' : 'Customer']: filteredEquipmentBookings.length
          }
        ]

        const ws = XLSX.utils.json_to_sheet([...dataToExport, ...summaryRows])
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, isAr ? 'حجوزات المعدات' : 'Equipment Bookings')
        XLSX.writeFile(wb, `Equipment_Bookings_Report_${filterMonth}_${filterYear}.xlsx`)
      } else {
        // Export Service Bookings Report
        const dataToExport = filteredServiceBookings.map(sb => ({
          [isAr ? 'رقم الحجز' : 'Booking ID']: sb.id ? (sb.id.startsWith('SRV-') ? sb.id : `SRV-${sb.id.substring(0, 8).toUpperCase()}`) : '',
          [isAr ? 'العميل' : 'Customer']: sb.customer,
          [isAr ? 'البريد الإلكتروني' : 'Email']: sb.email,
          [isAr ? 'الخدمة' : 'Service']: sb.serviceTitle,
          [isAr ? 'تاريخ الحجز' : 'Date']: sb.bookingDate,
          [isAr ? 'الفترة' : 'Time Slot']: sb.timeSlot,
          [isAr ? 'التكلفة الإجمالية' : 'Total Price']: isAr ? `${sb.revenue} ر.س` : `${sb.revenue} SAR`,
          [isAr ? 'الحالة' : 'Status']: sb.status || 'Confirmed'
        }))
        const totalRevenue = filteredServiceBookings.reduce((sum, sb) => sum + (sb.revenue || 0), 0)
        const summaryRows = [
          {},
          {
            [isAr ? 'رقم الحجز' : 'Booking ID']: isAr ? 'إجمالي العائدات' : 'Total Revenue',
            [isAr ? 'العميل' : 'Customer']: isAr ? `${totalRevenue} ر.س` : `${totalRevenue} SAR`
          }
        ]
        const ws = XLSX.utils.json_to_sheet([...dataToExport, ...summaryRows])
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, isAr ? 'حجوزات الخدمات' : 'Service Bookings')
        XLSX.writeFile(wb, `Service_Bookings_Report_${filterMonth}_${filterYear}.xlsx`)
      }
    }
  }

  // Filter rendering helper component
  const renderFiltersAndExport = () => {
    const isAr = language === 'ar'
    return (
      <div className="flex flex-wrap items-center gap-3">
        {/* Month Selector */}
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="bg-foreground/[0.03] border border-border rounded-full px-4 py-2 text-sm focus:outline-none focus:border-primary/50 text-foreground"
        >
          <option value="all">{isAr ? 'جميع الأشهر' : 'All Months'}</option>
          <option value="1">{isAr ? 'يناير (01)' : 'January (01)'}</option>
          <option value="2">{isAr ? 'فبراير (02)' : 'February (02)'}</option>
          <option value="3">{isAr ? 'مارس (03)' : 'March (03)'}</option>
          <option value="4">{isAr ? 'أبريل (04)' : 'April (04)'}</option>
          <option value="5">{isAr ? 'مايو (05)' : 'May (05)'}</option>
          <option value="6">{isAr ? 'يونيو (06)' : 'June (06)'}</option>
          <option value="7">{isAr ? 'يوليو (07)' : 'July (07)'}</option>
          <option value="8">{isAr ? 'أغسطس (08)' : 'August (08)'}</option>
          <option value="9">{isAr ? 'سبتمبر (09)' : 'September (09)'}</option>
          <option value="10">{isAr ? 'أكتوبر (10)' : 'October (10)'}</option>
          <option value="11">{isAr ? 'نوفمبر (11)' : 'November (11)'}</option>
          <option value="12">{isAr ? 'ديسمبر (12)' : 'December (12)'}</option>
        </select>

        {/* Year Selector */}
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className="bg-foreground/[0.03] border border-border rounded-full px-4 py-2 text-sm focus:outline-none focus:border-primary/50 text-foreground"
        >
          <option value="all">{isAr ? 'جميع السنوات' : 'All Years'}</option>
          {availableYears.map(yr => (
            <option key={yr} value={yr}>{yr}</option>
          ))}
        </select>

        {/* Export Button */}
        <button
          onClick={handleExportReport}
          className="bg-primary hover:bg-primary/90 text-white rounded-full px-5 py-2 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all shadow-[0_0_20px_rgba(177,18,38,0.15)] hover:scale-[1.02] active:scale-[0.98]"
        >
          <Download className="w-4 h-4" />
          <span>{isAr ? 'تصدير التقرير' : 'Export Report'}</span>
        </button>
      </div>
    )
  }

  const adminNavTabs = [
    { id: 'overview', label: t('admin.overview'), icon: LayoutDashboard },
    { id: 'reports', label: language === 'ar' ? 'التقارير والإحصائيات' : 'Reports & Analytics', icon: BarChart2 },
    { id: 'bookings', label: t('admin.bookings'), icon: CalendarIcon },
    { id: 'studios', label: t('admin.studios'), icon: Video },
    { id: 'equipment', label: language === 'ar' ? 'المعدات' : 'Equipment', icon: Camera },
    { id: 'services', label: language === 'ar' ? 'الخدمات' : 'Services', icon: Sparkles },
    { id: 'customers', label: t('admin.customers'), icon: Users },
    { id: 'billing', label: t('admin.payments'), icon: CreditCard },
    { id: 'coupons', label: t('admin.coupons'), icon: Ticket },
    { id: 'reviews', label: language === 'ar' ? 'تقييمات العملاء' : 'Reviews', icon: Star },
    { id: 'settings', label: language === 'ar' ? 'الإعدادات والبوابة' : 'Settings & SaaS', icon: Settings },
  ]

  const momLabel = chartSummary.momChangePct === null
    ? (language === 'ar' ? 'لا توجد مقارنة للشهر السابق' : 'No prior month baseline')
    : `${chartSummary.momChangePct >= 0 ? '+' : ''}${chartSummary.momChangePct}% ${language === 'ar' ? 'مقارنة بالشهر الماضي' : 'vs last month'}`

  return (
    <ProtectedRoute requireAdmin={true}>
      <div className="min-h-screen bg-background pb-24">
        {/* Dedicated Admin Chrome Header */}
        <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
          <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary font-cinematic font-bold">
                L
              </div>
              <div>
                <p className="text-sm font-cinematic font-bold text-foreground leading-tight">
                  {language === 'ar' ? 'لوحة تحكم لوميرا' : 'Lumira Control Center'}
                </p>
                <p className="text-[11px] text-muted-foreground hidden sm:block">
                  {user?.email || (language === 'ar' ? 'مسؤول النظام' : 'Workspace Admin')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-border hover:bg-foreground/5 text-foreground transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'عرض الموقع' : 'View Site'}</span>
              </Link>
              <button
                type="button"
                onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-border hover:bg-foreground/5 text-foreground cursor-pointer transition-colors"
                title="Switch Language"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'EN' : 'AR'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-full border border-border hover:bg-foreground/5 text-foreground cursor-pointer transition-colors"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500 hover:text-white cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{language === 'ar' ? 'تسجيل الخروج' : 'Logout'}</span>
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Tab Bar */}
          <div className="lg:hidden border-t border-border/60 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 px-4 py-2.5 min-w-max">
              {adminNavTabs.map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      activeTab === tab.id
                        ? 'bg-primary text-white shadow-sm'
                        : 'bg-foreground/[0.04] text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 md:px-6 pt-8">
          <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
            {/* Desktop Fixed-Width Sidebar */}
            <aside className="hidden lg:block w-64 shrink-0">
              <div className="sticky top-24 space-y-1.5">
                {adminNavTabs.map((tab) => {
                  const Icon = tab.icon
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl font-medium transition-all cursor-pointer whitespace-nowrap ${
                        language === 'ar' ? 'text-right' : 'text-left'
                      } ${
                        activeTab === tab.id 
                          ? 'bg-primary text-white shadow-[0_0_24px_rgba(177,18,38,0.2)]' 
                          : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-sm">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 min-w-0 space-y-10">
            {isDataLoading && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="glass-card p-6 rounded-2xl space-y-3">
                    <div className="h-3 w-24 bg-foreground/10 rounded" />
                    <div className="h-8 w-32 bg-foreground/15 rounded" />
                    <div className="h-3 w-20 bg-foreground/10 rounded" />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'overview' && !isDataLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
                className="space-y-10"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                  {[
                    {
                      label: t('admin.totalRevenue'),
                      value: ANALYTICS.revenue,
                      sub: language === 'ar'
                        ? `مؤكد: ${ANALYTICS.confirmedRevenue} | معلق: ${ANALYTICS.pendingRevenue}`
                        : `Confirmed: ${ANALYTICS.confirmedRevenue} | Pending: ${ANALYTICS.pendingRevenue}`,
                    },
                    { label: t('admin.bookings'), value: ANALYTICS.bookings, sub: momLabel },
                    { label: t('admin.avgUtilization'), value: ANALYTICS.utilization, sub: language === 'ar' ? 'نسبة الإشغال الفعلي لهذا الشهر' : 'Actual monthly slot occupancy' },
                    { label: t('admin.activeCustomers'), value: ANALYTICS.customers, sub: language === 'ar' ? 'إجمالي العملاء الفعليين' : 'Unique active customers' }
                  ].map((stat, idx) => (
                    <div key={idx} className="glass-card p-5 md:p-6 rounded-2xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-primary-glow/10 rounded-full blur-3xl pointer-events-none" />
                      <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{stat.label}</span>
                      <span className="text-2xl md:text-3xl font-cinematic font-bold block mb-1 text-foreground">{stat.value}</span>
                      <span className="text-[11px] text-muted-foreground font-medium block">{stat.sub}</span>
                    </div>
                  ))}
                </div>

                {/* Dynamic Revenue Chart */}
                <div className="glass-card p-6 md:p-8 rounded-3xl space-y-6">
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <div>
                      <h3 className="text-xl font-bold font-cinematic">{t('admin.revenueStream')}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {language === 'ar' ? 'إجمالي الإيرادات الفعلية لآخر 6 أشهر (استوديوهات + معدات + خدمات)' : 'Actual combined revenue over last 6 months (studios + equipment + services)'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">
                      {momLabel}
                    </span>
                  </div>
                  
                  <div className="h-64 w-full flex items-end justify-between gap-3 md:gap-5 pt-10 relative">
                    <div className={`absolute top-8 border-t border-foreground/5 text-[10px] text-muted-foreground pt-1 ${language === 'ar' ? 'right-0 left-0' : 'left-0 right-0'}`}>{chartSummary.yMax.toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}</div>
                    <div className={`absolute top-24 border-t border-foreground/5 text-[10px] text-muted-foreground pt-1 ${language === 'ar' ? 'right-0 left-0' : 'left-0 right-0'}`}>{chartSummary.yMid.toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}</div>
                    <div className={`absolute top-40 border-t border-foreground/5 text-[10px] text-muted-foreground pt-1 ${language === 'ar' ? 'right-0 left-0' : 'left-0 right-0'}`}>{chartSummary.yLow.toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}</div>
                    
                    {chartData.map((data, idx) => (
                      <div
                        key={idx}
                        onMouseEnter={() => setHoveredChartIdx(idx)}
                        onMouseLeave={() => setHoveredChartIdx(null)}
                        className="flex-1 flex flex-col items-center gap-3 z-10 relative"
                      >
                        {hoveredChartIdx === idx && (
                          <div className="absolute -top-8 bg-foreground text-background text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-lg whitespace-nowrap z-20">
                            {data.amount.toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}
                          </div>
                        )}
                        <div className="w-full bg-foreground/5 rounded-t-lg relative overflow-hidden group h-40 flex items-end cursor-pointer">
                          <div 
                            className="w-full bg-gradient-to-t from-primary-velvet to-primary group-hover:to-primary-accent transition-all duration-500 ease-out" 
                            style={{ height: `${data.pct}%` }} 
                          />
                        </div>
                        <span className="text-xs text-muted-foreground font-medium">{data.month}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Activity Table */}
                <div className="space-y-4">
                  <h3 className="text-xl font-bold font-cinematic">{t('admin.activeBookings')}</h3>
                  <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                    <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                          <th className="pb-4">{t('admin.bookingId')}</th>
                          <th className="pb-4">{t('admin.customer')}</th>
                          <th className="pb-4">{t('admin.studioSpace')}</th>
                          <th className="pb-4">{t('admin.date')}</th>
                          <th className="pb-4">{t('admin.revenue')}</th>
                          <th className="pb-4 text-right">{t('admin.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredBookings.map((booking) => (
                          <tr key={booking.id} className="hover:bg-foreground/5 transition-colors">
                            <td className="py-4 font-mono text-xs" title={booking.id}>{booking.id ? (booking.id.startsWith('ST-') ? booking.id : `ST-${booking.id.substring(0, 8).toUpperCase()}`) : ''}</td>
                            <td className="py-4 font-semibold text-foreground">{booking.customer}</td>
                            <td className="py-4 text-muted-foreground">{booking.studio}</td>
                            <td className="py-4">
                              <div className="flex w-full justify-start" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                                <div className="flex flex-col gap-1 text-xs text-foreground font-semibold items-start" dir="ltr">
                                  <span className="flex items-center gap-1.5">
                                    <CalendarIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                                    {booking.bookingDate}
                                  </span>
                                  {booking.timeSlots && booking.timeSlots.length > 0 && (
                                    <span className="flex items-center gap-1.5 text-muted-foreground font-normal">
                                      <Clock className="w-3.5 h-3.5 text-muted-foreground/75 shrink-0" />
                                      {booking.timeSlots[0]} - {getSlotEndTime(booking.timeSlots[booking.timeSlots.length - 1])}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-4 font-bold text-foreground align-middle whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{booking.revenue ? Number(booking.revenue).toLocaleString() : '0'}</span>
                                <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                                {Number(booking.revenue || 0) <= 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded" title={language === 'ar' ? 'قيمة صفرية — يرجى المراجعة' : 'Zero-amount booking'}>
                                    <AlertTriangle className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailBooking({
                                    id: booking.id,
                                    kind: 'studio',
                                    title: booking.studio,
                                    customerName: booking.customer,
                                    customerPhone: booking.customerPhone,
                                    customerEmail: booking.email,
                                    bookingDate: booking.bookingDate,
                                    timeDetails: booking.timeSlots?.length ? `${booking.timeSlots[0]} - ${getSlotEndTime(booking.timeSlots[booking.timeSlots.length - 1])}` : undefined,
                                    paymentMethod: booking.paymentMethod,
                                    totalPrice: Number(booking.revenue || 0),
                                    status: booking.status || 'Pending',
                                    guests: booking.guests,
                                  })}
                                  className="p-1.5 rounded-lg border border-border hover:bg-foreground/5 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                  title={language === 'ar' ? 'التفاصيل والفاتورة' : 'Details & Invoice'}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <select
                                  value={booking.status?.toLowerCase().includes('pend') ? 'Pending' : booking.status}
                                  onChange={(e) => handleUpdateBookingStatus(booking.id, e.target.value)}
                                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border bg-transparent hover:bg-foreground/[0.03] focus:outline-none transition-colors cursor-pointer ${
                                    (booking.status || '').toLowerCase().includes('confirm') ? 'text-green-400 border-green-400/20 bg-green-400/10' :
                                    (booking.status || '').toLowerCase().includes('complete') ? 'text-blue-400 border-blue-400/20 bg-blue-400/10' :
                                    (booking.status || '').toLowerCase().includes('cancel') ? 'text-rose-400 border-rose-400/20 bg-rose-400/10' :
                                    'text-yellow-400 border-yellow-400/20 bg-yellow-400/10'
                                  }`}
                                >
                                  <option value="Pending" className="bg-[#18181b] text-yellow-400">{language === 'ar' ? 'قيد الانتظار' : 'Pending'}</option>
                                  <option value="Confirmed" className="bg-[#18181b] text-green-400">{language === 'ar' ? 'مؤكد' : 'Confirmed'}</option>
                                  <option value="Completed" className="bg-[#18181b] text-blue-400">{language === 'ar' ? 'مكتمل' : 'Completed'}</option>
                                  <option value="Cancelled" className="bg-[#18181b] text-rose-400">{language === 'ar' ? 'ملغي' : 'Cancelled'}</option>
                                </select>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'bookings' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center gap-4 flex-wrap">
                  <h2 className="text-3xl font-cinematic font-bold">{t('admin.bookings')}</h2>
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setIsManualBookingOpen(true)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-4 py-2 text-xs md:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{language === 'ar' ? 'حجز يدوي جديد' : 'New Booking'}</span>
                    </button>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input 
                        type="text" 
                        placeholder={t('admin.searchPlaceholder')} 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="bg-foreground/[0.03] border border-border rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-primary/50 text-foreground w-64"
                      />
                    </div>
                    {renderFiltersAndExport()}
                  </div>
                </div>

                {/* Sub-tabs segment selector */}
                <div className="flex gap-4 border-b border-border pb-3">
                  <button
                    onClick={() => setBookingSubTab('studio')}
                    className={`pb-2 px-1 font-semibold text-sm transition-all border-b-2 cursor-pointer ${
                      bookingSubTab === 'studio' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
                    }`}
                  >
                    {language === 'ar' ? 'حجوزات الاستوديو' : 'Studio Bookings'}
                  </button>
                  <button
                    onClick={() => setBookingSubTab('equipment')}
                    className={`pb-2 px-1 font-semibold text-sm transition-all border-b-2 cursor-pointer ${
                      bookingSubTab === 'equipment' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
                    }`}
                  >
                    {language === 'ar' ? 'حجوزات المعدات' : 'Equipment Bookings'}
                  </button>
                  <button
                    onClick={() => setBookingSubTab('service')}
                    className={`pb-2 px-1 font-semibold text-sm transition-all border-b-2 cursor-pointer ${
                      bookingSubTab === 'service' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
                    }`}
                  >
                    {language === 'ar' ? 'حجوزات الخدمات' : 'Service Bookings'}
                  </button>
                </div>
                {bookingSubTab === 'studio' ? (
                  <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                    <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                          <th className="pb-4 px-4 w-[15%]">{t('admin.bookingId')}</th>
                          <th className="pb-4 px-4 w-[25%]">{t('admin.customer')}</th>
                          <th className="pb-4 px-4 w-[25%]">{t('admin.studioSpace')}</th>
                          <th className="pb-4 px-4 w-[20%]">{t('admin.date')}</th>
                          <th className="pb-4 px-4 w-[10%]">{t('admin.revenue')}</th>
                          <th className="pb-4 px-4 w-[5%]">{t('admin.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredBookings.map((booking) => (
                          <tr key={booking.id} className="hover:bg-foreground/5 transition-colors">
                            <td className="py-4 px-4 font-mono text-xs" title={booking.id}>{booking.id ? (booking.id.startsWith('ST-') ? booking.id : `ST-${booking.id.substring(0, 8).toUpperCase()}`) : ''}</td>
                            <td className="py-4 px-4 font-semibold text-foreground">{booking.customer}</td>
                            <td className="py-4 px-4 text-muted-foreground">{booking.studio}</td>
                            <td className="py-4 px-4">
                              <div className="flex w-full justify-start" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                                <div className="flex flex-col gap-1 text-xs text-foreground font-semibold items-start" dir="ltr">
                                  <span className="flex items-center gap-1.5">
                                    <CalendarIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                                    {booking.bookingDate}
                                  </span>
                                  {booking.timeSlots && booking.timeSlots.length > 0 && (
                                    <span className="flex items-center gap-1.5 text-muted-foreground font-normal">
                                      <Clock className="w-3.5 h-3.5 text-muted-foreground/75 shrink-0" />
                                      {booking.timeSlots[0]} - {getSlotEndTime(booking.timeSlots[booking.timeSlots.length - 1])}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4 font-bold text-foreground align-middle whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{booking.revenue ? Number(booking.revenue).toLocaleString() : '0'}</span>
                                <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                                {Number(booking.revenue || 0) <= 0 && (
                                  <span className="inline-flex items-center text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded" title={language === 'ar' ? 'قيمة صفرية — يرجى المراجعة' : 'Zero-amount booking'}>
                                    <AlertTriangle className="w-3 h-3" />
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailBooking({
                                    id: booking.id,
                                    kind: 'studio',
                                    title: booking.studio,
                                    customerName: booking.customer,
                                    customerPhone: booking.customerPhone,
                                    customerEmail: booking.email,
                                    bookingDate: booking.bookingDate,
                                    timeDetails: booking.timeSlots?.length ? `${booking.timeSlots[0]} - ${getSlotEndTime(booking.timeSlots[booking.timeSlots.length - 1])}` : undefined,
                                    paymentMethod: booking.paymentMethod,
                                    totalPrice: Number(booking.revenue || 0),
                                    status: booking.status || 'Pending',
                                    guests: booking.guests,
                                  })}
                                  className="p-1.5 rounded-lg border border-border hover:bg-foreground/5 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                  title={language === 'ar' ? 'التفاصيل والفاتورة' : 'Details & Invoice'}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <select
                                  value={booking.status?.toLowerCase().includes('pend') ? 'Pending' : booking.status}
                                  onChange={(e) => handleUpdateBookingStatus(booking.id, e.target.value)}
                                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border bg-transparent hover:bg-foreground/[0.03] focus:outline-none transition-colors cursor-pointer ${
                                    (booking.status || '').toLowerCase().includes('confirm') ? 'text-green-400 border-green-400/20 bg-green-400/10' :
                                    (booking.status || '').toLowerCase().includes('complete') ? 'text-blue-400 border-blue-400/20 bg-blue-400/10' :
                                    (booking.status || '').toLowerCase().includes('cancel') ? 'text-rose-400 border-rose-400/20 bg-rose-400/10' :
                                    'text-yellow-400 border-yellow-400/20 bg-yellow-400/10'
                                  }`}
                                >
                                  <option value="Pending" className="bg-[#18181b] text-yellow-400">{language === 'ar' ? 'قيد الانتظار' : 'Pending'}</option>
                                  <option value="Confirmed" className="bg-[#18181b] text-green-400">{language === 'ar' ? 'مؤكد' : 'Confirmed'}</option>
                                  <option value="Completed" className="bg-[#18181b] text-blue-400">{language === 'ar' ? 'مكتمل' : 'Completed'}</option>
                                  <option value="Cancelled" className="bg-[#18181b] text-rose-400">{language === 'ar' ? 'ملغي' : 'Cancelled'}</option>
                                </select>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : bookingSubTab === 'equipment' ? (
                  <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                    <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                          <th className="pb-4 px-4 w-[15%]">{language === 'ar' ? 'رقم الحجز' : 'Booking ID'}</th>
                          <th className="pb-4 px-4 w-[20%]">{language === 'ar' ? 'العميل' : 'Customer'}</th>
                          <th className="pb-4 px-4 w-[30%]">{language === 'ar' ? 'المعدات المحجوزة' : 'Rented Equipment'}</th>
                          <th className="pb-4 px-4 w-[20%]">{language === 'ar' ? 'تاريخ الحجز' : 'Date Range'}</th>
                          <th className="pb-4 px-4 w-[10%]">{language === 'ar' ? 'التكلفة الإجمالية' : 'Total Revenue'}</th>
                          <th className="pb-4 px-4 w-[5%]">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredEquipmentBookings.map((booking) => {
                          const customerParts = booking.customer.split(' | ')
                          const customerName = customerParts[0]
                          const customerPhone = customerParts[1] || ''

                          return (
                            <tr key={booking.id} className="hover:bg-foreground/5 transition-colors">
                              {/* Booking ID */}
                              <td className="py-4 px-4 font-mono text-xs" title={booking.id}>
                                {booking.id ? (booking.id.startsWith('EQ-') || booking.id.startsWith('EQB-') ? booking.id : `EQ-${booking.id.substring(0, 8).toUpperCase()}`) : ''}
                              </td>
                              
                              {/* Customer */}
                              <td className="py-4 px-4">
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-semibold text-foreground text-sm">{customerName}</span>
                                  {customerPhone && (
                                    <span className="text-xs text-muted-foreground font-mono" dir="ltr">
                                      {customerPhone}
                                    </span>
                                  )}
                                  {booking.email && (
                                    <span className="text-xs text-muted-foreground/60 font-mono">
                                      {booking.email}
                                    </span>
                                  )}
                                </div>
                              </td>
                              
                              {/* Rented Equipment */}
                              <td className="py-4 px-4">
                                <div className="flex flex-wrap gap-1 max-w-[280px]">
                                  {language === 'ar' ? (
                                    booking.equipmentNamesAr && booking.equipmentNamesAr.length > 0 ? (
                                      booking.equipmentNamesAr.map((name, idx) => (
                                        <span key={idx} className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-md text-xs font-medium">
                                          {name}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-muted-foreground text-xs">{booking.equipment}</span>
                                    )
                                  ) : (
                                    booking.equipmentNames && booking.equipmentNames.length > 0 ? (
                                      booking.equipmentNames.map((name, idx) => (
                                        <span key={idx} className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-md text-xs font-medium">
                                          {name}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-muted-foreground text-xs">{booking.equipment}</span>
                                    )
                                  )}
                                </div>
                              </td>
                              
                              {/* Date Range */}
                              <td className="py-4 px-4">
                                <div className="flex w-full justify-start" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                                  <div className="flex flex-col gap-1 text-xs text-foreground font-semibold items-start" dir="ltr">
                                    <span className="flex items-center gap-1.5">
                                      <CalendarIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                                      {booking.bookingDate} {booking.bookingDate !== booking.endDate ? `${language === 'ar' ? ' إلى ' : ' to '}${booking.endDate}` : ''}
                                    </span>
                                    {booking.startTime && booking.endTime && (
                                      <span className="flex items-center gap-1.5 text-muted-foreground font-normal">
                                        <Clock className="w-3.5 h-3.5 text-muted-foreground/75 shrink-0" />
                                        {booking.startTime} - {booking.endTime}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              
                              {/* Total Revenue */}
                              <td className="py-4 px-4 font-bold text-foreground align-middle whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span>{booking.revenue ? Number(booking.revenue).toLocaleString() : '0'}</span>
                                  <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                                  {Number(booking.revenue || 0) <= 0 && (
                                    <span className="inline-flex items-center text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded" title={language === 'ar' ? 'حجز بقيمة 0 ر.س — يرجى المراجعة' : 'Zero-amount booking'}>
                                      <AlertTriangle className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                              </td>
                              
                              {/* Status */}
                              <td className="py-4 px-4">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetailBooking({
                                      id: booking.id,
                                      kind: 'equipment',
                                      title: booking.equipment,
                                      customerName,
                                      customerPhone,
                                      customerEmail: booking.email,
                                      bookingDate: booking.bookingDate,
                                      endDate: booking.endDate,
                                      timeDetails: booking.startTime && booking.endTime ? `${booking.startTime} - ${booking.endTime}` : undefined,
                                      totalPrice: Number(booking.revenue || 0),
                                      status: booking.status || 'Confirmed',
                                    })}
                                    className="p-1.5 rounded-lg border border-border hover:bg-foreground/5 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                    title={language === 'ar' ? 'التفاصيل والفاتورة' : 'Details & Invoice'}
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <select
                                    value={booking.status?.toLowerCase().includes('pend') ? 'Pending' : booking.status}
                                    onChange={(e) => handleUpdateEquipmentBookingStatus(booking.id, e.target.value)}
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border bg-transparent hover:bg-foreground/[0.03] focus:outline-none transition-colors cursor-pointer ${
                                      (booking.status || '').toLowerCase().includes('confirm') ? 'text-green-400 border-green-400/20 bg-green-400/10' :
                                      (booking.status || '').toLowerCase().includes('complete') ? 'text-blue-400 border-blue-400/20 bg-blue-400/10' :
                                      (booking.status || '').toLowerCase().includes('cancel') ? 'text-rose-400 border-rose-400/20 bg-rose-400/10' :
                                      'text-yellow-400 border-yellow-400/20 bg-yellow-400/10'
                                    }`}
                                  >
                                  <option value="Pending" className="bg-[#18181b] text-yellow-400">{language === 'ar' ? 'قيد الانتظار' : 'Pending'}</option>
                                  <option value="Confirmed" className="bg-[#18181b] text-green-400">{language === 'ar' ? 'مؤكد' : 'Confirmed'}</option>
                                  <option value="Completed" className="bg-[#18181b] text-blue-400">{language === 'ar' ? 'مكتمل' : 'Completed'}</option>
                                  <option value="Cancelled" className="bg-[#18181b] text-rose-400">{language === 'ar' ? 'ملغي' : 'Cancelled'}</option>
                                </select>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                    <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                          <th className="pb-4 px-4 w-[15%]">{language === 'ar' ? 'رقم الحجز' : 'Booking ID'}</th>
                          <th className="pb-4 px-4 w-[25%]">{language === 'ar' ? 'العميل' : 'Customer'}</th>
                          <th className="pb-4 px-4 w-[25%]">{language === 'ar' ? 'الخدمة المحجوزة' : 'Service Booked'}</th>
                          <th className="pb-4 px-4 w-[20%]">{language === 'ar' ? 'تاريخ الحجز' : 'Date / Time'}</th>
                          <th className="pb-4 px-4 w-[10%]">{language === 'ar' ? 'المبلغ الإجمالي' : 'Total Revenue'}</th>
                          <th className="pb-4 px-4 w-[5%]">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredServiceBookings.map((booking) => {
                          const customerParts = booking.customer.split(' | ')
                          const customerName = customerParts[0]
                          const customerPhone = customerParts[1] || ''

                          return (
                            <tr key={booking.id} className="hover:bg-foreground/5 transition-colors">
                              {/* Booking ID */}
                              <td className="py-4 px-4 font-mono text-xs align-middle" title={booking.id}>
                                {booking.id ? (booking.id.startsWith('SRV-') ? booking.id : `SRV-${booking.id.substring(0, 8).toUpperCase()}`) : ''}
                              </td>
                              
                              {/* Customer */}
                              <td className="py-4 px-4 align-middle">
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-semibold text-foreground text-sm">{customerName}</span>
                                  {customerPhone && (
                                    <span className="text-xs text-muted-foreground font-mono" dir="ltr">
                                      {customerPhone}
                                    </span>
                                  )}
                                  {booking.email && (
                                    <span className="text-xs text-muted-foreground/60 font-mono">
                                      {booking.email}
                                    </span>
                                  )}
                                </div>
                              </td>
                              
                              {/* Service Booked */}
                              <td className="py-4 px-4 align-middle">
                                <div className="flex items-center">
                                  <span className="inline-flex items-center bg-primary/10 text-primary border border-primary/20 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shadow-xs">
                                    {booking.serviceTitle}
                                  </span>
                                </div>
                              </td>
                              
                              {/* Date & Time */}
                              <td className="py-4 px-4 align-middle">
                                <div className="flex w-full justify-start" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                                  <div className="flex flex-col gap-1 text-xs text-foreground font-semibold items-start" dir="ltr">
                                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                                      <CalendarIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                                      {booking.bookingDate}
                                    </span>
                                    {booking.timeSlot && (
                                      <span className="flex items-center gap-1.5 text-muted-foreground font-normal whitespace-nowrap">
                                        <Clock className="w-3.5 h-3.5 text-muted-foreground/75 shrink-0" />
                                        {booking.timeSlot}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              
                              <td className="py-4 px-4 font-bold text-foreground align-middle whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span>{booking.revenue ? Number(booking.revenue).toLocaleString() : '0'}</span>
                                  <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                                  {Number(booking.revenue || 0) <= 0 && (
                                    <span className="inline-flex items-center text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                      <AlertTriangle className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                              </td>
                              
                              {/* Status */}
                              <td className="py-4 px-4 align-middle">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetailBooking({
                                      id: booking.id,
                                      kind: 'service',
                                      title: booking.serviceTitle || (language === 'ar' ? 'خدمة' : 'Service'),
                                      customerName,
                                      customerPhone,
                                      customerEmail: booking.email,
                                      bookingDate: booking.bookingDate,
                                      timeDetails: booking.timeSlot || undefined,
                                      totalPrice: Number(booking.revenue || 0),
                                      status: booking.status || 'Confirmed',
                                    })}
                                    className="p-1.5 rounded-lg border border-border hover:bg-foreground/5 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                                    title={language === 'ar' ? 'التفاصيل والفاتورة' : 'Details & Invoice'}
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <select
                                    value={booking.status?.toLowerCase().includes('pend') ? 'Pending' : booking.status}
                                    onChange={(e) => handleUpdateServiceBookingStatus(booking.id, e.target.value)}
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border bg-transparent hover:bg-foreground/[0.03] focus:outline-none transition-colors cursor-pointer ${
                                      (booking.status || '').toLowerCase().includes('confirm') ? 'text-green-400 border-green-400/20 bg-green-400/10' :
                                      (booking.status || '').toLowerCase().includes('complete') ? 'text-blue-400 border-blue-400/20 bg-blue-400/10' :
                                      (booking.status || '').toLowerCase().includes('cancel') ? 'text-rose-400 border-rose-400/20 bg-rose-400/10' :
                                      'text-yellow-400 border-yellow-400/20 bg-yellow-400/10'
                                    }`}
                                  >
                                  <option value="Pending" className="bg-[#18181b] text-yellow-400">{language === 'ar' ? 'قيد الانتظار' : 'Pending'}</option>
                                  <option value="Confirmed" className="bg-[#18181b] text-green-400">{language === 'ar' ? 'مؤكد' : 'Confirmed'}</option>
                                  <option value="Completed" className="bg-[#18181b] text-blue-400">{language === 'ar' ? 'مكتمل' : 'Completed'}</option>
                                  <option value="Cancelled" className="bg-[#18181b] text-rose-400">{language === 'ar' ? 'ملغي' : 'Cancelled'}</option>
                                </select>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'studios' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">{t('admin.studios')}</h2>
                  <button 
                    onClick={handleAddStudioClick}
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-primary/10"
                  >
                    <Plus className="w-4 h-4" /> {t('admin.addStudio')}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {studios.map((studio) => {
                    const nameDisplay = language === 'ar' ? (studio.nameAr || studio.name) : studio.name
                    const catDisplay = language === 'ar' ? (studio.categoryAr || studio.category) : studio.category
                    return (
                      <div key={studio.id} className="glass-card p-6 rounded-2xl flex justify-between items-center gap-4 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 border border-border/50">
                        <div>
                          <span className="text-xs text-primary font-bold uppercase tracking-wider block mb-1">
                            {catDisplay}
                          </span>
                          <h3 className="text-xl font-bold font-cinematic mb-2 text-foreground">
                            {nameDisplay}
                          </h3>
                          <div className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                            <span>{studio.price}</span>
                            <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                            <span>/ {language === 'ar' ? 'ساعة' : 'hour'}</span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <Button 
                            onClick={() => handleOpenAvailability(studio.id, nameDisplay)}
                            className="text-xs font-semibold bg-primary/10 hover:bg-primary/20 text-primary rounded-full px-4 h-9 cursor-pointer"
                          >
                            {t('admin.manageAvailability')}
                          </Button>
                          <div className="flex gap-2">
                            <Button 
                              variant="ghost" 
                              onClick={() => handleEditStudioClick(studio)}
                              className="flex-1 text-xs font-semibold border border-border rounded-full h-9 hover:bg-foreground/5 text-foreground cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              {t('admin.edit')}
                            </Button>
                            <Button 
                              variant="ghost" 
                              onClick={() => handleDeleteStudio(studio.id)}
                              className="text-xs font-semibold border border-rose-500/20 text-rose-500 hover:text-white rounded-full w-9 h-9 p-0 hover:bg-rose-500 hover:border-rose-500 cursor-pointer flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </motion.div>
            )}

            {/* Customers Tab Content */}
            {activeTab === 'customers' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center gap-4 flex-wrap">
                  <h2 className="text-3xl font-cinematic font-bold">{t('admin.customers')}</h2>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input 
                        type="text" 
                        placeholder={language === 'ar' ? 'بحث بالاسم أو البريد...' : 'Search by name or email...'} 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="bg-foreground/[0.03] border border-border rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-primary/50 text-foreground w-64"
                      />
                    </div>
                    {renderFiltersAndExport()}
                  </div>
                </div>

                <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                  <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                    <thead>
                      <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                        <th className="pb-4">{language === 'ar' ? 'معرف العميل' : 'Customer ID'}</th>
                        <th className="pb-4">{language === 'ar' ? 'الاسم' : 'Name'}</th>
                        <th className="pb-4">{language === 'ar' ? 'البريد الإلكتروني' : 'Email'}</th>
                        <th className="pb-4">{language === 'ar' ? 'الهاتف' : 'Phone'}</th>
                        <th className="pb-4">{language === 'ar' ? 'عدد الحجوزات' : 'Bookings'}</th>
                        <th className="pb-4">{language === 'ar' ? 'تاريخ الانضمام' : 'Joined'}</th>
                        <th className="pb-4 text-right">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredCustomers.map((cust) => (
                        <tr
                          key={cust.id}
                          onClick={() => setSelectedCustomerEmail(cust.email)}
                          className="hover:bg-foreground/5 transition-colors cursor-pointer"
                        >
                          <td className="py-4 font-mono text-xs">{cust.id}</td>
                          <td className="py-4 font-semibold text-foreground">
                            <div className="flex items-center gap-2">
                              <span>{cust.name}</span>
                              {cust.isVip && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                                  VIP
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 text-muted-foreground">{cust.email}</td>
                          <td className="py-4 font-mono text-xs" dir="ltr">{cust.phone}</td>
                          <td className="py-4 font-bold">{cust.bookings}</td>
                          <td className="py-4 text-muted-foreground">{cust.joined}</td>
                          <td className="py-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={() => handleToggleCustomerStatus(cust.id)}
                              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                                cust.status === 'Active' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-rose-500/10 hover:text-rose-400 hover:border-rose-500/20' 
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-emerald-500/10 hover:text-emerald-400 hover:border-emerald-500/20'
                              }`}
                            >
                              {cust.status === 'Active' 
                                ? (language === 'ar' ? 'نشط' : 'Active') 
                                : (language === 'ar' ? 'موقوف' : 'Suspended')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* Payments Tab Content */}
            {activeTab === 'billing' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center gap-4 flex-wrap">
                  <h2 className="text-3xl font-cinematic font-bold">{t('admin.payments')}</h2>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input 
                        type="text" 
                        placeholder={language === 'ar' ? 'بحث بالاسم أو الفاتورة...' : 'Search by name or invoice...'} 
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="bg-foreground/[0.03] border border-border rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-primary/50 text-foreground w-64"
                      />
                    </div>
                    {renderFiltersAndExport()}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'إجمالي المبالغ المستلمة' : 'Total Revenue'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-emerald-400 mb-1">
                      <span>{totalPaid.toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'جميع المعاملات المكتملة' : 'All completed transactions'}</span>
                  </div>
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'قيد الانتظار' : 'Pending'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-yellow-400 mb-1">
                      <span>{totalPending.toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'في انتظار استلام الأموال' : 'Awaiting payment confirmation'}</span>
                  </div>
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'المبالغ المستردة' : 'Total Refunded'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-rose-400 mb-1">
                      <span>{totalRefunded.toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'تمت إعادتها للعملاء' : 'Returned to client accounts'}</span>
                  </div>
                </div>

                <div className="glass-card p-6 rounded-3xl overflow-x-auto">
                  <table className={`w-full text-sm min-w-[600px] ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                    <thead>
                      <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                        <th className="pb-4">{language === 'ar' ? 'رقم المعاملة' : 'Transaction ID'}</th>
                        <th className="pb-4">{language === 'ar' ? 'رقم الفاتورة' : 'Invoice'}</th>
                        <th className="pb-4">{language === 'ar' ? 'العميل' : 'Customer'}</th>
                        <th className="pb-4">{language === 'ar' ? 'المبلغ' : 'Amount'}</th>
                        <th className="pb-4">{language === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</th>
                        <th className="pb-4">{language === 'ar' ? 'التاريخ' : 'Date'}</th>
                        <th className="pb-4 text-right">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredPayments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-foreground/5 transition-colors">
                          <td className="py-4 font-mono text-xs">{pay.id}</td>
                          <td className="py-4 font-semibold text-foreground">{pay.invoice}</td>
                          <td className="py-4 text-muted-foreground">{pay.customer}</td>
                          <td className="py-4 font-bold text-foreground whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span>{pay.amount}</span>
                              <SarSymbol className="h-4 w-auto dark:invert shrink-0" />
                            </div>
                          </td>
                          <td className="py-4">{pay.method}</td>
                          <td className="py-4">{pay.date}</td>
                          <td className="py-4 text-right flex items-center justify-end gap-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              pay.status === 'Paid' ? 'text-green-400 bg-green-400/10' :
                              pay.status === 'Pending' ? 'text-yellow-400 bg-yellow-400/10' : 'text-rose-400 bg-rose-400/10'
                            }`}>
                              {pay.status === 'Paid' ? (language === 'ar' ? 'مدفوع' : 'Paid') :
                               pay.status === 'Pending' ? (language === 'ar' ? 'انتظار' : 'Pending') :
                               (language === 'ar' ? 'مسترد' : 'Refunded')}
                            </span>
                            {pay.status === 'Paid' && (
                              <button
                                onClick={() => handleRefundPayment(pay.id)}
                                className="text-xs text-rose-400 border border-rose-500/20 px-2 py-1 rounded-md hover:bg-rose-500 hover:text-white transition-colors cursor-pointer"
                              >
                                {language === 'ar' ? 'استرداد' : 'Refund'}
                              </button>
                            )}
                            <Link
                              href={`/invoice/${encodeURIComponent(pay.rawId)}`}
                              className="text-xs text-primary border border-primary/20 px-2 py-1 rounded-md hover:bg-primary hover:text-white transition-colors"
                              title={language === 'ar' ? 'عرض الفاتورة الضريبية' : 'View Tax Invoice'}
                            >
                              <Eye className="w-3.5 h-3.5 inline" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* Equipment Tab Content */}
            {activeTab === 'equipment' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">
                    {language === 'ar' ? 'إدارة المعدات' : 'Equipment Management'}
                  </h2>
                  <button 
                    onClick={openAddEquipmentModal}
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-primary/10"
                  >
                    <Plus className="w-4 h-4" /> {language === 'ar' ? 'إضافة معدة' : 'Add Equipment'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {equipment.map((item) => (
                    <div key={item.id} className="glass-card overflow-hidden rounded-2xl border border-border/50 flex flex-col hover:shadow-xl transition-all duration-300">
                      <div className="relative h-48 w-full bg-zinc-900 overflow-hidden">
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" 
                        />
                        <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold text-white">
                          {language === 'ar' ? item.categoryAr : item.category}
                        </div>
                      </div>
                      
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="text-xl font-bold text-foreground">
                              {language === 'ar' ? item.nameAr : item.name}
                            </h3>
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              item.status === 'Available' ? 'text-green-400 bg-green-400/10' :
                              item.status === 'Unavailable' ? 'text-rose-400 bg-rose-400/10' :
                              'text-yellow-400 bg-yellow-400/10'
                            }`}>
                              {item.status === 'Available' 
                                ? (language === 'ar' ? 'متوفر' : 'Available') 
                                : item.status === 'Unavailable'
                                ? (language === 'ar' ? 'غير متوفر حالياً' : 'Not Available')
                                : (language === 'ar' ? 'تحت الصيانة' : 'Maintenance')}
                            </span>
                          </div>
                          
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {language === 'ar' ? item.descAr : item.desc}
                          </p>

                          <div className="mt-4 flex justify-between items-center text-sm font-semibold border-t border-border/40 pt-4">
                            <span className="text-muted-foreground">{language === 'ar' ? 'السعر اليومي' : 'Daily Price'}</span>
                            <div className="flex items-center gap-1 text-primary font-bold text-lg">
                              <span>{item.price}</span>
                              <SarSymbol className="h-5 w-auto dark:invert shrink-0" />
                              <span className="text-xs font-normal text-muted-foreground">/ {language === 'ar' ? 'يوم' : 'day'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={() => openEditEquipmentModal(item)}
                            className="flex-1 py-2 px-3 bg-foreground/5 hover:bg-foreground/10 text-foreground rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            {language === 'ar' ? 'تعديل' : 'Edit'}
                          </button>
                          <button
                            onClick={() => handleDeleteEquipment(item.id)}
                            className="py-2 px-3 border border-rose-500/20 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Services Tab Content */}
            {activeTab === 'services' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-cinematic font-bold">
                    {language === 'ar' ? 'إدارة الخدمات' : 'Services Management'}
                  </h2>
                  <button 
                    onClick={openAddServiceModal}
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-5 py-2.5 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-lg shadow-primary/10"
                  >
                    <Plus className="w-4 h-4" /> {language === 'ar' ? 'إضافة خدمة جديدة' : 'Add New Service'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {services.map((srv) => (
                    <div key={srv.id} className="glass-card overflow-hidden rounded-2xl border border-border/50 flex flex-col hover:shadow-xl transition-all duration-300">
                      <div className="relative h-48 w-full bg-zinc-900 overflow-hidden">
                        <img 
                          src={srv.image} 
                          alt={srv.title} 
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" 
                        />
                        <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold text-white">
                          {language === 'ar' ? (srv.categoryAr || srv.category) : srv.category}
                        </div>
                      </div>
                      
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="text-xl font-bold text-foreground">
                              {language === 'ar' ? (srv.titleAr || srv.title) : srv.title}
                            </h3>
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                              srv.status === 'Available' ? 'text-green-400 bg-green-400/10' :
                              srv.status === 'Unavailable' ? 'text-rose-400 bg-rose-400/10' :
                              'text-yellow-400 bg-yellow-400/10'
                            }`}>
                              {srv.status === 'Available' 
                                ? (language === 'ar' ? 'متوفر' : 'Available') 
                                : srv.status === 'Unavailable'
                                ? (language === 'ar' ? 'غير متوفر حالياً' : 'Not Available')
                                : (language === 'ar' ? 'تحت الصيانة' : 'Maintenance')}
                            </span>
                          </div>
                          
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {language === 'ar' ? (srv.descAr || srv.desc) : srv.desc}
                          </p>

                          <div className="mt-4 flex flex-col gap-2 border-t border-border/40 pt-3 text-xs">
                            <div className="flex justify-between items-center font-semibold">
                              <span className="text-muted-foreground flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-primary" />
                                {language === 'ar' ? 'مدة الجلسة:' : 'Duration:'}
                              </span>
                              <span className="text-foreground font-bold">
                                {srv.durationHours || 2} {language === 'ar' ? ((srv.durationHours || 2) === 1 ? 'ساعة' : 'ساعات') : ((srv.durationHours || 2) === 1 ? 'hour' : 'hours')}
                              </span>
                            </div>

                            <div className="flex justify-between items-center font-semibold">
                              <span className="text-muted-foreground">{language === 'ar' ? 'سعر الخدمة:' : 'Service Price:'}</span>
                              <span className="text-primary font-bold text-base">
                                {language === 'ar' 
                                  ? `${srv.price} ر.س / ${srv.priceLabelAr || 'جلسة'}` 
                                  : `${srv.price} SAR / ${srv.priceLabel || 'session'}`}
                              </span>
                            </div>

                            {srv.availableSlots && srv.availableSlots.length > 0 && (
                              <div className="pt-2 border-t border-border/20 space-y-1">
                                <span className="text-[11px] text-muted-foreground block font-medium">
                                  {language === 'ar' ? 'أوقات الحجز المتاحة:' : 'Available Time Slots:'}
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {srv.availableSlots.map((slot, sIdx) => (
                                    <span key={sIdx} className="bg-primary/10 text-primary border border-primary/20 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                      {slot}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 pt-2">
                          <button
                            onClick={() => handleOpenAvailability(srv.id, language === 'ar' ? (srv.titleAr || srv.title) : srv.title, 'service')}
                            className="w-full py-2 px-3 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <CalendarIcon className="w-3.5 h-3.5" />
                            {language === 'ar' ? 'إدارة الأيام والأوقات المتاحة' : 'Manage Available Days & Times'}
                          </button>
                          <div className="flex gap-2">
                            <button
                              onClick={() => openEditServiceModal(srv)}
                              className="flex-1 py-2 px-3 bg-foreground/5 hover:bg-foreground/10 text-foreground rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              {language === 'ar' ? 'تعديل' : 'Edit'}
                            </button>
                            <button
                              onClick={() => handleDeleteService(srv.id)}
                              className="py-2 px-3 border border-rose-500/20 text-rose-500 hover:bg-rose-500 hover:text-white rounded-xl text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Coupons Tab Content */}
            {activeTab === 'coupons' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                <CouponsTab coupons={coupons} setCoupons={setCoupons} language={language} />
              </motion.div>
            )}

            {/* Reviews Moderation Tab Content */}
            {activeTab === 'reviews' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                <ReviewsTab language={language} />
              </motion.div>
            )}

            {/* SaaS Workspace, Stream Pay & Tax Settings Tab */}
            {activeTab === 'settings' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                <SettingsTab language={language} />
              </motion.div>
            )}

            {/* Reports & Analytics Tab Content */}
            {activeTab === 'reports' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                {/* Header */}
                <div className="flex justify-between items-center gap-4 flex-wrap">
                  <div>
                    <h2 className="text-3xl font-cinematic font-bold">
                      {language === 'ar' ? 'التقارير والإحصائيات' : 'Reports & Analytics'}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {language === 'ar' ? 'تحليل الأداء المالي والتشغيلي للأستوديوهات والمعدات' : 'Financial and operational performance metrics.'}
                    </p>
                  </div>
                  <button 
                    onClick={downloadExcelReport}
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-6 py-3 text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Download className="w-4 h-4" /> {language === 'ar' ? 'تحميل التقارير' : 'Download Report'}
                  </button>
                </div>

                {/* Overview Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'اجمالي العائدات' : 'Total Revenue'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-emerald-400 mb-1">
                      <span>{reportsData.totalRev.toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'استوديوهات + معدات + خدمات (غير الملغية)' : 'Studios + gear + services (excl. cancelled)'}</span>
                  </div>
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'عائدات الاستوديوهات' : 'Studio Revenue'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-foreground mb-1">
                      <span>{reportsData.studioRev.toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'حجوزات المساحات والمواقع' : 'From space and stage bookings'}</span>
                  </div>
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'عائدات المعدات والخدمات' : 'Equipment & Services'}</span>
                    <div className="flex items-center gap-1.5 text-3xl font-cinematic font-bold text-foreground mb-1">
                      <span>{(reportsData.eqRev + reportsData.srvRev).toLocaleString()}</span>
                      <SarSymbol className="h-7 w-auto dark:invert shrink-0" />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {language === 'ar'
                        ? `معدات ${reportsData.eqRev.toLocaleString()} ر.س · خدمات ${reportsData.srvRev.toLocaleString()} ر.س`
                        : `Gear ${reportsData.eqRev.toLocaleString()} SAR · Services ${reportsData.srvRev.toLocaleString()} SAR`}
                    </span>
                  </div>
                  <div className="glass-card p-6 rounded-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-primary-glow/5 rounded-full blur-2xl pointer-events-none" />
                    <span className="text-xs text-muted-foreground uppercase tracking-wider block mb-2">{language === 'ar' ? 'اجمالي الحجوزات' : 'Total Bookings'}</span>
                    <span className="text-3xl font-cinematic font-bold block mb-1 text-primary">{(reportsData.activeStudioBookings + reportsData.activeEqBookings + reportsData.activeSrvBookings).toLocaleString()}</span>
                    <span className="text-xs text-muted-foreground">{language === 'ar' ? 'الحجوزات المؤكدة والمكتملة' : 'Confirmed and completed bookings'}</span>
                  </div>
                </div>

                {/* Two Column Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Studio Performance */}
                  <div className="glass-card p-6 rounded-3xl space-y-6">
                    <h3 className="text-xl font-bold font-cinematic">{language === 'ar' ? 'أداء الاستوديوهات' : 'Studio Performance'}</h3>
                    <div className="space-y-4">
                      {reportsData.rankedStudios.map((s, idx) => {
                        const pct = reportsData.studioRev > 0 ? (s.revenue / reportsData.studioRev) * 100 : 0
                        return (
                          <div key={idx} className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="font-semibold">{language === 'ar' ? s.nameAr : s.name}</span>
                              <span className="text-muted-foreground flex items-center gap-1">{s.count} {language === 'ar' ? (s.count === 1 ? 'حجز' : 'حجوزات') : (s.count === 1 ? 'booking' : 'bookings')} | <span className="text-foreground font-bold flex items-center gap-1 inline-flex"><span>{s.revenue.toLocaleString()}</span><SarSymbol className="h-3.5 w-auto dark:invert shrink-0" /></span></span>
                            </div>
                            <div className="h-2 bg-foreground/5 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-primary to-primary-accent rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      })}
                      {reportsData.rankedStudios.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-6">{language === 'ar' ? 'لا توجد بيانات متاحة' : 'No data available'}</p>
                      )}
                    </div>
                  </div>

                  {/* Equipment Performance */}
                  <div className="glass-card p-6 rounded-3xl space-y-6">
                    <h3 className="text-xl font-bold font-cinematic">{language === 'ar' ? 'المعدات الأكثر طلباً' : 'Popular Equipment'}</h3>
                    <div className="space-y-4">
                      {reportsData.rankedEquipment.slice(0, 5).map((eq, idx) => {
                        const pct = reportsData.eqRev > 0 ? (eq.revenue / reportsData.eqRev) * 100 : 0
                        return (
                          <div key={idx} className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="font-semibold">{language === 'ar' ? eq.nameAr : eq.name}</span>
                              <span className="text-muted-foreground flex items-center gap-1">{eq.count} {language === 'ar' ? (eq.count === 1 ? 'مرة تأجير' : 'مرات تأجير') : (eq.count === 1 ? 'rent' : 'rents')} | <span className="text-foreground font-bold inline-flex items-center gap-1">{Math.round(eq.revenue).toLocaleString()} <SarSymbol className="h-3.5 w-auto dark:invert shrink-0" /></span></span>
                            </div>
                            <div className="h-2 bg-foreground/5 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      })}
                      {reportsData.rankedEquipment.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-6">{language === 'ar' ? 'لا توجد بيانات متاحة' : 'No data available'}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* VIP Customers Table */}
                <div className="glass-card p-6 rounded-3xl space-y-6">
                  <h3 className="text-xl font-bold font-cinematic">{language === 'ar' ? 'العملاء الأكثر إنفاقاً (VIP)' : 'VIP Customers'}</h3>
                  <div className="overflow-x-auto">
                    <table className={`w-full text-sm ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs uppercase tracking-wider">
                          <th className="pb-4">{language === 'ar' ? 'العميل' : 'Customer'}</th>
                          <th className="pb-4">{language === 'ar' ? 'البريد الإلكتروني' : 'Email'}</th>
                          <th className="pb-4">{language === 'ar' ? 'عدد الحجوزات الإجمالي' : 'Total Bookings'}</th>
                          <th className="pb-4 text-right">{language === 'ar' ? 'إجمالي المشتريات' : 'Total Spend'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {reportsData.rankedCustomers.map((c, idx) => (
                          <tr key={idx} className="hover:bg-foreground/5 transition-colors">
                            <td className="py-4 font-semibold text-foreground">{c.name}</td>
                            <td className="py-4 text-muted-foreground">{c.email}</td>
                            <td className="py-4">{c.count}</td>
                            <td className="py-4 font-bold text-emerald-400 text-right">
                              <span className="inline-flex items-center gap-1 justify-end">
                                {c.spend.toLocaleString()}
                                <SarSymbol className="h-3.5 w-auto dark:invert shrink-0" />
                              </span>
                            </td>
                          </tr>
                        ))}
                        {reportsData.rankedCustomers.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-muted-foreground">
                              {language === 'ar' ? 'لا توجد حجوزات مسجلة' : 'No booking data recorded'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Available Dates Toggle Modal (Manage Booking Time) */}
      <AnimatePresence>
        {selectedStudioForAvailability && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#ffffff] border border-zinc-200 text-zinc-900 p-6 space-y-5 shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-cinematic font-bold text-zinc-900">
                    {t('admin.manageAvailability')}
                  </h3>
                  <p className="text-sm text-primary font-semibold mt-1">
                    {selectedStudioForAvailability.name}
                  </p>
                </div>
                <button 
                  onClick={() => setSelectedStudioForAvailability(null)}
                  className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 text-zinc-400 hover:text-zinc-700" />
                </button>
              </div>

              {/* Status Legend */}
              <div className="flex items-center justify-start gap-6 bg-zinc-50 border border-zinc-100 p-4 rounded-2xl text-xs font-medium text-zinc-500">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-100 border border-emerald-300" />
                  {language === 'ar' ? '🟢 متاح للحجز' : '🟢 Available for Booking'}
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-100 border border-rose-300" />
                  {language === 'ar' ? '🔴 مغلق ومغلق للصيانة' : '🔴 Closed / Blocked'}
                </span>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-3">
                <Button 
                  onClick={handleMakeAllAvailable}
                  className="flex-1 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-full h-10 flex items-center justify-center gap-2 cursor-pointer font-semibold"
                >
                  <CheckCircle className="w-4 h-4" />
                  {t('admin.makeAll')}
                </Button>
                <Button 
                  onClick={handleBlockAllDays}
                  className="flex-1 text-xs bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-full h-10 flex items-center justify-center gap-2 cursor-pointer font-semibold"
                >
                  <AlertCircle className="w-4 h-4" />
                  {t('admin.blockAll')}
                </Button>
              </div>

              {/* Month Navigation */}
              <div className="flex items-center justify-between border-t border-b border-zinc-100 py-3">
                <button onClick={handlePrevMonth} className="p-2 rounded-full hover:bg-zinc-100 text-zinc-600 cursor-pointer">
                  <ChevronLeft className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                </button>
                <span className="font-bold text-zinc-800 font-cinematic text-base">
                  {MONTH_NAMES[language as 'en' | 'ar'][currentMonth]} {currentYear}
                </span>
                <button onClick={handleNextMonth} className="p-2 rounded-full hover:bg-zinc-100 text-zinc-600 cursor-pointer">
                  <ChevronRight className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-3 text-center text-xs">
                {WEEKDAY_NAMES[language as 'en' | 'ar'].map((day) => (
                  <span key={day} className="text-zinc-400 font-bold py-1">
                    {day}
                  </span>
                ))}
                
                {daysArray.map((dayData, idx) => {
                  if (dayData === null) {
                    return <div key={`empty-${idx}`} />
                  }

                  const dayNum = idx + 1 - firstDayIndex
                  const isAvailable =
                    selectedStudioForAvailability.kind === 'studio'
                      ? !blockedMaintenanceDates.includes(dayData)
                      : selectedStudioAvailability.includes(dayData)

                  return (
                    <button
                      key={dayData}
                      onClick={() => handleToggleDay(dayData)}
                      className={`group aspect-square rounded-2xl font-bold flex flex-col items-center justify-center border transition-all duration-300 relative overflow-hidden cursor-pointer ${
                        isAvailable 
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' 
                          : 'bg-rose-50/50 border-rose-100 text-rose-400 hover:bg-rose-50'
                      }`}
                    >
                      <span className="text-base font-cinematic font-bold">{dayNum}</span>
                      <span className={`absolute top-2 right-2 w-2.5 h-2.5 rounded-full transition-all ${
                        isAvailable 
                          ? 'bg-emerald-500' 
                          : 'bg-rose-500'
                      }`} />
                    </button>
                  )
                })}
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
                <Button 
                  onClick={handleSaveAvailability}
                  disabled={isSavingAvailability}
                  className="bg-primary hover:bg-primary-velvet text-white rounded-full px-8 h-10 font-semibold cursor-pointer shadow-lg shadow-primary/10"
                >
                  {isSavingAvailability ? (language === 'ar' ? 'جاري الحفظ...' : 'Saving...') : t('admin.save')}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add/Edit Studio Modal */}
      <AnimatePresence>
        {isStudioModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-[#ffffff] border border-zinc-200 text-zinc-900 p-6 md:p-8 space-y-6 shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="text-xl font-cinematic font-bold text-zinc-900">
                    {editingStudio 
                      ? (language === 'ar' ? 'تعديل بيانات الاستوديو' : 'Edit Studio Details') 
                      : (language === 'ar' ? 'إضافة استوديو جديد بالكامل' : 'Create New Studio')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleTranslateStudio}
                    disabled={isTranslatingStudio}
                    className="flex items-center gap-1.5 text-xs text-primary font-bold bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-full transition-all cursor-pointer disabled:opacity-50 border border-primary/20 shadow-sm"
                    title={language === 'ar' ? 'ترجمة الاسم والوصف والموقع تلقائياً من العربية إلى الإنجليزية' : 'Auto translate name, description, and location from Arabic to English'}
                  >
                    <Languages className="w-3.5 h-3.5 text-primary" />
                    {isTranslatingStudio 
                      ? (language === 'ar' ? 'جاري الترجمة...' : 'Translating...') 
                      : (language === 'ar' ? 'ترجمة آليّة للإنجليزية' : 'Auto Translate')}
                  </button>
                </div>
                <button 
                  onClick={() => setIsStudioModalOpen(false)}
                  className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 text-zinc-400 hover:text-zinc-700" />
                </button>
              </div>

              {/* Segmented Sub-tab bar */}
              <div className="flex border-b border-zinc-100 gap-2">
                {[
                  { id: 'basic', label: language === 'ar' ? '1. البيانات الأساسية' : '1. Basic Info' },
                  { id: 'media', label: language === 'ar' ? '2. الوصف والصور' : '2. Description & Images' },
                  { id: 'details', label: language === 'ar' ? '3. الخدمات والمعدات' : '3. Amenities & Equipment' }
                ].map((subTab) => (
                  <button
                    key={subTab.id}
                    type="button"
                    onClick={() => setModalSubTab(subTab.id as any)}
                    className={`flex-1 pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer ${
                      modalSubTab === subTab.id 
                        ? 'border-primary text-primary font-bold' 
                        : 'border-transparent text-zinc-400 hover:text-zinc-600'
                    }`}
                  >
                    {subTab.label}
                  </button>
                ))}
              </div>

              {/* Form */}
              <form onSubmit={handleSaveStudio} className="space-y-6">
                
                {modalSubTab === 'basic' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الاسم بالإنجليزية' : 'Studio Name (English)'}
                      </label>
                      <input 
                        type="text" 
                        required
                        value={studioName}
                        onChange={e => setStudioName(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                        placeholder="e.g. The Velvet Room"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الاسم بالعربية' : 'Studio Name (Arabic)'}
                      </label>
                      <input 
                        type="text" 
                        required
                        value={studioNameAr}
                        onChange={e => setStudioNameAr(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                        placeholder="مثال: غرفة المخمل"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الفئة بالإنجليزية' : 'Category (English)'}
                      </label>
                      <select 
                        value={studioCategory}
                        onChange={e => setStudioCategory(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      >
                        <option value="Photography">Photography</option>
                        <option value="Video Production">Video Production</option>
                        <option value="Podcast">Podcast</option>
                        <option value="Audio">Audio</option>
                        <option value="Content Creation">Content Creation</option>
                        <option value="Cyclorama">Cyclorama</option>
                        <option value="Creative Spaces">Creative Spaces</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الفئة بالعربية' : 'Category (Arabic)'}
                      </label>
                      <input 
                        type="text" 
                        required
                        value={studioCategoryAr}
                        onChange={e => setStudioCategoryAr(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                        placeholder="مثال: التصوير الفوتوغرافي"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'السعر بالساعة (ر.س)' : 'Price Per Hour (SAR)'}
                      </label>
                      <input 
                        type="number" 
                        required
                        min="1"
                        value={studioPrice}
                        onChange={e => setStudioPrice(Number(e.target.value))}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'السعة (عدد الأشخاص)' : 'Capacity (Persons)'}
                      </label>
                      <input 
                        type="number" 
                        required
                        min="1"
                        value={studioCapacity}
                        onChange={e => setStudioCapacity(Number(e.target.value))}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الموقع بالإنجليزية' : 'Location (English)'}
                      </label>
                      <input 
                        type="text" 
                        required
                        value={studioLocation}
                        onChange={e => setStudioLocation(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                        placeholder="e.g. Riyadh, Al Olaya"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'الموقع بالعربية' : 'Location (Arabic)'}
                      </label>
                      <input 
                        type="text" 
                        required
                        value={studioLocationAr}
                        onChange={e => setStudioLocationAr(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                        placeholder="مثال: الرياض، حي العليا"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'وقت الفتح - الإغلاق' : 'Operating Hours'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="time"
                          value={studioOpenTime}
                          onChange={e => setStudioOpenTime(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                        />
                        <input
                          type="time"
                          value={studioCloseTime}
                          onChange={e => setStudioCloseTime(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {language === 'ar' ? 'باقة نصف يوم / يوم كامل (اختياري)' : 'Half-Day / Full-Day Package (SAR)'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min="0"
                          value={studioHalfDayPrice}
                          onChange={e => setStudioHalfDayPrice(e.target.value)}
                          placeholder={language === 'ar' ? 'نصف يوم (4س)' : 'Half-day (4h)'}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                        />
                        <input
                          type="number"
                          min="0"
                          value={studioFullDayPrice}
                          onChange={e => setStudioFullDayPrice(e.target.value)}
                          placeholder={language === 'ar' ? 'يوم كامل (8س)' : 'Full-day (8h)'}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {modalSubTab === 'media' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                          {language === 'ar' ? 'الوصف بالإنجليزية' : 'Description (English)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={studioDesc}
                          onChange={e => setStudioDesc(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900 resize-none"
                          placeholder="Provide a luxurious description of the studio..."
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                          {language === 'ar' ? 'الوصف بالعربية' : 'Description (Arabic)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={studioDescAr}
                          onChange={e => setStudioDescAr(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900 resize-none"
                          placeholder="اكتب وصفاً مميزاً للمساحة باللغة العربية..."
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                        {language === 'ar' ? 'صور الاستوديو' : 'Studio Images'}
                      </label>
                      
                      {/* Upload Area */}
                      <div className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 hover:border-primary/50 rounded-2xl p-6 bg-zinc-50 cursor-pointer transition-colors relative group">
                        <input 
                          type="file" 
                          multiple 
                          accept="image/*" 
                          onChange={handleImageUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                        <div className="text-center space-y-1">
                          <Plus className="w-8 h-8 text-zinc-400 mx-auto group-hover:text-primary transition-colors" />
                          <p className="text-sm font-semibold text-zinc-700">
                            {language === 'ar' ? 'اضغط لرفع الصور من جهازك' : 'Click to upload images from your device'}
                          </p>
                          <p className="text-xs text-zinc-400">
                            {language === 'ar' ? 'يدعم صيغ JPG, PNG, WEBP' : 'Supports JPG, PNG, WEBP'}
                          </p>
                        </div>
                      </div>

                      {/* Image Previews */}
                      {uploadedImages.length > 0 && (
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-4">
                          {uploadedImages.map((imgSrc, idx) => (
                            <div key={idx} className="relative aspect-video rounded-xl overflow-hidden border border-zinc-200 group bg-zinc-100">
                              <img src={imgSrc} alt="Preview" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => handleRemoveImage(idx)}
                                className="absolute top-1 right-1 p-1 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md cursor-pointer hover:bg-rose-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {modalSubTab === 'details' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                          {language === 'ar' ? 'الخدمات بالإنجليزية (خدمة واحدة في كل سطر)' : 'Amenities (English - One per line)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={amenitiesText}
                          onChange={e => setAmenitiesText(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                          placeholder="Private Dressing Room&#10;High-speed WiFi"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                          {language === 'ar' ? 'الخدمات بالعربية (خدمة واحدة في كل سطر)' : 'Amenities (Arabic - One per line)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={amenitiesArText}
                          onChange={e => setAmenitiesArText(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                          placeholder="غرفة تبديل ملابس خاصة&#10;إنترنت عالي السرعة"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                          {language === 'ar' ? 'المعدات بالإنجليزية (معدة واحدة في كل سطر)' : 'Equipment (English - One per line)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={equipmentText}
                          onChange={e => setEquipmentText(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                          placeholder="Profoto D2 Strobes&#10;Reflector Panels"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                          {language === 'ar' ? 'المعدات بالعربية (معدة واحدة في كل سطر)' : 'Equipment (Arabic - One per line)'}
                        </label>
                        <textarea 
                          rows={4}
                          value={equipmentArText}
                          onChange={e => setEquipmentArText(e.target.value)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                          placeholder="أجهزة فلاش Profoto D2&#10;ألواح عاكسة"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="flex justify-between items-center pt-4 border-t border-zinc-100">
                  <div className="flex gap-2">
                    {modalSubTab !== 'basic' && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setModalSubTab(modalSubTab === 'details' ? 'media' : 'basic')}
                        className="border border-zinc-200 rounded-full px-5 h-10 text-zinc-700 hover:bg-zinc-100 cursor-pointer text-xs"
                      >
                        {language === 'ar' ? 'السابق' : 'Previous'}
                      </Button>
                    )}
                    {modalSubTab !== 'details' && (
                      <Button
                        type="button"
                        onClick={() => setModalSubTab(modalSubTab === 'basic' ? 'media' : 'details')}
                        className="bg-primary/10 hover:bg-primary/20 text-primary rounded-full px-5 h-10 cursor-pointer text-xs font-semibold"
                      >
                        {language === 'ar' ? 'التالي' : 'Next'}
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <Button 
                      type="button"
                      variant="ghost"
                      onClick={() => setIsStudioModalOpen(false)}
                      className="border border-zinc-200 rounded-full px-6 h-10 text-zinc-700 hover:bg-zinc-100 cursor-pointer text-xs"
                    >
                      {language === 'ar' ? 'إلغاء' : 'Cancel'}
                    </Button>
                    <Button 
                      type="submit"
                      className="bg-primary hover:bg-primary-velvet text-white rounded-full px-8 h-11 cursor-pointer text-xs font-semibold shadow-lg shadow-primary/20"
                    >
                      {language === 'ar' ? 'حفظ' : 'Save'}
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Equipment Modal */}
      <AnimatePresence>
        {isEquipmentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl my-8 overflow-hidden rounded-3xl bg-[#ffffff] border border-zinc-200 text-zinc-900 p-6 md:p-8 space-y-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="text-xl font-cinematic font-bold text-zinc-900">
                    {editingEquipment 
                      ? (language === 'ar' ? 'تعديل المعدة' : 'Edit Equipment') 
                      : (language === 'ar' ? 'إضافة معدة جديدة' : 'Add New Equipment')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleTranslateEquipment}
                    disabled={isTranslatingEquipment}
                    className="flex items-center gap-1.5 text-xs text-primary font-bold bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-full transition-all cursor-pointer disabled:opacity-50 border border-primary/20 shadow-sm"
                    title={language === 'ar' ? 'ترجمة الاسم والوصف تلقائياً من العربية إلى الإنجليزية' : 'Auto translate name and description from Arabic to English'}
                  >
                    <Languages className="w-3.5 h-3.5 text-primary" />
                    {isTranslatingEquipment 
                      ? (language === 'ar' ? 'جاري الترجمة...' : 'Translating...') 
                      : (language === 'ar' ? 'ترجمة آليّة للإنجليزية' : 'Auto Translate')}
                  </button>
                </div>
                <button 
                  onClick={() => setIsEquipmentModalOpen(false)}
                  className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 text-zinc-400 hover:text-zinc-700" />
                </button>
              </div>

              <form onSubmit={handleSaveEquipment} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'معرف المعدة (مثال: EQ-101)' : 'Equipment ID (e.g. EQ-101)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      disabled={!!editingEquipment}
                      value={eqId}
                      onChange={e => setEqId(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900 font-mono disabled:opacity-50"
                      placeholder="EQ-101"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'السعر اليومي (ر.س)' : 'Daily Price (SAR)'}
                    </label>
                    <input 
                      type="number" 
                      required
                      min="1"
                      value={eqPrice}
                      onChange={e => setEqPrice(Number(e.target.value))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      value={eqName}
                      onChange={e => setEqName(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="e.g. RED V-Raptor 8K"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      value={eqNameAr}
                      onChange={e => setEqNameAr(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="مثال: كاميرا RED V-Raptor 8K"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الفئة' : 'Category'}
                    </label>
                    <select
                      value={eqCategory}
                      onChange={e => {
                        const val = e.target.value
                        setEqCategory(val)
                        if (val === 'Cameras & Lenses') setEqCategoryAr('الكاميرات والعدسات')
                        else if (val === 'Lighting & Grip') setEqCategoryAr('الإضاءة والمعدات المساندة')
                        else if (val === 'Audio & Sound') setEqCategoryAr('الصوت والتسجيل')
                      }}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    >
                      <option value="Cameras & Lenses">{language === 'ar' ? 'الكاميرات والعدسات' : 'Cameras & Lenses'}</option>
                      <option value="Lighting & Grip">{language === 'ar' ? 'الإضاءة والمعدات المساندة' : 'Lighting & Grip'}</option>
                      <option value="Audio & Sound">{language === 'ar' ? 'الصوت والتسجيل' : 'Audio & Sound'}</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'حالة التوفر' : 'Status'}
                    </label>
                    <select
                      value={eqStatus}
                      onChange={e => setEqStatus(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    >
                      <option value="Available">{language === 'ar' ? 'متوفر' : 'Available'}</option>
                      <option value="Unavailable">{language === 'ar' ? 'غير متوفر حالياً' : 'Not Available Currently'}</option>
                      <option value="Maintenance">{language === 'ar' ? 'تحت الصيانة' : 'Under Maintenance'}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                    {language === 'ar' ? 'صورة المعدة' : 'Equipment Image'}
                  </label>
                  
                  {eqImage ? (
                    <div className="relative aspect-video max-w-xs rounded-xl overflow-hidden border border-zinc-200 group bg-zinc-100 mx-auto">
                      <img src={eqImage} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={handleRemoveEquipmentImage}
                        className="absolute top-2 right-2 p-1.5 bg-rose-500 text-white rounded-full opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity shadow-md cursor-pointer hover:bg-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 hover:border-primary/50 rounded-2xl p-6 bg-zinc-50 cursor-pointer transition-colors relative group">
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleEquipmentImageUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <div className="text-center space-y-1">
                        <Plus className="w-8 h-8 text-zinc-400 mx-auto group-hover:text-primary transition-colors" />
                        <p className="text-sm font-semibold text-zinc-700">
                          {language === 'ar' ? 'اضغط لرفع الصورة من جهازك' : 'Click to upload image from your device'}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {language === 'ar' ? 'يدعم صيغ JPG, PNG, WEBP' : 'Supports JPG, PNG, WEBP'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الوصف بالإنجليزية' : 'Description (English)'}
                    </label>
                    <textarea 
                      rows={3}
                      value={eqDesc}
                      onChange={e => setEqDesc(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="Brief description of the gear..."
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الوصف بالعربية' : 'Description (Arabic)'}
                    </label>
                    <textarea 
                      rows={3}
                      value={eqDescAr}
                      onChange={e => setEqDescAr(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="وصف مختصر للمعدة..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
                  <Button 
                    type="button"
                    variant="ghost"
                    onClick={() => setIsEquipmentModalOpen(false)}
                    className="border border-zinc-200 rounded-full px-6 h-10 text-zinc-700 hover:bg-zinc-100 cursor-pointer text-xs"
                  >
                    {language === 'ar' ? 'إلغاء' : 'Cancel'}
                  </Button>
                  <Button 
                    type="submit"
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-8 h-10 cursor-pointer text-xs font-semibold shadow-lg shadow-primary/10"
                  >
                    {editingEquipment ? (language === 'ar' ? 'حفظ التعديلات' : 'Save Changes') : (language === 'ar' ? 'إضافة' : 'Add Gear')}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Service Modal */}
      <AnimatePresence>
        {isServiceModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl my-8 overflow-hidden rounded-3xl bg-[#ffffff] border border-zinc-200 text-zinc-900 p-6 md:p-8 space-y-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="text-xl font-cinematic font-bold text-zinc-900">
                    {editingService 
                      ? (language === 'ar' ? 'تعديل الخدمة' : 'Edit Service') 
                      : (language === 'ar' ? 'إضافة خدمة جديدة' : 'Add New Service')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleTranslateService}
                    disabled={isTranslatingService}
                    className="flex items-center gap-1.5 text-xs text-primary font-bold bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-full transition-all cursor-pointer disabled:opacity-50 border border-primary/20 shadow-sm"
                    title={language === 'ar' ? 'ترجمة الاسم والوصف تلقائياً من العربية إلى الإنجليزية' : 'Auto translate title and description from Arabic to English'}
                  >
                    <Languages className="w-3.5 h-3.5 text-primary" />
                    {isTranslatingService 
                      ? (language === 'ar' ? 'جاري الترجمة...' : 'Translating...') 
                      : (language === 'ar' ? 'ترجمة آليّة للإنجليزية' : 'Auto Translate')}
                  </button>
                </div>
                <button 
                  onClick={() => setIsServiceModalOpen(false)}
                  className="p-2 rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 text-zinc-400 hover:text-zinc-700" />
                </button>
              </div>

              <form onSubmit={handleSaveService} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'معرف الخدمة (مثال: SRV-101)' : 'Service ID (e.g. SRV-101)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      disabled={!!editingService}
                      value={serviceId}
                      onChange={e => setServiceId(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900 font-mono disabled:opacity-50"
                      placeholder="SRV-101"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'السعر (ر.س)' : 'Price (SAR)'}
                    </label>
                    <input 
                      type="number" 
                      required
                      min="1"
                      value={servicePrice}
                      onChange={e => setServicePrice(Number(e.target.value))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'اسم الخدمة بالإنجليزية' : 'Service Title (English)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      value={serviceTitle}
                      onChange={e => setServiceTitle(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="e.g. Commercial Fashion Shoot"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'اسم الخدمة بالعربية' : 'Service Title (Arabic)'}
                    </label>
                    <input 
                      type="text" 
                      required
                      value={serviceTitleAr}
                      onChange={e => setServiceTitleAr(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="مثال: تصوير أزياء وتدشين مجموعات"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الفئة' : 'Category'}
                    </label>
                    <select
                      value={serviceCategory}
                      onChange={e => {
                        const val = e.target.value
                        setServiceCategory(val)
                        if (val === 'Photography') setServiceCategoryAr('التصوير الفوتوغرافي')
                        else if (val === 'Production') setServiceCategoryAr('الإنتاج الفني')
                        else if (val === 'Post-Production') setServiceCategoryAr('المونتاج والمعالجة')
                        else if (val === 'Styling & Beauty') setServiceCategoryAr('الأزياء والمكياج')
                      }}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    >
                      <option value="Photography">{language === 'ar' ? 'التصوير الفوتوغرافي' : 'Photography'}</option>
                      <option value="Production">{language === 'ar' ? 'الإنتاج الفني' : 'Production'}</option>
                      <option value="Post-Production">{language === 'ar' ? 'المونتاج والمعالجة' : 'Post-Production'}</option>
                      <option value="Styling & Beauty">{language === 'ar' ? 'الأزياء والمكياج' : 'Styling & Beauty'}</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'حالة الخدمة' : 'Status'}
                    </label>
                    <select
                      value={serviceStatus}
                      onChange={e => setServiceStatus(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                    >
                      <option value="Available">{language === 'ar' ? 'متوفر' : 'Available'}</option>
                      <option value="Unavailable">{language === 'ar' ? 'غير متوفر حالياً' : 'Not Available Currently'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'وحدة السعر بالإنجليزية (مثال: Per session)' : 'Price Label (EN)'}
                    </label>
                    <input 
                      type="text" 
                      value={servicePriceLabel}
                      onChange={e => setServicePriceLabel(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="e.g. Per session"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'وحدة السعر بالعربية (مثال: لكل جلسة)' : 'Price Label (AR)'}
                    </label>
                    <input 
                      type="text" 
                      value={servicePriceLabelAr}
                      onChange={e => setServicePriceLabelAr(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="مثال: لكل جلسة"
                    />
                  </div>
                </div>

                {/* Time & Duration Slot Management */}
                <div className="bg-zinc-50 border border-zinc-200/80 rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-700 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" />
                      {language === 'ar' ? 'إدارة وقت الجلسة والفترات الزمنية المتاحة' : 'Session Duration & Time Slot Management'}
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5 md:col-span-1">
                      <label className="text-[11px] font-semibold text-zinc-600 block">
                        {language === 'ar' ? 'مدة الجلسة (بالساعات)' : 'Duration (Hours)'}
                      </label>
                      <div className="relative">
                        <input 
                          type="number"
                          step="0.5"
                          min="0.5"
                          value={serviceDuration}
                          onChange={e => setServiceDuration(Number(e.target.value))}
                          className="w-full bg-white border border-zinc-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary/50 text-zinc-900 font-semibold"
                          placeholder="2"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 font-semibold pointer-events-none" dir="ltr">
                          {language === 'ar' ? 'ساعة' : 'hrs'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[11px] font-semibold text-zinc-600 block">
                        {language === 'ar' ? 'إضافة فترة زمنية مخصصة' : 'Add Custom Time Slot'}
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="text"
                          value={newServiceSlotInput}
                          onChange={e => setNewServiceSlotInput(e.target.value)}
                          placeholder={language === 'ar' ? 'مثال: 09:00 AM - 12:00 PM' : 'e.g. 09:00 AM - 12:00 PM'}
                          className="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary/50 text-zinc-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddServiceSlot()}
                          className="bg-primary hover:bg-primary-velvet text-white rounded-xl px-3 text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                        >
                          {language === 'ar' ? '+ إضافة' : '+ Add'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Active Slots list & Presets */}
                  <div className="space-y-2 pt-2 border-t border-zinc-200/60">
                    <label className="text-[11px] font-semibold text-zinc-500 block">
                      {language === 'ar' ? 'الفترات الزمنية المفعلة لهذه الخدمة:' : 'Active Time Slots for this service:'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {serviceSlots.length > 0 ? (
                        serviceSlots.map((slot, idx) => (
                          <span 
                            key={idx} 
                            className="bg-white border border-zinc-200 text-zinc-800 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-xs group"
                          >
                            <Clock className="w-3 h-3 text-primary" />
                            <span>{slot}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveServiceSlot(idx)}
                              className="text-zinc-400 hover:text-rose-600 transition-colors p-0.5 rounded-full hover:bg-rose-50 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-400 italic">
                          {language === 'ar' ? 'لا توجد فترات زمنية محددة' : 'No time slots configured'}
                        </span>
                      )}
                    </div>

                    {/* Quick Presets */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[11px] text-zinc-500">
                      <span className="font-semibold">{language === 'ar' ? 'إضافة سريعة:' : 'Quick Presets:'}</span>
                      {["09:00 AM - 12:00 PM", "01:00 PM - 04:00 PM", "05:00 PM - 08:00 PM", "10:00 AM - 02:00 PM", "03:00 PM - 07:00 PM"].map((preset, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => handleAddServiceSlot(preset)}
                          className="bg-zinc-200/60 hover:bg-primary/10 hover:text-primary text-zinc-700 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                    {language === 'ar' ? 'صورة الخدمة' : 'Service Image'}
                  </label>
                  
                  {serviceImage ? (
                    <div className="relative aspect-video max-w-xs rounded-xl overflow-hidden border border-zinc-200 group bg-zinc-100 mx-auto">
                      <img src={serviceImage} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={handleRemoveServiceImage}
                        className="absolute top-2 right-2 p-1.5 bg-rose-500 text-white rounded-full opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity shadow-md cursor-pointer hover:bg-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 hover:border-primary/50 rounded-2xl p-6 bg-zinc-50 cursor-pointer transition-colors relative group">
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleServiceImageUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <div className="text-center space-y-1">
                        <Plus className="w-8 h-8 text-zinc-400 mx-auto group-hover:text-primary transition-colors" />
                        <p className="text-sm font-semibold text-zinc-700">
                          {language === 'ar' ? 'اضغط لرفع الصورة من جهازك' : 'Click to upload image from your device'}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {language === 'ar' ? 'يدعم صيغ JPG, PNG, WEBP' : 'Supports JPG, PNG, WEBP'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الوصف بالإنجليزية' : 'Description (English)'}
                    </label>
                    <textarea 
                      rows={3}
                      value={serviceDesc}
                      onChange={e => setServiceDesc(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="Brief description of the service..."
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                      {language === 'ar' ? 'الوصف بالعربية' : 'Description (Arabic)'}
                    </label>
                    <textarea 
                      rows={3}
                      value={serviceDescAr}
                      onChange={e => setServiceDescAr(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-zinc-900"
                      placeholder="وصف مختصر للخدمة..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
                  <Button 
                    type="button"
                    variant="ghost"
                    onClick={() => setIsServiceModalOpen(false)}
                    className="border border-zinc-200 rounded-full px-6 h-10 text-zinc-700 hover:bg-zinc-100 cursor-pointer text-xs"
                  >
                    {language === 'ar' ? 'إلغاء' : 'Cancel'}
                  </Button>
                  <Button 
                    type="submit"
                    className="bg-primary hover:bg-primary-velvet text-white rounded-full px-8 h-10 cursor-pointer text-xs font-semibold shadow-lg shadow-primary/10"
                  >
                    {editingService ? (language === 'ar' ? 'حفظ التعديلات' : 'Save Changes') : (language === 'ar' ? 'إضافة' : 'Add Service')}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <ConfirmActionModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        cancelLabel={language === 'ar' ? 'تراجع' : 'Cancel'}
        danger={confirmState.danger}
        loading={confirmState.loading}
        onConfirm={() => confirmState.onConfirm()}
        onCancel={() => setConfirmState(prev => ({ ...prev, open: false }))}
      />

      {/* Booking Details Modal */}
      <BookingDetailsModal
        booking={detailBooking}
        language={language}
        onClose={() => setDetailBooking(null)}
      />

      {/* Manual Booking Modal */}
      <ManualBookingModal
        open={isManualBookingOpen}
        studios={studios}
        language={language}
        onClose={() => setIsManualBookingOpen(false)}
        onCreated={loadAllData}
      />

      {/* Customer Booking History Modal */}
      {selectedCustomerEmail && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-background border border-border p-6 md:p-7 shadow-2xl space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="text-lg font-cinematic font-bold text-foreground">
                  {language === 'ar' ? 'سجل حجوزات العميل' : 'Customer Booking History'}
                </h3>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{selectedCustomerEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomerEmail(null)}
                className="p-2 rounded-full hover:bg-foreground/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {[
                ...bookings
                  .filter(b => (b.customer_email || '').toLowerCase() === selectedCustomerEmail.toLowerCase())
                  .map(b => ({
                    id: b.id || '',
                    label: resolveStudioDisplayName(b.studio_id, b.studio_name, b.studio_name_ar, studiosMap, language as 'ar' | 'en'),
                    date: b.booking_date,
                    amount: Number(b.total_price || 0),
                    status: b.status || 'Pending',
                  })),
                ...equipmentBookings
                  .filter(eb => (eb.customer_email || '').toLowerCase() === selectedCustomerEmail.toLowerCase())
                  .map(eb => ({
                    id: eb.id || '',
                    label: (language === 'ar' ? eb.equipment_names_ar : eb.equipment_names || []).join(', ') || (language === 'ar' ? 'تأجير معدات' : 'Equipment Rental'),
                    date: eb.booking_date,
                    amount: Number(eb.total_price || 0),
                    status: eb.status || 'Pending',
                  })),
                ...serviceBookings
                  .filter(sb => (sb.customer_email || '').toLowerCase() === selectedCustomerEmail.toLowerCase())
                  .map(sb => ({
                    id: sb.id || '',
                    label: language === 'ar' ? (sb.service_title_ar || sb.service_title) : sb.service_title,
                    date: sb.booking_date,
                    amount: Number(sb.total_price || 0),
                    status: sb.status || 'Pending',
                  })),
              ].map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-border bg-foreground/[0.02]">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.date} · {item.status}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-foreground">{item.amount.toLocaleString()} {language === 'ar' ? 'ر.س' : 'SAR'}</span>
                    {item.id && (
                      <Link
                        href={`/invoice/${encodeURIComponent(item.id)}`}
                        className="text-xs text-primary hover:underline font-semibold"
                      >
                        {language === 'ar' ? 'الفاتورة' : 'Invoice'}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  </ProtectedRoute>
  )
}
