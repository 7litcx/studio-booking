import { ServiceRepository } from '../repositories/service.repository.ts'
import type { ServiceItem } from '../models/Service.ts'

export class ServiceService {
  private repo: ServiceRepository

  constructor() {
    this.repo = new ServiceRepository()
  }

  async getServices(): Promise<ServiceItem[]> {
    return this.repo.getAll()
  }

  async getServiceById(id: string): Promise<ServiceItem | null> {
    return this.repo.getById(id)
  }

  async saveService(service: ServiceItem): Promise<boolean> {
    return this.repo.save(service)
  }

  async deleteService(id: string): Promise<boolean> {
    return this.repo.delete(id)
  }
}
