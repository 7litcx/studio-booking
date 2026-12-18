'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useLanguage } from '../lib/LanguageContext'
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'

interface LiveStats {
  studiosCount: number
  servicesCount: number
  equipmentCount: number
  avgRating: number
}

export default function WhyChooseUs() {
  const { t } = useLanguage()
  const [stats, setStats] = useState<LiveStats | null>(null)

  useEffect(() => {
    async function loadStats() {
      if (!isSupabaseConfigured || !supabase) return
      try {
        const [{ data: stData }, { data: srvData }, { data: eqData }] = await Promise.all([
          supabase.from('studios').select('*'),
          supabase.from('services').select('id, status'),
          supabase.from('equipment').select('id, status'),
        ])
        const activeStudios = (stData || []).filter((s: any) => s.is_active !== false)
        const ratings = activeStudios.map((s: any) => Number(s.rating || 5))
        const avg = ratings.length > 0
          ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1))
          : 5.0
        setStats({
          studiosCount: activeStudios.length,
          servicesCount: (srvData || []).length,
          equipmentCount: (eqData || []).filter((e: any) => e.status === 'Available').length,
          avgRating: avg,
        })
      } catch {
        // Non-fatal
      }
    }
    loadStats()
  }, [])

  const displayStats = [
    {
      value: stats ? String(stats.studiosCount) : '—',
      suffix: '',
      label: t('why.statStudios'),
    },
    {
      value: stats ? String(stats.equipmentCount) : '—',
      suffix: '',
      label: t('nav.equipment'),
    },
    {
      value: stats ? String(stats.avgRating) : '—',
      suffix: '★',
      label: t('why.statRating'),
    },
    {
      value: stats ? String(stats.servicesCount) : '—',
      suffix: '',
      label: t('why.statSatisfaction'),
    },
  ]

  return (
    <section className="py-32 bg-background relative border-y border-border" id="about">
      <div className="container mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-4xl md:text-6xl font-cinematic font-bold leading-tight mb-6">
              {t('why.title1')} <br />
              <span className="text-primary italic font-serif">{t('why.title2')}</span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-lg mb-8">
              {t('why.desc')}
            </p>
          </motion.div>

          <div className="grid grid-cols-2 gap-6">
            {displayStats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                className="glass p-8 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-foreground/5 transition-colors duration-300"
              >
                <div className="text-4xl md:text-5xl font-cinematic font-bold text-foreground mb-2">
                  {stat.value}
                  {stat.value !== '—' && stat.suffix && (
                    <span className="text-primary ms-1">{stat.suffix}</span>
                  )}
                </div>
                <div className="text-sm font-medium text-muted-foreground font-cinematic">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
