const fs = require('fs')
const path = require('path')

async function downloadFont(filename, fontUrl) {
  const targetDir = path.join(__dirname, '..', 'lib', 'fonts')
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true })
  }
  const targetPath = path.join(targetDir, filename)

  console.log(`Downloading ${filename} from:`, fontUrl)
  const res = await fetch(fontUrl)
  if (!res.ok) {
    throw new Error(`Failed to download font: ${res.statusText}`)
  }
  const arrayBuffer = await res.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  fs.writeFileSync(targetPath, buffer)
  console.log(`Font saved successfully to ${targetPath} (${buffer.length} bytes)`)
}

async function run() {
  await downloadFont('Amiri-Regular.ttf', 'https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Regular.ttf')
  await downloadFont('Amiri-Bold.ttf', 'https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Bold.ttf')
}

run().catch(err => {
  console.error("Font download failed:", err)
})
