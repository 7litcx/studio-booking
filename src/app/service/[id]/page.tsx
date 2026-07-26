"use client"

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { 
  Star, 
  ArrowLeft, 
  Clock, 
  ArrowRight, 
  Heart,
  Calendar,
  Zap,
  User,
  Phone,
  Mail,
  Send,
  CheckCircle2,
  X
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '../../../components/ui/button'
import { useLanguage } from '../../../lib/LanguageContext'
import { 
  getServices, 
  ServiceItem, 
  createServiceBooking, 
  getServiceBookings, 
  ServiceBooking 
} from '../../../lib/availability'
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient'
import { useAuth } from '../../../lib/AuthContext'
import { sendWhatsAppInvoice } from '../../../lib/whatsapp'
import { toast } from 'sonner'

interface Review {
  id: string
  service_id: string
  author_name: string
  rating: number
  comment: string
  created_at: string
}

const DEFAULT_REVIEWS: Record<string, Review[]> = {
  "default": [
    { id: "rev_1", service_id: "all", author_name: "خالد السفياني", rating: 5, comment: "خدمة احترافية جداً! طاقم العمل متعاون والدقة في المواعيد ممتازة. النتيجة كانت أعلى من توقعاتي.", created_at: "2026-07-15T11:00:00Z" },
    { id: "rev_2", service_id: "all", author_name: "ريم الحربي", rating: 5, comment: "تم تنفيذ الخدمة بأسلوب سينمائي رائع وكان التوجيه متقناً للغاية.", created_at: "2026-07-18T16:20:00Z" },
    { id: "rev_3", service_id: "all", author_name: "Sami Al-Mansoor", rating: 4, comment: "High quality production and smooth booking process. Strongly recommended.", created_at: "2026-07-20T09:45:00Z" }
  ]
}

export default function ServiceDetailsPage() {
  const params = useParams()
  const id = params?.id as string
  const router = useRouter()
  const { t, language } = useLanguage()
  const { user } = useAuth()

  const serviceId = id || "srv-profile-portrait"

  const [serviceInfo, setServiceInfo] = useState<ServiceItem | null>(null)
  const [activeImage, setActiveImage] = useState("")
  const [isFavorited, setIsFavorited] = useState(false)
  const [reviews, setReviews] = useState<Review[]>([])

  // Booking Modal State
  const [showBookingModal, setShowBookingModal] = useState(false)
  const [bookingDate, setBookingDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  )
  const [selectedSlot, setSelectedSlot] = useState<string>('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [notes, setNotes] = useState('')

  const [existingBookings, setExistingBookings] = useState<ServiceBooking[]>([])
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false)
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null)
  const [showSuccessModal, setShowSuccessModal] = useState(false)

  // Review Form state
  const [newAuthor, setNewAuthor] = useState('')
  const [newRating, setNewRating] = useState(5)
  const [newComment, setNewComment] = useState('')
  const [isSubmittingReview, setIsSubmittingReview] = useState(false)

  const isAr = language === 'ar'

  // Pre-fill user details if logged in
  useEffect(() => {
    if (user) {
      if (user.name) setCustomerName(user.name)
      if (user.email) setCustomerEmail(user.email)
      if ((user as any).phone) setCustomerPhone((user as any).phone)
    }
  }, [user])

  // Load Service, Favorites, and Reviews
  useEffect(() => {
    async function loadData() {
      const servicesList = await getServices()
      const currentService = servicesList.find(s => String(s.id) === String(serviceId) || s.id === serviceId) || servicesList[0]

      setServiceInfo(currentService)
      if (currentService) {
        setActiveImage(currentService.image || "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop")
        if (currentService.availableSlots && currentService.availableSlots.length > 0) {
          setSelectedSlot(currentService.availableSlots[0])
        }
      }

      // Check Favorites
      const localFavorites = JSON.parse(localStorage.getItem('saved_services') || '[]')
      let favorited = currentService ? localFavorites.includes(currentService.id) : false
      setIsFavorited(favorited)

      // Fetch Bookings for Availability Check
      const bList = await getServiceBookings()
      setExistingBookings(bList)

      // Load Reviews
      let loadedReviews: Review[] = []
      if (isSupabaseConfigured && supabase && currentService) {
        try {
          const { data } = await supabase
            .from('service_reviews')
            .select('*')
            .eq('service_id', currentService.id)
            .order('created_at', { ascending: false })
          if (data && data.length > 0) {
            loadedReviews = data.map((r: any) => ({
              id: String(r.id),
              service_id: String(r.service_id),
              author_name: r.author_name || 'Anonymous',
              rating: Number(r.rating || 5),
              comment: r.comment || '',
              created_at: r.created_at || new Date().toISOString()
            }))
          }
        } catch (e) {
          console.warn("Could not check service reviews table:", e)
        }
      }

      const localKey = `service_reviews_${serviceId}`
      const localReviewsStr = localStorage.getItem(localKey)
      if (localReviewsStr) {
        try {
          const parsed = JSON.parse(localReviewsStr)
          loadedReviews = [...parsed, ...loadedReviews]
        } catch (e) {}
      }

      if (loadedReviews.length === 0) {
        loadedReviews = DEFAULT_REVIEWS[serviceId] || DEFAULT_REVIEWS["default"]
      }

      setReviews(loadedReviews)
    }

    loadData()

    // Realtime listener
    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel('realtime_service_page_bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_services' }, async () => {
          const fresh = await getServiceBookings()
          setExistingBookings(fresh)
        })
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [serviceId])

  const handleToggleFavorite = () => {
    if (!serviceInfo) return
    const localFavorites = JSON.parse(localStorage.getItem('saved_services') || '[]')
    let nextFavorites: string[]
    const nextState = !isFavorited
    
    if (localFavorites.includes(serviceInfo.id)) {
      nextFavorites = localFavorites.filter((id: string) => id !== serviceInfo.id)
    } else {
      nextFavorites = [...localFavorites, serviceInfo.id]
    }
    localStorage.setItem('saved_services', JSON.stringify(nextFavorites))
    setIsFavorited(nextState)

    toast.success(
      nextState 
        ? (isAr ? 'تم الحفظ في المفضلة!' : 'Saved to favorites!')
        : (isAr ? 'تمت الإزالة من المفضلة!' : 'Removed from favorites!')
    )
  }

  const isSlotBooked = (slotName: string) => {
    if (!bookingDate || !serviceInfo) return false
    return existingBookings.some(b => 
      String(b.service_id) === String(serviceInfo.id) &&
      b.booking_date === bookingDate &&
      b.time_slot === slotName &&
      b.status !== 'Cancelled'
    )
  }

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!serviceInfo) return

    if (!customerName || !customerPhone || !customerEmail) {
      toast.error(isAr ? 'يرجى إدخال اسمك ورقم الجوال والبريد الإلكتروني' : 'Please provide your name, phone, and email')
      return
    }

    if (!selectedSlot) {
      toast.error(isAr ? 'يرجى اختيار وقت الجلسة المفضل' : 'Please select a preferred time slot')
      return
    }

    if (isSlotBooked(selectedSlot)) {
      toast.error(isAr ? 'عذراً، هذا الوقت محجوز بالفعل في هذا اليوم!' : 'Sorry, this time slot is already booked for this date!')
      return
    }

    setIsSubmittingBooking(true)

    try {
      const titleAr = serviceInfo.titleAr || serviceInfo.title
      const titleEn = serviceInfo.title

      const bookingPayload: ServiceBooking = {
        service_id: String(serviceInfo.id),
        service_title: titleEn,
        service_title_ar: titleAr,
        booking_date: bookingDate,
        time_slot: selectedSlot,
        customer_name: `${customerName} | ${customerPhone} ${notes ? `(${notes})` : ''}`,
        customer_email: customerEmail,
        total_price: serviceInfo.price,
        status: 'Confirmed'
      }

      const resId = await createServiceBooking(bookingPayload)
      if (resId) {
        const finalId = typeof resId === 'string' ? resId : `SRV-${Math.floor(1000 + Math.random() * 9000)}`
        setConfirmedBookingId(finalId)
        setShowBookingModal(false)
        setShowSuccessModal(true)
        toast.success(isAr ? 'تم إرسال حجز الخدمة بنجاح!' : 'Service booked successfully!')
      } else {
        toast.error(isAr ? 'فشل إكمال الحجز، يرجى المحاولة مرة أخرى' : 'Booking failed, please try again')
      }
    } catch (err) {
      console.error("Booking error:", err)
      toast.error(isAr ? 'حدث خطأ غير متوقع' : 'An error occurred during booking')
    } finally {
      setIsSubmittingBooking(false)
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!serviceInfo) return
    if (!newAuthor.trim() || !newComment.trim()) {
      toast.error(isAr ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill all required fields')
      return
    }

    setIsSubmittingReview(true)

    const reviewObj: Review = {
      id: 'rev_' + Date.now(),
      service_id: String(serviceInfo.id),
      author_name: newAuthor,
      rating: newRating,
      comment: newComment,
      created_at: new Date().toISOString()
    }

    const localKey = `service_reviews_${serviceInfo.id}`
    const localReviewsStr = localStorage.getItem(localKey)
    const localReviews = localReviewsStr ? JSON.parse(localReviewsStr) : []
    localStorage.setItem(localKey, JSON.stringify([reviewObj, ...localReviews]))

    setReviews(prev => [reviewObj, ...prev])

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('service_reviews').insert({
          service_id: String(serviceInfo.id),
          author_name: newAuthor,
          rating: newRating,
          comment: newComment
        })
      } catch (e) {}
    }

    toast.success(isAr ? 'تم تقديم تقييمك بنجاح!' : 'Your review was submitted successfully!')
    setNewAuthor('')
    setNewRating(5)
    setNewComment('')
    setIsSubmittingReview(false)
  }

  if (!serviceInfo) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const averageRating = reviews.length > 0
    ? (reviews.reduce((acc, curr) => acc + curr.rating, 0) / reviews.length).toFixed(1)
    : "5.0"

  const title = isAr ? (serviceInfo.titleAr || serviceInfo.title) : serviceInfo.title
  const category = isAr ? (serviceInfo.categoryAr || serviceInfo.category) : serviceInfo.category
  const desc = isAr ? (serviceInfo.descAr || serviceInfo.desc) : serviceInfo.desc
  const priceLabel = isAr ? (serviceInfo.priceLabelAr || 'لكل جلسة') : (serviceInfo.priceLabel || 'Per session')

  // Real Service Images
  const serviceImages = [serviceInfo.image].filter(Boolean) as string[]

  const currentDisplayImage = activeImage || serviceImages[0] || "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop"

  return (
    <div className="pt-32 pb-32 min-h-screen bg-background text-foreground">
      <div className="container mx-auto px-6">
        
        {/* Back Button */}
        <button 
          onClick={() => router.back()} 
          className={`w-fit flex items-center gap-2 px-4 py-2 rounded-full border border-transparent hover:border-zinc-800 hover:bg-zinc-900/50 text-muted-foreground hover:text-white transition-all duration-300 group font-medium cursor-pointer mb-6 ${
            isAr ? '-mr-4' : '-ml-4'
          }`}
        >
          <ArrowLeft className={`w-4 h-4 transition-transform ${isAr ? 'rotate-180 group-hover:translate-x-1' : 'group-hover:-translate-x-1'}`} />
          {t('details.backToExploration')}
        </button>

        {/* MAIN 2-COLUMN GRID matching Studio Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          
          {/* LEFT COLUMN: Gallery Section with Real Service Image */}
          <div className="space-y-6">
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-border">
              <img 
                src={currentDisplayImage} 
                alt={title} 
                className="w-full h-full object-cover"
              />
            </div>
            
            {/* Show thumbnail selector only if the service has multiple actual images */}
            {serviceImages.length > 1 && (
              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {serviceImages.map((img, idx) => (
                  <button 
                    key={idx} 
                    onClick={() => setActiveImage(img)}
                    className={`relative aspect-[4/3] w-24 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      currentDisplayImage === img ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Details Section */}
          <div className="space-y-8">
            
            {/* Title & Favorite Header */}
            <div className="flex flex-col md:flex-row justify-between items-start gap-4 pb-2 border-b border-border/40">
              <div>
                <span className="text-primary font-medium tracking-widest text-xs uppercase mb-2 block">
                  {category}
                </span>
                <h1 className="text-4xl md:text-5xl font-cinematic font-bold mb-4">{title}</h1>
                <div className="flex items-center gap-4 text-sm font-semibold">
                  <span className="flex items-center gap-1">
                    <Star className="w-4 h-4 text-primary fill-primary" />
                    {averageRating} {t('details.rating')} <span className="text-muted-foreground font-normal">({isAr ? `بناءً على ${reviews.length} تقييمات` : `based on ${reviews.length} reviews`})</span>
                  </span>
                  {serviceInfo.durationHours ? (
                    <>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="w-4 h-4 text-primary" />
                        {serviceInfo.durationHours} {isAr ? 'ساعات جلسة' : 'hours session'}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>

              <button
                onClick={handleToggleFavorite}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full border transition-all duration-300 transform active:scale-95 cursor-pointer text-sm font-bold shadow-lg shrink-0 ${
                  isFavorited
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                    : 'bg-primary border-primary text-white hover:bg-primary-velvet shadow-primary/10'
                }`}
              >
                <Heart className={`w-4 h-4 transition-colors duration-300 ${isFavorited ? 'fill-primary text-primary' : 'text-white'}`} />
                {isFavorited ? (isAr ? 'محفوظ في المفضلة' : 'Saved to Favorites') : (isAr ? 'إضافة إلى المفضلة' : 'Add to Favorites')}
              </button>
            </div>

            {/* Service Real Description */}
            <div className="space-y-4">
              <h3 className="text-xl font-bold font-cinematic">
                {isAr ? 'تفاصيل الخدمة' : 'Service Overview'}
              </h3>
              <p className="text-muted-foreground text-lg leading-relaxed whitespace-pre-line">
                {desc}
              </p>
            </div>

            {/* BOOKING CARD matching Studio Booking Card */}
            <div className="p-6 rounded-3xl glass border border-border flex flex-col md:flex-row items-center justify-between gap-6 mt-8">
              <div>
                <span className="text-muted-foreground text-sm font-medium">
                  {isAr ? 'سعر الخدمة' : 'Service Price'}
                </span>
                <div className="text-3xl font-cinematic font-bold text-foreground">
                  {isAr ? (
                    <>
                      {serviceInfo.price} ر.س <span className="text-lg font-normal text-muted-foreground">{priceLabel}</span>
                    </>
                  ) : (
                    <>
                      {serviceInfo.price} SAR <span className="text-lg font-normal text-muted-foreground">{priceLabel}</span>
                    </>
                  )}
                </div>
              </div>
              <Button 
                onClick={() => setShowBookingModal(true)}
                className="w-full md:w-auto bg-primary hover:bg-primary-velvet text-white rounded-full px-8 h-12 gap-2 font-semibold shadow-xl shadow-primary/20 cursor-pointer"
              >
                {isAr ? 'احجز الخدمة الآن' : 'Reserve Service Now'}
                <ArrowRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              </Button>
            </div>

          </div>

        </div>

        {/* REVIEWS SECTION matching Studio Details */}
        <div className="mt-24 pt-16 border-t border-border/60">
          <h2 className="text-3xl font-cinematic font-bold mb-12 flex items-center gap-3">
            <Star className="w-8 h-8 text-primary fill-primary" />
            {isAr ? 'تقييمات وآراء العملاء' : 'User Reviews & Ratings'}
          </h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
            
            {/* Submit Review Form (1 Col) */}
            <div className="lg:col-span-1 p-8 rounded-3xl glass border border-border/80 space-y-6 self-start">
              <h3 className="text-xl font-cinematic font-bold text-foreground">
                {isAr ? 'كتابة تقييم جديد' : 'Write a Review'}
              </h3>
              
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {isAr ? 'اسمك الكريم' : 'Your Name'}
                  </label>
                  <input 
                    type="text" 
                    required
                    value={newAuthor}
                    onChange={e => setNewAuthor(e.target.value)}
                    className="w-full bg-foreground/5 border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-foreground"
                    placeholder={isAr ? 'مثال: محمد أحمد' : 'e.g. John Doe'}
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    {isAr ? 'تقييمك بالنجوم' : 'Your Rating'}
                  </label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        className="p-1 hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Star 
                          className={`w-6 h-6 transition-colors ${
                            star <= newRating ? 'text-primary fill-primary' : 'text-zinc-700'
                          }`} 
                        />
                      </button>
                    ))}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {isAr ? 'رأيك وتجربتك بالتفصيل' : 'Your Review'}
                  </label>
                  <textarea 
                    rows={4}
                    required
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    className="w-full bg-foreground/5 border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary/50 text-foreground"
                    placeholder={isAr ? 'شاركنا تفاصيل تجربتك الفنية مع هذه الخدمة...' : 'Share your experience with this service...'}
                  />
                </div>
                
                <Button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="w-full bg-primary hover:bg-primary-velvet text-white rounded-full h-11 font-semibold transition-all duration-300 cursor-pointer shadow-lg shadow-primary/15"
                >
                  {isSubmittingReview ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : (isAr ? 'إرسال التقييم' : 'Submit Review')}
                </Button>
              </form>
            </div>
            
            {/* Reviews List (2 Cols) */}
            <div className="lg:col-span-2 space-y-6">
              {reviews.length === 0 ? (
                <div className="p-8 text-center rounded-3xl border border-dashed border-border text-muted-foreground bg-zinc-900/20">
                  {isAr ? 'لا توجد تقييمات بعد. كن أول من يشارك تجربته الإبداعية!' : 'No reviews yet. Be the first to share your experience!'}
                </div>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="p-6 rounded-2xl glass border border-border/80 space-y-4 bg-zinc-950/30">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h4 className="font-bold text-foreground text-lg">{rev.author_name}</h4>
                        <span className="text-xs text-muted-foreground">
                          {new Date(rev.created_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                      
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star 
                            key={star} 
                            className={`w-4 h-4 ${
                              star <= rev.rating ? 'text-primary fill-primary' : 'text-zinc-700'
                            }`} 
                          />
                        ))}
                      </div>
                    </div>
                    
                    <p className="text-muted-foreground text-sm leading-relaxed">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>

      </div>

      {/* STREAMLINED EXPRESS BOOKING MODAL */}
      <AnimatePresence>
        {showBookingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass p-6 sm:p-8 rounded-3xl border border-primary/40 max-w-lg w-full space-y-6 relative bg-background/95 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-border/60 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary block mb-1">
                    {isAr ? 'حجز الخدمة المباشر' : 'Express Service Booking'}
                  </span>
                  <h3 className="text-xl font-cinematic font-bold text-foreground">{title}</h3>
                </div>
                <button 
                  onClick={() => setShowBookingModal(false)}
                  className="p-2 rounded-full hover:bg-foreground/10 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleBookingSubmit} className="space-y-5">
                
                {/* STEP 1: DATE PICKER */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-primary" />
                    {isAr ? '1. اختر تاريخ الجلسة:' : '1. Select Service Date:'}
                  </label>
                  <input 
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={bookingDate}
                    onChange={e => setBookingDate(e.target.value)}
                    className="w-full bg-foreground/[0.04] border border-border rounded-xl px-4 py-3 text-sm font-semibold text-foreground focus:border-primary focus:outline-none cursor-pointer"
                  />
                </div>

                {/* STEP 2: AVAILABLE TIME SLOTS */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-primary" />
                    {isAr ? '2. اختر الوقت المفضل:' : '2. Select Preferred Time Slot:'}
                  </label>
                  
                  {serviceInfo.availableSlots && serviceInfo.availableSlots.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {serviceInfo.availableSlots.map((slot, sIdx) => {
                        const booked = isSlotBooked(slot)
                        const isSelected = selectedSlot === slot

                        return (
                          <button
                            key={sIdx}
                            type="button"
                            disabled={booked}
                            onClick={() => setSelectedSlot(slot)}
                            className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all min-h-[44px] cursor-pointer ${
                              booked
                                ? 'opacity-50 border-rose-500/20 bg-rose-500/5 text-rose-400 cursor-not-allowed'
                                : isSelected
                                  ? 'border-primary bg-primary/15 text-primary shadow-md shadow-primary/10 font-bold'
                                  : 'border-border/70 hover:border-primary/50 text-foreground bg-foreground/[0.02]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <Zap className={`w-3.5 h-3.5 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                              {slot}
                            </span>
                            {booked ? (
                              <span className="text-[10px] bg-rose-500/20 text-rose-400 font-bold px-2 py-0.5 rounded-md">
                                {isAr ? 'محجوز 🔴' : 'Booked 🔴'}
                              </span>
                            ) : isSelected ? (
                              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">{isAr ? 'لا توجد أوقات محددة لهذا اليوم' : 'No specific slots configured'}</p>
                  )}
                </div>

                {/* STEP 3: CUSTOMER CONTACT DETAILS */}
                <div className="space-y-3 pt-3 border-t border-border/50">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    {isAr ? '3. بيانات طالب الخدمة:' : '3. Client Details:'}
                  </label>

                  <div className="relative">
                    <User className="w-4 h-4 absolute top-3.5 text-muted-foreground ltr:left-3.5 rtl:right-3.5" />
                    <input 
                      type="text"
                      required
                      placeholder={isAr ? 'الاسم الكامل' : 'Full Name'}
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                      className="w-full bg-foreground/[0.04] border border-border rounded-xl ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="relative">
                    <Phone className="w-4 h-4 absolute top-3.5 text-muted-foreground ltr:left-3.5 rtl:right-3.5" />
                    <input 
                      type="tel"
                      required
                      placeholder={isAr ? 'رقم الجوال (مثال: 0550000000)' : 'Phone Number'}
                      value={customerPhone}
                      onChange={e => setCustomerPhone(e.target.value)}
                      className="w-full bg-foreground/[0.04] border border-border rounded-xl ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="relative">
                    <Mail className="w-4 h-4 absolute top-3.5 text-muted-foreground ltr:left-3.5 rtl:right-3.5" />
                    <input 
                      type="email"
                      required
                      placeholder={isAr ? 'البريد الإلكتروني' : 'Email Address'}
                      value={customerEmail}
                      onChange={e => setCustomerEmail(e.target.value)}
                      className="w-full bg-foreground/[0.04] border border-border rounded-xl ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <input 
                    type="text"
                    placeholder={isAr ? 'ملاحظات أو متطلبات خاصة (اختياري)' : 'Special requirements (optional)'}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    className="w-full bg-foreground/[0.04] border border-border rounded-xl px-4 py-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmittingBooking}
                  className="w-full h-13 bg-primary hover:bg-primary-velvet text-white rounded-full font-bold text-base shadow-xl shadow-primary/20 cursor-pointer mt-4"
                >
                  {isSubmittingBooking ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{isAr ? 'جاري تأكيد الحجز...' : 'Processing Reservation...'}</span>
                    </div>
                  ) : (
                    <span>{isAr ? 'تأكيد حجز الخدمة بنجاح 🚀' : 'Confirm Service Booking 🚀'}</span>
                  )}
                </Button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUCCESS CONFIRMATION MODAL WITH WHATSAPP INVOICE */}
      <AnimatePresence>
        {showSuccessModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="glass p-6 sm:p-8 rounded-3xl border border-primary/40 max-w-md w-full text-center space-y-6 relative overflow-hidden bg-background/95 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-cinematic font-bold text-foreground">
                  {isAr ? 'تم تأكيد حجز الخدمة بنجاح!' : 'Service Booking Confirmed!'}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {isAr ? 'شكراً لك! تم استلام طلب حجز الخدمة وتسجيله في النظام.' : 'Thank you! Your service reservation has been received.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-foreground/[0.03] border border-border space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? 'رقم المرجع:' : 'Booking ID:'}</span>
                  <span className="font-mono font-bold text-primary">{confirmedBookingId}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? 'الخدمة:' : 'Service:'}</span>
                  <span className="font-bold text-foreground">{title}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{isAr ? 'التاريخ والوقت:' : 'Date & Time:'}</span>
                  <span className="font-bold text-foreground">{bookingDate} ({selectedSlot})</span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  onClick={() => {
                    sendWhatsAppInvoice({
                      bookingId: confirmedBookingId || 'SRV-101',
                      type: 'service',
                      name: customerName,
                      email: customerEmail,
                      phone: customerPhone,
                      date: bookingDate,
                      time: selectedSlot,
                      total: serviceInfo.price,
                      title: title,
                      duration: serviceInfo.durationHours || 2,
                      lang: isAr ? 'ar' : 'en'
                    })
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-full h-12 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  <Send className="w-4 h-4" />
                  <span>{isAr ? 'إرسال الفاتورة عبر واتساب (WhatsApp)' : 'Send Invoice via WhatsApp'}</span>
                </Button>

                <div className="flex gap-2">
                  <Button
                    onClick={() => router.push('/dashboard')}
                    className="flex-1 bg-foreground/10 hover:bg-foreground/20 text-foreground rounded-full h-11 text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'لوحة التحكم' : 'Dashboard'}
                  </Button>

                  <Button
                    onClick={() => {
                      setShowSuccessModal(false)
                      router.push('/')
                    }}
                    className="flex-1 bg-primary hover:bg-primary-velvet text-white rounded-full h-11 text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'الصفحة الرئيسية' : 'Home'}
                  </Button>
                </div>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  )
}
