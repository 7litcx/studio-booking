import { EquipmentRepository } from '../repositories/equipment.repository.ts'
import { BookingRepository } from '../repositories/booking.repository.ts'
import type { EquipmentItem } from '../models/Equipment.ts'

export function hasDateRangeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !startB) return false
  const sA = startA.split('T')[0].split(' ')[0]
  const eA = (endA || startA).split('T')[0].split(' ')[0]
  const sB = startB.split('T')[0].split(' ')[0]
  const eB = (endB || startB).split('T')[0].split(' ')[0]
  return sA <= eB && eA >= sB
}

export interface DynamicEquipmentAvailability {
  available: boolean
  totalQuantity: number
  bookedQuantity: number
  remainingQuantity: number
}

export class EquipmentService {
  private repo: EquipmentRepository
  private bookingRepo: BookingRepository

  constructor(repo?: EquipmentRepository, bookingRepo?: BookingRepository) {
    this.repo = repo || new EquipmentRepository()
    this.bookingRepo = bookingRepo || new BookingRepository()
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

  async checkEquipmentAvailability(
    equipmentId: string,
    startDate: string,
    endDate?: string,
    requestedQuantity: number = 1
  ): Promise<DynamicEquipmentAvailability> {
    const all = await this.repo.getAll()
    const item = all.find(e => String(e.id) === String(equipmentId))
    const totalQuantity = item ? (item.quantity ?? 1) : 0
    const isMaintenance = item?.status === 'Maintenance'

    if (isMaintenance || totalQuantity <= 0) {
      return {
        available: false,
        totalQuantity: 0,
        bookedQuantity: 0,
        remainingQuantity: 0
      }
    }

    const bookings = await this.bookingRepo.getEquipmentBookings()
    let bookedQuantity = 0

    for (const b of bookings) {
      if (b.status === 'Cancelled') continue
      const containsItem = (b.equipment_ids || []).some(id => String(id) === String(equipmentId))
      if (!containsItem) continue

      const bStart = b.booking_date
      const bEnd = b.end_date || b.booking_date
      if (hasDateRangeOverlap(startDate, endDate || startDate, bStart, bEnd)) {
        bookedQuantity += 1
      }
    }

    const remainingQuantity = Math.max(0, totalQuantity - bookedQuantity)
    return {
      available: remainingQuantity >= requestedQuantity,
      totalQuantity,
      bookedQuantity,
      remainingQuantity
    }
  }

  async getAvailableEquipment(
    startDate?: string,
    endDate?: string
  ): Promise<EquipmentItem[]> {
    const all = await this.repo.getAll()
    if (!startDate) return all

    const bookings = await this.bookingRepo.getEquipmentBookings()
    const result: EquipmentItem[] = []

    for (const item of all) {
      const totalQty = item.quantity ?? 1
      if (item.status === 'Maintenance') {
        result.push({ ...item, available_quantity: 0, status: 'Maintenance' })
        continue
      }

      let bookedQty = 0
      for (const b of bookings) {
        if (b.status === 'Cancelled') continue
        const hasItem = (b.equipment_ids || []).some(id => String(id) === String(item.id))
        if (!hasItem) continue

        const bStart = b.booking_date
        const bEnd = b.end_date || b.booking_date
        if (hasDateRangeOverlap(startDate, endDate || startDate, bStart, bEnd)) {
          bookedQty += 1
        }
      }

      const remainingQty = Math.max(0, totalQty - bookedQty)
      result.push({
        ...item,
        available_quantity: remainingQty,
        status: remainingQty > 0 ? 'Available' : 'Booked'
      })
    }

    return result
  }
}

