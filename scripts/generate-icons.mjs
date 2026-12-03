import { mkdir } from 'node:fs/promises'

import sharp from 'sharp'

const outDir = 'public/icons'
await mkdir(outDir, { recursive: true })

const jobs = [
  { source: `${outDir}/icon.svg`, size: 192, target: `${outDir}/icon-192.png` },
  { source: `${outDir}/icon.svg`, size: 512, target: `${outDir}/icon-512.png` },
  { source: `${outDir}/icon.svg`, size: 180, target: `${outDir}/apple-touch-icon.png` },
  { source: `${outDir}/maskable.svg`, size: 512, target: `${outDir}/maskable-512.png` },
]

for (const job of jobs) {
  await sharp(job.source, { density: 512 })
    .resize(job.size, job.size, { fit: 'contain', background: { r: 11, g: 12, b: 14, alpha: 1 } })
    .png()
    .toFile(job.target)
  console.log(`generated ${job.target}`)
}
