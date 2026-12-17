'use client'

import React, { useEffect, useMemo, useRef } from 'react'
import { useLanguage } from '../lib/LanguageContext'
import { SarSymbol } from './SarSymbol'

export interface SwipeDeckItem {
  id: string
  name: string
  nameAr: string
  price: number
  period: string
  periodAr: string
  meta: string
  metaAr: string
  tags: string[]
  tagsAr: string[]
  image: string
}

export interface SwipeDeckProps {
  items?: SwipeDeckItem[]
  onSave?: (item: SwipeDeckItem) => void
  onSkip?: (item: SwipeDeckItem) => void
  className?: string
}

// Spring presets ported directly from Motion Studies tokens.css & deck.js:
// --deck-drag: 900 50 | --deck-return: 280 16 | depth: 260 22 | fling: 70 17 | --deck-threshold: 110
const SPRING_DRAG = { k: 900, c: 50 } as const
const SPRING_RETURN = { k: 280, c: 16 } as const
const SPRING_DEPTH = { k: 260, c: 22 } as const
const SPRING_FLING = { k: 70, c: 17 } as const
const SWIPE_THRESHOLD = 110

interface SpringState {
  x: number
  v: number
  t: number
  k: number
  c: number
}

interface CardPhysics {
  index: number
  x: SpringState
  y: SpringState
  d: SpringState
  grabSign: number
  flying: boolean
}

interface TimerEntry {
  t: number
  fn: () => void
}

const DEFAULT_LUMIRA_ITEMS: SwipeDeckItem[] = [
  {
    id: 'velvet-room',
    name: 'The Velvet Room',
    nameAr: 'غرفة المخمل',
    price: 150,
    period: 'hr',
    periodAr: 'ساعة',
    meta: 'Photography · Up to 15 guests',
    metaAr: 'تصوير فوتوغرافي · حتى 15 ضيفاً',
    tags: ['Profoto D2', 'V-Flats'],
    tagsAr: ['Profoto D2', 'خلفيات مخملية'],
    image: '/services/fashion-shoot.png',
  },
  {
    id: 'lumiere-stage-a',
    name: 'Lumière Stage A',
    nameAr: 'مسرح لوميير أ',
    price: 250,
    period: 'hr',
    periodAr: 'ساعة',
    meta: 'Cinema Stage · 40 guests',
    metaAr: 'إنتاج سينمائي · 40 ضيفاً',
    tags: ['ARRI Alexa', 'Cyclorama'],
    tagsAr: ['ARRI Alexa', 'سايكلو راما'],
    image: '/services/product-photography.png',
  },
  {
    id: 'podcast-lounge',
    name: 'The Podcast Lounge',
    nameAr: 'صالة البودكاست',
    price: 100,
    period: 'hr',
    periodAr: 'ساعة',
    meta: 'Broadcast Audio · 6 guests',
    metaAr: 'بودكاست وصوتيات · 6 ضيوف',
    tags: ['Shure SM7B', '4K Multi-Cam'],
    tagsAr: ['Shure SM7B', 'كاميرات 4K'],
    image: '/services/podcast-booking.png',
  },
  {
    id: 'portrait-suite',
    name: 'Executive Portrait Suite',
    nameAr: 'جناح البورتريه التنفيذي',
    price: 180,
    period: 'hr',
    periodAr: 'ساعة',
    meta: 'Editorial Portrait · 10 guests',
    metaAr: 'بورتريه احترافي · 10 ضيوف',
    tags: ['Softbox Pro', 'Makeup Station'],
    tagsAr: ['إضاءة ناعمة', 'محطة مكياج'],
    image: '/services/profile-portrait.png',
  },
  {
    id: 'cyclorama-creative',
    name: 'Creative Cyclorama Set',
    nameAr: 'جناح السايكلو راما الإبداعي',
    price: 220,
    period: 'hr',
    periodAr: 'ساعة',
    meta: 'Content & Fashion · Infinity wall',
    metaAr: 'صناعة محتوى · جدار لا نهائي',
    tags: ['RGB Mood', 'Fast Rig'],
    tagsAr: ['إضاءة RGB', 'تجهيز فوري'],
    image: '/services/fashon.png',
  },
]

function makeSpring(x: number, k: number, c: number): SpringState {
  return { x, v: 0, t: x, k, c }
}

function tuneSpring(s: SpringState, k: number, c: number, reduceMotion: boolean) {
  s.k = k
  s.c = reduceMotion ? 2 * Math.sqrt(k) : c
}

function stepSpring(s: SpringState, dt: number) {
  const a = -s.k * (s.x - s.t) - s.c * s.v
  s.v += a * dt
  s.x += s.v * dt
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function SwipeDeck({
  items = DEFAULT_LUMIRA_ITEMS,
  onSave,
  onSkip,
  className = '',
}: SwipeDeckProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const cardRefs = useRef<(HTMLElement | null)[]>([])
  const saveRefs = useRef<(HTMLSpanElement | null)[]>([])
  const skipRefs = useRef<(HTMLSpanElement | null)[]>([])
  const onSaveRef = useRef(onSave)
  const onSkipRef = useRef(onSkip)

  useEffect(() => {
    onSaveRef.current = onSave
    onSkipRef.current = onSkip
  }, [onSave, onSkip])

  const deckItems = useMemo(() => (items.length > 0 ? items : DEFAULT_LUMIRA_ITEMS), [items])

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const cards: CardPhysics[] = deckItems.map((_, i) => ({
      index: i,
      x: makeSpring(0, SPRING_DRAG.k, reduceMotion ? 2 * Math.sqrt(SPRING_DRAG.k) : SPRING_DRAG.c),
      y: makeSpring(0, SPRING_DRAG.k, reduceMotion ? 2 * Math.sqrt(SPRING_DRAG.k) : SPRING_DRAG.c),
      d: makeSpring(i, SPRING_DEPTH.k, reduceMotion ? 2 * Math.sqrt(SPRING_DEPTH.k) : SPRING_DEPTH.c),
      grabSign: 1,
      flying: false,
    }))

    let order: CardPhysics[] = [...cards]
    const timers: TimerEntry[] = []
    let drag: {
      c: CardPhysics
      id: number
      x0: number
      y0: number
      lx: number
      ly: number
      lt: number
      vx: number
      vy: number
    } | null = null

    const after = (sec: number, fn: () => void) => {
      timers.push({ t: sec, fn })
    }

    const fling = (dir: number, vx = 0, vy = 0) => {
      const c = order[0]
      if (!c || c.flying) return

      const item = deckItems[c.index]
      if (dir > 0) onSaveRef.current?.(item)
      else onSkipRef.current?.(item)

      // Bake background rise into springs so cards behind do not dip when the top card exits
      const p = clamp(Math.abs(c.x.x) / (SWIPE_THRESHOLD * 1.6), 0, 1)
      order.forEach((o) => {
        if (o !== c) o.d.x = Math.max(0, o.d.x - p)
      })

      c.flying = true
      tuneSpring(c.x, SPRING_FLING.k, SPRING_FLING.c, reduceMotion)
      tuneSpring(c.y, SPRING_FLING.k, SPRING_FLING.c, reduceMotion)
      c.x.v = dir * Math.max(Math.abs(vx), 1500)
      c.x.t = dir * Math.max(window.innerWidth / 2 + 360, Math.abs(c.x.x) + 420)
      c.y.t = c.y.x + clamp(vy * 0.2, -120, 120)

      order = [...order.slice(1), c]

      after(0.42, () => {
        c.flying = false
        tuneSpring(c.x, SPRING_DRAG.k, SPRING_DRAG.c, reduceMotion)
        tuneSpring(c.y, SPRING_DRAG.k, SPRING_DRAG.c, reduceMotion)
        c.x.x = 0
        c.x.t = 0
        c.x.v = 0
        c.y.x = 0
        c.y.t = 0
        c.y.v = 0
        c.d.x = order.length + 0.5
      })
    }

    const cleanups: Array<() => void> = []

    cards.forEach((c) => {
      const el = cardRefs.current[c.index]
      if (!el) return

      const onDown = (e: PointerEvent) => {
        const top = order[0]
        if (el !== cardRefs.current[top?.index ?? -1] || c.flying) return
        const r = el.getBoundingClientRect()
        drag = {
          c,
          id: e.pointerId,
          x0: e.clientX - c.x.x,
          y0: e.clientY - c.y.x,
          lx: e.clientX,
          ly: e.clientY,
          lt: performance.now(),
          vx: 0,
          vy: 0,
        }
        c.grabSign = e.clientY < r.top + r.height / 2 ? 1 : -1
        tuneSpring(c.x, SPRING_DRAG.k, SPRING_DRAG.c, reduceMotion)
        tuneSpring(c.y, SPRING_DRAG.k, SPRING_DRAG.c, reduceMotion)
        el.classList.add('cursor-grabbing')
        try {
          el.setPointerCapture(e.pointerId)
        } catch {
          // Ignore synthetic pointer events without capture
        }
      }

      const onMove = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return
        const now = performance.now()
        const dt = Math.max(1, now - drag.lt) / 1000
        drag.vx = drag.vx * 0.5 + ((e.clientX - drag.lx) / dt) * 0.5
        drag.vy = drag.vy * 0.5 + ((e.clientY - drag.ly) / dt) * 0.5
        drag.lx = e.clientX
        drag.ly = e.clientY
        drag.lt = now
        drag.c.x.t = e.clientX - drag.x0
        drag.c.y.t = (e.clientY - drag.y0) * 0.6
      }

      const onUp = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return
        const { c: activeCard, vx, vy } = drag
        drag = null
        el.classList.remove('cursor-grabbing')
        const x = activeCard.x.t
        const dir =
          Math.abs(x) > SWIPE_THRESHOLD
            ? Math.sign(x)
            : Math.abs(vx) > 700 && Math.sign(vx) === Math.sign(x || vx)
              ? Math.sign(vx)
              : 0

        if (dir) {
          fling(dir, vx, vy)
        } else {
          tuneSpring(activeCard.x, SPRING_RETURN.k, SPRING_RETURN.c, reduceMotion)
          tuneSpring(activeCard.y, SPRING_RETURN.k, SPRING_RETURN.c, reduceMotion)
          activeCard.x.t = 0
          activeCard.y.t = 0
        }
      }

      el.addEventListener('pointerdown', onDown)
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerup', onUp)
      el.addEventListener('pointercancel', onUp)

      cleanups.push(() => {
        el.removeEventListener('pointerdown', onDown)
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerup', onUp)
        el.removeEventListener('pointercancel', onUp)
      })
    })

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (e.key === 'ArrowLeft') fling(-1)
      if (e.key === 'ArrowRight') fling(1)
    }
    window.addEventListener('keydown', onKeyDown)

    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now

      for (let i = timers.length - 1; i >= 0; i--) {
        timers[i].t -= dt
        if (timers[i].t <= 0) {
          const entry = timers.splice(i, 1)[0]
          entry.fn()
        }
      }

      order.forEach((c, i) => {
        c.d.t = i
      })

      const sub = 4
      const subDt = dt / sub
      for (let k = 0; k < sub; k++) {
        for (const c of cards) {
          stepSpring(c.x, subDt)
          stepSpring(c.y, subDt)
          stepSpring(c.d, subDt)
        }
      }

      const top = order[0]
      const p = top && !top.flying ? clamp(Math.abs(top.x.x) / (SWIPE_THRESHOLD * 1.6), 0, 1) : 0

      for (const c of cards) {
        const el = cardRefs.current[c.index]
        if (!el) continue
        const isTop = c === top
        const depth = Math.max(0, c.d.x - (isTop || c.flying ? 0 : p))
        const scale = 1 - Math.min(depth, 3) * 0.055
        const yOffset = Math.min(depth, 3) * 16
        const rot = c.x.x * 0.065 * c.grabSign

        el.style.transform = `translate(${c.x.x}px, ${c.y.x + yOffset}px) rotate(${rot}deg) scale(${scale})`
        el.style.opacity = String(clamp(3.6 - depth, 0, 1))
        el.style.filter = depth > 0.01 ? `brightness(${1 - Math.min(depth, 3) * 0.22})` : ''
        el.style.zIndex = String(c.flying ? 50 : 40 - Math.round(c.d.t))

        const saveEl = saveRefs.current[c.index]
        const skipEl = skipRefs.current[c.index]
        if (saveEl) {
          saveEl.style.opacity = String(isTop || c.flying ? clamp(c.x.x / SWIPE_THRESHOLD, 0, 1) : 0)
        }
        if (skipEl) {
          skipEl.style.opacity = String(isTop || c.flying ? clamp(-c.x.x / SWIPE_THRESHOLD, 0, 1) : 0)
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('keydown', onKeyDown)
      cleanups.forEach((fn) => fn())
    }
  }, [deckItems])

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <div
        className="relative w-[272px] h-[312px]"
        aria-live="polite"
        aria-label={isAr ? 'مجموعة بطاقات الاستوديوهات القابلة للسحب' : 'Swipeable studio deck'}
      >
        {deckItems.map((item, i) => {
          const title = isAr ? item.nameAr : item.name
          const meta = isAr ? item.metaAr : item.meta
          const period = isAr ? item.periodAr : item.period
          const tags = isAr ? item.tagsAr : item.tags

          return (
            <article
              key={item.id}
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              aria-label={`${title}, ${meta}, ${item.price}`}
              className="absolute inset-0 bg-[#FBF8F3] dark:bg-[#171415] text-foreground border border-border rounded-3xl p-3 touch-none cursor-grab will-change-transform select-none shadow-sm"
            >
              {/* Cover preview */}
              <div className="relative h-[176px] rounded-2xl overflow-hidden bg-muted">
                <img
                  src={item.image}
                  alt={title}
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none" />
              </div>

              {/* Card Body */}
              <div className="pt-3.5 px-1.5">
                <div className="flex justify-between items-baseline gap-2">
                  <b className="font-cinematic text-base font-bold tracking-tight truncate">
                    {title}
                  </b>
                  <span className="inline-flex items-center gap-1 font-cinematic text-sm font-bold tabular-nums text-primary shrink-0">
                    <span>{item.price}</span>
                    <SarSymbol className="h-3.5 w-auto text-primary" />
                    <span className="text-[11px] font-medium text-muted-foreground">
                      /{period}
                    </span>
                  </span>
                </div>

                <p className="text-xs text-muted-foreground mt-1 truncate">{meta}</p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {tags.slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-medium text-foreground/80 bg-foreground/[0.07] rounded-full px-2.5 py-1 leading-none"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Save / Skip Stamps */}
              <span
                ref={(el) => {
                  saveRefs.current[i] = el
                }}
                className="absolute top-6 left-5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500 text-neutral-950 -rotate-12 opacity-0 pointer-events-none"
              >
                {isAr ? 'حفظ' : 'Save'}
              </span>
              <span
                ref={(el) => {
                  skipRefs.current[i] = el
                }}
                className="absolute top-6 right-5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-primary text-white rotate-12 opacity-0 pointer-events-none"
              >
                {isAr ? 'تخطي' : 'Skip'}
              </span>
            </article>
          )
        })}
      </div>

      <span className="mt-10 text-xs font-medium tracking-wide text-muted-foreground">
        {isAr ? 'اسحب البطاقة يميناً للحفظ أو يساراً للتخطي' : 'Swipe · Drag · Arrow keys'}
      </span>
    </div>
  )
}

export default SwipeDeck
