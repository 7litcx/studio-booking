import { EquipmentService } from '../services/equipment.service.ts'
import type { EquipmentItem } from '../models/Equipment.ts'

export class EquipmentController {
  private service: EquipmentService

  constructor() {
    this.service = new EquipmentService()
  }

  async getAllEquipment(): Promise<{ success: boolean; data: EquipmentItem[] }> {
    const data = await this.service.getEquipment()
    return { success: true, data }
  }

  async createOrUpdateEquipment(item: EquipmentItem): Promise<{ success: boolean; message: string }> {
    const success = await this.service.saveEquipmentItem(item)
    return {
      success,
      message: success ? 'Equipment saved successfully' : 'Failed to save equipment'
    }
  }

  async deleteEquipment(id: string): Promise<{ success: boolean; message: string }> {
    const success = await this.service.deleteEquipmentItem(id)
    return {
      success,
      message: success ? 'Equipment deleted successfully' : 'Failed to delete equipment'
    }
  }
}
