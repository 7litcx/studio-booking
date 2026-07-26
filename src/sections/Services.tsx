'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { useLanguage } from '../lib/LanguageContext'
import { Button } from '../components/ui/button'
import { getServices, getCachedServices, safeSetLocalStorage, ServiceItem } from '../lib/availability'

export default function Services() {
  const { t, language } = useLanguage()
  const router = useRouter()
  const [allServices, setAllServices] = useState<ServiceItem[]>(() => getCachedServices())

  useEffect(() => {
    getServices().then(items => {
      setAllServices(items)
      safeSetLocalStorage('cached_services', items)
    })
  }, [])

  // Filter offered vs podcast services
  const isAr = language === 'ar'

  const offeredServices = allServices.filter(s => s.category?.toLowerCase() !== 'podcast' && (s.status === 'Available' || !s.status)).map(s => ({
    id: s.id,
    title: isAr ? (s.titleAr || s.title) : s.title,
    priceLabel: isAr ? (s.priceLabelAr || 'لكل جلسة') : (s.priceLabel || 'Per session'),
    price: String(s.price),
    image: s.image || '/services/product-photography.png',
    desc: isAr ? (s.descAr || s.desc) : s.desc
  }))

  const podcastServices = allServices.filter(s => s.category?.toLowerCase() === 'podcast' && (s.status === 'Available' || !s.status)).map(s => ({
    id: s.id,
    title: isAr ? (s.titleAr || s.title) : s.title,
    subtitle: isAr ? 'استوديو الصوتيات والبث المباشر' : 'Broadcast & Audio Studio',
    priceLabel: isAr ? (s.priceLabelAr || 'لكل ساعة') : (s.priceLabel || 'Per hour'),
    price: String(s.price),
    image: s.image || '/services/podcast-booking.png',
    desc: isAr ? (s.descAr || s.desc) : s.desc
  }))


  const handleBookService = (serviceId: string) => {
    router.push(`/service/${serviceId}`)
  }

  return (
    <section className="py-32 bg-background relative overflow-hidden" id="services">
      {/* Signature Lumiere Ambient Glow Background */}
      <div className="absolute top-1/3 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 left-0 w-96 h-96 bg-primary/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="container mx-auto px-6 relative z-10 space-y-28">
        
        {/* SECTION 1: خدماتنا المقدمة / Our Offered Services */}
        <div>
          <div className="flex flex-col items-start mb-14">
            <span className="text-primary font-cinematic uppercase tracking-widest text-sm font-semibold mb-2 block">
              {t('services.offeredBadge')}
            </span>
            <h2 className="text-4xl md:text-5xl font-cinematic font-bold tracking-tight text-foreground">
              {t('services.offeredTitle')}
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mt-3">
              {t('services.offeredDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {offeredServices.map((service, index) => (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="group flex flex-col glass-card rounded-3xl p-5 border border-border hover:border-primary/40 hover:shadow-[0_0_40px_rgba(120,28,46,0.15)] transition-all duration-500 relative"
              >
                {/* Image Container */}
                <div 
                  onClick={() => handleBookService(service.id)}
                  className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden mb-6 bg-muted shadow-inner cursor-pointer"
                >
                  <img
                    src={service.image}
                    alt={service.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent group-hover:opacity-60 transition-opacity duration-500" />
                </div>

                {/* Content Details */}
                <div className="flex flex-col flex-1 px-1 justify-between">
                  <div className="mb-6">
                    <h3 
                      onClick={() => handleBookService(service.id)}
                      className="text-2xl font-bold font-cinematic text-foreground mb-2 group-hover:text-primary transition-colors cursor-pointer"
                    >
                      {service.title}
                    </h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {service.desc}
                    </p>
                  </div>

                  {/* Price & Action */}
                  <div className="space-y-5 pt-4 border-t border-border/60">
                    <div className="flex flex-col items-end rtl:items-end ltr:items-start">
                      <span className="text-xs font-medium text-muted-foreground mb-1">
                        {service.priceLabel}
                      </span>
                      <div className="flex items-baseline gap-1.5 font-bold font-cinematic text-3xl text-foreground">
                        <span>{service.price}</span>
                        <span className="text-2xl font-bold text-primary">{t('service.currency')}</span>
                      </div>
                    </div>

                    <Button
                      onClick={() => handleBookService(service.id)}
                      className="w-full h-12 bg-primary hover:bg-primary-velvet text-white rounded-full font-bold text-base shadow-lg shadow-primary/20 transition-all duration-300 hover:scale-[1.02] cursor-pointer"
                    >
                      {t('service.bookNow')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* SECTION 2: خدمات البودكاست المتكامل / Integrated Podcast Services */}
        <div>
          <div className="flex flex-col items-start mb-14">
            <span className="text-primary font-cinematic uppercase tracking-widest text-sm font-semibold mb-2 block">
              {t('services.podcastBadge')}
            </span>
            <h2 className="text-4xl md:text-5xl font-cinematic font-bold tracking-tight text-foreground">
              {t('services.podcastTitle')}
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mt-3">
              {t('services.podcastDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {podcastServices.map((service, index) => (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="group flex flex-col glass-card rounded-3xl p-5 border border-border hover:border-primary/40 hover:shadow-[0_0_40px_rgba(120,28,46,0.15)] transition-all duration-500 relative"
              >
                {/* Image Container */}
                <div 
                  onClick={() => handleBookService(service.id)}
                  className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden mb-6 bg-muted shadow-inner cursor-pointer"
                >
                  <img
                    src={service.image}
                    alt={service.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent group-hover:opacity-60 transition-opacity duration-500" />
                </div>

                {/* Content Details */}
                <div className="flex flex-col flex-1 px-1 justify-between">
                  <div className="mb-6">
                    <h3 
                      onClick={() => handleBookService(service.id)}
                      className="text-2xl font-bold font-cinematic text-foreground mb-1 group-hover:text-primary transition-colors cursor-pointer"
                    >
                      {service.title}
                    </h3>
                    {service.subtitle && (
                      <p className="text-sm font-semibold text-primary mb-2">
                        {service.subtitle}
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {service.desc}
                    </p>
                  </div>

                  {/* Price & Action */}
                  <div className="space-y-5 pt-4 border-t border-border/60">
                    <div className="flex flex-col items-end rtl:items-end ltr:items-start">
                      <span className="text-xs font-medium text-muted-foreground mb-1">
                        {service.priceLabel}
                      </span>
                      <div className="flex items-baseline gap-1.5 font-bold font-cinematic text-3xl text-foreground">
                        <span>{service.price}</span>
                        <span className="text-2xl font-bold text-primary">{t('service.currency')}</span>
                      </div>
                    </div>

                    <Button
                      onClick={() => handleBookService(service.id)}
                      className="w-full h-12 bg-primary hover:bg-primary-velvet text-white rounded-full font-bold text-base shadow-lg shadow-primary/20 transition-all duration-300 hover:scale-[1.02] cursor-pointer"
                    >
                      {t('service.bookNow')}
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

      </div>
    </section>
  )
}
