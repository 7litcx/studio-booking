import { ServiceService } from '../services/service.service.ts'
import type { ServiceItem } from '../models/Service.ts'

export class ServiceController {
  private service: ServiceService

  constructor() {
    this.service = new ServiceService()
  }

  async getAllServices(): Promise<{ success: boolean; data: ServiceItem[] }> {
    const data = await this.service.getServices()
    return { success: true, data }
  }

  async getServiceById(id: string): Promise<{ success: boolean; data: ServiceItem | null }> {
    const data = await this.service.getServiceById(id)
    return { success: Boolean(data), data }
  }

  async createOrUpdateService(service: ServiceItem): Promise<{ success: boolean; message: string }> {
    const success = await this.service.saveService(service)
    return {
      success,
      message: success ? 'Service saved successfully' : 'Failed to save service'
    }
  }

  async deleteService(id: string): Promise<{ success: boolean; message: string }> {
    const success = await this.service.deleteService(id)
    return {
      success,
      message: success ? 'Service deleted successfully' : 'Failed to delete service'
    }
  }
}
