'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, useScroll, useMotionValueEvent } from 'framer-motion'
import { Menu, X, Sun, Moon, Globe } from 'lucide-react'
import { Button } from './ui/button'
import { useLanguage } from '../lib/LanguageContext'
import { useAuth } from '../lib/AuthContext'

export default function Navbar() {
  const { scrollY } = useScroll()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { language, setLanguage, t } = useLanguage()
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string, closeMobileMenu = false) => {
    e.preventDefault()
    if (closeMobileMenu) {
      setIsMobileMenuOpen(false)
    }
    if (id === 'home') {
      if (pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        window.history.pushState(null, '', '/')
      } else {
        router.push('/')
      }
      return
    }
    if (pathname === '/') {
      const element = document.getElementById(id)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' })
      }
      window.history.pushState(null, '', `/#${id}`)
    } else {
      router.push(`/#${id}`)
    }
  }
  
  const [mounted, setMounted] = useState(false)
  const [theme, setTheme] = useState('light')

  useEffect(() => {
    setMounted(true)
    const savedTheme = localStorage.getItem('theme') || 'light'
    setTheme(savedTheme)
  }, [])

  useEffect(() => {
    if (!mounted) return
    const root = window.document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    localStorage.setItem('theme', theme)
  }, [theme, mounted])

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  }

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setIsScrolled(latest > 50)
  })

  const navItems = [
    { name: t('nav.home'), id: 'home' },
    { name: t('nav.services'), id: 'services' },
    { name: t('nav.studios'), id: 'studios' },
    { name: t('nav.equipment'), id: 'equipment' },
    { name: t('nav.pricing'), id: 'pricing' },
    { name: t('nav.faq'), id: 'faq' }
  ]

  return (
    <motion.header
      className="fixed top-4 left-0 right-0 z-50 px-4 md:px-8 flex justify-center pointer-events-none"
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`pointer-events-auto w-full max-w-5xl rounded-full transition-all duration-300 backdrop-blur-2xl backdrop-saturate-150 flex items-center justify-between px-6 py-2.5 shadow-xl border border-white/15 dark:border-white/10 ${
        isScrolled 
          ? 'bg-background/40 dark:bg-black/40 shadow-black/20' 
          : 'bg-background/20 dark:bg-black/20 shadow-black/10'
      }`}>
        {/* Desktop Navigation Links (Centered/Left without Logo) */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.id === 'home' ? '/' : `/#${item.id}`}
              onClick={(e) => handleNavClick(e, item.id)}
              className="text-xs md:text-sm font-medium text-foreground/80 hover:text-foreground hover:bg-white/10 dark:hover:bg-white/10 transition-all px-4 py-1.5 rounded-full"
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Right Controls & Action Button */}
        <div className="hidden md:flex items-center gap-2.5">
          <button 
            onClick={toggleTheme} 
            className="p-2 rounded-full border border-white/15 bg-white/10 dark:bg-white/5 hover:bg-white/20 transition-all text-foreground cursor-pointer"
            aria-label="Toggle theme"
          >
            {mounted && theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button 
            onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
            className="p-2 px-3 rounded-full border border-white/15 bg-white/10 dark:bg-white/5 hover:bg-white/20 transition-all text-foreground flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
            aria-label="Toggle language"
          >
            <Globe className="w-3.5 h-3.5 text-primary" />
            <span className="font-cinematic">{t('nav.langToggle')}</span>
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link 
                href={user.role === 'admin' ? '/admin' : '/dashboard'} 
                className="text-xs font-semibold hover:text-primary transition-colors px-3 py-1.5 rounded-full border border-white/15 bg-white/10 dark:bg-white/5 text-foreground font-cinematic"
              >
                {user.role === 'admin' ? t('login.adminPanel') : t('login.dashboard')}
              </Link>
              <button 
                onClick={logout} 
                className="text-xs font-medium text-red-500 hover:text-red-600 transition-colors px-2 cursor-pointer font-cinematic"
              >
                {t('login.signOut')}
              </button>
            </div>
          ) : (
            <Link 
              href="/login" 
              className="text-xs font-medium hover:text-primary transition-colors px-3.5 py-1.5 rounded-full border border-white/15 bg-white/10 dark:bg-white/5 text-foreground"
            >
              {t('nav.signIn')}
            </Link>
          )}

          <Link href="/#studios">
            <Button className="bg-primary hover:bg-primary-velvet text-white font-medium text-xs rounded-full px-5 py-1.5 shadow-md shadow-primary/25 hover:scale-105 transition-all cursor-pointer">
              {t('nav.bookNow')}
            </Button>
          </Link>
        </div>

        {/* Mobile Header Controls */}
        <div className="flex md:hidden items-center justify-between w-full">
          <Link href="/#studios" className="md:hidden">
            <Button className="bg-primary hover:bg-primary-velvet text-white font-medium text-xs rounded-full px-3.5 py-1.5 shadow-md shadow-primary/20">
              {t('nav.bookNow')}
            </Button>
          </Link>

          {/* Right Controls: Theme, Language, Hamburger Menu */}
          <div className="flex items-center gap-2 ms-auto">
            <button 
              onClick={toggleTheme} 
              className="p-2 rounded-full border border-border/40 bg-background/40 hover:bg-foreground/10 transition-colors text-foreground cursor-pointer"
              aria-label="Toggle theme"
            >
              {mounted && theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button 
              onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
              className="p-2 px-3 rounded-full border border-border/40 bg-background/40 hover:bg-foreground/10 transition-colors text-foreground flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
              aria-label="Toggle language"
            >
              <Globe className="w-3.5 h-3.5 text-primary" />
              <span className="font-cinematic">{t('nav.langToggle')}</span>
            </button>

            <button
              className="text-foreground p-2 rounded-full border border-border/40 bg-background/40 hover:bg-foreground/10 cursor-pointer"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav Overlay */}
      {isMobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          className="pointer-events-auto md:hidden absolute top-16 right-4 left-4 bg-background/95 dark:bg-neutral-900/95 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 flex flex-col gap-4 shadow-2xl z-50 text-right"
        >
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.id === 'home' ? '/' : `/#${item.id}`}
              className="text-base font-semibold text-foreground/90 hover:text-primary transition-colors py-1 text-right block"
              onClick={(e) => handleNavClick(e, item.id, true)}
            >
              {item.name}
            </Link>
          ))}
          <div className="h-px w-full bg-border/40 my-1" />
          
          {user ? (
            <div className="flex flex-col gap-3 text-right">
              <Link 
                href={user.role === 'admin' ? '/admin' : '/dashboard'} 
                className="text-base font-semibold hover:text-primary transition-colors font-cinematic text-right block" 
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {user.role === 'admin' ? t('login.adminPanel') : t('login.dashboard')}
              </Link>
              <button 
                onClick={() => {
                  logout()
                  setIsMobileMenuOpen(false)
                }} 
                className="text-base font-medium text-red-500 hover:text-red-600 transition-colors text-right font-cinematic cursor-pointer w-full"
              >
                {t('login.signOut')}
              </button>
            </div>
          ) : (
            <Link 
              href="/login" 
              className="text-base font-medium hover:text-primary transition-colors text-right block" 
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {t('nav.signIn')}
            </Link>
          )}
          <Link href="/#studios" className="w-full mt-2" onClick={() => setIsMobileMenuOpen(false)}>
            <Button className="bg-primary hover:bg-primary-velvet text-white w-full rounded-full cursor-pointer py-2.5 font-bold">
              {t('nav.bookNow')}
            </Button>
          </Link>
        </motion.div>
      )}
    </motion.header>
  )
}
