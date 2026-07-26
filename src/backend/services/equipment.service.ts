import { EquipmentRepository } from '../repositories/equipment.repository'
import { EquipmentItem } from '../models/Equipment'

export class EquipmentService {
  private repo: EquipmentRepository

  constructor() {
    this.repo = new EquipmentRepository()
  }

  async getEquipment(): Promise<EquipmentItem[]> {
    return this.repo.getAll()
  }

  async saveEquipmentItem(item: EquipmentItem): Promise<boolean> {
    return this.repo.save(item)
  }

  async deleteEquipmentItem(id: string): Promise<boolean> {
    return this.repo.delete(id)
  }
}
