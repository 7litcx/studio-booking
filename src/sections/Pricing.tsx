'use client'

import { useState } from 'react'
import { Check, Minus, ShieldCheck, PlusCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '../components/ui/button'
import { motion } from 'framer-motion'
import { useLanguage } from '../lib/LanguageContext'
import { SarSymbol } from '../components/SarSymbol'

type BillingCycle = 'monthly' | 'annual'

interface PlanConfig {
  id: string
  name: string
  desc: string
  pricePrefix?: string
  monthlyPrice: string
  annualPrice: string
  popular?: boolean
  features: string[]
  excluded?: string[]
  setup: string
  support: string
  cta: string
}

export default function Pricing() {
  const { t } = useLanguage()
  const [billing, setBilling] = useState<BillingCycle>('monthly')

  const plans: PlanConfig[] = [
    {
      id: 'basic',
      name: t('pricing.plan1Name'),
      desc: t('pricing.plan1Desc'),
      monthlyPrice: t('pricing.plan1Price'),
      annualPrice: t('pricing.plan1AnnualPrice'),
      features: [
        t('pricing.plan1F1'),
        t('pricing.plan1F2'),
        t('pricing.plan1F3'),
        t('pricing.plan1F4'),
        t('pricing.plan1F5'),
        t('pricing.plan1F6'),
      ],
      excluded: [
        t('pricing.plan1X1'),
        t('pricing.plan1X2'),
      ],
      setup: t('pricing.plan1Setup'),
      support: t('pricing.plan1Support'),
      cta: t('pricing.plan1Cta'),
    },
    {
      id: 'pro',
      name: t('pricing.plan2Name'),
      desc: t('pricing.plan2Desc'),
      monthlyPrice: t('pricing.plan2Price'),
      annualPrice: t('pricing.plan2AnnualPrice'),
      popular: true,
      features: [
        t('pricing.plan2F1'),
        t('pricing.plan2F2'),
        t('pricing.plan2F3'),
        t('pricing.plan2F4'),
        t('pricing.plan2F5'),
        t('pricing.plan2F6'),
        t('pricing.plan2F7'),
      ],
      setup: t('pricing.plan2Setup'),
      support: t('pricing.plan2Support'),
      cta: t('pricing.plan2Cta'),
    },
    {
      id: 'enterprise',
      name: t('pricing.plan3Name'),
      desc: t('pricing.plan3Desc'),
      pricePrefix: t('pricing.from'),
      monthlyPrice: t('pricing.plan3Price'),
      annualPrice: t('pricing.plan3AnnualPrice'),
      features: [
        t('pricing.plan3F1'),
        t('pricing.plan3F2'),
        t('pricing.plan3F3'),
        t('pricing.plan3F4'),
        t('pricing.plan3F5'),
        t('pricing.plan3F6'),
      ],
      setup: t('pricing.plan3Setup'),
      support: t('pricing.plan3Support'),
      cta: t('pricing.plan3Cta'),
    },
  ]

  const addons = [
    { label: t('pricing.addon1Label'), value: t('pricing.addon1Value') },
    { label: t('pricing.addon2Label'), value: t('pricing.addon2Value') },
    { label: t('pricing.addon3Label'), value: t('pricing.addon3Value') },
  ]

  const guarantees = [
    t('pricing.guarantee1'),
    t('pricing.guarantee2'),
    t('pricing.guarantee3'),
  ]

  const foundingPhases = [
    {
      discount: t('pricing.foundingP1Discount'),
      title: t('pricing.foundingP1Title'),
      desc: t('pricing.foundingP1Desc'),
      remaining: t('pricing.foundingP1Remaining'),
      accent: 'text-[#E3B34C]',
    },
    {
      discount: t('pricing.foundingP2Discount'),
      title: t('pricing.foundingP2Title'),
      desc: t('pricing.foundingP2Desc'),
      remaining: t('pricing.foundingP2Remaining'),
      accent: 'text-[#F9F6EE]',
    },
  ]

  return (
    <section className="py-28 bg-background relative overflow-hidden" id="pricing">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[160px] pointer-events-none" />

      <div className="container mx-auto px-6 relative z-10 max-w-6xl">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-4xl md:text-5xl font-cinematic font-bold text-foreground leading-tight">
            {t('pricing.title')}
          </h2>
          <p className="text-muted-foreground text-base md:text-lg mt-4 leading-relaxed">
            {t('pricing.desc')}
          </p>

          {/* Monthly / Annual Billing Toggle */}
          <div className="mt-8 inline-flex items-center p-1.5 rounded-full bg-secondary/80 border border-border shadow-sm">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                billing === 'monthly'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('pricing.monthly')}
            </button>
            <button
              type="button"
              onClick={() => setBilling('annual')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all inline-flex items-center gap-2 ${
                billing === 'annual'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{t('pricing.annual')}</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                  billing === 'annual'
                    ? 'bg-white/20 text-white'
                    : 'bg-primary/15 text-primary'
                }`}
              >
                {t('pricing.twoMonthsFree')}
              </span>
            </button>
          </div>
        </div>

        {/* 3 Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
          {plans.map((plan, index) => {
            const activePrice = billing === 'monthly' ? plan.monthlyPrice : plan.annualPrice
            const activePeriod = billing === 'monthly' ? t('pricing.perMonth') : t('pricing.perYear')
            const alternatePrice = billing === 'monthly' ? plan.annualPrice : plan.monthlyPrice
            const alternatePeriod = billing === 'monthly' ? t('pricing.perYear') : t('pricing.perMonth')

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className={`rounded-3xl p-8 flex flex-col justify-between relative border transition-all ${
                  plan.popular
                    ? 'bg-primary text-white border-primary shadow-[0_24px_60px_rgba(120,28,46,0.28)]'
                    : 'glass-card border-border/90 text-foreground'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#E3B34C] text-[#1C1410] text-xs font-extrabold tracking-wide py-1.5 px-5 rounded-full shadow-md whitespace-nowrap">
                    {t('pricing.popular')}
                  </span>
                )}

                <div className="space-y-6">
                  {/* Title & Subtitle */}
                  <div className="space-y-2">
                    <h3
                      className={`text-2xl font-cinematic font-bold ${
                        plan.popular ? 'text-white' : 'text-foreground'
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`text-sm leading-relaxed min-h-[2.5rem] ${
                        plan.popular ? 'text-white/80' : 'text-muted-foreground'
                      }`}
                    >
                      {plan.desc}
                    </p>
                  </div>

                  {/* Price Block */}
                  <div
                    className={`pb-5 border-b ${
                      plan.popular ? 'border-white/15' : 'border-border/80'
                    }`}
                  >
                    <div className="flex items-baseline flex-wrap gap-2">
                      {plan.pricePrefix && (
                        <span
                          className={`text-sm font-semibold ${
                            plan.popular ? 'text-white/85' : 'text-muted-foreground'
                          }`}
                        >
                          {plan.pricePrefix}
                        </span>
                      )}
                      <span
                        className={`text-4xl md:text-5xl font-extrabold font-cinematic tabular-nums tracking-tight ${
                          plan.popular ? 'text-white' : 'text-foreground'
                        }`}
                      >
                        {activePrice}
                      </span>
                      <SarSymbol
                        className={`h-6 w-auto shrink-0 self-center ${
                          plan.popular ? 'text-white' : 'text-primary'
                        }`}
                      />
                      <span
                        className={`text-sm font-medium ${
                          plan.popular ? 'text-white/80' : 'text-muted-foreground'
                        }`}
                      >
                        / {activePeriod}
                      </span>
                    </div>

                    <p
                      className={`mt-2 text-xs font-semibold flex items-center gap-1.5 ${
                        plan.popular ? 'text-white/85' : 'text-primary'
                      }`}
                    >
                      <span>{t('pricing.or')}</span>
                      {plan.pricePrefix && <span>{plan.pricePrefix}</span>}
                      <span className="tabular-nums">{alternatePrice}</span>
                      <SarSymbol
                        className={`h-3 w-auto shrink-0 ${
                          plan.popular ? 'text-white' : 'text-primary'
                        }`}
                      />
                      <span>{alternatePeriod}</span>
                    </p>
                  </div>

                  {/* Features List */}
                  <ul className="space-y-3">
                    {plan.features.map((feat, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-sm">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            plan.popular
                              ? 'bg-white/15 text-white'
                              : 'bg-primary/10 text-primary'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </span>
                        <span
                          className={`leading-relaxed ${
                            plan.popular ? 'text-white/95' : 'text-foreground/90'
                          }`}
                        >
                          {feat}
                        </span>
                      </li>
                    ))}

                    {plan.excluded?.map((excl, xIdx) => (
                      <li key={`excl-${xIdx}`} className="flex items-start gap-2.5 text-sm">
                        <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 bg-muted text-muted-foreground/60">
                          <Minus className="w-3 h-3" />
                        </span>
                        <span className="leading-relaxed text-muted-foreground/65 line-through decoration-muted-foreground/30">
                          {excl}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Setup Fee, Support & CTA */}
                <div className="pt-6 mt-6 space-y-5">
                  <div
                    className={`pt-4 border-t text-xs space-y-1.5 leading-relaxed ${
                      plan.popular
                        ? 'border-white/15 text-white/80'
                        : 'border-border/80 text-muted-foreground'
                    }`}
                  >
                    <p>{plan.setup}</p>
                    <p>{plan.support}</p>
                  </div>

                  <Link href={`/subscribe?plan=${plan.id}&billing=${billing}`} className="block">
                    <Button
                      size="lg"
                      variant={plan.popular ? 'secondary' : 'outline'}
                      className={`w-full rounded-full font-bold transition-all ${
                        plan.popular
                          ? 'bg-white text-primary hover:bg-white/90 shadow-lg'
                          : 'border-primary/25 hover:bg-primary hover:text-white hover:border-primary'
                      }`}
                    >
                      {plan.cta}
                    </Button>
                  </Link>
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Add-ons & Guarantees Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <div className="glass-card rounded-2xl p-6 md:p-7 border border-border/80">
            <div className="flex items-center gap-2.5 mb-4">
              <PlusCircle className="w-5 h-5 text-primary shrink-0" />
              <h3 className="text-lg font-cinematic font-bold text-foreground">
                {t('pricing.addonsTitle')}
              </h3>
            </div>
            <ul className="space-y-2.5 text-sm">
              {addons.map((addon, idx) => (
                <li key={idx} className="flex flex-wrap items-baseline gap-1.5 leading-relaxed">
                  <span className="font-bold text-foreground">{addon.label}</span>
                  <span className="text-muted-foreground">{addon.value}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-card rounded-2xl p-6 md:p-7 border border-border/80">
            <div className="flex items-center gap-2.5 mb-4">
              <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
              <h3 className="text-lg font-cinematic font-bold text-foreground">
                {t('pricing.guaranteesTitle')}
              </h3>
            </div>
            <ul className="space-y-2.5 text-sm">
              {guarantees.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed text-muted-foreground">
                  <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Founding Clients Offer Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mt-8 rounded-3xl bg-[#181214] text-[#F9F6EE] p-6 md:p-8 border border-white/10 shadow-xl"
        >
          <div className="mb-6 space-y-1.5">
            <h3 className="text-xl md:text-2xl font-cinematic font-bold text-[#F9F6EE]">
              {t('pricing.foundingTitle')}
            </h3>
            <p className="text-sm text-[#F9F6EE]/70">
              {t('pricing.foundingDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {foundingPhases.map((phase, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="font-bold text-sm md:text-base text-[#F9F6EE]">
                    {phase.title}
                  </p>
                  <p className="text-xs md:text-sm text-[#F9F6EE]/75">
                    {phase.desc}
                  </p>
                  <div className="flex items-center gap-2.5 pt-1.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((dot) => (
                        <span
                          key={dot}
                          className="w-2.5 h-2.5 rounded-full border border-[#F9F6EE]/45 inline-block"
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#F9F6EE]/65">{phase.remaining}</span>
                  </div>
                </div>

                <div
                  className={`text-3xl md:text-4xl font-extrabold font-cinematic tabular-nums shrink-0 ${phase.accent}`}
                >
                  {phase.discount}
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* VAT & Validity Footnote */}
        <p className="text-center text-xs md:text-sm text-muted-foreground mt-8">
          {t('pricing.footnote')}
        </p>
      </div>
    </section>
  )
}
