/**
 * ZATCA Phase 1 Simplified Tax Invoice TLV QR Code helper.
 * Tags:
 * 1: Seller Name
 * 2: Seller VAT Registration Number (15 digits)
 * 3: Invoice Timestamp (ISO-8601)
 * 4: Invoice Total (with VAT, 2 decimals)
 * 5: VAT Amount (2 decimals)
 */

function encodeTlvTag(tag: number, value: string): Uint8Array {
  const valBytes = new TextEncoder().encode(value)
  const out = new Uint8Array(2 + valBytes.length)
  out[0] = tag
  out[1] = valBytes.length
  out.set(valBytes, 2)
  return out
}

export function generateZatcaTlvBase64(params: {
  sellerName: string
  vatNumber: string
  timestamp: string
  totalWithVat: number
  vatAmount: number
}): string {
  const tlvChunks = [
    encodeTlvTag(1, params.sellerName || 'Lumira'),
    encodeTlvTag(2, params.vatNumber || '000000000000000'),
    encodeTlvTag(3, params.timestamp || new Date().toISOString()),
    encodeTlvTag(4, Number(params.totalWithVat || 0).toFixed(2)),
    encodeTlvTag(5, Number(params.vatAmount || 0).toFixed(2)),
  ]

  const totalLen = tlvChunks.reduce((acc, c) => acc + c.length, 0)
  const combined = new Uint8Array(totalLen)
  let offset = 0
  for (const chunk of tlvChunks) {
    combined.set(chunk, offset)
    offset += chunk.length
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(combined).toString('base64')
  }
  let binary = ''
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i])
  }
  return btoa(binary)
}
