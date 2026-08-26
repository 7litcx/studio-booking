import type { StudioReview, ServiceReview } from '../models/Review.ts'
import { supabase, isSupabaseConfigured } from '../../lib/supabaseClient.ts'

export class ReviewRepository {
  async getStudioReviews(studioId: string): Promise<StudioReview[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('reviews')
          .select('*')
          .eq('studio_id', studioId)
          .order('created_at', { ascending: false })

        if (data && !error) {
          return data.map((r: any) => ({
            id: String(r.id),
            studio_id: String(r.studio_id),
            author_name: r.author_name || 'Anonymous',
            rating: Number(r.rating || 5),
            comment: r.comment || '',
            created_at: r.created_at || new Date().toISOString()
          }))
        }
      } catch (e) {
        console.error("ReviewRepository.getStudioReviews error:", e)
      }
    }
    return []
  }

  async createStudioReview(review: Omit<StudioReview, 'id' | 'created_at'>): Promise<StudioReview | null> {
    const reviewObj: StudioReview = {
      id: 'rev_' + Date.now(),
      studio_id: review.studio_id,
      author_name: review.author_name,
      rating: review.rating,
      comment: review.comment,
      created_at: new Date().toISOString()
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('reviews').insert({
          studio_id: review.studio_id,
          author_name: review.author_name,
          rating: review.rating,
          comment: review.comment
        })
        if (error) console.error("ReviewRepository.createStudioReview Supabase error:", error)
      } catch (e) {
        console.error("ReviewRepository.createStudioReview error:", e)
      }
    }

    return reviewObj
  }

  async getServiceReviews(serviceId: string): Promise<ServiceReview[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('service_reviews')
          .select('*')
          .eq('service_id', serviceId)
          .order('created_at', { ascending: false })

        if (data && !error) {
          return data.map((r: any) => ({
            id: String(r.id),
            service_id: String(r.service_id),
            author_name: r.author_name || 'Anonymous',
            rating: Number(r.rating || 5),
            comment: r.comment || '',
            created_at: r.created_at || new Date().toISOString()
          }))
        }
      } catch (e) {
        console.error("ReviewRepository.getServiceReviews error:", e)
      }
    }
    return []
  }

  async createServiceReview(review: Omit<ServiceReview, 'id' | 'created_at'>): Promise<ServiceReview | null> {
    const reviewObj: ServiceReview = {
      id: 'rev_' + Date.now(),
      service_id: review.service_id,
      author_name: review.author_name,
      rating: review.rating,
      comment: review.comment,
      created_at: new Date().toISOString()
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('service_reviews').insert({
          service_id: review.service_id,
          author_name: review.author_name,
          rating: review.rating,
          comment: review.comment
        })
        if (error) console.error("ReviewRepository.createServiceReview Supabase error:", error)
      } catch (e) {
        console.error("ReviewRepository.createServiceReview error:", e)
      }
    }

    return reviewObj
  }
}
