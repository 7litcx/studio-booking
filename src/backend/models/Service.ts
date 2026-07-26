export interface ServiceItem {
  id: string
  title: string
  titleAr: string
  category: string
  categoryAr: string
  price: number
  priceLabel?: string
  priceLabelAr?: string
  desc: string
  descAr: string
  image: string
  images?: string[]
  status?: string
  durationHours?: number
  availableSlots?: string[]
}
