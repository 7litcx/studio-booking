export interface StudioBooking {
  id?: string
  studio_id: string
  studio_name?: string
  studio_name_ar?: string
  booking_date: string
  end_date?: string
  start_time?: string
  end_time?: string
  customer_name: string
  customer_email: string
  total_price: number
  subtotal_amount?: number
  vat_amount?: number
  payment_method?: 'mada' | 'apple_pay' | 'card' | string
  status: 'Confirmed' | 'Pending' | 'Cancelled' | 'Completed' | string
  time_slots?: string[]
  guest_count?: number
  equipment_ids?: string[]
  coupon_code?: string
  created_at?: string
}

export interface ServiceBooking {
  id?: string
  service_id: string
  service_title?: string
  service_title_ar?: string
  booking_date: string
  time_slot: string
  customer_name: string
  customer_email: string
  total_price: number
  subtotal_amount?: number
  vat_amount?: number
  payment_method?: 'mada' | 'apple_pay' | 'card' | string
  status: 'Confirmed' | 'Pending' | 'Cancelled' | 'Completed' | string
  coupon_code?: string
  created_at?: string
}

export interface EquipmentBooking {
  id?: string
  equipment_ids: string[]
  equipment_names: string[]
  equipment_names_ar: string[]
  booking_date: string
  end_date?: string
  start_time?: string
  end_time?: string
  customer_name: string
  customer_email: string
  total_price: number
  subtotal_amount?: number
  vat_amount?: number
  payment_method?: 'mada' | 'apple_pay' | 'card' | string
  status: 'Confirmed' | 'Pending' | 'Cancelled' | 'Completed' | string
  coupon_code?: string
  created_at?: string
}
