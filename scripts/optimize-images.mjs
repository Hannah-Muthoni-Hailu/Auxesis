// Shrinks photos in public/images to web size. Run it with:   npm run images:optimize
// - Photos wider than 1600 pixels (2000 for the hero) are scaled down; smaller ones are never enlarged.
// - JPEGs are re-saved at quality 80, which looks the same on screen at a fraction of the size.
// - A file is only replaced when the new one is smaller. Originals stay in git history (git checkout <file> restores one).
import { readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '../public/images')
const MAX_WIDTH = 1600
const HERO_WIDTH = 2000
const SKIP_UNDER = 150 * 1024 // already small: leave alone

const files = []
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(jpe?g|png)$/i.test(name)) files.push(p)
  }
})(root)

let before = 0
let after = 0
for (const file of files) {
  const size = statSync(file).size
  before += size
  const meta = await sharp(file).metadata()
  const limit = path.basename(file).startsWith('hero.') ? HERO_WIDTH : MAX_WIDTH
  if (size < SKIP_UNDER && (meta.width ?? 0) <= limit) {
    after += size
    continue
  }
  let image = sharp(file).rotate().resize({ width: limit, withoutEnlargement: true })
  image = /\.png$/i.test(file) ? image.png({ compressionLevel: 9 }) : image.jpeg({ quality: 80, mozjpeg: true, progressive: true })
  const buffer = await image.toBuffer()
  if (buffer.length < size) {
    const temp = `${file}.tmp`
    writeFileSync(temp, buffer)
    renameSync(temp, file)
    after += buffer.length
    console.log(`${path.relative(root, file).padEnd(36)} ${(size / 1024).toFixed(0).padStart(6)} KB -> ${(buffer.length / 1024).toFixed(0).padStart(5)} KB`)
  } else {
    after += size
  }
}
console.log(`\nTotal: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`)
