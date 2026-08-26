import { StudioService } from '../services/studio.service.ts'
import type { Studio } from '../models/Studio.ts'

export class StudioController {
  private service: StudioService

  constructor() {
    this.service = new StudioService()
  }

  async getAllStudios(): Promise<{ success: boolean; data: Studio[] }> {
    const data = await this.service.getStudios()
    return { success: true, data }
  }

  async getStudioById(id: string): Promise<{ success: boolean; data: Studio | null }> {
    const data = await this.service.getStudioById(id)
    return { success: Boolean(data), data }
  }

  async createOrUpdateStudio(studio: Studio): Promise<{ success: boolean; message: string }> {
    const success = await this.service.saveStudio(studio)
    return {
      success,
      message: success ? 'Studio saved successfully' : 'Failed to save studio'
    }
  }

  async deleteStudio(id: string): Promise<{ success: boolean; message: string }> {
    const success = await this.service.deleteStudio(id)
    return {
      success,
      message: success ? 'Studio deleted successfully' : 'Failed to delete studio'
    }
  }
}
