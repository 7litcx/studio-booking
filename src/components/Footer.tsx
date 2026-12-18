'use client'

import { useState } from 'react'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { useLanguage } from '../lib/LanguageContext'

export default function Footer() {
  const { t, isRtl, language } = useLanguage()
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const isAr = language === 'ar'

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newsletterEmail.trim()) return
    toast.success(isAr ? 'تم تسجيل بريدك في نشرة لوميرا بنجاح!' : 'Subscribed to Lumira updates!')
    setNewsletterEmail('')
  }

  return (
    <footer className="bg-background border-t border-border pt-20 pb-10" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary font-cinematic font-bold">
                L
              </div>
              <span className="font-cinematic font-bold text-lg text-foreground">
                {isAr ? 'لوميرا' : 'Lumira'}
              </span>
            </div>
            <p className="text-muted-foreground max-w-xs leading-relaxed text-sm">
              {t('footer.slogan')}
            </p>
            <div className="pt-1">
              <Link
                href="/subscribe"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
              >
                {isAr ? 'اشترك لاستوديوك في نظام لوميرا' : 'Launch your studio on Lumira'}
                {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </Link>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-lg mb-6">{t('footer.studios')}</h4>
            <ul className="space-y-4 text-muted-foreground text-sm">
              <li><Link href="/#studios" className="hover:text-primary transition-colors">{t('cat.photography')}</Link></li>
              <li><Link href="/#studios" className="hover:text-primary transition-colors">{t('cat.video')}</Link></li>
              <li><Link href="/#studios" className="hover:text-primary transition-colors">{t('cat.podcast')}</Link></li>
              <li><Link href="/#studios" className="hover:text-primary transition-colors">{t('cat.cyclorama')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-lg mb-6">{t('footer.company')}</h4>
            <ul className="space-y-4 text-muted-foreground text-sm">
              <li><Link href="/#studios" className="hover:text-primary transition-colors">{t('nav.studios')}</Link></li>
              <li><Link href="/#equipment" className="hover:text-primary transition-colors">{t('nav.equipment')}</Link></li>
              <li><Link href="/#pricing" className="hover:text-primary transition-colors">{t('nav.pricing')}</Link></li>
              <li><Link href="/#faq" className="hover:text-primary transition-colors">{t('nav.faq')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-lg mb-6">{t('footer.newsletter')}</h4>
            <p className="text-muted-foreground mb-4 leading-relaxed text-sm">{t('footer.newsDesc')}</p>
            <form className="flex gap-2" onSubmit={handleNewsletter}>
              <Input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={t('footer.emailPlaceholder')}
                className="bg-foreground/5 border-border focus-visible:ring-primary"
              />
              <Button type="submit" size="icon" className="bg-primary hover:bg-primary-velvet shrink-0 cursor-pointer">
                {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>
          </div>
        </div>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-primary/50 to-transparent mb-8" />

        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} {isAr ? 'لوميرا (Lumira).' : 'Lumira.'} {t('footer.rights')}</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-primary transition-colors">{t('footer.legalPrivacy')}</Link>
            <Link href="/terms" className="hover:text-primary transition-colors">{t('footer.legalTerms')}</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
