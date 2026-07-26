export interface Studio {
  id: string
  name: string
  nameAr: string
  category: string
  categoryAr: string
  desc: string
  descAr: string
  price: number
  capacity: number
  rating: number
  images: string[]
  amenities: string[]
  amenitiesAr: string[]
  equipment: string[]
  equipmentAr: string[]
  location?: string
  locationAr?: string
}
