'use client'

import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { motion } from 'framer-motion'
import { Quote, Star } from 'lucide-react'
import { useLanguage } from '../lib/LanguageContext'
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'

interface ApprovedReview {
  id: string
  author_name: string
  rating: number
  comment: string
}

export default function Testimonials() {
  const { t } = useLanguage()
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: 'center' })
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [reviews, setReviews] = useState<ApprovedReview[]>([])

  useEffect(() => {
    async function loadApprovedReviews() {
      if (!isSupabaseConfigured || !supabase) return
      try {
        const { data, error } = await supabase
          .from('reviews')
          .select('id, author_name, rating, comment, is_approved')
          .order('created_at', { ascending: false })
          .limit(10)

        if (!error && Array.isArray(data)) {
          const approved = data.filter((r: any) => r.is_approved === undefined || r.is_approved === true)
          setReviews(
            approved.map((r: any) => ({
              id: String(r.id),
              author_name: r.author_name,
              rating: Number(r.rating || 5),
              comment: r.comment,
            }))
          )
        }
      } catch {
        // Leave empty silently when no approved reviews exist yet
      }
    }
    loadApprovedReviews()
  }, [])

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setSelectedIndex(emblaApi.selectedScrollSnap())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    onSelect()
    emblaApi.on('select', onSelect)
    emblaApi.on('reInit', onSelect)
  }, [emblaApi, onSelect])

  useEffect(() => {
    if (!emblaApi || reviews.length < 2) return
    const interval = setInterval(() => {
      emblaApi.scrollNext()
    }, 5000)
    return () => clearInterval(interval)
  }, [emblaApi, reviews.length])

  // Do not display hardcoded/fake client quotes when no verified customer reviews exist yet
  if (reviews.length === 0) {
    return null
  }

  return (
    <section className="py-32 bg-background overflow-hidden relative">
      <div className="container mx-auto px-6 mb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-4xl md:text-5xl font-cinematic font-bold mb-4">{t('test.title')}</h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {t('test.desc')}
          </p>
        </motion.div>
      </div>

      <div className="relative max-w-[100vw] overflow-hidden">
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex -ml-4 touch-pan-y">
            {reviews.map((rev, index) => (
              <div
                key={rev.id}
                className={`flex-[0_0_85%] md:flex-[0_0_50%] lg:flex-[0_0_35%] min-w-0 pl-4 transition-all duration-500 ${
                  index === selectedIndex ? 'opacity-100 scale-100' : 'opacity-60 scale-95'
                }`}
              >
                <div className="glass-card p-8 md:p-10 rounded-3xl h-full flex flex-col justify-between gap-6 relative">
                  <Quote className="absolute top-6 right-6 w-10 h-10 text-primary/20" />
                  <p className="text-base md:text-lg text-foreground leading-relaxed relative z-10">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-border/50">
                    <div>
                      <h4 className="font-semibold text-foreground">{rev.author_name}</h4>
                    </div>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className={`w-4 h-4 ${s <= rev.rating ? 'text-primary fill-primary' : 'text-muted'}`} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
