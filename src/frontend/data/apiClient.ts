import { globalApiRouter } from '@/backend/routes'

export const frontendApiClient = {
  studios: globalApiRouter.studioController,
  services: globalApiRouter.serviceController,
  equipment: globalApiRouter.equipmentController,
  bookings: globalApiRouter.bookingController,
  reviews: globalApiRouter.reviewController,
  whatsapp: globalApiRouter.whatsAppController
}
