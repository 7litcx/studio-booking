/**
 * Pure date and time-interval availability helpers shared between UI and unit tests.
 */

export const formatDate = (d: Date): string => {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Strict half-open interval overlap check: [startA, endA) and [startB, endB).
 * Ensures time normalization (padStart(5, '0')).
 */
export function hasIntervalOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !endA || !startB || !endB) return false
  const sA = startA.padStart(5, '0')
  const eA = endA.padStart(5, '0')
  const sB = startB.padStart(5, '0')
  const eB = endB.padStart(5, '0')
  return sA < eB && eA > sB
}

/**
 * Closed date range overlap check: [startA, endA] and [startB, endB] inclusive.
 */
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
