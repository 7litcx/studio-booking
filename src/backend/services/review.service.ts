import { ReviewRepository } from '../repositories/review.repository.ts'
import type { StudioReview, ServiceReview } from '../models/Review.ts'

export class ReviewService {
  private repo: ReviewRepository

  constructor() {
    this.repo = new ReviewRepository()
  }

  async getStudioReviews(studioId: string): Promise<StudioReview[]> {
    return this.repo.getStudioReviews(studioId)
  }

  async addStudioReview(review: Omit<StudioReview, 'id' | 'created_at'>): Promise<StudioReview | null> {
    return this.repo.createStudioReview(review)
  }

  async getServiceReviews(serviceId: string): Promise<ServiceReview[]> {
    return this.repo.getServiceReviews(serviceId)
  }

  async addServiceReview(review: Omit<ServiceReview, 'id' | 'created_at'>): Promise<ServiceReview | null> {
    return this.repo.createServiceReview(review)
  }
}
