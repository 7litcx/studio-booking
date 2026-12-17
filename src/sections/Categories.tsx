'use client'

import { motion } from 'framer-motion'
import { Camera, Video, Mic, Component, Smartphone, Music, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/LanguageContext'
import { SwipeDeck, type SwipeDeckItem } from '../components/SwipeDeck'

export default function Categories() {
  const { t, language } = useLanguage()

  const CATEGORIES = [
    { name: t('cat.photography'), icon: Camera, desc: t('cat.photographyDesc') },
    { name: t('cat.video'), icon: Video, desc: t('cat.videoDesc') },
    { name: t('cat.podcast'), icon: Mic, desc: t('cat.podcastDesc') },
    { name: t('cat.cyclorama'), icon: Component, desc: t('cat.cycloramaDesc') },
    { name: t('cat.content'), icon: Smartphone, desc: t('cat.contentDesc') },
    { name: t('cat.music'), icon: Music, desc: t('cat.musicDesc') },
    { name: t('cat.creative'), icon: Sparkles, desc: t('cat.creativeDesc') },
  ]

  const handleSaveDeckItem = (item: SwipeDeckItem) => {
    const label = language === 'ar' ? item.nameAr : item.name
    toast.success(
      language === 'ar' ? `تم حفظ "${label}" في اختياراتك` : `Saved "${label}" to your picks`
    )
  }

  return (
    <section className="py-32 bg-background relative overflow-x-clip" id="categories">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary-glow/20 rounded-full blur-[120px] pointer-events-none opacity-50" />

      <div className="container mx-auto px-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl mx-auto mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-cinematic font-bold mb-4">{t('cat.browseTitle')}</h2>
          <p className="text-muted-foreground text-lg">
            {t('cat.browseDesc')}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Interactive Swipe Deck */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-5 flex justify-center py-6"
          >
            <SwipeDeck onSave={handleSaveDeckItem} />
          </motion.div>

          {/* Categories Grid */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {CATEGORIES.map((category, index) => {
              const Icon = category.icon
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className={`group relative ${index === CATEGORIES.length - 1 ? 'col-span-2 sm:col-span-3' : ''}`}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl" />
                  <div className="glass-card p-6 rounded-2xl flex flex-col items-center text-center gap-3.5 hover:border-primary/50 transition-colors duration-500 relative z-10 h-full cursor-pointer">
                    <div className="w-14 h-14 rounded-full bg-foreground/5 flex items-center justify-center group-hover:bg-primary/20 transition-colors duration-500">
                      <Icon className="w-7 h-7 text-foreground group-hover:text-primary transition-colors duration-500" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base mb-1">{category.name}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{category.desc}</p>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
