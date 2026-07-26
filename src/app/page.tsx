'use client'

import Hero from '../sections/Hero'
import HowItWorks from '../sections/HowItWorks'
import Services from '../sections/Services'
import FeaturedStudios from '../sections/FeaturedStudios'
import Categories from '../sections/Categories'
import Equipment from '../sections/Equipment'
import WhyChooseUs from '../sections/WhyChooseUs'
import Pricing from '../sections/Pricing'
import Testimonials from '../sections/Testimonials'
import Faq from '../sections/Faq'

export default function Home() {
  return (
    <div className="flex flex-col w-full font-sans">
      <Hero />
      <HowItWorks />
      <Services />
      <FeaturedStudios />
      <Categories />
      <Equipment />
      <WhyChooseUs />
      <Pricing />
      <Testimonials />
      <Faq />
    </div>
  )
}
