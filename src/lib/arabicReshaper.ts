const arabicMap: Record<number, [number, number, number, number]> = {
  0x0621: [0xfe80, 0xfe80, 0xfe80, 0xfe80], // HAMZA
  0x0622: [0xfe81, 0xfe82, 0xfe82, 0xfe81], // ALEF MADDA
  0x0623: [0xfe83, 0xfe84, 0xfe84, 0xfe83], // ALEF HAMZA ABOVE
  0x0624: [0xfe85, 0xfe86, 0xfe86, 0xfe85], // WAW HAMZA
  0x0625: [0xfe87, 0xfe88, 0xfe88, 0xfe87], // ALEF HAMZA BELOW
  0x0626: [0xfe89, 0xfe8a, 0xfe8c, 0xfe8b], // YEH HAMZA
  0x0627: [0xfe8d, 0xfe8e, 0xfe8e, 0xfe8d], // ALEF
  0x0628: [0xfe8f, 0xfe90, 0xfe92, 0xfe91], // BEH
  0x0629: [0xfe93, 0xfe94, 0xfe94, 0xfe93], // TEH MARBUTA
  0x062a: [0xfe95, 0xfe96, 0xfe98, 0xfe97], // TEH
  0x062b: [0xfe99, 0xfe9a, 0xfe9c, 0xfe9b], // THEH
  0x062c: [0xfe9d, 0xfe9e, 0xfea0, 0xfe9f], // JEEM
  0x062d: [0xfea1, 0xfea2, 0xfea4, 0xfea3], // HAH
  0x062e: [0xfea5, 0xfea6, 0xfea8, 0xfea7], // KHAH
  0x062f: [0xfea9, 0xfeaa, 0xfeaa, 0xfea9], // DAL
  0x0630: [0xfeab, 0xfeac, 0xfeac, 0xfeab], // THAL
  0x0631: [0xfead, 0xfeae, 0xfeae, 0xfead], // REH
  0x0632: [0xfeaf, 0xfeb0, 0xfeb0, 0xfeaf], // ZAIN
  0x0633: [0xfeb1, 0xfeb2, 0xfeb4, 0xfeb3], // SEEN
  0x0634: [0xfeb5, 0xfeb6, 0xfeb8, 0xfeb7], // SHEEN
  0x0635: [0xfeb9, 0xfeba, 0xfebc, 0xfebb], // SAD
  0x0636: [0xfebd, 0xfebe, 0xfec0, 0xfebf], // DAD
  0x0637: [0xfec1, 0xfec2, 0xfec4, 0xfec3], // TAH
  0x0638: [0xfec5, 0xfec6, 0xfec8, 0xfec7], // ZAH
  0x0639: [0xfec9, 0xfeca, 0xfecc, 0xfecb], // AIN
  0x063a: [0xfecd, 0xfece, 0xfed0, 0xfecf], // GHAIN
  0x0641: [0xfed1, 0xfed2, 0xfed4, 0xfed3], // FEH
  0x0642: [0xfed5, 0xfed6, 0xfed8, 0xfed7], // QAF
  0x0643: [0xfed9, 0xfeda, 0xfedc, 0xfedb], // KAF
  0x0644: [0xfedd, 0xfede, 0xfee0, 0xfedf], // LAM
  0x0645: [0xfee1, 0xfee2, 0xfee4, 0xfee3], // MEEM
  0x0646: [0xfee5, 0xfee6, 0xfee8, 0xfee7], // NOON
  0x0647: [0xfee9, 0xfeea, 0xfeec, 0xfeeb], // HEH
  0x0648: [0xfeed, 0xfeee, 0xfeee, 0xfeed], // WAW
  0x0649: [0xfeef, 0xfef0, 0xfef2, 0xfef1], // ALEF MAKSURA
  0x064a: [0xfef3, 0xfef4, 0xfef6, 0xfef5], // YEH
}

const nonConnecting = new Set([
  0x0621, 0x0622, 0x0623, 0x0624, 0x0625, 0x0627, 0x0629, 0x062f, 0x0630, 0x0631, 0x0632, 0x0648, 0x0649
])

export function reshapeArabicWord(word: string): string {
  if (!word) return ''
  const codes: number[] = []
  for (let i = 0; i < word.length; i++) {
    codes.push(word.charCodeAt(i))
  }

  const result: number[] = []
  for (let i = 0; i < codes.length; i++) {
    const curr = codes[i]
    if (!(curr in arabicMap)) {
      result.push(curr)
      continue
    }

    const prev = i > 0 ? codes[i - 1] : 0
    const next = i < codes.length - 1 ? codes[i + 1] : 0

    const prevConnects = (prev in arabicMap) && !nonConnecting.has(prev)
    const nextConnects = next in arabicMap

    const map = arabicMap[curr]
    if (prevConnects && nextConnects && !nonConnecting.has(curr)) {
      result.push(map[2]) // Medial
    } else if (prevConnects) {
      result.push(map[1]) // Final
    } else if (nextConnects && !nonConnecting.has(curr)) {
      result.push(map[3]) // Initial
    } else {
      result.push(map[0]) // Isolated
    }
  }

  // Handle Lam-Alef ligatures
  const reshaped: string[] = []
  for (let i = 0; i < result.length; i++) {
    const c = result[i]
    if ((c === 0xfedf || c === 0xfee0) && i < result.length - 1) {
      const n = result[i + 1]
      if (n === 0xfe8d || n === 0xfe8e) {
        reshaped.push(String.fromCharCode(0xfefb))
        i++
        continue
      }
    }
    reshaped.push(String.fromCharCode(c))
  }

  return reshaped.reverse().join('')
}

/**
 * Formats a string containing Arabic characters for PDFKit TTF rendering
 */
export function formatArabicForPdf(sentence: string): string {
  if (!sentence) return ''
  const hasArabic = /[\u0600-\u06FF]/.test(sentence)
  if (!hasArabic) return sentence

  const words = sentence.split(/(\s+)/)
  const processed = words.map(w => {
    if (/[\u0600-\u06FF]/.test(w)) {
      return reshapeArabicWord(w)
    }
    return w
  })

  return processed.reverse().join('')
}
