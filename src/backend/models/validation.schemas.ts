import { z } from 'zod'
import { sanitizeInput } from '../../lib/sanitize'

// 1. Studio Booking Validation Schema
export const StudioBookingSchema = z.object({
  studio_id: z.string().min(1, 'Studio ID is required'),
  studio_name: z.string().optional(),
  studio_name_ar: z.string().optional(),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Booking date must be in YYYY-MM-DD format'),
  end_date: z.string().optional(),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  time_slots: z.array(z.string()).optional(),
  guest_count: z.number().int().positive().optional(),
  customer_name: z.string().min(2, 'Customer name must be at least 2 characters').max(100, 'Customer name too long').transform(sanitizeInput),
  customer_email: z.string().email('Invalid email address'),
  total_price: z.number().nonnegative('Total price cannot be negative'),
  status: z.enum(['Confirmed', 'Pending', 'Cancelled']).optional(),
  bot_check: z.string().optional()
})

// 2. Service Booking Validation Schema
export const ServiceBookingSchema = z.object({
  service_id: z.string().min(1, 'Service ID is required'),
  service_title: z.string().optional(),
  service_title_ar: z.string().optional(),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Booking date must be in YYYY-MM-DD format'),
  time_slot: z.string().min(1, 'Time slot is required'),
  customer_name: z.string().min(2, 'Customer name must be at least 2 characters').max(100, 'Customer name too long').transform(sanitizeInput),
  customer_email: z.string().email('Invalid email address'),
  total_price: z.number().nonnegative('Total price cannot be negative'),
  status: z.enum(['Confirmed', 'Pending', 'Cancelled']).optional(),
  bot_check: z.string().optional()
})

// 3. Equipment Booking Validation Schema
export const EquipmentBookingSchema = z.object({
  equipment_ids: z.array(z.string()).min(1, 'At least one equipment item must be selected'),
  equipment_names: z.array(z.string()).optional(),
  equipment_names_ar: z.array(z.string()).optional(),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Booking date must be in YYYY-MM-DD format'),
  end_date: z.string().optional(),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  customer_name: z.string().min(2, 'Customer name must be at least 2 characters').max(100, 'Customer name too long').transform(sanitizeInput),
  customer_email: z.string().email('Invalid email address'),
  total_price: z.number().nonnegative('Total price cannot be negative'),
  status: z.enum(['Confirmed', 'Pending', 'Cancelled']).optional(),
  bot_check: z.string().optional()
})

// 4. Login & Authentication Schema
export const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
})

// 5. Review Validation Schema
export const ReviewSchema = z.object({
  target_id: z.string().min(1, 'Target studio or service ID is required'),
  author_name: z.string().min(2, 'Author name must be at least 2 characters').max(50, 'Author name max 50 characters').transform(sanitizeInput),
  rating: z.number().min(1, 'Rating must be at least 1').max(5, 'Rating maximum is 5'),
  comment: z.string().min(3, 'Comment must be at least 3 characters').max(500, 'Comment max 500 characters').transform(sanitizeInput)
})

// 6. Coupon Validation Schema
export const CouponSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(2, 'Coupon code required').max(50, 'Code max 50 chars').transform(val => val.toUpperCase().trim()),
  discount: z.number().min(1, 'Discount must be at least 1').optional(),
  discount_value: z.number().positive('Discount value must be positive').optional(),
  type: z.enum(['percentage', 'fixed']).optional(),
  discount_type: z.enum(['percentage', 'fixed']).optional(),
  min_amount: z.number().nonnegative().optional(),
  max_discount: z.number().nonnegative().nullable().optional(),
  usage_limit: z.number().int().nonnegative().nullable().optional(),
  limit: z.number().int().nonnegative().optional(),
  used_count: z.number().int().nonnegative().optional(),
  usage: z.number().int().nonnegative().optional(),
  expiry: z.string().optional(),
  expires_at: z.string().nullable().optional(),
  status: z.enum(['Active', 'Expired', 'Inactive']).optional().default('Active'),
  is_active: z.boolean().optional(),
})

// 7. Studio Creation/Editing Schema
export const StudioSchema = z.object({
  id: z.string().min(1, 'Studio ID required'),
  name: z.string().min(2, 'Studio name required'),
  nameAr: z.string().optional(),
  category: z.string().min(2, 'Category required'),
  categoryAr: z.string().optional(),
  desc: z.string().min(5, 'Description required'),
  descAr: z.string().optional(),
  price: z.number().positive('Price must be positive'),
  capacity: z.number().positive('Capacity must be positive'),
  rating: z.number().optional(),
  images: z.array(z.string()).optional(),
  amenities: z.array(z.string()).optional(),
  amenitiesAr: z.array(z.string()).optional(),
  equipment: z.array(z.string()).optional(),
  equipmentAr: z.array(z.string()).optional(),
  location: z.string().optional(),
  locationAr: z.string().optional(),
  maintenance_periods: z.array(
    z.object({
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
      end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),
      reason: z.string().optional(),
    })
  ).optional().default([])
})

// 8. Equipment Creation/Editing Schema
export const EquipmentSchema = z.object({
  id: z.string().min(1, 'Equipment ID required'),
  name: z.string().min(1, 'Name required'),
  nameAr: z.string().optional(),
  category: z.string().min(1, 'Category required'),
  categoryAr: z.string().optional(),
  desc: z.string().min(1, 'Description required'),
  descAr: z.string().optional(),
  price: z.number().nonnegative('Price cannot be negative'),
  image: z.string().min(1, 'Image URL required'),
  status: z.string().optional().default('Available'),
  quantity: z.number().int().nonnegative().optional().default(1),
  available_quantity: z.number().int().nonnegative().optional(),
})

// 9. Service Creation/Editing Schema
export const ServiceSchema = z.object({
  id: z.string().min(1, 'Service ID required'),
  title: z.string().min(2, 'Title required'),
  titleAr: z.string().optional(),
  category: z.string().min(2, 'Category required'),
  categoryAr: z.string().optional(),
  price: z.number().positive('Price must be positive'),
  priceLabel: z.string().optional(),
  priceLabelAr: z.string().optional(),
  desc: z.string().min(5, 'Description required'),
  descAr: z.string().optional(),
  image: z.string().optional(),
  status: z.string().optional(),
  durationHours: z.number().positive().optional(),
  availableSlots: z.array(z.string()).optional()
})
