import { ReviewService } from '../services/review.service.ts'
import type { StudioReview, ServiceReview } from '../models/Review.ts'

export class ReviewController {
  private service: ReviewService

  constructor() {
    this.service = new ReviewService()
  }

  async getStudioReviews(studioId: string): Promise<{ success: boolean; data: StudioReview[] }> {
    const data = await this.service.getStudioReviews(studioId)
    return { success: true, data }
  }

  async addStudioReview(review: Omit<StudioReview, 'id' | 'created_at'>): Promise<{ success: boolean; data: StudioReview | null }> {
    const data = await this.service.addStudioReview(review)
    return { success: Boolean(data), data }
  }

  async getServiceReviews(serviceId: string): Promise<{ success: boolean; data: ServiceReview[] }> {
    const data = await this.service.getServiceReviews(serviceId)
    return { success: true, data }
  }

  async addServiceReview(review: Omit<ServiceReview, 'id' | 'created_at'>): Promise<{ success: boolean; data: ServiceReview | null }> {
    const data = await this.service.addServiceReview(review)
    return { success: Boolean(data), data }
  }
}
