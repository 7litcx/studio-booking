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
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? 'bg-background/80 backdrop-blur-md border-b border-border' : 'bg-transparent'
      }`}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="container mx-auto px-6 h-20 flex items-center justify-between md:justify-between justify-end">
        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-8">
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.id === 'home' ? '/' : `/#${item.id}`}
              onClick={(e) => handleNavClick(e, item.id)}
              className="text-sm font-medium text-foreground/80 hover:text-primary transition-colors"
            >
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <button 
            onClick={toggleTheme} 
            className="p-2 rounded-full hover:bg-foreground/5 transition-colors text-foreground"
            aria-label="Toggle theme"
          >
            {mounted && theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          {/* Language Switcher */}
          <button 
            onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
            className="p-2 rounded-full hover:bg-foreground/5 transition-colors text-foreground flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
            aria-label="Toggle language"
          >
            <Globe className="w-4 h-4 text-primary" />
            <span className="font-cinematic">{t('nav.langToggle')}</span>
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <Link 
                href={user.role === 'admin' ? '/admin' : '/dashboard'} 
                className="text-sm font-semibold hover:text-primary transition-colors px-2 text-foreground font-cinematic"
              >
                {user.role === 'admin' ? t('login.adminPanel') : t('login.dashboard')}
              </Link>
              <button 
                onClick={logout} 
                className="text-sm font-medium text-red-500 hover:text-red-600 transition-colors px-2 cursor-pointer font-cinematic"
              >
                {t('login.signOut')}
              </button>
            </div>
          ) : (
            <Link href="/login" className="text-sm font-medium hover:text-primary transition-colors px-2">
              {t('nav.signIn')}
            </Link>
          )}
          <Link href="/#studios">
            <Button className="bg-primary hover:bg-primary-velvet text-white rounded-full px-6 cursor-pointer">
              {t('nav.bookNow')}
            </Button>
          </Link>
        </div>

        {/* Mobile Header Bar Controls (Theme, Language, Hamburger Menu) */}
        <div className="flex md:hidden items-center justify-between w-full">
          {/* Quick Actions (Theme & Language) */}
          <div className="flex items-center gap-2">
            <button 
              onClick={toggleTheme} 
              className="p-2 rounded-full hover:bg-foreground/5 transition-colors text-foreground border border-border/60 bg-background/40 backdrop-blur-sm"
              aria-label="Toggle theme"
            >
              {mounted && theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            <button 
              onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
              className="p-2 px-3 rounded-full hover:bg-foreground/5 transition-colors text-foreground flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider border border-border/60 bg-background/40 backdrop-blur-sm"
              aria-label="Toggle language"
            >
              <Globe className="w-4 h-4 text-primary" />
              <span className="font-cinematic">{t('nav.langToggle')}</span>
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="text-foreground p-2 rounded-full hover:bg-foreground/5 border border-border/60 bg-background/40 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {isMobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="md:hidden absolute top-20 left-0 right-0 bg-background/95 backdrop-blur-xl border-b border-border p-6 flex flex-col gap-6"
        >
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.id === 'home' ? '/' : `/#${item.id}`}
              className="text-lg font-medium text-foreground/80 hover:text-primary transition-colors"
              onClick={(e) => handleNavClick(e, item.id, true)}
            >
              {item.name}
            </Link>
          ))}
          <div className="h-px w-full bg-border" />
          
          {user ? (
            <>
              <Link 
                href={user.role === 'admin' ? '/admin' : '/dashboard'} 
                className="text-lg font-semibold hover:text-primary transition-colors font-cinematic" 
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {user.role === 'admin' ? t('login.adminPanel') : t('login.dashboard')}
              </Link>
              <button 
                onClick={() => {
                  logout()
                  setIsMobileMenuOpen(false)
                }} 
                className="text-lg font-medium text-red-500 hover:text-red-600 transition-colors text-left font-cinematic cursor-pointer"
              >
                {t('login.signOut')}
              </button>
            </>
          ) : (
            <Link 
              href="/login" 
              className="text-lg font-medium hover:text-primary transition-colors" 
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {t('nav.signIn')}
            </Link>
          )}
          <Link href="/#studios" className="w-full" onClick={() => setIsMobileMenuOpen(false)}>
            <Button className="bg-primary hover:bg-primary-velvet text-white w-full rounded-full cursor-pointer">
              {t('nav.bookNow')}
            </Button>
          </Link>
        </motion.div>
      )}
    </motion.header>
  )
}
