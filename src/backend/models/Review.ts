export interface StudioReview {
  id: string
  studio_id: string
  author_name: string
  rating: number
  comment: string
  created_at: string
}

export interface ServiceReview {
  id: string
  service_id: string
  author_name: string
  rating: number
  comment: string
  created_at: string
}
