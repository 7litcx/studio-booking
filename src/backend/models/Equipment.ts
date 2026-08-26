export interface EquipmentItem {
  id: string
  name: string
  nameAr: string
  category: string
  categoryAr: string
  desc: string
  descAr: string
  price: number
  image: string
  status: 'Available' | 'Maintenance' | 'Booked' | string
  quantity?: number
  available_quantity?: number
}

