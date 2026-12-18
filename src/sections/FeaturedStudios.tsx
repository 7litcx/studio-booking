'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { MapPin, Star, ArrowRight, Heart } from 'lucide-react'
import Link from 'next/link'
import { Button } from '../components/ui/button'
import { useLanguage } from '../lib/LanguageContext'
import { useAuth } from '../lib/AuthContext'
import {
  getStudios,
  getCachedStudios,
  safeSetLocalStorage,
  Studio,
  getUserFavorites,
  addUserFavorite,
  removeUserFavorite,
} from '../lib/availability'
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'

export default function FeaturedStudios() {
  const { t, language } = useLanguage()
  const { user } = useAuth()
  const [studios, setStudios] = useState<Studio[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [favorites, setFavorites] = useState<string[]>([])

  useEffect(() => {
    const cached = getCachedStudios().filter(s => s.isActive !== false)
    if (cached.length > 0) {
      setStudios(cached)
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    async function loadFavorites() {
      const local = localStorage.getItem('saved_studios')
      let favList: string[] = []
      if (local) {
        try {
          const parsed = JSON.parse(local)
          if (Array.isArray(parsed)) favList = parsed
        } catch {
          favList = []
        }
      }

      if (user) {
        const dbFavs = await getUserFavorites()
        if (dbFavs.length > 0) {
          favList = Array.from(new Set([...favList, ...dbFavs]))
          localStorage.setItem('saved_studios', JSON.stringify(favList))
        }
      }
      setFavorites(favList)
    }
    loadFavorites()

    const syncLocal = () => {
      const stored = localStorage.getItem('saved_studios')
      if (stored) {
        try {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) setFavorites(parsed)
        } catch {
          // Ignore malformed local storage
        }
      }
    }
    window.addEventListener('storage', syncLocal)
    return () => window.removeEventListener('storage', syncLocal)
  }, [user])

  const toggleFavorite = async (id: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    e.nativeEvent.stopImmediatePropagation()

    let updated = [...favorites]
    const isAdding = !favorites.includes(id)

    if (!isAdding) {
      updated = updated.filter(fid => fid !== id)
    } else {
      updated.push(id)
    }
    setFavorites(updated)
    localStorage.setItem('saved_studios', JSON.stringify(updated))
    window.dispatchEvent(new Event('storage'))

    if (user) {
      if (isAdding) {
        await addUserFavorite(id)
      } else {
        await removeUserFavorite(id)
      }
    }
  }

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (isSupabaseConfigured && sb) {
        try {
          const { data, error } = await sb.from('studios').select('*').order('id', { ascending: true })
          if (data && !error) {
            const mapped: Studio[] = data
              .filter((s: any) => s.is_active !== false)
              .map((s: any) => ({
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
                equipmentAr: s.equipment_ar || [],
                location: s.location || '',
                locationAr: s.location_ar || '',
                isActive: s.is_active !== false,
              }))
            setStudios(mapped)
            safeSetLocalStorage('cached_studios', mapped)
            setIsLoading(false)
            return
          }
        } catch (err) {
          console.error('Error loading studios from Supabase:', err)
        }
      }
      const defaultSts = (await getStudios()).filter(s => s.isActive !== false)
      setStudios(defaultSts)
      safeSetLocalStorage('cached_studios', defaultSts)
      setIsLoading(false)
    }
    load()
  }, [])

  return (
    <section className="py-32 bg-background relative" id="studios">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent" />

      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-4xl md:text-5xl font-cinematic font-bold mb-4">{t('featured.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-xl">
              {t('featured.desc')}
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <Button
              variant="outline"
              onClick={() => {
                const element = document.getElementById('equipment');
                if (element) {
                  element.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="group border border-primary/40 hover:border-primary text-foreground hover:bg-primary/5 hover:text-primary transition-all duration-300 rounded-full px-6 py-2.5 font-semibold flex items-center gap-2"
            >
              {t('featured.viewAll')}
              <ArrowRight className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${language === 'ar' ? 'rotate-180 group-hover:-translate-x-1' : ''}`} />
            </Button>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {isLoading && studios.length === 0 ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="glass-card rounded-3xl overflow-hidden animate-pulse">
                <div className="aspect-[16/10] bg-foreground/10" />
                <div className="p-6 space-y-3">
                  <div className="h-6 w-2/3 bg-foreground/15 rounded" />
                  <div className="h-4 w-full bg-foreground/10 rounded" />
                  <div className="h-8 w-1/3 bg-foreground/10 rounded-full pt-2" />
                </div>
              </div>
            ))
          ) : studios.map((studio, index) => {
            const studioName = language === 'ar' ? (studio.nameAr || studio.name) : studio.name
            const studioCategory = language === 'ar' ? (studio.categoryAr || studio.category) : studio.category
            const studioImg = studio.images && studio.images[0] ? studio.images[0] : "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop"
            const location = language === 'ar'
              ? (studio.locationAr || studio.location || "الرياض")
              : (studio.location || "Riyadh")
            const todayStr = new Date().toISOString().split('T')[0]
            const isUnderMaintenance = Array.isArray(studio.maintenance_periods) &&
              studio.maintenance_periods.some(m => todayStr >= m.start_date && todayStr <= m.end_date)

            return (
              <motion.div
                key={studio.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="group relative cursor-pointer"
              >
                <Link href={`/studio/${studio.id}`} className="block">
                  <div className="relative rounded-2xl overflow-hidden aspect-[4/5] mb-6">
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors duration-500 z-10" />
                    <img
                      src={studioImg}
                      alt={studioName}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />

                    {/* Top left badge (Category) */}
                    <div className="absolute top-4 left-4 z-20">
                      <span className="glass px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-md bg-black/40 text-white">
                        {studioCategory}
                      </span>
                    </div>

                    {/* Bottom details on hover */}
                    <div className="absolute inset-0 z-20 flex flex-col justify-end p-6 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-500 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                      <span className="w-full bg-primary hover:bg-primary-velvet text-white rounded-full py-2.5 text-center text-sm font-semibold transition-colors block shadow-lg">
                        {t('nav.bookNow')}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-2xl font-cinematic font-bold group-hover:text-primary transition-colors">{studioName}</h3>
                      <div className="flex items-center gap-1 text-sm font-medium text-foreground">
                        <Star className="w-4 h-4 text-primary fill-primary" />
                        {studio.rating || 5.0}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4" />
                        {location}
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Favorite & Availability absolute sibling overlay */}
                <div className="absolute top-4 right-4 z-30 flex items-center gap-2 pointer-events-auto">
                  {!isUnderMaintenance ? (
                    <span className="bg-green-500/20 text-green-400 border border-green-500/30 px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 backdrop-blur-md">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                      {t('featured.available')}
                    </span>
                  ) : (
                    <span className="glass px-3 py-1.5 rounded-full text-xs font-medium text-white/70 backdrop-blur-md bg-black/40">
                      {t('featured.booked')}
                    </span>
                  )}
                  <button
                    onClick={(e) => toggleFavorite(studio.id, e)}
                    className="p-2 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white hover:bg-black/60 transition-all duration-300 transform active:scale-95 cursor-pointer relative z-40"
                    title="Save Studio"
                  >
                    <Heart className={`w-4 h-4 transition-colors ${favorites.includes(studio.id) ? 'fill-primary text-primary' : 'text-white'}`} />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
