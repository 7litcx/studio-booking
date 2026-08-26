import { StudioRepository } from '../repositories/studio.repository.ts'
import type { Studio } from '../models/Studio.ts'

export class StudioService {
  private repo: StudioRepository

  constructor() {
    this.repo = new StudioRepository()
  }

  async getStudios(): Promise<Studio[]> {
    return this.repo.getAll()
  }

  async getStudioById(id: string): Promise<Studio | null> {
    return this.repo.getById(id)
  }

  async saveStudio(studio: Studio): Promise<boolean> {
    return this.repo.save(studio)
  }

  async deleteStudio(id: string): Promise<boolean> {
    return this.repo.delete(id)
  }
}
