export interface Coupon {
  id?: string
  code: string
  discount: number
  type?: 'percentage' | 'fixed'
  usage?: number
  limit?: number
  expiry?: string
  status: 'Active' | 'Expired'
}
