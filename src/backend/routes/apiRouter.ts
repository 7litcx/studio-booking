import { StudioController } from '../controllers/studio.controller'
import { ServiceController } from '../controllers/service.controller'
import { EquipmentController } from '../controllers/equipment.controller'
import { BookingController } from '../controllers/booking.controller'
import { ReviewController } from '../controllers/review.controller'

export class ApiRouter {
  public studioController: StudioController
  public serviceController: ServiceController
  public equipmentController: EquipmentController
  public bookingController: BookingController
  public reviewController: ReviewController

  constructor() {
    this.studioController = new StudioController()
    this.serviceController = new ServiceController()
    this.equipmentController = new EquipmentController()
    this.bookingController = new BookingController()
    this.reviewController = new ReviewController()
  }
}

export const globalApiRouter = new ApiRouter()
