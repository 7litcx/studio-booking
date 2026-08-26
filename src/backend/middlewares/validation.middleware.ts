import { 
  StudioBookingSchema, 
  ServiceBookingSchema, 
  EquipmentBookingSchema, 
  LoginSchema, 
  ReviewSchema, 
  CouponSchema,
  StudioSchema,
  ServiceSchema
} from '../models/validation.schemas.ts'

export interface ValidationResult<T> {
  valid: boolean
  data?: T
  error?: string
}

export class ValidationMiddleware {
  static validateStudioBooking(payload: any): ValidationResult<any> {
    const result = StudioBookingSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid studio booking input'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateServiceBooking(payload: any): ValidationResult<any> {
    const result = ServiceBookingSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid service booking input'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateEquipmentBooking(payload: any): ValidationResult<any> {
    const result = EquipmentBookingSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid equipment booking input'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateLogin(payload: any): ValidationResult<any> {
    const result = LoginSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid email or password input'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateReview(payload: any): ValidationResult<any> {
    const result = ReviewSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid review input'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateCoupon(payload: any): ValidationResult<any> {
    const result = CouponSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid coupon code or discount'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateStudio(payload: any): ValidationResult<any> {
    const result = StudioSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid studio data'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }

  static validateService(payload: any): ValidationResult<any> {
    const result = ServiceSchema.safeParse(payload)
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message || 'Invalid service data'
      return { valid: false, error: firstIssue }
    }
    return { valid: true, data: result.data }
  }
}
